import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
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
  const [allowance, setAllowance] = useState('');
  const [rewardName, setRewardName] = useState('');
  const [rewardPrice, setRewardPrice] = useState('');
  const [syncedFrom, setSyncedFrom] = useState<typeof settings.data>(null);

  // 불러온 설정으로 입력창을 채운다(렌더 중 상태 조정 패턴)
  if (settings.data && settings.data !== syncedFrom) {
    setSyncedFrom(settings.data);
    setAllowance(String(settings.data.dailyAllowance));
    setRewardName(settings.data.rewardName);
    setRewardPrice(String(settings.data.rewardUnitPrice));
  }

  const s = status.data;
  const st = settings.data;

  const saveAllowance = async () => {
    const v = parseWonInput(allowance, true);
    if (v == null) return Alert.alert('하루 예산', '원 단위 숫자로 입력해 주세요.');
    try {
      await DailyRoll!.setDailyAllowance(v);
      settings.reload();
      Alert.alert('저장했어요', `오늘부터 하루 ${won(v)}이 적용돼요. 지난 날짜의 누적 예산은 바뀌지 않아요.`);
    } catch (e) {
      Alert.alert('하루 예산', errorMessage(e));
    }
  };

  const saveReward = async () => {
    const p = parseWonInput(rewardPrice);
    if (p == null) return Alert.alert('보상 단가', '0보다 큰 원 단위 숫자로 입력해 주세요.');
    try {
      await DailyRoll!.setReward(rewardName, p);
      settings.reload();
      Alert.alert('저장했어요', `${rewardName || '보상'} 1개 = ${won(p)}`);
    } catch (e) {
      Alert.alert('보상', errorMessage(e));
    }
  };

  const wipe = () =>
    Alert.alert('모든 데이터 삭제', '거래 기록·금고·예산 이력·설정이 모두 지워지고 되돌릴 수 없어요. 계속할까요?', [
      { text: '취소', style: 'cancel' },
      {
        text: '모두 삭제',
        style: 'destructive',
        onPress: async () => {
          await DailyRoll!.wipeAllData();
          router.replace('/onboarding');
        },
      },
    ]);

  return (
    <ScrollView style={{ backgroundColor: c.surface }} contentContainerStyle={{ padding: space.lg, paddingTop: insets.top + space.md, paddingBottom: space.xxl }}>
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 24, fontWeight: '900', marginBottom: space.lg }}>
        설정
      </Text>

      {/* 하루 예산 */}
      <Panel title="하루 예산 설정" subtitle={`(현재 ${won(st?.dailyAllowance ?? 12000)} · 바꾸면 오늘부터 적용)`}>
        <AmountRow label="하루" value={allowance} onChange={setAllowance} onSave={saveAllowance} />
      </Panel>

      {/* 알림 권한·수집 상태 */}
      <ToggleCard
        title="알림 권한"
        subtitle={
          s
            ? `${collectionLabel(s.collectionState, s.reviewCount)} · 마지막 감지 ${s.lastPaymentDetectedAt ? `${seoulDateTime(s.lastPaymentDetectedAt)} (${relativeTime(s.lastPaymentDetectedAt)})` : '기록 없음'}`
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
                ? '권한은 있지만 연결이 끊겼어요. 휴대폰 재시작 또는 알림 접근을 껐다 켜 보세요. 계속 끊기면 배터리 사용을 ‘제한 없음’으로 바꿔 보세요.'
                : '알림 접근 권한이 꺼져 있어 결제가 자동 기록되지 않아요.'
            }
          />
        </View>
      ) : null}
      {s?.collectionState === 'NO_RECENT_DETECTION' ? (
        <Body secondary style={{ fontSize: 12, marginBottom: space.sm, paddingHorizontal: space.xs }}>
          한동안 감지 기록이 없어요. 결제가 없었던 것인지 알림이 오지 않은 것인지는 앱이 알 수 없어요. 다음 결제 후 기록되는지 확인해 주세요.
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

      {/* 보상 환산 */}
      <Panel title="보상 환산" subtitle="남은 예산을 좋아하는 것으로 바꿔 보여줘요">
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <TextInput
            value={rewardName}
            onChangeText={setRewardName}
            maxLength={20}
            accessibilityLabel="보상 아이템 이름"
            placeholder="이름"
            placeholderTextColor={c.textSecondary}
            style={{ flex: 1, backgroundColor: c.surface, borderRadius: radius.sm, paddingHorizontal: space.md, minHeight: 46, color: c.text, fontSize: 15 }}
          />
          <View style={{ flex: 1 }}>
            <AmountRow label="" value={rewardPrice} onChange={setRewardPrice} onSave={saveReward} compact />
          </View>
        </View>
      </Panel>

      <Panel title="더 보기">
        <LinkRow icon="pricetags-outline" title="고정지출 제외 키워드" onPress={() => router.push('/exclusions')} />
        <LinkRow icon="code-slash-outline" title="알림 파싱 테스트" onPress={() => router.push('/tools/parser')} />
        <LinkRow icon="lock-closed-outline" title="금고 잠금/해제" onPress={() => router.push('/vault')} />
      </Panel>

      {/* 개인정보 안내 */}
      <Panel title="개인정보 처리 안내" icon="information-circle-outline">
        <Body secondary style={{ fontSize: 12 }}>
          거래 정보는 이 기기 안에만 저장돼요. 서버 전송·회원가입·광고·분석 SDK가 없고, 배포용 빌드에는 인터넷 권한이 없어요. 클라우드 백업·기기 이전에서도
          제외돼요. 알림 원문은 저장하지 않아요. 저장소는 기기 기본 보호(앱 전용 영역)를 사용하며 별도 DB 암호화는 적용하지 않았어요.
        </Body>
      </Panel>

      <Panel title="정기구독 알림">
        <Body secondary style={{ fontSize: 12 }}>결제일 3일 전 알림은 다음 버전에서 제공해요. 예정 금액은 실제 결제와 합산하지 않아요.</Body>
      </Panel>

      <ToggleCard
        title="개발자 모드"
        subtitle="가상 결제 시뮬레이터를 켜요. 가상 거래는 '가상'으로 표시돼요"
        value={st?.developerMode ?? false}
        onChange={async (v) => {
          await DailyRoll!.setDeveloperMode(v);
          settings.reload();
          status.reload();
        }}
      />

      <Button title="모든 거래 및 설정 데이터 삭제" kind="danger" icon="trash-outline" onPress={wipe} />
      <Body secondary style={{ fontSize: 11, textAlign: 'center', marginTop: space.lg }}>
        DailyRoll {Constants.expoConfig?.version ?? ''} · Android SDK {s?.sdkInt ?? '-'}
        {s?.trackingStart ? ` · 수집 시작 ${s.trackingStart}` : ''}
        {'\n'}특정 갤럭시 모델에서의 동작이 모든 Android 기기에서 같다고 보장하지 않아요.
      </Body>
    </ScrollView>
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
        style={({ pressed }) => ({ marginLeft: space.sm, backgroundColor: c.primary, borderRadius: radius.pill, paddingHorizontal: compact ? 10 : 14, minHeight: 36, justifyContent: 'center', marginRight: 5, opacity: pressed ? 0.8 : 1 })}
      >
        <Text style={{ color: c.onPrimary, fontWeight: '700', fontSize: 13 }}>저장</Text>
      </Pressable>
    </View>
  );
}

function LinkRow({ icon, title, onPress }: { icon: IconName; title: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
      <Icon name={icon} size={19} color={c.primary} />
      <Text style={{ color: c.text, fontSize: 15, fontWeight: '600', flex: 1, marginLeft: space.md }}>{title}</Text>
      <Icon name="chevron-forward" size={18} color={c.textSecondary} />
    </Pressable>
  );
}
