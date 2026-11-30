import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';

import { DailyRoll } from 'dailyroll-native';

import { requestKey, signedWon, won } from '@/lib/format';
import { errorMessage, useNative } from '@/lib/useDailyRoll';
import { Body, Icon, Slider, Tile } from '@/ui/components';
import { radius, space, tabular, useColors } from '@/ui/theme';

/**
 * 금고 잠금/해제: 사용 가능 예산 ↔ 앱 안의 가상 저축 기록 사이의 내부 이동(소비 아님).
 * 실제 은행 계좌로 돈이 이동하지 않는다. 해제는 기존 기록을 지우지 않고 반대 이벤트로 남긴다.
 */
export default function Vault() {
  const c = useColors();
  const router = useRouter();
  const { data } = useNative(() => DailyRoll!.getDashboard());
  const [lockAmount, setLockAmount] = useState(0);
  const [unlockAmount, setUnlockAmount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [depositKey] = useState(requestKey);
  const [withdrawKey] = useState(requestKey);

  const s = data?.snapshot;
  const available = Math.max(0, s?.available ?? 0);
  const balance = s?.vaultBalance ?? 0;
  const after = (s?.available ?? 0) - lockAmount + unlockAmount;

  const run = async (kind: 'deposit' | 'withdraw') => {
    const amount = kind === 'deposit' ? lockAmount : unlockAmount;
    if (amount <= 0) return;
    setBusy(true);
    try {
      if (kind === 'deposit') await DailyRoll!.vaultDeposit(amount, depositKey);
      else await DailyRoll!.vaultWithdraw(amount, withdrawKey);
      router.back();
    } catch (e) {
      Alert.alert('금고', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: c.surface }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}>
      <SliderBlock label="잠금 금액" value={lockAmount} max={available} onChange={(v) => { setLockAmount(v); setUnlockAmount(0); }} />
      <SliderBlock label="금고 잔액에서 꺼낼 금액" value={unlockAmount} max={balance} onChange={(v) => { setUnlockAmount(v); setLockAmount(0); }} />

      <Text style={{ color: c.text, fontSize: 14, fontWeight: '700', marginTop: space.md, marginBottom: space.sm }}>사용 가능 금액 변화</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <AmountBox text={signedWon(s?.available ?? 0)} />
        <Icon name="arrow-forward" size={18} color={c.textSecondary} />
        <AmountBox text={signedWon(after)} strong />
      </View>

      <Tile style={{ marginTop: space.xl, padding: space.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }}>금고</Text>
          <Icon name="lock-closed" size={20} color={c.textSecondary} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.sm, padding: space.md, marginTop: space.md }}>
          <Text style={{ color: c.textSecondary, fontSize: 13 }}>금고 잔액</Text>
          <Text style={[{ color: c.primary, fontSize: 16, fontWeight: '800' }, tabular]}>{won(balance)}</Text>
        </View>
        <Text style={{ color: c.textSecondary, fontSize: 12, marginTop: space.sm }}>
          이번 달 잠금 {won(s?.monthVaultDeposit ?? 0)} · 해제 {won(s?.monthVaultWithdrawal ?? 0)}
        </Text>
      </Tile>

      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
        <ActionTile title="금고에 잠그기" sub={lockAmount > 0 ? won(lockAmount) : '금액을 정해 주세요'} icon="lock-closed-outline" disabled={busy || lockAmount <= 0} onPress={() => run('deposit')} />
        <ActionTile title="잠금 해제" sub={unlockAmount > 0 ? won(unlockAmount) : '금액을 정해 주세요'} icon="lock-open-outline" disabled={busy || unlockAmount <= 0} onPress={() => run('withdraw')} />
      </View>

      <Body secondary style={{ fontSize: 12, marginTop: space.lg }}>
        금고는 앱 안에서만 관리하는 가상 저축 기록이에요. 실제 은행 계좌로 돈이 옮겨지지 않아요. 잠근 금액은 지금 쓸 수 있는 금액에서 빠지고, 해제하면
        돌아와요. 소비 통계에는 포함되지 않아요.
      </Body>
    </ScrollView>
  );
}

function SliderBlock({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  const c = useColors();
  return (
    <View style={{ marginBottom: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{label}</Text>
        <Text style={[{ color: c.primary, fontSize: 14, fontWeight: '800' }, tabular]}>{won(value)}</Text>
      </View>
      <Slider value={value} max={max} step={1000} onChange={onChange} label={label} />
      <Text style={[{ color: c.textSecondary, fontSize: 11, textAlign: 'right' }, tabular]}>최대 {won(max)}</Text>
    </View>
  );
}

function AmountBox({ text, strong }: { text: string; strong?: boolean }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, borderWidth: 1, borderColor: c.border, borderRadius: radius.sm, paddingVertical: space.md, alignItems: 'center', backgroundColor: c.surface }}>
      <Text style={[{ color: c.text, fontSize: 16, fontWeight: strong ? '800' : '600' }, tabular]} numberOfLines={1} adjustsFontSizeToFit>
        {text}
      </Text>
    </View>
  );
}

function ActionTile({ title, sub, icon, onPress, disabled }: { title: string; sub: string; icon: 'lock-closed-outline' | 'lock-open-outline'; onPress: () => void; disabled: boolean }) {
  const c = useColors();
  return (
    <Tile onPress={disabled ? undefined : onPress} label={`${title} ${sub}`} style={{ flex: 1, minHeight: 120, padding: space.lg, opacity: disabled ? 0.55 : 1 }}>
      <Text style={{ color: c.text, fontSize: 16, fontWeight: '800' }}>{title}</Text>
      <Text style={[{ color: c.textSecondary, fontSize: 12, marginTop: 2 }, tabular]}>{sub}</Text>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', marginTop: space.md }}>
        <Icon name={icon} size={28} color={disabled ? c.textSecondary : c.primary} />
      </View>
    </Tile>
  );
}
