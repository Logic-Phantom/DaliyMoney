package com.dailyroll.core.domain.budget

import java.time.LocalDate

/** 날짜별로 그날 쌓이는 예산(원)을 알려주는 규칙. */
interface BudgetSchedule {
    /** [date] 하루에 쌓이는 예산 */
    fun amountOn(date: LocalDate): Long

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
 * 한 달 예산(기본 50만 원)을 그 달 날짜 수로 나눠 매일 쌓는다.
 *
 * - d일까지 누적 = floor(월 예산 × d / 그 달 일수) → 말일에 정확히 월 예산과 같다(원 단위 끝수 없음).
 * - 하루치 = 누적(d) − 누적(d−1). 30일 달 50만 원이면 16,666원 또는 16,667원.
 * - 월 예산을 바꾸면 적용 시작일부터만 반영되고 지난 날짜는 소급하지 않는다.
 * - 첫 항목 이전 날짜는 첫 항목 금액을 쓴다.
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

    override fun amountOn(date: LocalDate): Long {
        val m = monthlyOn(date)
        val n = date.lengthOfMonth().toLong()
        val d = date.dayOfMonth.toLong()
        return Math.floorDiv(Math.multiplyExact(m, d), n) - Math.floorDiv(Math.multiplyExact(m, d - 1), n)
    }

    companion object {
        const val DEFAULT_MONTHLY = 500_000L
        fun fixed(monthly: Long) = MonthlyBudgetSchedule(listOf(Entry(LocalDate.MIN, monthly)))
    }
}
