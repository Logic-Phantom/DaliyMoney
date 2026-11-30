package com.dailyroll.core.domain.notification

import com.dailyroll.core.domain.transaction.MerchantNormalizer
import com.dailyroll.core.domain.transaction.ParsedNotification
import com.dailyroll.core.domain.transaction.ReviewStatus
import com.dailyroll.core.domain.transaction.StoredTransaction
import java.time.Duration
import java.time.Instant

sealed interface DedupDecision {
    /** 새 거래로 저장 */
    data object New : DedupDecision

    /** 같은 알림의 재게시·업데이트. 저장하지 않는다(idempotent) */
    data class SameNotification(val existingId: Long) : DedupDecision

    /** 다른 출처에서 온 같은 거래로 강하게 판단 → 기존 거래에 출처만 기록 */
    data class MergeWith(val existingId: Long) : DedupDecision

    /** 애매함 → 저장하되 중복 의심 상태로 사용자 확인 */
    data class Suspected(val existingId: Long) : DedupDecision
}

/**
 * 중복 거래 판별.
 *
 * 기존 "10초 이내 금액+유형이 같으면 중복" 규칙은 같은 금액 연속 결제를 지우므로 쓰지 않는다.
 * 1) 같은 출처·같은 source event key(알림 key + Notification.when + 금액 + 유형) → 같은 알림 업데이트
 * 2) 같은 출처의 다른 알림은 같은 금액·가맹점이어도 별개의 정상 결제로 본다.
 * 3) 다른 출처(문자 ↔ 카카오뱅크 앱 푸시)는 금액·유형이 같고 ±[crossSourceWindow] 안일 때만 후보가 된다.
 *    - 가맹점이나 카드 끝자리가 서로 다르면 다른 결제(새 거래).
 *    - 가맹점 일치(포함 관계) 또는 카드 끝자리 일치 → 병합.
 *    - 근거가 부족해도 후보가 딱 하나면 병합, 여럿이면 중복 의심으로 사용자 확인.
 *    - 이미 같은 출처와 합쳐진 거래는 다시 합치지 않는다(같은 금액 연속 결제 2건이 2건으로 남는다).
 *    금액·유형만 같은 같은 출처 알림은 절대 지우지 않는다.
 */
object NotificationDeduplicator {
    val crossSourceWindow: Duration = Duration.ofMinutes(3)

    fun sourceEventKey(n: NotificationText, p: ParsedNotification): String =
        listOf(
            n.sourcePackage,
            n.notificationKey ?: "-",
            (n.whenTime ?: n.postTime).toEpochMilli().toString(),
            p.amount?.toString() ?: "-",
            p.transactionType?.name ?: "-",
        ).joinToString("|")

    fun decide(
        sourcePackage: String,
        eventKey: String,
        parsed: ParsedNotification,
        recent: List<StoredTransaction>,
    ): DedupDecision {
        recent.firstOrNull { it.sourcePackage == sourcePackage && it.sourceEventKey == eventKey }
            ?.let { return DedupDecision.SameNotification(it.id) }

        val amount = parsed.amount ?: return DedupDecision.New
        val type = parsed.transactionType ?: return DedupDecision.New
        val at: Instant = parsed.occurredAt ?: return DedupDecision.New
        val merchant = MerchantNormalizer.normalize(parsed.merchantName)

        // 다른 출처에서 온, 아직 이 출처와 합쳐지지 않은 같은 금액·유형 거래(시각이 가까운 순)
        val others = recent.filter {
            it.sourcePackage != sourcePackage &&
                sourcePackage !in it.mergedSources &&
                it.amount == amount &&
                it.type == type &&
                it.reviewStatus != ReviewStatus.IGNORED &&
                Duration.between(it.occurredAt, at).abs() <= crossSourceWindow
        }.sortedBy { Duration.between(it.occurredAt, at).abs() }
        if (others.isEmpty()) return DedupDecision.New

        // 가맹점(둘 다 있을 때)이나 카드 끝자리(둘 다 있을 때)가 서로 다르면 다른 결제다.
        val compatible = others.filter { o ->
            val om = MerchantNormalizer.normalize(o.merchantName)
            val merchantConflict = merchant != null && om != null && !sameMerchant(merchant, om)
            val cardConflict = parsed.cardHint != null && o.cardHint != null && parsed.cardHint != o.cardHint
            !merchantConflict && !cardConflict
        }
        if (compatible.isEmpty()) return DedupDecision.New

        // 강한 근거: 가맹점 일치(포함 관계 포함) 또는 카드 끝자리 일치
        val strong = compatible.firstOrNull { o ->
            val om = MerchantNormalizer.normalize(o.merchantName)
            (merchant != null && om != null && sameMerchant(merchant, om)) ||
                (parsed.cardHint != null && parsed.cardHint == o.cardHint)
        }
        if (strong != null) return DedupDecision.MergeWith(strong.id)

        // 정보가 부족해도 3분 안에 다른 출처로 온 후보가 딱 하나면 같은 결제(문자 + 앱 푸시)로 본다.
        if (compatible.size == 1) return DedupDecision.MergeWith(compatible.single().id)
        return DedupDecision.Suspected(compatible.first().id)
    }

    /** 정규화한 가맹점명이 같거나 한쪽이 다른 쪽을 포함(예: "메가커피" ⊂ "메가커피역삼점") */
    private fun sameMerchant(a: String, b: String): Boolean =
        a == b || (minOf(a.length, b.length) >= 2 && (a.contains(b) || b.contains(a)))
}
