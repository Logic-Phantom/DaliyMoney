import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { DailyRoll } from 'dailyroll-native';

import { requestKey, won } from '@/lib/format';
import { errorMessage } from '@/lib/useDailyRoll';
import { Amount, Body, Button, Icon } from '@/ui/components';
import { radius, space, useColors } from '@/ui/theme';

const MAX = 50_000_000;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'] as const;

/** 수동 지출 입력(위젯 + 버튼의 목적지). 숫자 키패드로 원 단위 정수만 입력한다. */
export default function NewExpense() {
  const c = useColors();
  const router = useRouter();
  const [digits, setDigits] = useState('');
  const [merchant, setMerchant] = useState('');
  const [busy, setBusy] = useState(false);
  const [key] = useState(requestKey); // 같은 화면에서 두 번 눌러도 한 번만 저장
  const value = digits ? Number(digits) : 0;

  const press = (k: (typeof KEYS)[number]) => {
    if (k === 'back') return setDigits((d) => d.slice(0, -1));
    setDigits((d) => {
      const next = (d + k).replace(/^0+/, '');
      return Number(next || '0') > MAX ? d : next;
    });
  };

  const save = async () => {
    if (value <= 0) return;
    setBusy(true);
    try {
      await DailyRoll!.addManualExpense(value, merchant.trim() || null, Date.now(), key);
      router.back();
    } catch (e) {
      Alert.alert('저장하지 못했어요', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.surface, padding: space.lg }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={`지출 금액 ${won(value)}`}>
        <Amount size={44} color={value > 0 ? c.text : c.textSecondary}>
          {value > 0 ? `− ${won(value)}` : '0원'}
        </Amount>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.tile, borderRadius: radius.sm, paddingHorizontal: space.md, marginBottom: space.md }}>
        <TextInput
          value={merchant}
          onChangeText={setMerchant}
          placeholder="사용처(선택) 예: 편의점"
          placeholderTextColor={c.textSecondary}
          maxLength={40}
          accessibilityLabel="사용처"
          showSoftInputOnFocus
          style={{ flex: 1, minHeight: 48, color: c.text, fontSize: 16 }}
        />
        {merchant ? (
          <Pressable accessibilityRole="button" accessibilityLabel="사용처 지우기" onPress={() => setMerchant('')} hitSlop={8}>
            <Icon name="backspace" size={22} color={c.text} />
          </Pressable>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm }}>
        {KEYS.map((k) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={k === 'back' ? '한 자리 지우기' : k}
            onPress={() => press(k)}
            onLongPress={k === 'back' ? () => setDigits('') : undefined}
            style={({ pressed }) => ({
              width: '31.5%',
              height: 56,
              borderRadius: radius.pill,
              backgroundColor: k === 'back' ? c.calLight : c.keypad,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            {k === 'back' ? (
              <Icon name="backspace-outline" size={24} color={c.text} />
            ) : (
              <Text style={{ color: c.text, fontSize: 24, fontWeight: '700' }}>{k}</Text>
            )}
          </Pressable>
        ))}
      </View>

      <Body secondary style={{ fontSize: 12, textAlign: 'center', marginTop: space.md }}>
        알림이 오지 않는 지출(현금 등)만 입력해 주세요. 카드 알림으로도 기록되면 두 번 빠질 수 있어요.
      </Body>
      <Button title="지출 기록" icon="add" onPress={save} disabled={value <= 0} loading={busy} />
    </View>
  );
}
