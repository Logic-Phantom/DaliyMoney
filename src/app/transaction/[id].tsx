import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';

import { DailyRoll, type TransactionEdit, type TransactionType } from 'dailyroll-native';

import { REASON_LABEL, TYPE_LABEL, inclusionLabel, parseWonInput, seoulDateTime, sourceLabel, transactionAmountText } from '@/lib/format';
import { errorMessage, useNative } from '@/lib/useDailyRoll';
import { Amount, Badge, Body, Button, Divider, Field, Icon, KeyValue } from '@/ui/components';
import { radius, space, useColors } from '@/ui/theme';

const TYPES: TransactionType[] = ['APPROVED', 'CANCELED', 'REFUND'];
const CONFIDENCE = { HIGH: '높음', MEDIUM: '보통', LOW: '낮음' } as const;

/** 거래 상세 & 확인: 인식 결과 확인, 값 수정, 예산 포함/제외, 무시 */
export default function TransactionDetail() {
  const c = useColors();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const txId = Number(id);
  const { data: t, reload } = useNative(() => DailyRoll!.getTransaction(txId), [txId]);
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [type, setType] = useState<TransactionType>('APPROVED');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [syncedFrom, setSyncedFrom] = useState<typeof t>(null);

  // 불러온 거래로 입력창을 채운다(렌더 중 상태 조정 패턴)
  if (t && t !== syncedFrom) {
    setSyncedFrom(t);
    setAmount(t.amount == null ? '' : String(t.amount));
    setMerchant(t.merchantName ?? '');
    setType(t.type === 'UNKNOWN' ? 'APPROVED' : t.type);
  }

  if (!t) {
    return (
      <View style={{ padding: space.lg }}>
        <Body secondary>불러오는 중…</Body>
      </View>
    );
  }

  const pending = t.reviewStatus === 'NEEDS_REVIEW' || t.reviewStatus === 'DUPLICATE_CANDIDATE';
  const parsedAmount = parseWonInput(amount);
  const excluded = t.budgetInclusion === 'AUTO_EXCLUDED' || t.budgetInclusion === 'USER_EXCLUDED';
  const showEditor = pending || editing;

  const edit = (): TransactionEdit => {
    const e: TransactionEdit = {};
    if (parsedAmount != null && parsedAmount !== t.amount) e.amount = parsedAmount;
    if (merchant.trim() !== (t.merchantName ?? '')) e.merchantName = merchant.trim();
    if (type !== t.type) e.type = type;
    return e;
  };

  const act = async (fn: () => Promise<void>, back = true) => {
    setBusy(true);
    try {
      await fn();
      if (back) router.back();
      else {
        setEditing(false);
        reload();
      }
    } catch (e) {
      Alert.alert('처리하지 못했어요', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: c.surface }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', marginTop: space.sm }}>
        <Badge text={pending ? (t.reviewStatus === 'DUPLICATE_CANDIDATE' ? '중복 의심' : '확인 필요') : TYPE_LABEL[t.type]} tone={pending ? 'amber' : 'primary'} />
        <Text style={{ color: c.textSecondary, fontSize: 14, marginTop: space.md }} numberOfLines={1}>
          {t.merchantName ?? '가맹점 미확인'}
        </Text>
        <Amount size={30} style={{ marginTop: space.xs }}>
          {transactionAmountText(t)}
        </Amount>
      </View>

      <Divider />
      <View style={{ marginVertical: space.sm }}>
        <KeyValue k="유형" v={TYPE_LABEL[t.type] + (t.partialCancel ? ' (부분)' : '')} vColor={c.primary} />
        <KeyValue k="가맹점" v={t.merchantName ?? '미확인'} />
        <KeyValue k="결제 시각" v={seoulDateTime(t.occurredAt)} />
        <KeyValue k="출처" v={sourceLabel(t.sourcePackage) + (t.isSimulated ? ' (가상)' : '')} />
        {t.mergedSources.length > 0 ? <KeyValue k="합친 알림" v={t.mergedSources.map(sourceLabel).join(', ')} /> : null}
        <KeyValue k="인식 신뢰도" v={CONFIDENCE[t.confidence]} />
        <KeyValue k="예산" v={t.reviewStatus === 'IGNORED' ? '무시됨' : pending ? '아직 반영 안 됨' : inclusionLabel(t.budgetInclusion)} />
      </View>
      <Divider />

      {pending ? (
        <View style={{ backgroundColor: c.primarySoft, borderRadius: radius.md, padding: space.md, marginVertical: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Icon name="checkmark-circle" size={18} color={c.primary} />
            <Text style={{ color: c.text, fontWeight: '800', fontSize: 15, marginLeft: 6 }}>가맹점·금액 확인</Text>
          </View>
          {t.reviewReasons.map((r) => (
            <Text key={r} style={{ color: c.textSecondary, fontSize: 13, marginTop: 4 }}>
              · {REASON_LABEL[r]}
            </Text>
          ))}
          <Text style={{ color: c.textSecondary, fontSize: 13, marginTop: 4 }}>확인하기 전까지 예산에 반영하지 않아요.</Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setEditing((v) => !v)}
          style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}
        >
          <Icon name="checkmark-circle" size={20} color={c.primary} />
          <Text style={{ color: c.text, fontSize: 15, fontWeight: '700', flex: 1, marginLeft: 8 }}>가맹점·금액 수정</Text>
          <Icon name={editing ? 'chevron-up' : 'chevron-forward'} size={18} color={c.textSecondary} />
        </Pressable>
      )}

      {showEditor ? (
        <View style={{ marginTop: space.sm }}>
          <Field label="금액(원)" keyboardType="number-pad" value={amount} onChangeText={setAmount} error={amount && parsedAmount == null ? '1원 이상 정수' : null} />
          <Field label="가맹점" value={merchant} onChangeText={setMerchant} maxLength={40} placeholder="가맹점 미확인" />
          <Text style={{ color: c.textSecondary, fontSize: 13, marginBottom: space.xs }}>거래 유형</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, marginBottom: space.sm }}>
            {TYPES.map((k) => (
              <Pressable
                key={k}
                accessibilityRole="radio"
                accessibilityState={{ selected: type === k }}
                onPress={() => setType(k)}
                style={{
                  flex: 1,
                  minHeight: 44,
                  borderRadius: radius.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: type === k ? c.primary : c.tile,
                }}
              >
                <Text style={{ color: type === k ? c.onPrimary : c.text, fontWeight: '700' }}>{TYPE_LABEL[k]}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {pending ? (
        <>
          <Button title="확인하고 예산에 반영" onPress={() => act(() => DailyRoll!.confirmTransaction(t.id, edit(), null))} disabled={parsedAmount == null} loading={busy} />
          <Button
            title={t.reviewStatus === 'DUPLICATE_CANDIDATE' ? '중복이에요(반영 안 함)' : '결제가 아니에요(무시)'}
            kind="secondary"
            onPress={() => act(() => DailyRoll!.ignoreTransaction(t.id))}
            loading={busy}
          />
        </>
      ) : (
        <>
          {editing ? (
            <Button title="수정 저장" onPress={() => act(() => DailyRoll!.updateTransaction(t.id, edit()), false)} loading={busy} disabled={parsedAmount == null} />
          ) : null}
          {t.type === 'APPROVED' && t.reviewStatus === 'CONFIRMED' ? (
            <Button
              title={excluded ? '예산에 포함하기' : '예산에서 제외하기(고정지출 등)'}
              kind="secondary"
              onPress={() => act(() => DailyRoll!.setInclusion(t.id, excluded), false)}
              loading={busy}
            />
          ) : null}
          {t.reviewStatus !== 'IGNORED' ? (
            <Button title="이 거래 무시하기" kind="ghost" onPress={() => act(() => DailyRoll!.ignoreTransaction(t.id))} loading={busy} />
          ) : (
            <Button title="다시 확인하고 반영" kind="secondary" onPress={() => act(() => DailyRoll!.confirmTransaction(t.id, edit(), null))} loading={busy} />
          )}
        </>
      )}
      <Body secondary style={{ fontSize: 12, marginTop: space.md, textAlign: 'center' }}>
        거래는 지우지 않고 &apos;무시&apos; 상태로 남겨 기록을 보존해요. 알림 원문은 저장하지 않아요.
      </Body>
    </ScrollView>
  );
}
