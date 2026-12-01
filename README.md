# DailyRoll

카카오뱅크 카드 결제 **알림(앱 푸시·문자)을 휴대폰 안에서만 읽어** 지출을 자동으로 기록하고, **한 달 예산(기본 50만 원)에서 쓴 만큼 빼서**
이번 달 남은 금액과 하루 권장 사용액을 보여주는 Android 앱 + 홈 화면 위젯.

> 로컬 우선 · 무료 · 최소 권한 · 결제 정보 보호 — 서버·회원가입·은행 로그인·광고/분석 SDK 없음, 배포용 빌드에는 인터넷 권한 자체가 없음.

## 핵심 규칙

- **한 달 예산(기본 50만 원)** 방식: 매달 1일에 50만 원으로 시작해 카드 결제가 올 때마다 뺀다. `이번 달 남은 금액 = 한 달 예산 − 이번 달 지출·금고 합계`
- 하루 권장 사용액(남은 금액 ÷ 오늘 포함 남은 날)을 함께 보여주고, 쓰는 속도가 빠르면(남은 날 비율 기준의 80% 미만) "주의"로 표시한다.
- **카카오뱅크 카드 결제만** 자동 기록한다: 카카오뱅크 앱 푸시 + 결제 문자(`[Web발신] [카카오뱅크] 카드결제 …`) + 카카오톡 알림톡. 같은 결제가 앱과 문자로 함께 와도 한 번만 기록한다.
- 매월 1일 새로 시작한다. 월말 잔액·초과액은 다음 달로 넘어가지 않는다(남기고 싶으면 금고에 잠금).
- 모든 예산 변동은 원장(PURCHASE / REFUND / VAULT_DEPOSIT / VAULT_WITHDRAWAL / ADJUSTMENT)으로 기록. 금고 입금은 소비가 아니다.
- 확신이 낮은 거래(금액 후보 여러 개, 가맹점 없음, 원거래 없는 취소, 모호한 연도, 중복 의심)는 예산에 넣지 않고 **확인 필요**로 보낸다.
- 한 달 예산을 바꾸면 **이번 달 남은 금액에 바로 반영**된다.

## 구조

```text
DaliyMoney/
├── app.json · eas.json              # Expo 설정 · EAS Build 프로필(development / preview=APK / production=AAB)
├── assets/
│   ├── brand/                       # 앱 아이콘·적응형(전경·모노크롬)·스플래시·로고
│   └── reference/                   # 디자인 기준 시안 · 앱 아이콘 원본
├── plugins/withDailyRollPrivacy.js  # 릴리스 INTERNET 권한 제거, 클라우드 백업·기기 이전 제외
├── modules/dailyroll-native/        # Expo 로컬 모듈 (Kotlin) — 계산·파싱·저장의 진실의 원천
│   ├── src/index.ts                 # JS 타입·바인딩
│   └── android/src/main/java/com/dailyroll/core/
│       ├── domain/                  # 순수 Kotlin(android.* 없음)
│       │   ├── budget/              # BudgetCalculator, AllowanceSchedule, 스트릭·보상·월간 리포트
│       │   ├── transaction/         # 모델, RefundMatcher, ExclusionPolicy
│       │   ├── notification/        # NotificationText, SourceRegistry, KakaoNotificationParser, 날짜 추정, Deduplicator
│       │   └── widget/              # WidgetPresenter(위젯 상태·문구 규칙)
│       ├── money/MoneyFormatter.kt
│       ├── data/                    # SQLite(DailyRollDatabase·마이그레이션), LedgerRepository, SettingsStore
│       ├── service/                 # PaymentNotificationListener, NotificationTextExtractor
│       ├── widget/                  # DailyRollWidgetProvider (RemoteViews 반응형 2x1·4x1·4x2)
│       ├── app/AppContainer.kt      # 수동 DI
│       └── DailyRollModule.kt       # JS 브리지
├── src/
│   ├── app/                         # expo-router 화면: (tabs) 홈·리포트·설정, onboarding, expense/new, vault,
│   │                                #   transaction/[id], tools/parser, exclusions
│   ├── lib/                         # format(금액·문구), useNative(포커스·복귀·onChange 자동 갱신)
│   └── ui/                          # theme.ts(디자인 토큰·라이트/다크) · components.tsx(버튼·타일·토글 카드·슬라이더 등)
├── scripts/android-build.ps1        # 로컬 Gradle 실행(테스트·Lint용, JDK/SDK 경로 지정)
├── tools/core-jvm/                  # 코어 Kotlin 을 Android SDK 없이 테스트하는 독립 Gradle 빌드
├── .github/workflows/ci.yml         # 푸시마다 코어 테스트 + typecheck·lint·Jest
├── tests/                           # Jest
└── docs/                            # PLANNING_NOTES(설계 결정), TESTING(검증 기록·실기기 QA)
```

앱이 꺼져 있어도 알림 리스너와 위젯이 같은 엔진을 써야 하므로 계산·저장은 Kotlin 에 있고, JS 는 결과를 그리기만 한다.
기획서 대비 바꾼 점과 이유는 [docs/PLANNING_NOTES.md](docs/PLANNING_NOTES.md) 참고.

## 개발 명령

```powershell
npm install
npm run test:core        # 코어 Kotlin 단위 테스트(빠름, Android SDK 불필요)
npm test                 # Jest
npm run typecheck
npm run lint
npm run prebuild         # android/ 생성(커밋하지 않음, EAS 가 클라우드에서 다시 생성)
npm run test:native      # 같은 코어 테스트를 Android 모듈에서
npm run android:lint     # 네이티브 모듈 Android Lint
npm run android:debug    # Debug APK (scripts/android-build.ps1: JDK C:\Android\jdk-17, SDK C:\Android\Sdk)
```

### EAS Build (클라우드)

```powershell
npx eas-cli login
npx eas-cli build -p android --profile preview      # 설치용 APK (릴리스 빌드, 인터넷 권한 없음)
npx eas-cli build -p android --profile production   # Play 제출용 AAB
```

EAS 프로젝트 `@lcm2/dailyroll` 이 `app.json` 에 연결되어 있고 서명 키스토어는 EAS 서버(원격 자격 증명)에 있다.
Expo Go 에서는 네이티브 모듈이 없어 동작하지 않는다. Windows 로컬 APK 빌드는 서드파티 C++ 경로 길이(260자) 제한으로 실패하므로 APK 는 EAS 로 만든다.

## APK 설치 방법 (갤럭시)

DailyRoll 은 결제 알림을 읽기 위해 '알림 접근' 권한을 선언한다. 이 권한 때문에 브라우저·메신저·파일 앱으로 받은 APK 는
**Google Play 프로텍트(사기 방지 강화)** 나 **삼성 자동 차단기**가 "민감한 정보를 요청할 수 있음"으로 설치를 막을 수 있다.

1. **권장 — PC에서 USB(adb)로 설치**: 휴대폰 `설정 > 보안 및 개인정보 보호 > 자동 차단기` 끄기 → 개발자 옵션의 `USB 디버깅` 켜기 → PC 연결 후
   `C:\Android\Sdk\platform-tools\adb.exe install -r <APK 경로>`. 설치 후 자동 차단기·USB 디버깅은 다시 켜도 된다.
2. 휴대폰에서 직접 설치하려면 Play 스토어 `Play 프로텍트 > 설정 > 앱 검사`를 잠시 끄고 설치한 뒤 바로 다시 켠다(보안 기능을 끄는 일이므로 사용자 판단).
3. 설치 후 알림 접근을 켤 때 '제한된 설정' 안내가 나오면 `설정 > 애플리케이션 > DailyRoll > ⋮ > 제한된 설정 허용` 후 다시 켠다.
4. 근본 해결: Google Play 내부 테스트 트랙 배포(개발자 계정 필요, 로드맵 '출시 준비' 참고).

## 지원 범위

- Android 8.0(API 26) 이상, 우선 검증 기기 Samsung Galaxy / One UI
- compileSdk 37 · targetSdk 36 (Expo SDK 58 / React Native 0.88 기본값, Google Play 요구 API 36 이상)
- 알림 출처 허용 목록: 카카오뱅크 앱 `com.kakaobank.channel`, 삼성 메시지 `com.samsung.android.messaging`, 구글 메시지 `com.google.android.apps.messaging`, 카카오톡 `com.kakao.talk`(문자·카카오톡은 `[카카오뱅크]` 카드 결제 내용만 처리)

## 현재 상태 (2026-12-01 기준, v0.1.0)

| 영역 | 상태 |
|---|---|
| 예산 엔진(한 달 50만 원에서 빼기·하루 권장)·금고·스트릭·리포트 | ✅ 구현 + 테스트 통과 |
| 결제 알림 파서·중복·취소 매칭 | ✅ 실제 문자 형식 반영·테스트 통과 · ⚠️ 앱 푸시 실제 문구 미확인 |
| 문자 + 앱 푸시 중복 방지 | ✅ 구현 + 테스트 통과 · ⚠️ 실기기 미검증 |
| SQLite 저장소 | ✅ 구현 + Robolectric 통합 테스트 통과 |
| 알림 리스너·권한 상태 | ✅ 구현 · ⚠️ 실기기 미검증 |
| 홈 위젯(2x1·4x1·4x2) | ✅ 구현 · ⚠️ 갤럭시 홈 화면 미확인(완료로 보지 않음) |
| 앱 화면(홈·리포트·설정·거래·금고·지출 입력) | ✅ 일반 사용자용으로 정리(개발자 기능 제거), 하단 버튼 겹침 수정 · ⚠️ 실기기 재확인 필요 |
| 앱 아이콘·스플래시 | ✅ 적용(적응형·모노크롬 포함) |
| EAS preview APK | ✅ 빌드 성공(최신: 월 예산 차감 방식 빌드 2026-12-01) |
| 정기구독 D-3 알림 · 내보내기/가져오기 | ⏳ 미구현(스키마만 준비) |

## 작업 내역

### 요약 (커밋 순)

| 날짜 | 커밋 | 내용 |
|---|---|---|
| 2026-11-27 | `60a4bc5` | 프로젝트 구조·아키텍처 초기 구현: Expo + Kotlin 모듈, 예산 엔진·원장, 알림 파서·중복 처리, SQLite, 리스너, 위젯, 화면, CI |
| 2026-11-27 | `0843d4e` | EAS 프로젝트 `@lcm2/dailyroll` 연결, 줄바꿈 규칙 |
| 2026-11-27 | `cc029d0` | 저장소 Robolectric 통합 테스트 17개, gesture-handler 자동 링크 제외, 미사용 알림 권한 제거, 첫 EAS APK 빌드 결과 기록 |
| 2026-11-27 | `208760f` · `f4793d4` | README 결과 표 정리, 현재 상태·로드맵, `eas:production` 스크립트 |
| 2026-11-30 | `1faf10a` | 브랜드 디자인 시안 적용: 전체 화면·위젯 리디자인, 앱 아이콘·스플래시 |
| 2026-11-30 | `35a7068` · `ced6283` | 디자인 적용 작업 내역·검증 결과 기록, APK 설치 방법 |
| 2026-11-30 | `ef059fa` | 한 달 50만 원 예산, 카카오뱅크 카드(앱 푸시·문자)만 수집 + 중복 방지, 개발자 기능 제거, 하단 버튼 겹침 수정, 문구 정리 |
| 2026-11-30 | `2877190` | 일반 사용자용 EAS 빌드 기록 |
| 2026-12-01 | `f8c5348` · `111a18c` | 예산을 '한 달 50만 원에서 빼기' 방식으로 변경(하루 권장 사용액·쓰는 속도 기준 주의), 빌드 기록 |

EAS 빌드 기록: 첫 빌드 `662d91a6`(2026-11-27), 디자인 적용 빌드 `dabbbc3f`(2026-11-30), 일반 사용자용 빌드 `1c022ca0`(2026-11-30), 월 예산 차감 방식 빌드 `30697903`(2026-12-01, 성공·INTERNET 권한 없음 확인) — https://expo.dev/accounts/lcm2/projects/dailyroll/builds

### 2026-12-01 — 하루 할당 누적 대신 "한 달 50만 원에서 빼기" 방식

**구현 완료**
- `MonthlyBudgetSchedule`: 매달 1일에 한 달 예산 전액으로 시작, 결제마다 차감(하루치 누적 제거). 월 중간 금액 변경은 이번 달 남은 금액에 바로 반영
- 스냅샷에 남은 날 수·하루 권장 사용액 추가, 상태 기준을 "쓰는 속도"로 변경(남은 날 비율만큼의 예산 × 80% 미만이면 주의)
- 홈: "이번 달 남은 금액" + "한 달 500,000원 중" + 하루 권장 안내, 타일 "내일 예상" → "하루 권장 · N일 남음"
- 위젯: "이번 달 남은 금액", "하루 약 X원 · N일 남음", 말일에는 "내일(새 달) 500,000원으로 시작"
- 설정·온보딩·리포트 문구를 차감 방식에 맞게 수정(이월·누적 표현 제거)

**실행한 명령과 실제 결과**

| 명령 | 결과 |
|---|---|
| `npm run test:core` | 통과 — 97개 |
| `npm run test:native` · `npm run android:lint` | 통과 — 115개 · Lint 오류 0, 경고 31 |
| `npm run typecheck` · `npm run lint` · `npm test` | 통과 (Jest 13개) |

### 2026-11-30 — 일반 사용자용 정리 (한 달 50만 원 · 카카오뱅크 카드만 · 하단 겹침 수정)

**구현 완료**
- **한 달 예산 50만 원 기준**: `MonthlyBudgetSchedule` 가 그 달 일수로 나눠 매일 쌓음(말일 정확히 50만 원, 원 단위 끝수 없음). 설정에서 금액 변경 시 오늘부터 적용,
  하루치 미리보기 표시. DB v2 마이그레이션(`monthly_budget_history`)
- **카카오뱅크 카드 결제만 수집**: 사용자가 보내준 실제 결제 문자 형식(`[Web발신] [카카오뱅크] 카드결제 / 임*명(3319) / 11/23 19:15 / 62,000원 / 가맹점`)을
  읽도록 삼성·구글 메시지 앱 알림 추가(문자 읽기 권한 불필요), 삼성월렛 제외. 이름 마스킹·카드 끝자리·`카드결제`/`카드취소`·`[Web발신]` 처리, 승인 거절은 결제 아님
- **문자 + 앱 푸시 중복 방지**: 같은 금액·유형 3분 이내 다른 출처 알림은 가맹점(포함 관계)·카드 끝자리로 같은 결제 판정 후 병합, 후보가 하나면 병합,
  가맹점·카드가 다르면 별개 결제. 같은 금액 연속 결제 2건은 2건으로 유지. 병합 시 빠진 가맹점·카드 끝자리 보완
- **개발자 기능 제거**: 시뮬레이터, 개발자 모드, 파싱 테스트 화면·네이티브 함수, 빌드 디버그 플래그 삭제. 서버·로컬·SDK 같은 기술 용어를 일상어로 교체
- **하단 버튼 겹침 수정**: Android 15+ 전체 화면 표시에서 하단 버튼이 삼성 내비게이션 바에 가려지던 문제 → 공통 `Page`(하단 안전 영역 여백·하단 고정 버튼·키보드 회피)
  적용, 탭 바 고정 높이 제거, 떠 있는 + 버튼 위치 보정
- 홈 왼쪽 위 버튼을 금고로 변경, 설정 화면 재구성(한 달 예산·알림 읽기·위젯 금액 숨기기·보상·고정지출·개인정보 안내·전체 삭제)

**실행한 명령과 실제 결과**

| 명령 | 결과 |
|---|---|
| `npm run test:core` | 통과 — 94개(월 예산·문자 형식·문자+푸시 병합 포함) |
| `npm run typecheck` · `npm run lint` · `npm test` | 통과 (Jest 13개) |
| `npm run test:native` · `npm run android:lint` | 통과 — 112개(저장소 통합 테스트 포함) · Lint 오류 0, 경고 31 |

**미완료**: 실기기에서 하단 버튼·앱 푸시 실제 문구·문자+푸시 병합 확인

### 2026-11-30 — 브랜드 디자인 시안 적용

**구현 완료**
- 디자인 기준 이미지 보관: `assets/reference/dailyroll-design-reference.webp`, 앱 아이콘 원본 `assets/reference/dailyroll-app-icon-source.webp`
- 앱 아이콘: 원본에서 아트워크를 추출해 `assets/brand/`에 아이콘·적응형 전경·모노크롬(테마 아이콘)·스플래시 생성, `app.json` 연결
- 디자인 토큰 교체(크림 `#F2EEE7` · 딥 그린 `#3E6C5F` · 베이지 타일 `#EBE6DB` · 앰버 `#F2D9A8`, 다크 모드 차콜 계열)와 Ionicons 라인 아이콘
- 공용 컴포넌트: 알약 버튼, 원형 아이콘 버튼, 베이지 타일·지표 타일, 토글 카드, 배지, 라벨-값 행, 칩, 페이지 점, 슬라이더(네이티브 의존성 없음)
- 화면 재구성: 온보딩 3단계 동의 · 초록 헤더 홈(2x2 타일 + 세로 타임라인 + FAB) · 숫자 키패드 지출 입력 · 슬라이더 금고 잠금/해제 ·
  배지형 거래 상세(확인 박스) · 색 칸 캘린더 월간 리포트(범례·일별 내역) · 토글 카드 설정/제외 키워드 · 모노스페이스 파싱 결과 패널
- 홈 위젯: 라이트(크림 카드·초록 게이지·초록 + 버튼)/다크(차콜 카드·앰버 게이지·크림 + 버튼), 메인 위젯에 게이지·+ 버튼 추가
- 시안과 다르게 한 부분(깨진 문구 교체, 커뮤니티·프로필 탭 미추가, 키패드 `.`→`00`)과 이유는 `docs/PLANNING_NOTES.md` 11장

**실행한 명령과 실제 결과**

| 명령 | 결과 |
|---|---|
| `npm run typecheck` · `npm run lint` · `npm test` | 통과 (Jest 12개) |
| `npm run test:native` | 통과 — 99개 |
| `npm run android:lint` | 오류 0, 경고 32 |
| `npx expo prebuild` | 적응형 아이콘(전경·모노크롬)·스플래시 배경 생성 확인 |
| `eas build -p android --profile preview` | **성공** — APK 92MB |
| `aapt2 dump permissions` | INTERNET 권한 없음 유지 |

**미완료**: 실기기에서 화면·위젯 모양 확인(이 환경에 기기·에뮬레이터 없음)

### 2026-11-27 — 프로젝트 구조·아키텍처 초기 구현 (v0.1.0)

**구현 완료**
- Expo SDK 58 + React Native 0.88 프로젝트, EAS Build 프로필(development·preview APK·production AAB), minSdk 26
- 순수 Kotlin 예산 엔진: 월 단위 이월, 다음 날 재계산(월말 → 새 달), 음수 유지, 원장 이벤트 부호 규칙, 금고, 예산 변경 이력
- 무지출 스트릭(월 경계 넘음, 수집 시작 이전은 추정 안 함), 보상 환산(단가 오류 처리), 월간 리포트
- 결제 알림 파서: 필드별 추출(TITLE/TEXT/BIG_TEXT/TEXT_LINES/MessagingStyle), 다중 금액 후보·비결제 금액 문맥 제외, 승인/취소/부분취소/환불 구분,
  모호한 취소 확인 대기, 가맹점 토큰 제거 추출, 연도 없는 날짜 추정, 오탐 방지(광고·잔액·인증·결제 예정·발급·배송·입출금·일반 대화)
- 중복 처리: 같은 알림 재게시 idempotent, 같은 금액 연속 결제 보존, 다른 출처 강한 일치만 병합(출처 메타데이터 보존), 애매하면 중복 의심
- 취소·환불 원거래 연결: 미환불 잔액 검증, 부분 취소 누적, 원거래 없으면 자동 복구 안 함
- 고정지출 제외 키워드(기본 시드, 짧은 영문 단어 경계), 사용자 지정 우선, 소급 적용은 미리보기 후 명시 실행
- SQLite 저장소: 거래·원장·제외 규칙·예산 이력·정기구독(v1 스키마), UNIQUE 기반 idempotent, 단일 트랜잭션, 인덱스, 원본 파싱값 별도 보관
- NotificationListenerService: 허용 목록·앱 내 동의 이후만 처리, 백그라운드 단일 스레드, 연결/해제 상태 기록·재바인드 요청, 민감정보 없는 로그
- 홈 위젯(RemoteViews): 컴팩트·와이드(사용량 바)·메인(헤더·내일 예상·스트릭·계산 시각), 라이트/다크, 권한 없음·연결 끊김·확인 필요·0원·초과·
  금액 숨기기·초기 설정 전 상태, 새로고침·`+`(지출 입력)·대시보드 이동, 자정 부정확 알람·시간대 변경 갱신
- 화면: 온보딩(목적·처리 항목·저장 위치·외부 전송·한계 고지 후 명시적 동의), 홈 대시보드(수집 상태·메인 금액·내일 예상·금고·스트릭·보상·
  확인 필요·오늘 타임라인·FAB), 거래 확인·수정·예산 포함/제외·무시, 수동 지출, 금고 잠금/해제, 월간 리포트(캘린더 기호+접근성 설명),
  설정(권한·마지막 감지·하루 예산·보상·위젯 금액 숨기기·데이터 전체 삭제·개발자 모드), 파싱 테스트·시뮬레이터, 제외 키워드 관리
- 개인정보: 릴리스 INTERNET 권한 제거, `allowBackup=false` + dataExtractionRules, 알림 원문 미저장, `NotificationText.toString()` 마스킹
- CI(GitHub Actions): 코어 Kotlin 테스트 + typecheck·lint·Jest

**실행한 명령과 실제 결과**

| 명령 | 결과 |
|---|---|
| `npm run test:core` (tools/core-jvm) | 통과 — 82개 |
| `npm run test:native` (Android 모듈, Robolectric 저장소 테스트 17개 포함) | 통과 — 99개 |
| `npm run android:lint` (:dailyroll-native:lintDebug) | 오류 0, 경고 31(KTX 권장·하드코딩 문자열·작은 sp 등) |
| `npm run typecheck` · `npm run lint` · `npm test` | 통과 (Jest 12개) |
| `eas build -p android --profile preview` | **성공** — APK 91MB, targetSdk 36 / compileSdk 37 |
| `aapt2 dump permissions` (preview APK) | INTERNET 권한 없음 확인, allowBackup=false·dataExtractionRules·리스너·위젯 포함 |
| 로컬 `assembleDebug` (Windows) | 실패 — RN 서드파티 C++ 경로가 Windows 260자 제한 초과(코드 문제 아님). APK 는 EAS 로 빌드 |

- 빌드 중 수정: expo-router 의 선택적 의존성 `react-native-gesture-handler`(Drawer 전용, 미사용)를 autolinking 에서 제외, 미사용 `POST_NOTIFICATIONS` 권한 제거
- EAS 프로젝트: `@lcm2/dailyroll` (원격 키스토어 사용)

**미완료 항목과 원인**
- 실기기 QA 전체 — 이 작업 환경에서 갤럭시 기기·실제 카카오뱅크 알림을 사용할 수 없음
- 파서 규칙 확정 — 실제 알림 원문 샘플이 없어 기획서 예시를 fixture 로만 사용, 애매하면 `확인 필요`로 보내도록 구현
- 정기구독 알림·내보내기 — P1/P2 범위로 이번 단계에서 제외

## 앞으로 할 일 (로드맵)

### 1단계 — 실기기 검증 (가장 먼저)
- [ ] preview APK 를 갤럭시에 설치해 `docs/TESTING.md` 실기기 QA 체크리스트 수행
- [ ] 카카오뱅크 **앱 푸시** 실제 문구 확인(문자 형식은 반영 완료) — 푸시가 "확인 필요"로 빠지거나 두 번 기록되면 문구를 받아 fixture 추가
- [ ] 허용 목록 패키지명(`com.kakaobank.channel` 등) 실기기에서 확정
- [ ] 위젯 크기별(2x1·4x1·4x2) 잘림·라이트/다크·리사이즈 확인 후 레이아웃 조정
- [ ] 새 디자인 화면을 실기기에서 시안(`assets/reference/dailyroll-design-reference.webp`)과 비교해 간격·글자 크기 조정
- [ ] 알림 리스너 연결 끊김 빈도와 자정 갱신 지연 시간 기록, 필요하면 배터리 최적화 안내 문구 보강
- [ ] `adb logcat` 으로 금액·가맹점이 로그에 남지 않는지 확인

### 2단계 — P1 기능
- [ ] 정기구독 CRUD 화면 + 결제 3일 전 알림(WorkManager, `POST_NOTIFICATIONS` 권한을 이때 추가·요청, 31일 결제일은 말일 처리)
- [ ] 월간 리포트에서 날짜를 눌러 그날 거래 목록 보기
- [ ] 거래 목록 전체 보기·검색(오늘 외 날짜)
- [ ] 확인 필요 거래에서 원거래를 직접 골라 취소·환불 연결
- [x] 앱 아이콘·스플래시 (2026-11-30)
- [ ] 위젯 선택 화면용 미리보기 이미지
- [ ] Android Lint 경고 31건 정리(하드코딩 문자열 → 리소스, KTX 확장 사용 등)

### 3단계 — P2 (사용자 피드백 이후)
- [ ] CSV/JSON 내보내기·가져오기(민감 정보 경고, 사용자가 저장 위치 선택)
- [ ] 월말 잔액 이월·초과액 차감 정책 선택 옵션(계산 엔진은 정책 분리 구조로 준비됨)
- [ ] 다른 카드사·은행 알림 포맷 추가(`NotificationSourceRegistry` 확장)
- [ ] 주 예산·월 예산 등 다른 예산 모드, 카테고리 분류
- [ ] 필요 시 DB 암호화 검토(라이브러리·키 관리·마이그레이션 영향 평가 후)

### 출시 준비
- [ ] Play 제출용 AAB 빌드: `npm run eas:production`
- [ ] Google Play Data safety·개인정보 처리방침에 실제 데이터 처리 방식(기기 내 저장, 외부 전송 없음, 알림 접근 목적) 반영
- [ ] 알림 접근 권한 사용 사유 심사 대응 문서 작성
