import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DailyRoll, type Transaction } from 'dailyroll-native';

import {
  REASON_LABEL,
  TYPE_LABEL,
  collectionLabel,
  isCollectionHealthy,
  mainAmount,
  seoulDateTime,
  seoulTime,
  guideText,
  sourceLabel,
  statusMessage,
  transactionAmountText,
  won,
} from '@/lib/format';
import { useNative } from '@/lib/useDailyRoll';
import { Amount, Body, Icon, SectionTitle, StatTile, StatusPill } from '@/ui/components';
import { radius, softShadow, space, tabular, useColors } from '@/ui/theme';

export default function Dashboard() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, loading, error, reload } = useNative(() => DailyRoll!.getDashboard());

  if (!data) {
    return (
      <View style={{ flex: 1, padding: space.xl, paddingTop: insets.top + space.xl, backgroundColor: c.bg }}>
        <Body secondary>{error ?? '불러오는 중…'}</Body>
      </View>
    );
  }

  const { snapshot: s, status, review, today, streakDays } = data;
  const main = mainAmount(s);
  const healthy = isCollectionHealthy(status.collectionState);
  const month = Number(s.date.slice(5, 7));
  const day = Number(s.date.slice(8));

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={c.onPrimary} />}
      >
        {/* 초록 헤더 */}
        <View style={{ backgroundColor: c.primary, paddingTop: insets.top + space.sm, paddingBottom: 56, paddingHorizontal: space.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="button" accessibilityLabel="금고" hitSlop={10} onPress={() => router.push('/vault')}>
              <Icon name="lock-closed-outline" size={22} color={c.onPrimary} />
            </Pressable>
            <Text accessibilityRole="header" style={{ color: c.onPrimary, fontSize: 18, fontWeight: '800' }}>
              DailyRoll
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="설정" hitSlop={10} onPress={() => router.push('/settings')}>
              <Icon name="settings-outline" size={22} color={c.onPrimary} />
            </Pressable>
          </View>

          <View style={{ alignItems: 'center', marginTop: space.xl }}>
            <Text style={{ color: c.onPrimarySoft, fontSize: 14 }}>{main.label}</Text>
            <Amount size={44} color={c.onPrimary} style={{ marginTop: space.xs }}>
              {main.amount}
            </Amount>
            <Text style={{ color: c.onPrimarySoft, fontSize: 13, marginTop: 2 }}>
              {month}월 {day}일 · {main.caption}
            </Text>
            <Text style={{ color: c.onPrimarySoft, fontSize: 12, marginTop: 2 }}>{guideText(s)}</Text>
          </View>
        </View>

        {/* 겹쳐 올라오는 패널 */}
        <View style={{ marginTop: -36, marginHorizontal: space.md, backgroundColor: c.surface, borderRadius: radius.lg, padding: space.md, ...softShadow(c) }}>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <StatTile
              label={s.available > 0 ? `하루 권장 · ${s.daysLeftInMonth}일 남음` : `${s.daysLeftInMonth}일 남음`}
              value={s.available > 0 ? won(s.dailyGuide) : '—'}
            />
            <StatTile label="금고" value={won(s.vaultBalance)} onPress={() => router.push('/vault')} />
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            <StatTile label="무지출" value={streakDays > 0 ? `${streakDays}일 연속` : '—'} />
            <StatTile
              label="확인 필요"
              value={`${status.reviewCount}건`}
              valueColor={status.reviewCount > 0 ? c.caution : undefined}
              onPress={review.length > 0 ? () => router.push(`/transaction/${review[0].id}`) : undefined}
            />
          </View>
          <View style={{ marginTop: space.md, paddingHorizontal: space.xs }}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/settings')}>
              <StatusPill
                tone={!healthy ? 'over' : s.status === 'OVER' ? 'over' : s.status === 'CAUTION' || status.reviewCount > 0 ? 'caution' : 'good'}
                text={`${statusMessage(s.status, status.collectionState)} · ${collectionLabel(status.collectionState)}`}
              />
            </Pressable>
          </View>
        </View>

        <View style={{ paddingHorizontal: space.lg }}>
          {review.length > 0 ? (
            <>
              <SectionTitle>확인 필요 {review.length}건</SectionTitle>
              {review.map((t) => (
                <TimelineItem key={t.id} t={t} review onPress={() => router.push(`/transaction/${t.id}`)} />
              ))}
            </>
          ) : null}

          <SectionTitle right="리포트" onPressRight={() => router.push('/report')}>
            오늘의 타임라인
          </SectionTitle>
          {today.length === 0 ? (
            <View style={{ backgroundColor: c.surface, borderRadius: radius.md, padding: space.lg }}>
              <Body secondary style={{ fontSize: 14 }}>
                {healthy
                  ? '오늘은 아직 카드 결제가 없어요. 현금으로 쓴 돈은 오른쪽 아래 + 버튼으로 적어 주세요.'
                  : '카드 결제 알림 읽기가 꺼져 있어 자동으로 기록되지 않아요. 설정에서 켜 주세요.'}
              </Body>
            </View>
          ) : (
            today.map((t, i) => <TimelineItem key={t.id} t={t} last={i === today.length - 1} onPress={() => router.push(`/transaction/${t.id}`)} />)
          )}

          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
            <MiniStat label="이번 달 순 지출" value={won(s.monthNetSpent)} />
            <MiniStat label="한 달 예산" value={won(s.monthAccruedBudget)} />
            <MiniStat label="오늘 지출" value={won(s.todaySpent)} />
          </View>
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="지출 직접 입력"
        onPress={() => router.push('/expense/new')}
        style={({ pressed }) => ({
          position: 'absolute',
          right: space.xl,
          bottom: space.xl,
          width: 58,
          height: 58,
          borderRadius: 29,
          backgroundColor: c.primary,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.85 : 1,
          ...softShadow(c),
          elevation: 6,
        })}
      >
        <Icon name="add" size={30} color={c.onPrimary} />
      </Pressable>
    </View>
  );
}

function TimelineItem({ t, onPress, review, last }: { t: Transaction; onPress: () => void; review?: boolean; last?: boolean }) {
  const c = useColors();
  const excluded = t.budgetInclusion === 'AUTO_EXCLUDED' || t.budgetInclusion === 'USER_EXCLUDED';
  const ignored = t.reviewStatus === 'IGNORED';
  const sub = review
    ? `${seoulDateTime(t.occurredAt)} · ${t.reviewReasons.map((r) => REASON_LABEL[r]).join(', ') || '확인이 필요해요'}`
    : [seoulTime(t.occurredAt), sourceLabel(t.sourcePackage), TYPE_LABEL[t.type], ignored ? '무시됨' : excluded ? '예산 제외' : null]
        .filter(Boolean)
        .join(' · ');
  const amount = review ? (t.amount == null ? '금액 확인' : won(t.amount)) : transactionAmountText(t);
  const amountColor = review ? c.caution : ignored || excluded ? c.textSecondary : t.type === 'APPROVED' ? c.text : c.good;
  return (
    <View style={{ flexDirection: 'row' }}>
      {/* 세로 타임라인 */}
      <View style={{ width: 20, alignItems: 'center' }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 22, backgroundColor: review ? c.orange : c.calLight }} />
        {!last ? <View style={{ flex: 1, width: 2, backgroundColor: c.tileStrong, marginTop: 2 }} /> : null}
      </View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${t.merchantName ?? '가맹점 미확인'}, ${amount}, ${sub}`}
        style={({ pressed }) => ({
          flex: 1,
          backgroundColor: review ? c.amber : c.tile,
          borderRadius: radius.md,
          padding: space.md,
          marginBottom: space.sm,
          marginLeft: space.xs,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 15, flex: 1, marginRight: space.sm }} numberOfLines={1}>
            {t.merchantName ?? '가맹점 미확인'}
          </Text>
          <Text style={[{ color: amountColor, fontWeight: '800', fontSize: 15 }, tabular]}>{amount}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
          <Icon name={review ? 'alert-circle-outline' : 'time-outline'} size={13} color={review ? c.amberText : c.textSecondary} />
          <Text style={{ color: review ? c.amberText : c.textSecondary, fontSize: 12, marginLeft: 4, flex: 1 }} numberOfLines={2}>
            {sub}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.surface, borderRadius: radius.md, padding: space.sm }} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={{ color: c.textSecondary, fontSize: 11 }}>{label}</Text>
      <Text style={[{ color: c.text, fontSize: 14, fontWeight: '700', marginTop: 2 }, tabular]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}
