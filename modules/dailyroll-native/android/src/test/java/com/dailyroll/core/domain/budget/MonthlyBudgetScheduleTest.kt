package com.dailyroll.core.domain.budget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId

/** 한 달 예산 방식: 매달 1일에 전액(기본 50만 원)으로 시작해 쓴 만큼 뺀다. */
class MonthlyBudgetScheduleTest {
    private val zone = ZoneId.of("Asia/Seoul")
    private val calc = BudgetCalculator(zone)
    private val m50 = MonthlyBudgetSchedule.fixed(500_000)
    private fun at(m: Int, d: Int, y: Int = 2026) = LocalDateTime.of(y, m, d, 12, 0).atZone(zone).toInstant()

    @Test fun `1일부터 50만원 전액으로 시작한다(하루씩 쌓지 않음)`() {
        assertEquals(500_000, calc.snapshot(LocalDate.of(2026, 11, 1), m50, emptyList()).available)
        assertEquals(500_000, calc.snapshot(LocalDate.of(2026, 11, 15), m50, emptyList()).available)
        assertEquals(500_000, calc.snapshot(LocalDate.of(2026, 11, 30), m50, emptyList()).available)
    }

    @Test fun `쓴 만큼 빠진다`() {
        val events = listOf(LedgerEvent.purchase(1, at(11, 3), 62_000), LedgerEvent.purchase(2, at(11, 10), 8_500))
        assertEquals(438_000, calc.snapshot(LocalDate.of(2026, 11, 5), m50, events).available)
        assertEquals(429_500, calc.snapshot(LocalDate.of(2026, 11, 10), m50, events).available)
    }

    @Test fun `취소하면 돌아오고 금고에 잠그면 빠진다`() {
        val events = listOf(
            LedgerEvent.purchase(1, at(11, 3), 62_000),
            LedgerEvent.refund(2, at(11, 4), 62_000),
            LedgerEvent.vaultDeposit(3, at(11, 4), 100_000),
        )
        val s = calc.snapshot(LocalDate.of(2026, 11, 4), m50, events)
        assertEquals(400_000, s.available)
        assertEquals(0, s.monthNetSpent)
    }

    @Test fun `다음 달 1일에 다시 50만원, 남은 돈·초과는 넘어가지 않는다`() {
        val events = listOf(LedgerEvent.purchase(1, at(11, 20), 600_000))
        val nov30 = calc.snapshot(LocalDate.of(2026, 11, 30), m50, events)
        assertEquals(-100_000, nov30.available)
        assertEquals(BudgetStatus.OVER, nov30.status)
        assertTrue(nov30.tomorrowStartsNewMonth)
        assertEquals(500_000, nov30.tomorrowAvailable)
        assertEquals(500_000, calc.snapshot(LocalDate.of(2026, 12, 1), m50, events).available)
    }

    @Test fun `같은 달 안에서 내일 금액은 오늘과 같다`() {
        val s = calc.snapshot(LocalDate.of(2026, 11, 10), m50, listOf(LedgerEvent.purchase(1, at(11, 10), 10_000)))
        assertFalse(s.tomorrowStartsNewMonth)
        assertEquals(s.available, s.tomorrowAvailable)
    }

    @Test fun `하루 권장 사용액 = 남은 금액 나누기 남은 날(오늘 포함)`() {
        val s = calc.snapshot(LocalDate.of(2026, 11, 16), m50, listOf(LedgerEvent.purchase(1, at(11, 2), 200_000)))
        assertEquals(15, s.daysLeftInMonth)
        assertEquals(20_000, s.dailyGuide) // 300,000 / 15
        val last = calc.snapshot(LocalDate.of(2026, 11, 30), m50, emptyList())
        assertEquals(1, last.daysLeftInMonth)
        assertEquals(500_000, last.dailyGuide)
        val over = calc.snapshot(LocalDate.of(2026, 11, 16), m50, listOf(LedgerEvent.purchase(1, at(11, 2), 600_000)))
        assertEquals(0, over.dailyGuide)
    }

    @Test fun `쓰는 속도가 빠르면 주의`() {
        // 30일 달 16일: 15일 남음 → 기준 250,000원, 80% = 200,000원
        val d = LocalDate.of(2026, 11, 16)
        assertEquals(BudgetStatus.COMFORTABLE, calc.snapshot(d, m50, listOf(LedgerEvent.purchase(1, at(11, 2), 300_000))).status) // 200,000 남음
        assertEquals(BudgetStatus.CAUTION, calc.snapshot(d, m50, listOf(LedgerEvent.purchase(1, at(11, 2), 300_001))).status) // 199,999 남음
        assertEquals(BudgetStatus.COMFORTABLE, calc.snapshot(LocalDate.of(2026, 11, 1), m50, emptyList()).status)
    }

    @Test fun `예산을 바꾸면 이번 달 남은 금액도 바로 바뀐다`() {
        val s = MonthlyBudgetSchedule(
            listOf(
                MonthlyBudgetSchedule.Entry(LocalDate.of(2026, 1, 1), 500_000),
                MonthlyBudgetSchedule.Entry(LocalDate.of(2026, 11, 16), 600_000),
            ),
        )
        val events = listOf(LedgerEvent.purchase(1, at(11, 2), 100_000))
        assertEquals(400_000, calc.snapshot(LocalDate.of(2026, 11, 15), s, events).available)
        assertEquals(500_000, calc.snapshot(LocalDate.of(2026, 11, 16), s, events).available)
    }

    @Test fun `하루 평균 참고값`() {
        assertEquals(16_666, m50.amountOn(LocalDate.of(2026, 11, 1)))
        assertEquals(17_857, m50.amountOn(LocalDate.of(2027, 2, 1)))
    }

    @Test fun `고정 하루 예산 규칙(이전 방식)은 그대로 동작`() {
        assertEquals(36_000, FixedDailySchedule(12_000).accruedInMonth(LocalDate.of(2026, 11, 3)))
    }
}
