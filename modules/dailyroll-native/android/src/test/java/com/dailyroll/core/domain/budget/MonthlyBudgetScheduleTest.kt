package com.dailyroll.core.domain.budget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.YearMonth

class MonthlyBudgetScheduleTest {
    private val calc = BudgetCalculator()
    private val m50 = MonthlyBudgetSchedule.fixed(500_000)

    @Test fun `월 50만원은 말일에 정확히 50만원이 쌓인다`() {
        for (ym in listOf(YearMonth.of(2026, 11), YearMonth.of(2026, 12), YearMonth.of(2027, 2), YearMonth.of(2028, 2))) {
            assertEquals(ym.toString(), 500_000, m50.accruedInMonth(ym.atEndOfMonth()))
        }
    }

    @Test fun `30일 달 하루치는 16,666원 또는 16,667원`() {
        val month = YearMonth.of(2026, 11)
        val shares = (1..30).map { m50.amountOn(month.atDay(it)) }
        assertTrue(shares.all { it == 16_666L || it == 16_667L })
        assertEquals(500_000, shares.sum())
        assertEquals(16_666, m50.accruedInMonth(month.atDay(1)))
        assertEquals(250_000, m50.accruedInMonth(month.atDay(15)))
    }

    @Test fun `2월 28일 달은 하루 약 17,857원`() {
        assertEquals(17_857, m50.accruedInMonth(LocalDate.of(2027, 2, 1)))
        assertEquals(500_000, m50.accruedInMonth(LocalDate.of(2027, 2, 28)))
    }

    @Test fun `월말 내일 예상은 새 달 첫날 하루치`() {
        val s = calc.snapshot(LocalDate.of(2026, 11, 30), m50, emptyList())
        assertEquals(500_000, s.available)
        assertEquals(16_129, s.tomorrowAvailable) // 12월(31일) 첫날
    }

    @Test fun `월 중간 예산 변경은 지난 날짜를 소급하지 않는다`() {
        val s = MonthlyBudgetSchedule(
            listOf(
                MonthlyBudgetSchedule.Entry(LocalDate.of(2026, 1, 1), 500_000),
                MonthlyBudgetSchedule.Entry(LocalDate.of(2026, 11, 16), 600_000),
            ),
        )
        // 11/1~15: 250,000, 11/16 하루치 = floor(600000*16/30) - floor(600000*15/30) = 20,000
        assertEquals(250_000, s.accruedInMonth(LocalDate.of(2026, 11, 15)))
        assertEquals(270_000, s.accruedInMonth(LocalDate.of(2026, 11, 16)))
        assertEquals(600_000, s.monthlyOn(LocalDate.of(2026, 12, 1)))
    }

    @Test fun `첫 이력 이전 날짜는 첫 금액`() {
        val s = MonthlyBudgetSchedule(listOf(MonthlyBudgetSchedule.Entry(LocalDate.of(2026, 11, 20), 300_000)))
        assertEquals(300_000, s.monthlyOn(LocalDate.of(2026, 11, 1)))
    }

    @Test fun `고정 하루 예산 규칙`() {
        assertEquals(36_000, FixedDailySchedule(12_000).accruedInMonth(LocalDate.of(2026, 11, 3)))
    }
}
