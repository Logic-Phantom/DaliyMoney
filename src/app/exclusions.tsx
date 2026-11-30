import { useRef, useState, type ComponentRef } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DailyRoll } from 'dailyroll-native';

import { errorMessage, useNative } from '@/lib/useDailyRoll';
import { Body, Button, IconButton, Page, ToggleCard } from '@/ui/components';
import { radius, space, useColors } from '@/ui/theme';

/**
 * 제외 키워드 관리(고정지출).
 * 규칙을 바꿔도 과거 거래는 자동으로 바뀌지 않는다. 소급 적용은 미리보기 후 사용자가 직접 실행한다.
 * 거래 화면에서 직접 지정한 포함/제외는 키워드보다 우선한다.
 */
export default function Exclusions() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const rules = useNative(() => DailyRoll!.listExclusionRules());
  const [keyword, setKeyword] = useState('');
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const add = async () => {
    if (!keyword.trim()) return inputRef.current?.focus();
    try {
      await DailyRoll!.addExclusionRule(keyword);
      setKeyword('');
      rules.reload();
    } catch (e) {
      Alert.alert('키워드', errorMessage(e));
    }
  };

  const remove = (id: number, word: string) =>
    Alert.alert('키워드 삭제', `'${word}' 를 삭제할까요?`, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => DailyRoll!.deleteExclusionRule(id).then(rules.reload) },
    ]);

  const reapply = async () => {
    const preview = await DailyRoll!.previewExclusionReapply();
    if (preview.length === 0) return Alert.alert('소급 적용', '바뀌는 과거 거래가 없어요.');
    const lines = preview
      .slice(0, 8)
      .map((p) => `· ${p.merchantName ?? '가맹점 미확인'} → ${p.nextInclusion === 'AUTO_EXCLUDED' ? '제외' : '포함'}`)
      .join('\n');
    Alert.alert('과거 거래에 적용할까요?', `${preview.length}건이 바뀌어요(직접 지정한 거래는 제외).\n${lines}${preview.length > 8 ? '\n…' : ''}`, [
      { text: '취소', style: 'cancel' },
      {
        text: '적용',
        onPress: async () => {
          const n = await DailyRoll!.applyExclusionReapply();
          Alert.alert('적용했어요', `${n}건을 다시 계산했어요.`);
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <Page contentStyle={{ paddingBottom: 110 + insets.bottom }}>
        <Text accessibilityRole="header" style={{ color: c.text, fontSize: 16, fontWeight: '800', marginBottom: space.md }}>
          제외 키워드
        </Text>
        {(rules.data ?? []).map((r) => (
          <ToggleCard
            key={r.id}
            title={r.keyword}
            value={r.enabled}
            onChange={(v) => DailyRoll!.setExclusionRuleEnabled(r.id, v).then(rules.reload)}
            onRemove={() => remove(r.id, r.keyword)}
          />
        ))}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs }}>
          <TextInput
            ref={inputRef}
            value={keyword}
            onChangeText={setKeyword}
            placeholder="새 키워드 예: 헬스장"
            placeholderTextColor={c.textSecondary}
            maxLength={30}
            accessibilityLabel="새 제외 키워드"
            onSubmitEditing={add}
            style={{ flex: 1, minHeight: 52, backgroundColor: c.tile, borderRadius: radius.md, paddingHorizontal: space.lg, color: c.text, fontSize: 16, fontWeight: '700' }}
          />
          {keyword ? <IconButton name="trash-outline" kind="danger" label="입력 지우기" onPress={() => setKeyword('')} /> : null}
          <IconButton name="add" label="키워드 추가" onPress={add} />
        </View>

        <Body secondary style={{ fontSize: 12, marginTop: space.lg }}>
          통신비·구독료처럼 매달 나가는 돈은 예산에서 빼고 볼 수 있어요. 가맹점 이름에 키워드가 들어 있으면 자동으로 &apos;예산 제외&apos;로 표시돼요.
        </Body>
        <Button title="지난 거래에도 적용하기" kind="secondary" onPress={reapply} />
      </Page>

      <View style={{ position: 'absolute', right: space.xl, bottom: space.xl + insets.bottom }}>
        <IconButton name="add" label="키워드 입력으로 이동" size={56} onPress={() => inputRef.current?.focus()} />
      </View>
    </View>
  );
}
