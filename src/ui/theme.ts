import { useColorScheme } from 'react-native';

/**
 * DailyRoll 디자인 토큰 — 브랜드 시안(크림 배경 · 딥 그린 · 베이지 타일 · 앰버 포인트) 기준.
 * 상태색은 포인트·보조 문구·게이지에만 쓰고 화면 배경은 바꾸지 않는다.
 */
export const palette = {
  light: {
    bg: '#F2EEE7',
    surface: '#FBF9F5',
    tile: '#EBE6DB',
    tileStrong: '#E2DCCF',
    keypad: '#E6E1D8',
    primary: '#3E6C5F',
    primaryPressed: '#345B50',
    onPrimary: '#FFFFFF',
    onPrimarySoft: '#D7E4DE',
    primarySoft: '#DCE5DD',
    calLight: '#B9C9BC',
    amber: '#F2D9A8',
    amberText: '#8A5A12',
    orange: '#D0852D',
    danger: '#C9524E',
    text: '#23262A',
    textSecondary: '#6E7270',
    border: '#E3DDD2',
    good: '#3E6C5F',
    caution: '#A86F0E',
    over: '#C9524E',
    shadow: '#3B352B',
  },
  dark: {
    bg: '#1C1E20',
    surface: '#26282B',
    tile: '#303337',
    tileStrong: '#3A3D41',
    keypad: '#303337',
    primary: '#5E9381',
    primaryPressed: '#4F7F6F',
    onPrimary: '#FFFFFF',
    onPrimarySoft: '#CFE3DA',
    primarySoft: '#2E3B36',
    calLight: '#3D4B44',
    amber: '#5A4826',
    amberText: '#F0C478',
    orange: '#E39B45',
    danger: '#E07570',
    text: '#F1EDE7',
    textSecondary: '#A5A9AE',
    border: '#3A3D41',
    good: '#7FC0A8',
    caution: '#F0C478',
    over: '#F08A85',
    shadow: '#000000',
  },
} as const;

export type Colors = { [K in keyof (typeof palette)['light']]: string };

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? palette.dark : palette.light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 12, md: 16, lg: 22, pill: 999 } as const;

/** 금액은 고정폭 숫자 */
export const tabular = { fontVariant: ['tabular-nums' as const] };

/** 카드의 부드러운 그림자(브랜드 시안의 떠 있는 카드 느낌) */
export function softShadow(c: Colors) {
  return { shadowColor: c.shadow, shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 };
}
