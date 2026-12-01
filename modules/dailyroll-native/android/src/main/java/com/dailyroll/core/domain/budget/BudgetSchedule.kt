package com.dailyroll.core.domain.budget

import java.time.LocalDate

/** 날짜별 예산 규칙. */
interface BudgetSchedule {
    /** [date] 하루 몫(하루 누적 방식은 실제로 쌓이는 금액, 월 예산 방식은 참고용 하루 평균) */
    fun amountOn(date: LocalDate): Long

    /** 남은 금액으로 본 상태. 기본: 0원 미만 초과, 하루 몫 미만 주의 */
    fun statusOf(available: Long, date: LocalDate): BudgetStatus = BudgetCalculator.statusOf(available, amountOn(date))

    /** 그 달 1일부터 [date] 까지 누적 예산 */
    fun accruedInMonth(date: LocalDate): Long {
        var sum = 0L
        var d = date.withDayOfMonth(1)
        while (!d.isAfter(date)) {
            sum = Math.addExact(sum, amountOn(d))
            d = d.plusDays(1)
        }
        return sum
    }
}

/** 매일 같은 금액(테스트·단순 계산용). */
class FixedDailySchedule(private val daily: Long) : BudgetSchedule {
    init { require(daily >= 0) { "하루 예산은 0원 이상이어야 합니다" } }
    override fun amountOn(date: LocalDate): Long = daily
    override fun accruedInMonth(date: LocalDate): Long = Math.multiplyExact(daily, date.dayOfMonth.toLong())
}

/**
 * 한 달 예산(기본 50만 원) 방식: 매달 1일에 예산 전체로 시작해 쓴 만큼 뺀다(하루 할당 누적 없음).
 *
 * - 그 달 예산 = 그날 적용 중인 월 예산. 월 중간에 바꾸면 이번 달 남은 금액도 바로 바뀐다.
 * - 상태: 0원 미만 → 초과. 남은 금액이 "남은 날 비율만큼의 예산"의 80% 미만이면 → 주의(쓰는 속도가 빠름).
 *   예) 30일 달 16일(15일 남음): 기준 250,000원 × 0.8 = 200,000원 미만이면 주의.
 */
class MonthlyBudgetSchedule(entries: List<Entry>) : BudgetSchedule {
    data class Entry(val effectiveFrom: LocalDate, val monthlyAmount: Long) {
        init { require(monthlyAmount >= 0) { "한 달 예산은 0원 이상이어야 합니다" } }
    }

    private val sorted: List<Entry> = entries.sortedBy { it.effectiveFrom }

    init { require(sorted.isNotEmpty()) { "예산 이력이 비어 있습니다" } }

    val entries: List<Entry> get() = sorted

    fun monthlyOn(date: LocalDate): Long =
        (sorted.lastOrNull { !it.effectiveFrom.isAfter(date) } ?: sorted.first()).monthlyAmount

    /** 참고용 하루 평균(월 예산 ÷ 그 달 일수) */
    override fun amountOn(date: LocalDate): Long = monthlyOn(date) / date.lengthOfMonth()

    override fun accruedInMonth(date: LocalDate): Long = monthlyOn(date)

    override fun statusOf(available: Long, date: LocalDate): BudgetStatus {
        if (available < 0) return BudgetStatus.OVER
        val len = date.lengthOfMonth().toLong()
        val daysLeft = len - date.dayOfMonth + 1
        val paceRemaining = Math.floorDiv(Math.multiplyExact(monthlyOn(date), daysLeft), len)
        // available < paceRemaining * 0.8  (정수 계산)
        return if (Math.multiplyExact(available, 10) < Math.multiplyExact(paceRemaining, 8)) BudgetStatus.CAUTION else BudgetStatus.COMFORTABLE
    }

    companion object {
        const val DEFAULT_MONTHLY = 500_000L
        fun fixed(monthly: Long) = MonthlyBudgetSchedule(listOf(Entry(LocalDate.MIN, monthly)))
    }
}
