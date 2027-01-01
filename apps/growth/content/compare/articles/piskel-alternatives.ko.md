---
published: 2026-10-10
updated: 2027-01-01
---

# Piskel 대신 어떤 편집기로 애니메이션을 이어 그릴까?

`.piskel` 파일을 그대로 열려면 [Pixelorama](https://pixelorama.org/user_manual/Import)로 가져오세요. 휴대폰이나 아이패드에서 이어 그리려면 [Piskel](https://www.piskelapp.com/)에서 GIF나 PNG 스프라이트 시트를 내보내고 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives)에서 엽니다. Xprite는 `.piskel` 파일을 직접 읽지 못합니다.

Piskel, Xprite, Pixelorama는 모두 무료 오픈 소스 편집기입니다.

| 편집기 | 가격 | `.piskel` 열기 | `.aseprite` 읽기와 쓰기 | 애니메이션 |
| --- | --- | --- | --- | --- |
| Piskel | 🆓 무료 오픈 소스 | ✅ 기본 형식 | ❌ 미지원 | ✅ 재생 속도 조절 |
| Xprite | 🆓 무료 오픈 소스 | ❌ 먼저 이미지로 내보내기 | ✅ 지원 | ✅ 프레임별 시간 조절 |
| Pixelorama | 🆓 무료 오픈 소스 | ✅ 직접 가져오기 | ✅ 지원 | ✅ 오디오 레이어 |

Piskel 코드는 Apache-2.0, Xprite 편집기 코드는 GPL-2.0-only 라이선스를 따릅니다.

## 걷는 속도만 바꾸려면 Piskel에서

8프레임짜리 걷기 동작을 10fps로 재생하면 한 바퀴에 0.8초가 걸립니다. Piskel 미리보기를 보면서 슬라이더를 8fps로 내리면 딱 1초가 됩니다.

발이 땅에 닿은 순간만 길게 보여 주려면 Xprite에서 그 프레임의 시간만 늘리세요. 대기와 걷기에 태그를 붙이면 한 파일 안에서 따로 재생할 수 있습니다.

수업용 [Piskel for Kids](https://www.piskelapp.com/faq)에는 광고와 소셜 기능이 없습니다. [오프라인 버전](https://www.piskelapp.com/download)은 업데이트 일정이 정해져 있지 않아 최신 수정 사항은 웹에서 먼저 확인할 수 있습니다.

## GIF와 PNG 스프라이트 시트 중 무엇을 쓸까?

먼저 Piskel에서 `.piskel` 원본을 다운로드해 두세요. 그다음 남겨야 할 내용에 맞춰 내보냅니다.

- **재생 시간**을 유지하려면 GIF로 내보내세요. Xprite의 「파일 → 열기...」로 열면 프레임이 타임라인에 나타납니다.
- **반투명 그림자**를 유지하려면 PNG 스프라이트 시트를 쓰세요. **파일 → 스프라이트 시트 가져오기**에서 한 프레임의 범위를 지정합니다. 16 × 16픽셀 그림 8장을 한 줄로 놓으면 128 × 16픽셀입니다. 프레임 시간은 가져온 뒤 다시 정합니다.
- **그림자와 캐릭터를 따로 수정**하려면 ZIP 내보내기에서 **Split by layers**를 선택하고 Xprite에서 레이어를 다시 쌓으세요. GIF나 시트 한 장으로 내보내면 보이는 레이어가 합쳐집니다.

게임용 시트만 필요하다면 [GIF를 스프라이트 시트로 변환](/ko/tools/gif-to-sprite-sheet/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives)해서 PNG와 프레임 위치 및 시간이 담긴 JSON을 받을 수 있습니다.

## 휴대폰으로 한 픽셀만 수정하기

Xprite에서 **손가락 트랙패드 커서**를 고르세요. 그림 옆에서 손가락을 밀어 십자선을 옮기고 탭하면 점이 찍힙니다. 도구 모음에서 지우개를 누른 채로 지우고 손을 떼면 원래 도구로 돌아갑니다.

Xprite는 기기에서 PSD와 PSB를 읽습니다. 동작을 참고하려면 브라우저에서 재생되는 영상의 일부를 프레임으로 가져오세요. 노멀 맵을 만들면 조명 미리보기에서 빛의 방향도 바꿔 볼 수 있습니다.

[Pixelorama](https://pixelorama.org/user_manual/installation)에서 계속 작업할 때는 `.pxo`로 저장합니다. [v1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2)부터는 `.aseprite`로 내보낼 수도 있습니다. 작품을 갤러리에 올리려면 [Pixilart](https://www.pixilart.com/features)에서 어니언 스킨으로 이전 프레임을 보며 그리고 바로 게시할 수 있습니다.

## 자주 묻는 질문

### Piskel에서 `.aseprite` 파일을 열 수 있나요?

열 수 없습니다. Aseprite에서 GIF나 PNG로 내보낸 뒤 가져오세요.

### Piskel과 가장 비슷한 도구는 무엇인가요?

기존 `.piskel` 프로젝트를 이어 그리려면 Pixelorama가 가깝습니다. 이미지로 변환할 필요 없이 바로 열립니다.

### Xprite에서 `.piskel` 파일을 열 수 있나요?

직접 열 수 없습니다. Piskel에서 GIF나 PNG 스프라이트 시트로 내보내세요.

---

[Xprite에서 애니메이션 열기](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) · [브라우저에서 Aseprite 파일 편집하기](/ko/compare/aseprite-online/)
