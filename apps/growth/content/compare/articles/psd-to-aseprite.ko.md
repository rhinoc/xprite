---
published: 2026-12-25
updated: 2026-12-25
---

# 에이스프라이트 PSD 안 열림? 무료 온라인 .aseprite 변환

데스크톱 에이스프라이트(Aseprite)는 `.psd`와 `.psb` 파일을 기본으로 열지 못합니다. 포토샵 파일을 그대로 끌어다 놓으면 오류가 나거나 인식되지 않습니다. 포토샵, 프로크리에이트, 클립 스튜디오 페인트의 레이어 파일을 플러그인 설치나 PNG 수동 분할 없이 Aseprite로 옮기려면 브라우저에서 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)를 여세요. 무료·무가입으로 PSD/PSB를 기기 로컬에서 바로 읽어 레이어, 그룹, 마스크, 스타일, 프레임 애니메이션을 유지한 채 `.aseprite`로 저장할 수 있습니다. 서버 업로드는 없습니다.

작업 흐름에 맞는 방법을 선택하세요.

- **플러그인 없이 온라인으로 PSD/PSB를 `.aseprite`로 변환:** 브라우저에서 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)를 무료로 여세요. 설치·로그인 없이 기기 안에서 처리됩니다.
- **데스크톱 Aseprite 안에서 작업하거나 `.aseprite`를 `.psd`로 다시 내보내기:** 오픈소스 확장 [aseprite-psd](https://github.com/minerva-studio/aseprite-psd)를 설치하거나 PSD 내보내기를 지원하는 Novaboard, Resprite를 사용하세요.
- **레이어 없이 정지 이미지나 몇 프레임만 가져오기:** 원본 앱에서 PNG 또는 PNG 시퀀스로 내보낸 뒤 Aseprite에 끌어다 놓습니다.

## 에이스프라이트에서 PSD 가져오는 4가지 방법 비교

|                         | Xprite                     | aseprite-psd                 | Lua 스크립트            | 수동 PNG                |
| ----------------------- | -------------------------- | ---------------------------- | ----------------------- | ----------------------- |
| 가격                    | 🆓 무료                    | 🆓 무료 오픈소스             | 🆓 무료 오픈소스        | 🆓 무료                 |
| 설치                    | ✅ 브라우저에서 바로 실행  | ⚠️ 데스크톱과 확장 설치 필요 | ⚠️ 스크립트 폴더 복사   | ✅ 플러그인 불필요      |
| 지원 형식               | ✅ PSD 및 PSB              | ✅ PSD 및 PSB                | ⚠️ 주로 8비트 기본 PSD  | ❌ 먼저 PNG 변환 필요   |
| 레이어와 그룹           | ✅ 그룹과 블렌드 모드 유지 | ✅ 그룹과 불투명도 유지      | ⚠️ 기본 레이어와 그룹   | ❌ 레이어 병합됨        |
| 마스크·효과·보정 레이어 | ✅ 시각 결과 그대로 베이크 | ⚠️ 복잡한 PS 기능 손실       | ❌ 보통 건너뜀          | ⚠️ 수동 평탄화 필요     |
| 애니메이션 타임라인     | ✅ 프레임·비디오 타임라인  | ✅ 포토샵 프레임 애니메이션  | ❌ 대부분 단일 프레임   | ⚠️ 프레임별 시퀀스 출력 |
| `.aseprite` 저장        | ✅ 바로 `.aseprite` 저장   | ✅ Aseprite 안에서 저장      | ✅ Aseprite 안에서 저장 | ✅ 가져온 뒤 저장       |
| `.psd`로 다시 내보내기  | ❌ 미지원                  | ✅ PSD/PSB 내보내기 지원     | ⚠️ 별도 내보내기 스크립트 | ❌ 미지원               |

데스크톱 Aseprite 확장을 쓴다면 `aseprite-psd`는 더블클릭 열기가 아니라 `File → Import → Import PSD/PSB...`, `File → Export → Export PSD/PSB...` 메뉴로 동작합니다. `import from psd.lua` 같은 Lua 스크립트는 `File → Scripts → Open Scripts Folder`에 넣어 실행하며, 보통 8비트 RGB/RGBA 기본 레이어만 지원합니다.

## 플러그인 없이 3단계로 PSD를 .aseprite로 온라인 변환

포토샵이나 Aseprite 플러그인을 설치하지 않고도 브라우저에서 레이어가 유지된 `.aseprite` 파일을 만들 수 있습니다.

1. [Xprite 에디터](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)를 열고 **파일 → 열기…**를 누르거나 `.psd`, `.psb` 파일을 창에 끌어다 놓습니다. 디코딩은 브라우저 로컬에서 처리되며 파일이 업로드되지 않습니다.
2. 레이어 패널과 타임라인을 확인합니다. 중첩 레이어 그룹, 표시 여부, 잠금, 슬라이스, 19가지 표준 블렌드 모드가 유지됩니다. 픽셀 마스크, 벡터 마스크, 클리핑 마스크, 주요 보정 레이어 15종, 그림자·획·광선 같은 레이어 스타일과 포토샵 전용 블렌드 모드 8종은 화면 결과 그대로 픽셀에 베이크되며, 프레임 애니메이션과 비디오 타임라인도 프레임으로 분할됩니다.
3. Xprite에서 바로 픽셀과 프레임을 다듬거나 **파일 → 다른 이름으로 저장 → 파일 관리자**로 `.aseprite` 파일을 저장해 데스크톱 Aseprite에서 열면 됩니다.

가져오기 전 두 가지 한계를 확인하세요.

- **비파괴 기능은 래스터화됩니다:** 마스크, 클리핑 마스크, 레이어 스타일, 보정 레이어, 벡터 도형, 텍스트 레이어는 일반 픽셀 레이어로 변환되며 포토샵의 실시간 설정값은 남지 않습니다.
- **크기·레이어·프레임 제한:** 한 변이 32,768픽셀을 넘거나 레이어 256개, 프레임 4,096개를 초과하는 파일은 열 수 없습니다. 비디오 타임라인은 최대 240프레임까지 샘플링됩니다.

변환한 `.aseprite`를 빠르게 확인하거나 PNG·GIF만 뽑으려면 [Aseprite 뷰어](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)를 사용하세요.

## 포토샵, 프로크리에이트, 클립 스튜디오 페인트 레이어를 Aseprite로 옮기기

다른 그림 앱에서 러프나 파츠를 나눈 뒤 `.psd`를 거쳐 Aseprite로 가져오는 작업에도 바로 쓸 수 있습니다.

- **포토샵(Photoshop):** `.psd`나 대용량 `.psb`로 저장해 Xprite에 끌어다 놓으면 바로 `.aseprite`로 변환됩니다. 예전처럼 포토샵의 **파일 → 내보내기 → 레이어를 파일로**로 PNG를 하나씩 뽑아 다시 쌓을 필요가 없습니다. 도트 정리 전이라면 목표 픽셀 크기로 줄여서 가져오는 편이 깔끔합니다.
- **프로크리에이트(iPad):** **동작 → 공유 → PSD**로 아이패드 파일 앱에 저장한 뒤 Safari에서 Xprite를 열어 불러오세요. 아이패드에서 `.aseprite`를 계속 편집하려면 [아이패드 Aseprite](/compare/aseprite-on-ipad/) 비교를 참고하세요.
- **클립 스튜디오 페인트(CSP):** **파일 → 다른 이름으로 저장**에서 `.psd`나 `.psb`를 고르면 레이어와 폴더가 유지됩니다. 다만 CSP 타임라인은 포토샵 프레임 애니메이션 형식으로 저장되지 않으므로 프레임 애니메이션은 PNG 시퀀스로 내보내는 것이 안전합니다.

## aseprite-psd, Novaboard, Resprite가 더 적합한 경우

Xprite는 현재 **PSD/PSB → `.aseprite`** 단방향 변환에 집중합니다. 아래 상황에서는 다른 도구가 더 알맞습니다.

- **`.aseprite`를 `.psd`로 내보내야 할 때:** Xprite는 아직 `.psd` 내보내기를 지원하지 않습니다. 포토샵, Live2D, Spine 등에 레이어 PSD를 넘겨야 한다면 양방향을 지원하는 [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) 확장, 웹 기반 [Novaboard](https://marcel0ll.itch.io/novaboard), 또는 네이티브 앱 Resprite를 사용하세요.
- **수십 개 파일을 일괄 변환·자동화할 때:** 대량 변환 파이프라인에는 `aseprite-psd`에 포함된 CLI 도구와 Aseprite 스크립트 조합이 훨씬 빠릅니다.
- **텍스트나 색 보정을 계속 고쳐야 할 때:** 구도나 글자가 확정되기 전에는 포토샵, Photopea, 클립 스튜디오 페인트에서 마무리한 뒤 픽셀 에디터로 넘기는 편이 효율적입니다.

## 자주 묻는 질문

### 에이스프라이트는 PSD 파일을 기본으로 지원하나요?

아니요. 데스크톱 Aseprite는 `.ase`, `.aseprite`, PNG, GIF 등만 기본 지원하며 내장 `.psd` 리더가 없습니다. Xprite 같은 PSD 지원 브라우저 에디터로 `.aseprite`로 변환하거나 `aseprite-psd` 확장을 설치해야 합니다.

### 플러그인 없이 PSD 레이어를 Aseprite로 가져오려면 어떻게 하나요?

브라우저에서 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)를 열어 `.psd`나 `.psb` 파일을 끌어다 놓은 뒤 **파일 → 다른 이름으로 저장 → 파일 관리자**로 `.aseprite`를 저장하세요. 데스크톱 Aseprite에서 레이어가 유지된 채 열립니다.

### PSD를 가져올 때 레이어 그룹, 마스크, 스타일, 애니메이션이 유지되나요?

네. 중첩 레이어 그룹, 표시 여부, 슬라이스, 19가지 표준 블렌드 모드, 포토샵 프레임·비디오 타임라인이 유지됩니다. 마스크, 클리핑, 보정 레이어 15종, 주요 레이어 스타일은 화면 결과대로 픽셀 레이어에 베이크됩니다.

### Aseprite나 Xprite에서 `.aseprite`를 PSD로 내보낼 수 있나요?

Xprite는 아직 `.psd` 내보내기를 지원하지 않습니다(가져오기: PSD/PSB, 내보내기: `.aseprite`, PNG, GIF, APNG, WebP, 스프라이트 시트). `.psd`로 내보내려면 데스크톱 Aseprite에 `aseprite-psd` 확장을 설치하거나 Novaboard, Resprite를 사용하세요.

### 포토샵 `.ase` 파일과 Aseprite `.ase` 파일이 서로 안 열리는 이유는 무엇인가요?

확장자만 우연히 같을 뿐 전혀 다른 형식입니다. 포토샵의 `.ase`는 Adobe Swatch Exchange 색상 팔레트 파일이며 레이어 이미지가 아닙니다. 포토샵 레이어를 옮길 때는 `.psd`나 `.psb`로 저장하세요.

### 브라우저에서 PSD를 온라인 변환하면 서버에 업로드되나요?

아니요. Xprite는 PSD 해석과 `.aseprite` 생성을 모두 브라우저 안의 기기 로컬에서 처리하며 파일은 서버로 전송되지 않습니다.

---

지금 바로 [Xprite에서 PSD 무료 변환](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)을 해 보거나 [Aseprite 뷰어](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)로 `.aseprite` 파일을 확인하세요. 브라우저 도구 비교는 [온라인 Aseprite](/compare/aseprite-online/), 호환성 안내는 [Aseprite 프로젝트 편집](/features/aseprite-projects/)에서 볼 수 있습니다.
