import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, softShadow, space, tabular, useColors } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * 스택 화면 공통 틀.
 * Android 15+ 는 앱이 화면 맨 아래(내비게이션 바 뒤)까지 그려지므로, 하단 안전 영역만큼 여백을 더해
 * 버튼이 삼성 하단 버튼(◁ ○ |||)이나 제스처 바와 겹치지 않게 한다. 키보드가 올라오면 내용도 함께 올린다.
 */
export function Page({
  children,
  scroll = true,
  contentStyle,
  footer,
}: {
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** 화면 하단에 고정할 버튼 영역(안전 영역 위에 놓인다) */
  footer?: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, space.md);
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.surface }} behavior="padding">
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[{ padding: space.lg, paddingBottom: footer ? space.lg : bottom + space.xl }, contentStyle]}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, padding: space.lg, paddingBottom: footer ? space.sm : bottom + space.md }, contentStyle]}>{children}</View>
      )}
      {footer ? (
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: bottom + space.sm, backgroundColor: c.surface }}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const c = useColors();
  return <Ionicons name={name} size={size} color={color ?? c.text} />;
}

/** 브랜드 로고 마크(초록 둥근 사각형 + D) */
export function LogoMark({ size = 72 }: { size?: number }) {
  const c = useColors();
  return (
    <View
      accessibilityLabel="DailyRoll 로고"
      style={[
        { width: size, height: size, borderRadius: size * 0.28, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' },
        softShadow(c),
      ]}
    >
      <View
        style={{
          width: size * 0.5,
          height: size * 0.5,
          borderRadius: size * 0.14,
          backgroundColor: '#F2EEE7',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: c.primary, fontSize: size * 0.32, fontWeight: '900', marginTop: -2 }}>D</Text>
      </View>
    </View>
  );
}

/** 표면 카드: 크림 위에 뜬 둥근 카드 */
export function Card({ children, style, flat }: { children: ReactNode; style?: StyleProp<ViewStyle>; flat?: boolean }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.surface }, flat ? null : softShadow(c), style]}>{children}</View>;
}

/** 베이지 타일 */
export function Tile({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const c = useColors();
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tile, { backgroundColor: c.tile, opacity: pressed ? 0.8 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}

/** 2x2 지표 타일(라벨 + 큰 값) */
export function StatTile({ label, value, onPress, valueColor }: { label: string; value: string; onPress?: () => void; valueColor?: string }) {
  const c = useColors();
  return (
    <Tile onPress={onPress} label={`${label} ${value}`} style={{ flex: 1, alignItems: 'center', paddingVertical: space.md }}>
      <Text style={{ color: c.textSecondary, fontSize: 13 }}>{label}</Text>
      <Text style={[{ color: valueColor ?? c.text, fontSize: 19, fontWeight: '800', marginTop: 2 }, tabular]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </Tile>
  );
}

export function SectionTitle({ children, right, onPressRight }: { children: ReactNode; right?: string; onPressRight?: () => void }) {
  const c = useColors();
  return (
    <View style={styles.sectionRow}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: c.text }]}>
        {children}
      </Text>
      {right ? (
        <Pressable onPress={onPressRight} accessibilityRole="button" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: c.textSecondary, fontSize: 13 }}>{right}</Text>
          <Icon name="chevron-forward" size={14} color={c.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Body({ children, secondary, style }: { children: ReactNode; secondary?: boolean; style?: StyleProp<TextStyle> }) {
  const c = useColors();
  return <Text style={[styles.body, { color: secondary ? c.textSecondary : c.text }, style]}>{children}</Text>;
}

export function Amount({ children, size = 34, color, style }: { children: ReactNode; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  const c = useColors();
  return (
    <Text style={[{ fontSize: size, fontWeight: '800', color: color ?? c.text, letterSpacing: -0.5 }, tabular, style]} adjustsFontSizeToFit numberOfLines={1}>
      {children}
    </Text>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost';

/** 알약형 버튼(브랜드 시안의 초록 pill) */
export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  icon,
  accessibilityHint,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  accessibilityHint?: string;
}) {
  const c = useColors();
  const bg = kind === 'primary' ? c.primary : kind === 'danger' ? c.danger : kind === 'secondary' ? c.tile : 'transparent';
  const fg = kind === 'primary' || kind === 'danger' ? c.onPrimary : kind === 'ghost' ? c.primary : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!loading }}
      accessibilityHint={accessibilityHint}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {icon ? <Icon name={icon} size={18} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg, marginLeft: icon ? 6 : 0 }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** 둥근 아이콘 버튼(+, 휴지통 등) */
export function IconButton({
  name,
  onPress,
  label,
  kind = 'primary',
  size = 44,
}: {
  name: IconName;
  onPress: () => void;
  label: string;
  kind?: 'primary' | 'danger' | 'soft';
  size?: number;
}) {
  const c = useColors();
  const bg = kind === 'primary' ? c.primary : kind === 'danger' ? c.danger : c.tile;
  const fg = kind === 'soft' ? c.text : c.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: kind === 'danger' ? radius.sm : size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name={name} size={size * 0.5} color={fg} />
    </Pressable>
  );
}

export function Field({ label, error, style, ...props }: TextInputProps & { label?: string; error?: string | null }) {
  const c = useColors();
  return (
    <View style={{ marginBottom: space.md }}>
      {label ? <Text style={[styles.label, { color: c.textSecondary }]}>{label}</Text> : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textSecondary}
        style={[styles.input, { color: c.text, backgroundColor: c.tile, borderColor: error ? c.over : 'transparent' }, style]}
        {...props}
      />
      {error ? <Text style={[styles.label, { color: c.over, marginTop: space.xs }]}>{error}</Text> : null}
    </View>
  );
}

/** 상태 배지: 색만으로 전달하지 않도록 기호 + 텍스트 */
export function StatusPill({ tone, text, onDark }: { tone: 'good' | 'caution' | 'over' | 'neutral'; text: string; onDark?: boolean }) {
  const c = useColors();
  const color = onDark ? c.onPrimarySoft : tone === 'good' ? c.good : tone === 'caution' ? c.caution : tone === 'over' ? c.over : c.textSecondary;
  const symbol: IconName =
    tone === 'good' ? 'checkmark-circle' : tone === 'caution' ? 'alert-circle' : tone === 'over' ? 'warning' : 'ellipse-outline';
  return (
    <View style={styles.pill} accessible accessibilityLabel={text}>
      <Icon name={symbol} size={15} color={color} />
      <Text style={[styles.pillText, { color }]} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

/** 초록 알약 배지(거래 유형 등) */
export function Badge({ text, tone = 'primary' }: { text: string; tone?: 'primary' | 'amber' | 'soft' }) {
  const c = useColors();
  const bg = tone === 'primary' ? c.primary : tone === 'amber' ? c.amber : c.tile;
  const fg = tone === 'primary' ? c.onPrimary : tone === 'amber' ? c.amberText : c.text;
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6, alignSelf: 'center' }}>
      <Text style={{ color: fg, fontWeight: '800', fontSize: 13, letterSpacing: 0.3 }}>{text}</Text>
    </View>
  );
}

/** 라벨-값 한 줄(거래 상세) */
export function KeyValue({ k, v, vColor }: { k: string; v: string; vColor?: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', paddingVertical: 7 }} accessible accessibilityLabel={`${k} ${v}`}>
      <Text style={{ width: 84, color: c.textSecondary, fontSize: 14 }}>{k}</Text>
      <Text style={[{ flex: 1, color: vColor ?? c.text, fontSize: 14, fontWeight: '600' }, tabular]}>{v}</Text>
    </View>
  );
}

export function ListRow({
  title,
  subtitle,
  right,
  rightColor,
  onPress,
  icon,
  accessibilityLabel,
  chevron,
}: {
  title: string;
  subtitle?: string;
  right?: string;
  rightColor?: string;
  onPress?: () => void;
  icon?: IconName;
  accessibilityLabel?: string;
  chevron?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: c.tile }]}>
          <Icon name={icon} size={18} color={c.text} />
        </View>
      ) : null}
      <View style={{ flex: 1, paddingRight: space.md }}>
        <Text style={[styles.rowTitle, { color: c.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowSub, { color: c.textSecondary }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <Text style={[styles.rowRight, { color: rightColor ?? c.text }, tabular]}>{right}</Text> : null}
      {chevron ? <Icon name="chevron-forward" size={18} color={c.textSecondary} /> : null}
    </Pressable>
  );
}

/** 베이지 카드형 토글 행(설정·제외 키워드) */
export function ToggleCard({
  title,
  subtitle,
  value,
  onChange,
  onRemove,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  onRemove?: () => void;
}) {
  const c = useColors();
  return (
    <View style={[styles.toggleCard, { backgroundColor: c.tile }]}>
      <View style={{ flex: 1, paddingRight: space.sm }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{title}</Text>
        {subtitle ? <Text style={{ color: c.textSecondary, fontSize: 12, marginTop: 2 }}>{subtitle}</Text> : null}
      </View>
      <Toggle value={value} onChange={onChange} label={title} />
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${title} 삭제`} onPress={onRemove} hitSlop={8} style={{ marginLeft: space.sm }}>
          <Icon name="close" size={18} color={c.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const c = useColors();
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      accessibilityLabel={label}
      trackColor={{ false: c.tileStrong, true: c.primary }}
      thumbColor={'#FFFFFF'}
    />
  );
}

export function Divider() {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginVertical: space.xs }} />;
}

/** 페이지 점(온보딩) */
export function Dots({ count, index }: { count: number; index: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }} accessibilityLabel={`${count}단계 중 ${index + 1}단계`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: i === index ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? c.primary : c.tileStrong }} />
      ))}
    </View>
  );
}

/** 칩(온보딩 요약 표시) */
export function Chip({ icon, text, tone = 'soft' }: { icon: IconName; text: string; tone?: 'soft' | 'amber' }) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: tone === 'amber' ? c.amber : c.surface,
        paddingHorizontal: 12,
        paddingVertical: 6,
      }}
    >
      <Icon name={icon} size={15} color={tone === 'amber' ? c.amberText : c.text} />
      <Text style={{ color: tone === 'amber' ? c.amberText : c.text, fontSize: 13, fontWeight: '600', marginLeft: 6 }}>{text}</Text>
    </View>
  );
}

/**
 * 슬라이더(네이티브 의존성 없이 PanResponder 로 구현).
 * 값은 [0, max] 범위에서 step 단위로 맞춘다. 접근성: 조정(adjustable) 동작 지원.
 */
export function Slider({
  value,
  max,
  step = 1000,
  onChange,
  label,
}: {
  value: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  // 제스처 핸들러가 최신 값을 읽도록 렌더 이후에 참조를 갱신한다.
  const live = useRef({ width: 0, max, step, onChange });
  useEffect(() => {
    live.current.max = max;
    live.current.step = step;
    live.current.onChange = onChange;
  });

  // 제스처 처리: View 의 responder 이벤트(이벤트 시점에만 참조를 읽는다)
  const setFromX = (x: number) => {
    const { width: w, max: m, step: st, onChange: cb } = live.current;
    if (w <= 0 || m <= 0) return;
    const ratio = Math.min(1, Math.max(0, x / w));
    const snapped = ratio >= 1 ? m : Math.round((ratio * m) / st) * st;
    cb(Math.min(m, Math.max(0, snapped)));
  };

  const ratio = max > 0 ? Math.min(1, value / max) : 0;
  const onLayout = (e: LayoutChangeEvent) => {
    live.current.width = e.nativeEvent.layout.width;
    setWidth(e.nativeEvent.layout.width);
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + step));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(0, value - step));
      }}
      style={{ height: 36, justifyContent: 'center' }}
      onLayout={onLayout}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => setFromX(e.nativeEvent.locationX)}
      onResponderMove={(e) => setFromX(e.nativeEvent.locationX)}
    >
      <View pointerEvents="none" style={{ height: 6, borderRadius: 3, backgroundColor: c.tileStrong }}>
        <View style={{ width: width * ratio, height: 6, borderRadius: 3, backgroundColor: c.primary }} />
      </View>
      <View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: Math.max(0, width * ratio - 11),
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: c.primary,
            borderWidth: 3,
            borderColor: c.surface,
          },
          softShadow(c),
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, marginBottom: space.md },
  tile: { borderRadius: radius.md, padding: space.md },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.lg, marginBottom: space.sm },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  body: { fontSize: 15, lineHeight: 22 },
  label: { fontSize: 13, marginBottom: space.xs },
  button: { minHeight: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg, marginTop: space.sm },
  buttonText: { fontSize: 16, fontWeight: '700' },
  input: { minHeight: 52, borderRadius: radius.sm, borderWidth: 1, paddingHorizontal: space.md, fontSize: 17 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  pillText: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: space.sm },
  rowIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: space.md },
  rowTitle: { fontSize: 15, fontWeight: '700' },
  rowSub: { fontSize: 12, marginTop: 2 },
  rowRight: { fontSize: 15, fontWeight: '700', marginRight: 2 },
  toggleCard: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md, marginBottom: space.sm },
});
