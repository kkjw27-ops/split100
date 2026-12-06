# SPLIT 100 — UI_GUIDE.md (초안)

> UI를 건드릴 때의 기준 문서입니다. **색상·폰트·간격 값은 `style.css` 맨 위 `:root`가 기준**이며, 이 문서는 그 값을 어디에 어떻게 쓰는지 설명합니다.
> 기능 작업을 요청할 때는 "UI/스타일은 변경하지 마"라고 함께 지시하세요.

## 1. 전체 원칙

- **다크 테마, 모바일 세로 화면 우선.** 앱 폭은 최대 `480px`, 가운데 정렬.
- 포인트 컬러는 **RED(`#ff3b5c`)와 BLUE(`#2d7ff9`)** 두 가지. 배경 상단은 파란 빛, 하단은 빨간 빛이 은은하게 번지는 그라데이션.
- 화면은 항상 한 화면 안에서 끝난다(`overflow: hidden`). 스크롤이 필요한 영역(모드 카드 목록, 랭킹 목록, 모달)만 내부 스크롤.
- 큰 모서리(`rounded-2xl` 중심), 굵은 글씨(`font-black`), 숫자는 `tabular-nums`로 폭 고정.
- 탭 가능한 요소는 눌렀을 때 `active:scale-95`로 살짝 줄어든다. 플레이 버튼은 `scale(0.955)` + 밝기 증가.
- 안전 영역(`env(safe-area-inset-*)`)을 항상 고려한다.

## 2. 색상

`:root` 토큰:

| 토큰 | 값 | 용도 |
|---|---|---|
| `--bg` | `#0b0e17` | 앱 배경 |
| `--card` | `#141928` | 카드, 모달, 버튼 배경 |
| `--card-2` | `#1a2136` | 보조 카드 (예비) |
| `--border` | `rgba(255,255,255,0.09)` | 모달 테두리 |
| `--text` | `#f8fafc` | 기본 글자색 |
| `--red` / `--blue` | `#ff3b5c` / `#2d7ff9` | 포인트 컬러, 로고·시작 버튼 그라데이션 |
| `--red-light/dark` | `#ff5674` / `#e11d48` | RED 블록 그라데이션 |
| `--blue-light/dark` | `#4b96ff` / `#1d5fd6` | BLUE 블록 그라데이션 |
| `--gold` | `#fbbf24` | 강조(타이머·랭크 아이콘 등과 같은 계열) |
| `--switch-on/off` | `#22c55e` / `#334155` | 설정 토글 |
| `--modal-backdrop` | `rgba(5,8,15,0.80)` | 모달 뒤 어두운 막 (+ blur 8px) |
| `--toast-bg` | `rgba(20,25,40,0.96)` | 토스트 |

HTML/JS 안의 Tailwind 클래스에도 같은 색이 직접 쓰인다(예: `bg-[#141928]` = `--card`). 이 부분은 아직 변수로 연결되어 있지 않으니, 카드 색을 바꾸려면 `:root`와 Tailwind 클래스를 **함께** 확인해야 한다.

텍스트 보조색은 Tailwind slate 계열(`text-slate-300/400/500`), 성공/무료는 emerald, 경고·강조는 amber, 오류는 rose.

## 3. 폰트와 글자 크기

- 폰트: `--font-base` = Inter → 시스템 폰트(Apple SD Gothic Neo, Noto Sans KR) 순.
- 크기 기준(Tailwind):

| 용도 | 스타일 |
|---|---|
| 메인 로고 `SPLIT 100` | `text-5xl font-black`, `100`은 RED→BLUE 그라데이션 글자 |
| 게임 시작 버튼 | `text-xl font-black` |
| RED/BLUE 버튼 글자 | `text-2xl font-black tracking-wider` |
| HUD 숫자(남은 블록/시간) | `text-lg font-black tabular-nums`, 시간은 `text-amber-400` |
| HUD 라벨 | `text-[9px] uppercase tracking-wider font-bold` |
| 결과 시간 | `text-4xl font-black tabular-nums` |
| 모달 제목 | `text-base font-extrabold` |
| 독 버튼 라벨 | `text-[11px] font-bold` |
| 보조 설명 | `text-xs` ~ `text-[11px]`, `text-slate-400` |

## 4. 간격과 크기

`:root` 토큰:

| 토큰 | 값 | 의미 |
|---|---|---|
| `--space-screen-x` | `16px` | 화면 좌우 여백 |
| `--space-screen-top / bottom` | `12px / 14px` | 메인·모드 화면 상하 최소 여백 |
| `--space-play-top` | `10px` | 플레이 화면 상단 여백 |
| `--space-stage-bottom` | `14px` | 블록 스택과 날아가는 잔상의 하단 기준 |
| `--space-padrow-top / bottom` | `8px / 16px` | RED/BLUE 버튼 영역 여백 |
| `--space-modal-backdrop` | `16px` | 모달 바깥 여백 |
| `--space-modal-card` | `20px` | 모달 안쪽 여백 |
| `--modal-max-width` | `400px` | 모달 카드 최대 폭 |
| `--radius-modal` | `24px` | 모달 모서리 |
| `--block-width` | `min(58vw, 224px)` | 게임 블록 폭 |
| `--block-height` | `clamp(70px, 10.2vh, 88px)` | 게임 블록 높이 |

## 5. 버튼 규격

| 버튼 | 크기/모양 |
|---|---|
| **RED / BLUE 패드** | 높이 `h-20`(sm 이상 `h-24`), `rounded-2xl`, 2열 그리드 `gap-3`. RED `#ff4d6d→#d91a42`, BLUE `#3d8bfd→#1a56cc`, 흰색 25% 테두리 + 같은 색 그림자 |
| **게임 시작** | 폭 100%(최대 300px), `py-4 rounded-2xl`, RED→BLUE 가로 그라데이션, 플레이 아이콘 포함 |
| **하단 독(설정/상점/랭크)** | 3열 그리드 최대 300px, `py-3 rounded-2xl`, 아이콘 22px + 라벨 |
| **상단 알약(플레이어/테마)** | `px-3 py-2 rounded-full text-xs font-semibold`, 배경 `#141928` |
| **모달 주 버튼** | `py-3 rounded-xl text-sm font-extrabold`(동의 등), RED→BLUE 그라데이션은 "완료/새 도전" |
| **모달 닫기** | `px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-bold` |
| **토글 스위치** | 52×28px, 썸 22px |

## 6. 화면별 레이아웃

**메인 화면**: 위(플레이어 알약 · 테마 알약) / 가운데(RED·BLUE 로고 블록 + 구분선, 타이틀, 시작 버튼, 로고 블록은 좌우로 벌어지는 2초 반복 애니메이션) / 아래(설정·상점·랭크 독). 타이틀 아래에 부제목을 넣지 않는다.

**모드 선택 화면**: 상단 바(홈 · 제목 · 플레이어) / 세로 스크롤 카드 목록 / 하단 힌트. 맨 위에 **데일리 100 카드**(앰버 강조 테두리), 그 아래 30·50·100 카드. 카드에는 화살표 아이콘을 넣지 않는다. 카드 하단에 1위 기록(동물 아이콘, 국기, 닉네임, 시간).

**플레이 화면** (세 층, 순서와 레이어 고정):
1. HUD (`z-index: 40`, 터치 가능): 나가기 버튼 / 남은 블록 / 시간
2. 스테이지 (`z-index: 1`, `pointer-events: none`): 블록 스택이 아래부터 쌓임, 위쪽 30%는 배경색으로 페이드되는 마스크
3. 패드 영역 (`z-index: 50`, 터치 가능): RED 왼쪽, BLUE 오른쪽
→ 스테이지가 터치를 가로채지 않도록 `pointer-events: none` 유지가 필수.

**모달**: 화면 전체 어두운 막 + 중앙 카드. 카드 높이는 `88dvh` 이하, 넘치면 내부 스크롤. 배경 클릭으로는 닫히지 않는다(로그인 모달 등).

레이어 순서: 모달 60 → 결과·About 65 → 광고 75 → 공유 미리보기 85 → 토스트 95.

## 7. 블록과 테마

- 공통: 같은 크기의 블록(`uniform-block-size`), 대기 블록은 약간 투명(0.84~0.94), 현재 블록은 흰 포커스 링.
- 테마 6종(모두 무료): `classic`(모서리 20px) · `brick`(알약형 + 줄무늬) · `leaf`(잎 모양 + 잎맥) · `crystal`(육각 클립) · `wood`(나뭇결 + 점선 안쪽 테두리) · `bubble`(둥근 젤리 + 하이라이트).
- 정답 입력 시 블록이 좌/우로 날아가는 짧은 잔상(약 0.19초, 낙엽 테마는 0.28초 펄럭임). **전체 화면 색 번쩍임은 쓰지 않는다.**

## 8. 새 UI를 추가할 때

1. 먼저 기존 컴포넌트(버튼, 모달, 알약, 카드)를 그대로 재사용한다.
2. 색·간격·폰트는 `:root` 토큰을 쓰고, 새 값이 꼭 필요하면 `:root`에 토큰을 추가한 뒤 사용한다.
3. 터치 영역은 최소 약 40px 이상을 유지한다.
4. 새 문구는 `I18N`에 ko/en 모두 추가한다.
5. 플레이 화면에는 위 세 층 구조 외의 요소를 추가하지 않는다.
