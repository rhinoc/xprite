---
published: 2026-10-23
updated: 2027-01-01
---

# AI로 만든 픽셀 아트의 격자를 맞추는 방법

캐릭터의 눈을 확대해 보세요. 눈동자는 8 × 8픽셀인데 바로 옆 칸은 너비가 7픽셀이고 그다음은 9픽셀입니다. 그림 전체를 8분의 1로 줄이면 한 칸 두께의 눈매가 중간에 끊길 수 있습니다.

칸이 줄지어 보인다면 [AI 픽셀 아트 수정](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)에서 격자를 찾아 한 칸을 한 픽셀로 복원할 수 있습니다. 사진이나 일러스트라면 [이미지를 픽셀 아트로](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)에서 완성할 크기를 먼저 정하세요. 두 도구 모두 무료 오픈 소스 편집기 Xprite에서 제공하며 브라우저에서 실행됩니다.

## 최근접 이웃 방식으로 축소하면 가는 선이 사라지는 이유

32 × 32 그림을 최근접 이웃 방식으로 256 × 256까지 키우면 모든 칸이 8 × 8이 됩니다. 한 칸 안에서는 어디를 찍어도 같은 색이라 원래 크기로 줄이기 쉽습니다.

가장자리를 몇 열 잘라 내거나 칸마다 너비가 달라지면 일정한 간격으로 색을 뽑을 때 선 옆의 배경색을 고를 수 있습니다. [격자 복원 도구](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)는 먼저 칸의 간격과 시작점을 추정한 다음 칸마다 색을 고릅니다.

## 원본에서 한 칸의 크기 재기

1. [AI 픽셀 아트 수정](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)에서 PNG, JPEG 또는 WebP를 엽니다. **픽셀 아트 복원**을 선택하고 **자동 격자**를 켠 상태에서 눈과 머리카락 끝을 원본과 비교합니다.
2. 간격이 어긋나면 가로로 여러 칸을 한꺼번에 잽니다. 다섯 칸이 40픽셀이면 한 칸의 너비는 8입니다. 세로도 잰 뒤 **자동 격자**를 끄고 **칸 너비**와 **칸 높이**를 입력합니다.
3. 선이 이어지면 **색상 수 제한**을 켜거나 팔레트를 고릅니다. 한 칸이 한 픽셀인 PNG를 내보내려면 **원본 크기 유지**를 끕니다.
4. **더 편집**으로 [Xprite 편집기](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)를 엽니다. **편집 → 효과 → 픽셀 정리…**에서 흩어진 점을 지운 뒤 눈동자의 작은 반사광도 같이 지워졌는지 확인하세요.

## 사진을 픽셀 아트로 바꿀 때

[이미지 변환 도구](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)에서 PixelOE나 Kuwahara 2-Means를 선택할 수 있습니다. WebGPU가 지원되는 기기에서는 **AI 다시 그리기 (로컬)**로 XPixel-v5를 실행할 수도 있습니다. 다시 그리면 이목구비나 실루엣이 달라질 수 있습니다.

## 자주 묻는 질문

### 생성형 AI로 그림을 수정하나요?

[격자 복원](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)은 원본에서 색을 가져옵니다. AI로 다시 그리려면 이미지 변환 도구를 여세요.

### 어떤 AI 픽셀 아트든 복원할 수 있나요?

양쪽 눈의 칸 크기가 두 배씩 차이 나면 하나의 격자로 맞추기 어렵습니다. 이런 부분은 손으로 선을 고쳐야 합니다.

### 최근접 이웃 축소와 어떻게 다른가요?

최근접 이웃 방식은 출력 크기에 따라 색을 뽑을 위치를 정합니다. 격자 복원은 원본에서 칸의 위치부터 찾습니다.

### 이미지를 업로드하나요?

아니요. 기기에서 처리합니다.

### 결과를 Aseprite에서 열 수 있나요?

네. PNG를 열거나 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)에서 `.aseprite`로 저장하세요.

### 사진을 픽셀 아트로 만들려면 어떤 도구를 쓰나요?

[이미지를 픽셀 아트로](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art)에서 크기와 팔레트를 정하면 됩니다.

---

[AI 픽셀 아트 수정](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [에디터 열기](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [이미지를 픽셀 아트로](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Xprite란](/about/)
