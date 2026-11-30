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
              결제 알림을 기기 안에서만 읽어,{'\n'}남은 하루 예산을 다음 날로 이월해요
            </Text>
            <View style={{ height: space.xl }} />
            <Dots count={3} index={0} />
            <View style={{ height: space.xl }} />
            <Body secondary style={{ textAlign: 'center' }}>
              하루 예산을 정하면, 쓰고 남은 금액이 이번 달 안에서 다음 날로 넘어가요.
            </Body>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.lg }}>
              <Chip icon="globe-outline" text="서버 없음" />
              <Chip icon="phone-portrait-outline" text="로컬 우선" tone="amber" />
            </View>
          </View>
        ) : step === 1 ? (
          <View style={{ flex: 1 }}>
            <StepHeader title="결제 알림을 왜 읽나요?" />
            <Card>
              <Point icon="notifications-outline" title="자동 알림 파싱">
                카카오뱅크 체크카드 결제 알림을 읽어 지출을 자동으로 기록해요. 은행 로그인이나 금융사 연동은 하지 않아요.
              </Point>
              <Point icon="reader-outline" title="읽는 정보">
                결제 금액, 승인·취소 여부, 가맹점명, 결제 시각, 알림 출처(앱 이름)
              </Point>
              <Point icon="shield-checkmark-outline" title="처리 방식" last>
                알림 접근 권한은 기술적으로 다른 앱 알림에도 접근할 수 있어요. DailyRoll 은 카카오뱅크·카카오톡(카카오뱅크 알림톡)·삼성월렛
                알림만 기기 안에서 분석하고 나머지는 읽지 않고 버려요. 알림 원문은 저장하지 않아요.
              </Point>
            </Card>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <StepHeader title="기기 안에만 저장돼요" />
            <Card>
              <Point icon="lock-closed-outline" title="저장 위치·외부 전송">
                거래 정보는 이 휴대폰 안에만 저장돼요. 서버·회원가입·광고·분석 SDK가 없고, 배포용 앱에는 인터넷 권한 자체가 없어요. 클라우드 백업과
                기기 이전에서도 제외돼요.
              </Point>
              <Point icon="alert-circle-outline" title="한계" last>
                알림이 오지 않은 결제(은행 앱 알림 꺼짐, 절전으로 지연 등)는 기록할 수 없고, 권한을 켜기 전 과거 거래도 복구할 수 없어요. 확실하지 않은
                거래는 자동 반영하지 않고 &apos;확인 필요&apos;로 보여 드려요.
              </Point>
            </Card>
            {granted ? (
              <Body style={{ color: c.good, fontWeight: '700', textAlign: 'center', marginTop: space.md }}>알림 접근이 허용되었어요.</Body>
            ) : status?.consented ? (
              <Body secondary style={{ fontSize: 13, marginTop: space.sm }}>
                설정에서 DailyRoll 을 허용한 뒤 돌아오면 자동으로 확인해요. APK 로 직접 설치했다면 &apos;제한된 설정&apos;을 먼저 허용해야 할 수 있어요(앱
                정보 화면 오른쪽 위 메뉴 · 기기·OS 버전에 따라 위치가 달라요).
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
              <Button title="동의하고 알림 권한 설정" onPress={agreeAndOpen} loading={busy} accessibilityHint="알림 접근 설정 화면으로 이동합니다" />
              {status?.consented ? (
                <>
                  <Button title="앱 정보 열기(제한된 설정 허용)" kind="secondary" onPress={() => DailyRoll?.openAppDetailsSettings()} />
                  <Button title="권한 없이 둘러보기(수동 입력만)" kind="ghost" onPress={() => router.replace('/')} />
                </>
              ) : null}
            </>
          )}
          {step === 0 ? (
            <Pressable accessibilityRole="button" onPress={() => setStep(1)} style={{ alignItems: 'center', padding: space.md }}>
              <Text style={{ color: c.primary, fontSize: 14, fontWeight: '600' }}>개인정보 처리 방식 먼저 보기</Text>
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
