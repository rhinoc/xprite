---
published: 2026-12-25
updated: 2027-01-01
---

# 레이어를 유지하면서 PSD를 Aseprite로 옮기는 방법

데스크톱 Aseprite는 기본 기능으로 PSD를 열 수 없습니다. [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)에서 `.psd`나 `.psb`를 열고 `.aseprite`로 저장하면 Aseprite에서 이어 그릴 수 있습니다. Xprite는 무료 오픈 소스 편집기입니다. 편집기 코드에는 GPL-2.0-only 라이선스가 적용되며 변환은 브라우저 안에서 끝납니다.

배경과 인물을 따로 그린 그림을 PNG 한 장으로 내보내면 인물만 옮기려 해도 다시 오려 내야 합니다. 원본 PSD를 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)에서 열면 인물 레이어만 골라 옮길 수 있습니다.

## Aseprite로 그림을 옮기는 네 가지 방법

| | Xprite | aseprite-psd | Lua 스크립트 | PNG 내보내기 |
| --- | --- | --- | --- | --- |
| 가격 | 🆓 무료 오픈 소스 | 🆓 무료 오픈 소스 | 🆓 무료 오픈 소스 | 🆓 무료 |
| 준비 | ✅ 브라우저에서 열기 | ⚠️ 확장 설치 | ⚠️ 스크립트 설치 | ✅ 원본 앱에서 내보내기 |
| 입력 | ✅ PSD, PSB | ✅ PSD, PSB | ⚠️ 일부 8비트 PSD | ⚠️ PNG로 변환 |
| 레이어 | ✅ 중첩 그룹 | ✅ 그룹 | ⚠️ 기본 그룹 | ❌ 한 장으로 합침 |
| 애니메이션 | ✅ 프레임과 비디오 샘플링 | ✅ 프레임 애니메이션 | ❌ 한 프레임 | ⚠️ PNG 시퀀스 |
| PSD 내보내기 | ❌ 불가 | ✅ PSD, PSB | ⚠️ 별도 스크립트 | ❌ 불가 |

Photoshop으로 다시 보낼 때는 양방향 변환을 지원하는 [aseprite-psd](https://github.com/minerva-studio/aseprite-psd)가 편합니다. 명령줄 도구로 여러 파일을 한꺼번에 처리할 수도 있습니다. [Tin-01의 Lua 스크립트](https://github.com/Tin-01/aseprite-psd-scripts)는 함께 제공되는 내보내기 스크립트가 만든 8비트 RGB 또는 RGBA 파일을 다시 읽는 용도입니다.

## 브라우저에서 .aseprite로 저장하기

1. [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)의 파일 메뉴에서 PSD나 PSB를 엽니다.
2. 타임라인에서 그룹을 펼치고 인물 레이어를 껐다 켜면서 그림자와 윤곽을 확인합니다. 애니메이션은 프레임마다 표시 시간도 확인합니다.
3. **파일 → 다른 이름으로 저장 → 파일 관리자**에서 `.aseprite`로 저장합니다. [Aseprite 뷰어](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)에서 레이어를 확인하거나 PNG와 GIF로 내보낼 수 있습니다.

## 변환한 뒤에도 수정할 수 있는 항목

그룹 구조와 표시 상태, 잠금, 슬라이스가 남습니다. 곱하기와 스크린 등 혼합 모드 19종은 바꿀 수 있습니다. 선형 번을 비롯한 8종은 불러올 때 아래 레이어와 섞은 색이 픽셀에 남습니다. 나중에 배경을 바꿔도 색이 다시 계산되지 않습니다.

픽셀 마스크와 벡터 마스크, 클리핑 마스크, 지원되는 레이어 스타일은 픽셀에 반영됩니다. 곡선과 레벨 등 조정 레이어 15종을 처리하며 숨겼거나 지원하지 않는 조정 레이어는 건너뜁니다. 글자나 패스, 그림자 각도를 수정하려면 원본을 보관하세요.

캔버스는 가로와 세로 각각 32,768픽셀, 전체 6,400만 픽셀까지 허용됩니다. 그룹을 합해 최대 256개 레이어이며 파일 크기와 디코딩 후 메모리 사용량에도 제한이 있습니다. 프레임 애니메이션은 최대 4,096프레임입니다. 비디오 타임라인에서는 작업 구간을 균등하게 나눠 최대 240프레임을 추출합니다.

## 원본 앱에서 파일 준비하기

Photoshop과 Clip Studio Paint에서는 레이어를 유지한 채 PSD나 PSB로 저장합니다. Clip Studio Paint에서 그린 애니메이션은 프레임마다 번호를 붙여 PNG 시퀀스로 내보내면 됩니다.

Procreate에서는 **동작 → 공유 → PSD**로 파일 앱에 저장한 뒤 Safari에서 불러옵니다. [iPad에서 편집하는 방법](/ko/compare/aseprite-on-ipad/)도 참고하세요.

## 자주 묻는 질문

### Aseprite에서 PSD를 바로 열 수 있나요?

기본 기능으로는 열 수 없습니다. 먼저 변환하거나 [aseprite-psd](https://github.com/minerva-studio/aseprite-psd)를 설치하세요.

### 플러그인 없이 PSD 레이어를 가져오려면 어떻게 하나요?

[Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite)에서 레이어가 있는 PSD를 열고 `.aseprite`로 저장하세요.

### 그룹과 마스크, 스타일, 프레임 애니메이션은 유지되나요?

그룹과 프레임은 계속 편집할 수 있습니다. 지원하는 마스크와 스타일은 픽셀에 결과가 남습니다.

### Aseprite나 Xprite에서 PSD로 내보낼 수 있나요?

Xprite는 PSD와 PSB를 읽기만 합니다. 내보낼 때는 데스크톱 Aseprite에서 aseprite-psd를 사용하세요.

### Photoshop의 `.ase` 파일이 열리지 않는 이유는 무엇인가요?

Adobe Swatch Exchange의 `.ase`는 색상 견본 파일입니다. Aseprite는 같은 확장자를 그림 프로젝트에 씁니다.

### 변환할 때 PSD가 업로드되나요?

아니요. 원본을 읽고 새 파일을 만드는 작업은 모두 기기에서 처리합니다.

---

[Xprite에서 PSD 열기](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [Aseprite 뷰어](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [브라우저 편집기 비교](/ko/compare/aseprite-online/) · [Aseprite 프로젝트 편집](/ko/features/aseprite-projects/)
