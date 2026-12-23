---
published: 2026-10-29
updated: 2026-12-23
---

# Wplace 팔레트 변환: 이미지 → 맵 색상

Wplace map은 자체 페인트 색만 받습니다. 사진이나 로고는 모든 픽셀이 그 색 세트에 맞춰지기 전까지 가이드로 쓸 수 없습니다. 이미지를 맞추고 PNG를 내보낸 뒤 참고 오버레이로 올리고, [wplace.live](https://wplace.live/)에서 손으로 칠하세요.

Xprite의 [이미지를 픽셀 아트로](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) 도구는 내장 **Wplace map** 팔레트로 브라우저에서 맞춥니다. 파일은 기기에 남습니다. 업로드는 없습니다. Xprite는 Wplace / wplace.live와 **제휴·후원·파트너 관계가 없습니다**. 이 페이지는 비공식 가이드입니다.

- 팔레트가 이미 선택된 딥링크: [Pixelate의 Wplace map 팔레트](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette).
- 오버레이 업로드: wplace.live 공식 [Overlays 가이드](https://wplace.live/guides/overlays).
- 내보내기 후: **손으로** 칠하세요. 픽셀을 더 다듬고 싶다면 [Xprite 에디터](/?utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette)에서 바로 열어 수정할 수 있습니다. Xprite는 자동 페인팅하지 않으며 `.wplace`도 내보내지 않습니다.

## 여기서 「Wplace 팔레트 변환」의 의미

Xprite Pixelate에서 이미지를 열고, 기기에서 픽셀을 **Wplace map** 색에 맞춘 뒤 **참고 오버레이**로 쓸 PNG를 받는 것입니다.

다음은 해당하지 않습니다:

- 맵을 대신 칠하는 봇이나 userscript
- 자동 페인팅이나 「Studio / alliance」 파이프라인
- 공식 Wplace 제품·파트너 도구, 또는 `.wplace` 내보내기
- wplace.live가 같은 색을 영원히 유지한다는 약속

PNG는 위치 잡기와 손 페인팅용입니다. 공식 템플릿 파이프라인이 아닙니다.

## 이미지를 Wplace map 색으로 변환하기

1. [Wplace map 팔레트가 선택된 이미지를 픽셀 아트로](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette)를 엽니다. 설치 없음. PNG, JPEG, WebP.
2. **이미지 변환**을 고르고 파일을 놓거나 엽니다. 처리는 기기에서 이루어집니다.
3. 팔레트가 **Wplace map**인지 확인합니다(딥링크가 미리 선택). 필요하면 크기 등 변환 설정을 바꿉니다.
4. 미리 본 뒤 PNG를 **내보내기**합니다.
5. wplace.live에서 공식 [Overlays 가이드](https://wplace.live/guides/overlays)에 따라 그 PNG를 오버레이로 올리고 위치를 잡은 뒤 맵을 **손으로** 칠합니다.

선택: **더 편집**은 결과를 [Xprite 에디터](/?utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette)에서 열어 정리한 뒤 다시 내보낼 수 있습니다.

## 색과 헥스(프리셋 열기)

**Wplace map** 프리셋은 페인트 색 **63색**(라이브 피커의 Transparent 제외)입니다. 출처는 저장소: `LICENSES/wplace-map-palette.txt`, `ATTRIBUTION.md`, `packages/palette-assets/wplace/wplace-map.gpl`(비공식 캡처, 2026-10-25. 소스 URL과 방법은 위 파일).

wplace.live가 클라이언트를 바꾸면 색이 **달라질 수 있습니다**. 여기에 전체 헥스 표를 다시 올리기보다 도구를 열어 현재 프리셋을 읽으세요. 공식 팔레트 덤프가 아닙니다.

## 솔직한 한계

- 비공식·무관계: Xprite는 Wplace / wplace.live의 후원·파트너가 아닙니다. 이 페이지에 Wplace 로고나 「공식 / powered by」가 없습니다.
- 내보내는 것은 직접 올리는 **PNG 참고 오버레이**입니다. 모든 타일 일치나 색 목록의 영구 유지를 보장하지 않습니다.
- 자동 페인팅 없음, `.wplace` 내보내기 없음, 맵 페인팅용 userscript도 Xprite에 없습니다.
- 오버레이와 손 페인팅 규칙은 wplace.live가 정합니다. [Overlays 가이드](https://wplace.live/guides/overlays)를 따르세요.

## 자주 묻는 질문

### Wplace 팔레트 변환기란?

이미지를 **Wplace map** 페인트 색에 맞추고 참고 오버레이용 PNG를 내보내는 방법입니다. Xprite에서는 **Wplace map** 프리셋이 있는 Pixelate: 기기 내 변환이며 맵 봇이 아닙니다.

### 공식인가요? wplace.live와 제휴인가요?

아니요. Xprite는 Wplace / wplace.live와 제휴·후원·파트너 관계가 없습니다. 이 가이드와 팔레트 프리셋은 비공식입니다.

### 이미지를 Xprite에 업로드해야 하나요?

아니요. Pixelate는 브라우저에서 실행됩니다. 이미지는 Xprite 서버로 가지 않습니다.

### 이미지를 Wplace map 색으로 어떻게 변환하나요?

[`?palette=wplace` Pixelate](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette)를 열고 이미지를 변환한 뒤 **Wplace map**을 확인하고 미리 본 다음 PNG를 내보내세요. 그다음 공식 [Overlays](https://wplace.live/guides/overlays) 흐름을 따르고 손으로 칠합니다.

### PNG는 wplace.live에서 어디에 쓰나요?

**참고 오버레이**로 올리고 위치를 잡은 뒤 손으로 칠합니다. [wplace.live/guides/overlays](https://wplace.live/guides/overlays) 참고.

### Xprite가 맵을 자동으로 칠하거나 `.wplace`를 내보내나요?

아니요. Xprite는 PNG 참고만 내보냅니다. 맵 자동 페인팅과 `.wplace` 내보내기는 없습니다.

---

[Wplace map 팔레트 변환 열기](/tools/pixelate/?palette=wplace&utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) · [Overlays 가이드(wplace.live)](https://wplace.live/guides/overlays) · [이미지를 픽셀 아트로](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=wplace-palette) · [Xprite란](/about/)
