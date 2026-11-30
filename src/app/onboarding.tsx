import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DailyRoll, type Status } from 'dailyroll-native';

import { errorMessage } from '@/lib/useDailyRoll';
import { Body, Button, Card, Chip, Dots, Icon, LogoMark, type IconName } from '@/ui/components';
import { space, useColors } from '@/ui/theme';

/**
 * 온보딩 & 동의(3단계).
 * 알림 접근 목적·읽는 정보·처리 방식·저장 위치·외부 전송 여부·한계를 먼저 고지하고,
 * 사용자가 버튼을 눌러 명시적으로 동의한 뒤에만 OS 설정 화면으로 이동한다.
 */
export default function Onboarding() {
  const c = useColors();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const refresh = () => DailyRoll?.getStatus().then(setStatus).catch(() => undefined);
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, []);

  const agreeAndOpen = async () => {
    if (!DailyRoll) return;
    setBusy(true);
    try {
      setStatus(await DailyRoll.giveConsent());
      const opened = await DailyRoll.openNotificationListenerSettings();
      if (!opened) Alert.alert('설정을 열 수 없어요', '휴대폰 설정 > 알림 > 기기 및 앱 알림(알림 읽기)에서 DailyRoll 을 허용해 주세요.');
    } catch (e) {
      Alert.alert('오류', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const granted = status?.permissionGranted ?? false;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space.xl }}>
        {step === 0 ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <LogoMark size={84} />
            <Text accessibilityRole="header" style={{ color: c.text, fontSize: 30, fontWeight: '900', marginTop: space.xl }}>
              DailyRoll
            </Text>
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', marginTop: space.sm, textAlign: 'center', lineHeight: 26 }}>
              카카오뱅크 카드 결제를 자동으로 적고,{'\n'}남은 예산을 다음 날로 넘겨 드려요
            </Text>
            <View style={{ height: space.xl }} />
            <Dots count={3} index={0} />
            <View style={{ height: space.xl }} />
            <Body secondary style={{ textAlign: 'center' }}>
              한 달 예산을 매일 나눠 쌓고, 쓰고 남은 금액은 이번 달 안에서 다음 날로 넘겨 드려요.
            </Body>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
              <Chip icon="calendar-outline" text="한 달 50만 원" />
              <Chip icon="card-outline" text="카카오뱅크 카드" tone="amber" />
            </View>
          </View>
        ) : step === 1 ? (
          <View style={{ flex: 1 }}>
            <StepHeader title="카드 결제를 자동으로 적어요" />
            <Card>
              <Point icon="notifications-outline" title="카카오뱅크 카드 결제 알림만 읽어요">
                카카오뱅크 앱 알림과 결제 문자로 온 카드 결제를 자동으로 적어요. 같은 결제가 앱과 문자로 두 번 와도 한 번만 기록해요. 은행 로그인은 필요 없어요.
              </Point>
              <Point icon="reader-outline" title="가져오는 내용">결제 금액, 결제·취소 여부, 가게 이름, 결제 시각</Point>
              <Point icon="shield-checkmark-outline" title="다른 알림은 보지 않아요" last>
                알림 읽기 권한을 켜도 DailyRoll 은 카카오뱅크 앱·문자 앱·카카오톡 알림만 확인하고, 그중 카카오뱅크 카드 결제가 아닌 내용은 저장하지 않고
                바로 버려요. 다른 앱 알림은 열어 보지 않아요.
              </Point>
            </Card>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <StepHeader title="내 휴대폰에만 남아요" />
            <Card>
              <Point icon="lock-closed-outline" title="어디에도 보내지 않아요">
                기록은 이 휴대폰에만 저장되고 인터넷으로 보내지 않아요. 회원가입과 광고도 없어요.
              </Point>
              <Point icon="alert-circle-outline" title="알아 두세요" last>
                알림이 오지 않은 결제(알림을 꺼 둔 경우 등)와 권한을 켜기 전 결제는 기록되지 않아요. 내용이 애매한 결제는 바로 반영하지 않고
                &apos;확인 필요&apos;로 보여 드려요.
              </Point>
            </Card>
            {granted ? (
              <Body style={{ color: c.good, fontWeight: '700', textAlign: 'center', marginTop: space.md }}>준비됐어요! 이제 카드 결제가 자동으로 기록돼요.</Body>
            ) : status?.consented ? (
              <Body secondary style={{ fontSize: 13, marginTop: space.sm }}>
                설정 화면에서 DailyRoll 을 켠 뒤 돌아오면 자동으로 확인해요. 켜지지 않으면 아래 &apos;앱 정보 열기&apos;에서 오른쪽 위 ⋮ 메뉴의 &apos;제한된 설정
                허용&apos;을 누른 뒤 다시 켜 주세요.
              </Body>
            ) : null}
          </View>
        )}

        <View style={{ marginTop: space.xl }}>
          {step > 0 ? (
            <View style={{ marginBottom: space.md }}>
              <Dots count={3} index={step} />
            </View>
          ) : null}
          {step < 2 ? (
            <Button title={step === 0 ? '시작하기' : '다음'} onPress={() => setStep(step + 1)} />
          ) : granted ? (
            <Button title="DailyRoll 시작하기" onPress={() => router.replace('/')} />
          ) : (
            <>
              <Button title="동의하고 알림 읽기 켜기" onPress={agreeAndOpen} loading={busy} accessibilityHint="알림 읽기 설정 화면으로 이동합니다" />
              {status?.consented ? (
                <>
                  <Button title="앱 정보 열기" kind="secondary" onPress={() => DailyRoll?.openAppDetailsSettings()} />
                  <Button title="나중에 할게요(직접 입력만 사용)" kind="ghost" onPress={() => router.replace('/')} />
                </>
              ) : null}
            </>
          )}
          {step === 0 ? (
            <Pressable accessibilityRole="button" onPress={() => setStep(1)} style={{ alignItems: 'center', padding: space.md }}>
              <Text style={{ color: c.primary, fontSize: 14, fontWeight: '600' }}>어떻게 동작하는지 먼저 보기</Text>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setStep(step - 1)} style={{ alignItems: 'center', padding: space.md }}>
              <Text style={{ color: c.textSecondary, fontSize: 14 }}>이전</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StepHeader({ title }: { title: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', marginTop: space.lg, marginBottom: space.xl }}>
      <LogoMark size={56} />
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 22, fontWeight: '800', marginTop: space.md }}>
        {title}
      </Text>
    </View>
  );
}

function Point({ icon, title, children, last }: { icon: IconName; title: string; children: React.ReactNode; last?: boolean }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', marginBottom: last ? 0 : space.lg }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: space.md }}>
        <Icon name={icon} size={20} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '800', marginBottom: 4 }}>{title}</Text>
        <Body secondary style={{ fontSize: 14 }}>
          {children}
        </Body>
      </View>
    </View>
  );
}
