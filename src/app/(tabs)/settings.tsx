import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DailyRoll } from 'dailyroll-native';

import { collectionLabel, isCollectionHealthy, parseWonInput, relativeTime, seoulDateTime, won } from '@/lib/format';
import { errorMessage, useNative } from '@/lib/useDailyRoll';
import { Body, Button, Icon, StatusPill, ToggleCard, type IconName } from '@/ui/components';
import { radius, space, tabular, useColors } from '@/ui/theme';

export default function SettingsScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const status = useNative(() => DailyRoll!.getStatus());
  const settings = useNative(() => DailyRoll!.getSettings());
  const [budget, setBudget] = useState('');
  const [rewardName, setRewardName] = useState('');
  const [rewardPrice, setRewardPrice] = useState('');
  const [syncedFrom, setSyncedFrom] = useState<typeof settings.data>(null);

  // 불러온 설정으로 입력창을 채운다(렌더 중 상태 조정 패턴)
  if (settings.data && settings.data !== syncedFrom) {
    setSyncedFrom(settings.data);
    setBudget(String(settings.data.monthlyBudget));
    setRewardName(settings.data.rewardName);
    setRewardPrice(String(settings.data.rewardUnitPrice));
  }

  const s = status.data;
  const st = settings.data;
  const typedBudget = parseWonInput(budget, true);
  const perDay = typedBudget != null && st ? Math.floor(typedBudget / st.daysInMonth) : null;

  const saveBudget = async () => {
    if (typedBudget == null) return Alert.alert('한 달 예산', '금액을 숫자로 입력해 주세요.');
    try {
      await DailyRoll!.setMonthlyBudget(typedBudget);
      settings.reload();
      Alert.alert('저장했어요', `한 달 ${won(typedBudget)}으로 오늘부터 적용돼요. 이미 지난 날짜의 예산은 그대로예요.`);
    } catch (e) {
      Alert.alert('한 달 예산', errorMessage(e));
    }
  };

  const saveReward = async () => {
    const p = parseWonInput(rewardPrice);
    if (p == null) return Alert.alert('보상', '가격을 숫자로 입력해 주세요.');
    try {
      await DailyRoll!.setReward(rewardName, p);
      settings.reload();
      Alert.alert('저장했어요', `${rewardName || '보상'} 1개 = ${won(p)}`);
    } catch (e) {
      Alert.alert('보상', errorMessage(e));
    }
  };

  const wipe = () =>
    Alert.alert('모든 기록 지우기', '지출 기록, 금고, 예산 설정이 모두 지워지고 되돌릴 수 없어요. 계속할까요?', [
      { text: '취소', style: 'cancel' },
      {
        text: '모두 지우기',
        style: 'destructive',
        onPress: async () => {
          await DailyRoll!.wipeAllData();
          router.replace('/onboarding');
        },
      },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.surface }} behavior="padding">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingTop: insets.top + space.md, paddingBottom: space.xxl }}
      >
        <Text accessibilityRole="header" style={{ color: c.text, fontSize: 24, fontWeight: '900', marginBottom: space.lg }}>
          설정
        </Text>

        <Panel title="한 달 예산" subtitle={perDay != null ? `하루 약 ${won(perDay)}씩 쌓여요` : '하루치로 나눠 매일 쌓여요'}>
          <AmountRow label="매달" value={budget} onChange={setBudget} onSave={saveBudget} />
          <Text style={{ color: c.textSecondary, fontSize: 12, marginTop: space.sm }}>
            쓰고 남은 금액은 이번 달 안에서 다음 날로 넘어가요. 매달 1일에 새로 시작해요.
          </Text>
        </Panel>

        <ToggleCard
          title="카드 결제 알림 읽기"
          subtitle={
            s
              ? `${collectionLabel(s.collectionState, s.reviewCount)} · 마지막 결제 알림 ${
                  s.lastPaymentDetectedAt ? `${seoulDateTime(s.lastPaymentDetectedAt)} (${relativeTime(s.lastPaymentDetectedAt)})` : '없음'
                }`
              : '불러오는 중…'
          }
          value={s?.permissionGranted ?? false}
          onChange={() => DailyRoll!.openNotificationListenerSettings()}
        />
        {s && !isCollectionHealthy(s.collectionState) && s.collectionState !== 'NOT_SET_UP' ? (
          <View style={{ marginBottom: space.sm, paddingHorizontal: space.xs }}>
            <StatusPill
              tone="over"
              text={
                s.collectionState === 'DISCONNECTED'
                  ? '알림 읽기가 멈췄어요. 휴대폰을 다시 시작하거나 위 스위치를 껐다 켜 주세요. 계속 멈추면 이 앱의 배터리 사용을 ‘제한 없음’으로 바꿔 보세요.'
                  : '알림 읽기가 꺼져 있어 카드 결제가 자동으로 기록되지 않아요.'
              }
            />
          </View>
        ) : null}
        {s?.collectionState === 'NO_RECENT_DETECTION' ? (
          <Body secondary style={{ fontSize: 12, marginBottom: space.sm, paddingHorizontal: space.xs }}>
            한동안 결제 알림이 없었어요. 결제를 했는데 기록되지 않았다면 카카오뱅크 앱 알림과 문자 알림이 켜져 있는지 확인해 주세요.
          </Body>
        ) : null}

        <ToggleCard
          title="위젯 금액 숨기기"
          subtitle="홈 화면에 금액 대신 '열어서 확인'을 보여줘요"
          value={st?.hideWidgetAmounts ?? false}
          onChange={async (v) => {
            await DailyRoll!.setHideWidgetAmounts(v);
            settings.reload();
          }}
        />

        <Panel title="보상으로 바꿔 보기" subtitle="남은 예산이 커피 몇 잔인지 보여줘요">
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <TextInput
              value={rewardName}
              onChangeText={setRewardName}
              maxLength={20}
              accessibilityLabel="보상 이름"
              placeholder="이름"
              placeholderTextColor={c.textSecondary}
              style={{ flex: 1, backgroundColor: c.surface, borderRadius: radius.sm, paddingHorizontal: space.md, minHeight: 46, color: c.text, fontSize: 15 }}
            />
            <View style={{ flex: 1.3 }}>
              <AmountRow label="" value={rewardPrice} onChange={setRewardPrice} onSave={saveReward} compact />
            </View>
          </View>
        </Panel>

        <Panel title="더 보기">
          <LinkRow icon="lock-closed-outline" title="금고" onPress={() => router.push('/vault')} />
          <LinkRow icon="pricetags-outline" title="예산에서 뺄 고정지출" onPress={() => router.push('/exclusions')} />
        </Panel>

        <Panel title="내 정보는 이렇게 다뤄요" icon="shield-checkmark-outline">
          <Body secondary style={{ fontSize: 13 }}>
            카카오뱅크 앱·문자 앱·카카오톡 알림만 확인하고, 그중 카카오뱅크 카드 결제만 기록해요. 다른 내용은 저장하지 않고 버려요. 기록은 이 휴대폰에만
            남고 어디에도 보내지 않아요. 회원가입과 광고도 없어요.
          </Body>
        </Panel>

        <Button title="모든 기록 지우기" kind="danger" icon="trash-outline" onPress={wipe} />
        <Body secondary style={{ fontSize: 11, textAlign: 'center', marginTop: space.lg }}>DailyRoll {Constants.expoConfig?.version ?? ''}</Body>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Panel({ title, subtitle, icon, children }: { title: string; subtitle?: string; icon?: IconName; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c.tile, borderRadius: radius.md, padding: space.lg, marginBottom: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '800' }}>{title}</Text>
        {icon ? <Icon name={icon} size={20} color={c.textSecondary} /> : null}
      </View>
      {subtitle ? <Text style={{ color: c.textSecondary, fontSize: 12, marginTop: 2 }}>{subtitle}</Text> : null}
      <View style={{ marginTop: space.md }}>{children}</View>
    </View>
  );
}

function AmountRow({ label, value, onChange, onSave, compact }: { label: string; value: string; onChange: (v: string) => void; onSave: () => void; compact?: boolean }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.sm, paddingLeft: space.md, minHeight: 46 }}>
      {label ? <Text style={{ color: c.textSecondary, fontSize: 14, marginRight: space.sm }}>{label}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType="number-pad"
        accessibilityLabel={label ? `${label} 금액` : '금액'}
        style={[{ flex: 1, color: c.text, fontSize: 16, fontWeight: '700', textAlign: 'right' }, tabular]}
      />
      <Text style={{ color: c.text, fontSize: 15, marginLeft: 2 }}>원</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="저장"
        onPress={onSave}
        style={({ pressed }) => ({
          marginLeft: space.sm,
          backgroundColor: c.primary,
          borderRadius: radius.pill,
          paddingHorizontal: compact ? 10 : 14,
          minHeight: 36,
          justifyContent: 'center',
          marginRight: 5,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text style={{ color: c.onPrimary, fontWeight: '700', fontSize: 13 }}>저장</Text>
      </Pressable>
    </View>
  );
}

function LinkRow({ icon, title, onPress }: { icon: IconName; title: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 48, opacity: pressed ? 0.6 : 1 })}>
      <Icon name={icon} size={19} color={c.primary} />
      <Text style={{ color: c.text, fontSize: 15, fontWeight: '600', flex: 1, marginLeft: space.md }}>{title}</Text>
      <Icon name="chevron-forward" size={18} color={c.textSecondary} />
    </Pressable>
  );
}
