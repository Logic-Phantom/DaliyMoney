import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { DailyRoll, type ParseTestResult, type SimulationKind } from 'dailyroll-native';

import { REASON_LABEL, TYPE_LABEL, collectionLabel, parseWonInput, relativeTime, seoulDateTime, won } from '@/lib/format';
import { errorMessage, useNative } from '@/lib/useDailyRoll';
import { Body, Button, Field, SectionTitle } from '@/ui/components';
import { radius, space, useColors } from '@/ui/theme';

const SOURCES = [
  { pkg: 'com.kakaobank.channel', label: '카카오뱅크' },
  { pkg: 'com.kakao.talk', label: '카카오톡' },
  { pkg: 'com.samsung.android.spay', label: '삼성월렛' },
];

const SIMS: { kind: SimulationKind; label: string }[] = [
  { kind: 'APPROVE', label: '승인' },
  { kind: 'CANCEL_FULL', label: '전체 취소' },
  { kind: 'CANCEL_PARTIAL', label: '부분 취소' },
  { kind: 'SAME_AMOUNT_TWICE', label: '같은 금액 연속 결제' },
  { kind: 'FIXED_COST', label: '고정지출(넷플릭스)' },
];

const MONO = { fontFamily: 'monospace' } as const;

/**
 * 알림 파싱 테스트 + 개발자용 시뮬레이터.
 * - 파싱 테스트: 붙여 넣은 알림 문구를 파서로 해석만 하고 저장하지 않는다.
 * - 시뮬레이터(개발자 모드): 실제 알림 경로와 분리된 가상 거래. 데이터에 '가상'으로 구분된다.
 */
export default function ParserTool() {
  const c = useColors();
  const status = useNative(() => DailyRoll!.getStatus());
  const [pkg, setPkg] = useState(SOURCES[0].pkg);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('[카카오뱅크] 체크카드 승인 / 홍*동님 / 8,500원 / 스타벅스 강남점 / 11/27 12:30');
  const [result, setResult] = useState<ParseTestResult | null>(null);
  const [simAmount, setSimAmount] = useState('4500');
  const [simMerchant, setSimMerchant] = useState('메가커피');

  const parse = async () => {
    try {
      setResult(await DailyRoll!.testParse(pkg, title || null, text));
    } catch (e) {
      Alert.alert('파싱 테스트', errorMessage(e));
    }
  };

  const simulate = async (kind: SimulationKind) => {
    const amount = parseWonInput(simAmount);
    if (amount == null) return Alert.alert('시뮬레이터', '금액을 확인해 주세요');
    try {
      const outcomes = await DailyRoll!.simulate(kind, amount, simMerchant || '테스트 가맹점');
      Alert.alert('가상 거래 추가', outcomes.join(', '));
    } catch (e) {
      Alert.alert('시뮬레이터', errorMessage(e));
    }
  };

  const s = status.data;
  const lines = result
    ? [
        `-- result ---- ${{ PAYMENT: '결제', IGNORED: '무시(결제 아님)', NEEDS_REVIEW: '확인 필요' }[result.result]}`,
        `amount        ${result.amount == null ? '-' : won(result.amount)}`,
        `type          ${result.transactionType ? TYPE_LABEL[result.transactionType] : '-'}${result.partialCancel ? ' (부분)' : ''}`,
        `merchant      ${result.merchantName ?? '-'}`,
        `occurredAt    ${result.occurredAt ? seoulDateTime(result.occurredAt) : '-'}`,
        `confidence    ${result.confidence}`,
        `autoApply     ${result.autoApplicable ? 'yes' : 'no'}`,
        ...result.reasons.map((r) => `-- reason ---- ${REASON_LABEL[r]}`),
      ]
    : ['-- 파싱 결과가 여기에 표시돼요 --', '입력한 문구는 저장하지 않아요.'];

  return (
    <ScrollView style={{ backgroundColor: c.surface }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: c.textSecondary, fontSize: 13 }}>Developer parser simulator</Text>
      {s ? (
        <Text style={{ color: c.text, fontSize: 13, marginTop: 4 }}>
          수집 상태: {collectionLabel(s.collectionState, s.reviewCount)} · 마지막 감지 {relativeTime(s.lastPaymentDetectedAt)}
        </Text>
      ) : null}

      <View style={{ backgroundColor: c.tile, borderRadius: radius.md, padding: space.md, marginTop: space.md }} accessible accessibilityLabel={lines.join('. ')}>
        {lines.map((l, i) => (
          <Text key={i} style={[MONO, { color: c.text, fontSize: 12, lineHeight: 19 }]}>
            {l}
          </Text>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg, marginBottom: space.md }}>
        {SOURCES.map((src) => (
          <Pressable
            key={src.pkg}
            accessibilityRole="radio"
            accessibilityState={{ selected: pkg === src.pkg }}
            onPress={() => setPkg(src.pkg)}
            style={{ flex: 1, minHeight: 40, borderRadius: radius.pill, backgroundColor: pkg === src.pkg ? c.primary : c.tile, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: pkg === src.pkg ? c.onPrimary : c.text, fontWeight: '700', fontSize: 13 }}>{src.label}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="알림 제목(선택)" value={title} onChangeText={setTitle} />
      <Text style={{ color: c.textSecondary, fontSize: 13, marginBottom: space.xs }}>알림 본문 (이름·카드번호는 지우고 넣어 주세요)</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        accessibilityLabel="알림 본문"
        placeholderTextColor={c.textSecondary}
        style={{ minHeight: 100, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: space.md, color: c.text, fontSize: 14, textAlignVertical: 'top' }}
      />
      <Button title="파싱 결과 확인" onPress={parse} />

      <SectionTitle>시뮬레이터</SectionTitle>
      {s?.developerMode ? (
        <>
          <Field label="금액(원)" keyboardType="number-pad" value={simAmount} onChangeText={setSimAmount} />
          <Field label="가맹점" value={simMerchant} onChangeText={setSimMerchant} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {SIMS.map((sim) => (
              <Pressable
                key={sim.kind}
                accessibilityRole="button"
                onPress={() => simulate(sim.kind)}
                style={({ pressed }) => ({ paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: c.tile, opacity: pressed ? 0.7 : 1 })}
              >
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>{sim.label}</Text>
              </Pressable>
            ))}
          </View>
          <Body secondary style={{ fontSize: 12, marginTop: space.sm }}>
            전체 취소는 같은 가맹점·같은 금액의 가상 승인과 연결돼요. 가상 거래는 실제 거래와 구분해 저장돼요.
          </Body>
        </>
      ) : (
        <Body secondary style={{ fontSize: 13 }}>설정 &gt; 개발자 모드를 켜면 가상 결제를 넣어 볼 수 있어요.</Body>
      )}
    </ScrollView>
  );
}
