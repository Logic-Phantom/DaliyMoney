import type {
  BudgetInclusion,
  BudgetStatus,
  CollectionState,
  ReviewReason,
  Snapshot,
  Transaction,
  TransactionType,
} from 'dailyroll-native';

/** 원화 정수 포맷. 금액은 네이티브에서 Long(원) → number 로 넘어온다. 소수점은 다루지 않는다. */
export function won(value: number): string {
  const n = Math.trunc(value);
  const sign = n < 0 ? '-' : '';
  const digits = Math.abs(n).toString();
  return `${sign}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}원`;
}

/** 음수는 "초과 4,500원" 으로 표시한다. "-4,500원 남음" 같은 표현을 쓰지 않는다. */
export function signedWon(value: number): string {
  return value < 0 ? `초과 ${won(-value)}` : won(value);
}

/** 입력창 문자열 → 원 단위 정수. 숫자가 아니거나 0 이하면 null */
export function parseWonInput(text: string, allowZero = false): number | null {
  const cleaned = text.replace(/[,\s원]/g, '');
  if (!/^\d{1,9}$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isSafeInteger(n)) return null;
  if (allowZero ? n < 0 : n <= 0) return null;
  return n;
}

export interface MainAmount {
  label: string;
  amount: string;
  caption: string;
}

/** 대시보드 메인 카드 문구(위젯과 같은 규칙) */
export function mainAmount(s: Snapshot): MainAmount {
  if (s.available < 0) {
    return { label: '예산 초과', amount: won(s.overspent), caption: '이번 달 예산을 초과했어요' };
  }
  if (s.available === 0) {
    return { label: '이번 달 남은 금액', amount: won(0), caption: '이번 달 예산을 다 썼어요' };
  }
  return { label: '이번 달 남은 금액', amount: won(s.available), caption: `한 달 ${won(s.monthAccruedBudget)} 중` };
}

/** 하루 권장 사용액 안내(월 예산 방식). 말일에는 다음 달 시작 금액을 알려준다. */
export function guideText(s: Snapshot): string {
  if (s.tomorrowStartsNewMonth) return `오늘이 이번 달 마지막 날 · 내일 ${won(s.tomorrowAvailable)}으로 시작`;
  if (s.available <= 0) return `이번 달 ${s.daysLeftInMonth}일 남음`;
  return `하루 약 ${won(s.dailyGuide)} 쓰면 딱 맞아요 · ${s.daysLeftInMonth}일 남음`;
}

/** 소비 습관을 비난하지 않는 상태 문구 */
export function statusMessage(status: BudgetStatus, collection: CollectionState): string {
  if (collection === 'PERMISSION_REQUIRED' || collection === 'DISCONNECTED') return '카드 결제 알림 읽기를 확인해 주세요';
  switch (status) {
    case 'COMFORTABLE':
      return '이번 달 예산을 잘 지키고 있어요';
    case 'CAUTION':
      return '이번 달은 평소보다 빨리 쓰고 있어요';
    case 'OVER':
      return '이번 달 예산을 초과했어요';
  }
}

export function collectionLabel(state: CollectionState, reviewCount = 0): string {
  const base: Record<CollectionState, string> = {
    NOT_SET_UP: '설정 전',
    PERMISSION_REQUIRED: '알림 읽기 꺼짐',
    DISCONNECTED: '알림 읽기 멈춤',
    WAITING: '켜짐 · 첫 결제를 기다리는 중',
    RECENTLY_DETECTED: '켜짐 · 결제 알림 받는 중',
    NO_RECENT_DETECTION: '켜짐 · 최근 결제 알림 없음',
  };
  return reviewCount > 0 && state !== 'PERMISSION_REQUIRED' && state !== 'DISCONNECTED'
    ? `${base[state]} · 확인 필요 ${reviewCount}건`
    : base[state];
}

export function isCollectionHealthy(state: CollectionState): boolean {
  return state === 'WAITING' || state === 'RECENTLY_DETECTED' || state === 'NO_RECENT_DETECTION';
}

export const TYPE_LABEL: Record<TransactionType, string> = {
  APPROVED: '승인',
  CANCELED: '취소',
  REFUND: '환불',
  UNKNOWN: '유형 미확인',
};

export const REASON_LABEL: Record<ReviewReason, string> = {
  MISSING_AMOUNT: '금액을 알 수 없어요',
  MULTIPLE_AMOUNTS: '금액이 여러 개 적혀 있어요',
  INVALID_AMOUNT: '금액이 이상해요',
  UNKNOWN_TYPE: '결제인지 취소인지 알 수 없어요',
  AMBIGUOUS_CANCEL: '결제 취소인지 확실하지 않아요',
  MISSING_MERCHANT: '가게 이름을 알 수 없어요',
  AMBIGUOUS_YEAR: '결제 날짜가 확실하지 않아요',
  INVALID_DATE: '결제 날짜를 알 수 없어요',
  UNMATCHED_REFUND: '어떤 결제의 취소인지 찾지 못했어요',
  REFUND_EXCEEDS_ORIGINAL: '취소 금액이 원래 결제보다 커요',
  POSSIBLE_DUPLICATE: '이미 기록된 결제와 같을 수 있어요',
};

export function inclusionLabel(i: BudgetInclusion): string {
  switch (i) {
    case 'AUTO_INCLUDED':
      return '예산 포함';
    case 'USER_INCLUDED':
      return '예산 포함(직접 지정)';
    case 'AUTO_EXCLUDED':
      return '예산 제외(고정지출)';
    case 'USER_EXCLUDED':
      return '예산 제외(직접 지정)';
  }
}

export function sourceLabel(pkg: string): string {
  switch (pkg) {
    case 'com.kakaobank.channel':
      return '카카오뱅크 앱';
    case 'com.samsung.android.messaging':
    case 'com.google.android.apps.messaging':
      return '문자';
    case 'com.kakao.talk':
      return '카카오톡';
    case 'dailyroll.manual':
      return '직접 입력';
    default:
      return '알림';
  }
}

/** 타임라인 금액 표시: 취소·환불은 +, 승인은 − */
export function transactionAmountText(t: Transaction): string {
  if (t.amount == null) return '금액 확인 필요';
  if (t.type === 'CANCELED' || t.type === 'REFUND') return `+${won(t.amount)}`;
  return `−${won(t.amount)}`;
}

const pad = (n: number) => n.toString().padStart(2, '0');

/** 서울 시간대 기준 HH:mm (네이티브와 같은 Asia/Seoul 기준으로 표시) */
export function seoulTime(ms: number): string {
  const d = new Date(ms + 9 * 3600_000);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function seoulDate(ms: number): string {
  const d = new Date(ms + 9 * 3600_000);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

export function seoulDateTime(ms: number): string {
  return `${seoulDate(ms)} ${seoulTime(ms)}`;
}

export function relativeTime(ms: number | null, now = Date.now()): string {
  if (ms == null) return '기록 없음';
  const diff = Math.max(0, now - ms);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.floor(h / 24)}일 전`;
}

/** 중복 탭 방지용 요청 키 */
export function requestKey(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
