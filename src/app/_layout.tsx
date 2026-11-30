import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DailyRoll } from 'dailyroll-native';

import { Icon } from '@/ui/components';
import { useColors } from '@/ui/theme';

export default function RootLayout() {
  const c = useColors();
  const router = useRouter();
  const segments = useSegments();
  const [consented, setConsented] = useState<boolean | null>(null);

  useEffect(() => {
    if (!DailyRoll) return;
    DailyRoll.getStatus()
      .then((s) => setConsented(s.consented))
      .catch(() => setConsented(false));
  }, [segments]);

  useEffect(() => {
    if (consented === false && segments[0] !== 'onboarding') router.replace('/onboarding');
  }, [consented, segments, router]);

  if (!DailyRoll) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: c.bg }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', marginBottom: 8 }}>앱을 열 수 없어요</Text>
        <Text style={{ color: c.textSecondary, textAlign: 'center', lineHeight: 22 }}>설치가 올바르지 않아요. 앱을 다시 설치해 주세요.</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.surface },
          headerTintColor: c.text,
          headerTitleAlign: 'center',
          headerTitleStyle: { fontWeight: '700', fontSize: 17 },
          headerShadowVisible: false,
          headerBackVisible: false,
          headerLeft: ({ canGoBack }) =>
            canGoBack ? (
              <Pressable accessibilityRole="button" accessibilityLabel="뒤로" hitSlop={12} onPress={() => router.back()}>
                <Icon name="chevron-back" size={24} />
              </Pressable>
            ) : null,
          contentStyle: { backgroundColor: c.surface },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="expense/new" options={{ title: '지출 직접 입력' }} />
        <Stack.Screen name="vault" options={{ title: '금고' }} />
        <Stack.Screen name="transaction/[id]" options={{ title: '거래 상세' }} />
        <Stack.Screen name="exclusions" options={{ title: '예산에서 뺄 고정지출' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
