import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DailyRoll, type MonthDay } from 'dailyroll-native';

import { won } from '@/lib/format';
import { useNative } from '@/lib/useDailyRoll';
import { Body, Card, Divider, Icon, ListRow, SectionTitle, type IconName } from '@/ui/components';
import { radius, space, tabular, useColors, type Colors } from '@/ui/theme';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

function currentSeoulMonth() {
  const d = new Date(Date.now() + 9 * 3600_000);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

type DayKind = 'noSpend' | 'spent' | 'over' | 'none';

function kindOf(d: MonthDay): DayKind {
  if (d.isFuture || (d.isBeforeTracking && d.netSpent === 0)) return 'none';
  if (d.isOver) return 'over';
  if (d.isNoSpend) return 'noSpend';
  return 'spent';
}

function cellColors(kind: DayKind, c: Colors) {
  switch (kind) {
    case 'noSpend':
      return { bg: c.primary, fg: c.onPrimary };
    case 'spent':
      return { bg: c.calLight, fg: c.text };
    case 'over':
      return { bg: c.amber, fg: c.amberText };
    default:
      return { bg: 'transparent', fg: c.textSecondary };
  }
}

export default function Report() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [ym, setYm] = useState(currentSeoulMonth);
  const { data, error } = useNative(() => DailyRoll!.getMonthReport(ym.year, ym.month), [ym.year, ym.month]);

  const shift = (delta: number) =>
    setYm(({ year, month }) => {
      const m = month + delta;
      if (m < 1) return { year: year - 1, month: 12 };
      if (m > 12) return { year: year + 1, month: 1 };
      return { year, month: m };
    });

  const now = currentSeoulMonth();
  const isCurrent = ym.year === now.year && ym.month === now.month;
  const dailyRows = (data?.days ?? []).filter((d) => !d.isFuture && !(d.isBeforeTracking && d.netSpent === 0)).reverse();

  return (
    <ScrollView style={{ backgroundColor: c.surface }} contentContainerStyle={{ padding: space.lg, paddingTop: insets.top + space.md, paddingBottom: space.xxl }}>
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 24, fontWeight: '900', marginBottom: space.md }}>
        월간 리포트
      </Text>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '800' }}>
          {ym.year}년 {ym.month}월 상태
        </Text>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <NavButton label="이전 달" icon="chevron-back" onPress={() => shift(-1)} />
          <NavButton label="다음 달" icon="chevron-forward" onPress={() => shift(1)} disabled={isCurrent} />
        </View>
      </View>

      {!data ? (
        <Body secondary>{error ?? '불러오는 중…'}</Body>
      ) : (
        <>
          <Calendar days={data.days} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.md }}>
            <Legend kind="noSpend" text="무지출" />
            <Legend kind="spent" text="예산 안에서 지출" />
            <Legend kind="over" text="누적 예산 초과" />
          </View>

          <Card style={{ marginTop: space.lg, backgroundColor: c.tile }} flat>
            <View style={{ flexDirection: 'row' }}>
              <Metric label="총 누적 예산" value={won(data.accruedBudget)} />
              <Metric label={isCurrent ? '남은 예산' : '월말 남은 예산'} value={data.remaining < 0 ? `초과 ${won(-data.remaining)}` : won(data.remaining)} />
            </View>
            <Divider />
            <View style={{ flexDirection: 'row', marginTop: space.sm }}>
              <Metric label="승인 총액" value={won(data.grossSpent)} />
              <Metric label="취소·환불" value={won(data.refunded)} />
              <Metric label="순 지출" value={won(data.netSpent)} />
            </View>
            <View style={{ flexDirection: 'row', marginTop: space.sm }}>
              <Metric label="금고 입금" value={won(data.vaultDeposit)} />
              <Metric label="금고 출금" value={won(data.vaultWithdrawal)} />
              <Metric label="금고 잔액" value={won(data.vaultBalanceAtEnd)} />
            </View>
            <View style={{ flexDirection: 'row', marginTop: space.sm }}>
              <Metric label="무지출 일수" value={`${data.noSpendDays}일`} />
              <Metric label={`${data.reward.name} 환산`} value={data.reward.valid ? `${data.reward.count}개` : '단가 설정 오류'} />
            </View>
            <Body secondary style={{ fontSize: 12, marginTop: space.sm }}>
              월말 잔액·초과액은 다음 달로 넘어가지 않아요. 남기고 싶은 금액은 금고에 잠가 두세요.
            </Body>
          </Card>

          <SectionTitle>일별 사용 내역</SectionTitle>
          {dailyRows.length === 0 ? (
            <Body secondary style={{ fontSize: 14 }}>아직 기록된 날이 없어요.</Body>
          ) : (
            dailyRows.map((d, i) => {
              const k = kindOf(d);
              const dom = Number(d.date.slice(8));
              return (
                <View key={d.date}>
                  {i > 0 ? <Divider /> : null}
                  <ListRow
                    icon={k === 'noSpend' ? 'leaf-outline' : k === 'over' ? 'alert-circle-outline' : 'card-outline'}
                    title={k === 'noSpend' ? '무지출' : k === 'over' ? '지출 · 누적 예산 초과' : '지출'}
                    subtitle={`${ym.month}월 ${dom}일 · 그날 잔액 ${d.availableAtEnd < 0 ? `초과 ${won(-d.availableAtEnd)}` : won(d.availableAtEnd)}`}
                    right={d.netSpent > 0 ? `−${won(d.netSpent)}` : d.netSpent < 0 ? `+${won(-d.netSpent)}` : '0원'}
                    rightColor={k === 'over' ? c.over : c.text}
                  />
                </View>
              );
            })
          )}
        </>
      )}
    </ScrollView>
  );
}

function NavButton({ label, icon, onPress, disabled }: { label: string; icon: IconName; onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={10} style={{ opacity: disabled ? 0.3 : 1 }}>
      <Icon name={icon} size={22} color={c.text} />
    </Pressable>
  );
}

function Legend({ kind, text }: { kind: DayKind; text: string }) {
  const c = useColors();
  const { bg } = cellColors(kind, c);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: bg, marginRight: 5 }} />
      <Text style={{ color: c.textSecondary, fontSize: 12 }}>{text}</Text>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1 }} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={{ color: c.textSecondary, fontSize: 12 }}>{label}</Text>
      <Text style={[{ color: c.text, fontSize: 15, fontWeight: '800', marginTop: 2 }, tabular]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function Calendar({ days }: { days: MonthDay[] }) {
  const c = useColors();
  if (days.length === 0) return null;
  const first = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const cells: (MonthDay | null)[] = [...Array(first).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <View style={{ marginTop: space.md }}>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map((w) => (
          <Text key={w} style={{ flex: 1, textAlign: 'center', color: c.textSecondary, fontSize: 12, marginBottom: space.xs }}>
            {w}
          </Text>
        ))}
      </View>
      {rows.map((row, ri) => (
        <View key={ri} style={{ flexDirection: 'row' }}>
          {row.map((d, ci) => (
            <DayCell key={ci} d={d} />
          ))}
        </View>
      ))}
    </View>
  );
}

function DayCell({ d }: { d: MonthDay | null }) {
  const c = useColors();
  if (!d) return <View style={{ flex: 1, aspectRatio: 1, margin: 2 }} />;
  const dom = Number(d.date.slice(8));
  const kind = kindOf(d);
  const { bg, fg } = cellColors(kind, c);
  const desc =
    `${dom}일, ` +
    (d.isFuture
      ? '예정'
      : kind === 'none'
        ? '기록 전'
        : kind === 'over'
          ? `순 지출 ${won(d.netSpent)}, 누적 예산 초과`
          : kind === 'noSpend'
            ? '무지출'
            : `순 지출 ${won(d.netSpent)}`);
  // 색 외 구분: 무지출 ○ / 초과 ! 기호를 함께 표시
  const mark = kind === 'noSpend' ? '○' : kind === 'over' ? '!' : '';
  return (
    <View
      accessible
      accessibilityLabel={desc}
      style={{
        flex: 1,
        aspectRatio: 1,
        margin: 2,
        borderRadius: radius.sm - 4,
        backgroundColor: bg,
        borderWidth: kind === 'none' ? 1 : 0,
        borderColor: c.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: fg, fontSize: 13, fontWeight: '700' }}>{dom}</Text>
      {mark ? <Text style={{ color: fg, fontSize: 8, marginTop: -1 }}>{mark}</Text> : null}
    </View>
  );
}
