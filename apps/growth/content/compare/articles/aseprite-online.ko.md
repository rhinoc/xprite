---
published: 2026-10-10
updated: 2027-01-01
---

# 브라우저에서 Aseprite 파일 편집하기

[Aseprite](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite)는 공식 웹 버전이 없습니다. [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online)와 Pixelorama는 모두 무료 오픈 소스 편집기입니다. 두 편집기 모두 `.aseprite` 파일을 열고 수정한 뒤 같은 형식으로 내보낼 수 있습니다. 재생만 하려면 [Xprite 뷰어](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online)에 파일을 끌어 놓으세요.

| 편집기 | 가격 | `.aseprite` 가져오기 | 내보내기 예시 |
| --- | --- | --- | --- |
| Xprite | 🆓 무료 오픈 소스 | ✅ 레이어, 태그, 타일맵 | ✅ `.aseprite`, GIF, APNG |
| Pixelorama | 🆓 무료 오픈 소스 | ⚠️ 회색조를 RGBA로 변환 | ✅ `.aseprite`, GIF, 스프라이트 시트 |
| Novaboard | 🆓 무료 | ✅ 지원 | ✅ MP4, GIF, JSON 아틀라스 |
| Manabit | 🆓 무료 요금제 | ✅ 지원 | ✅ PNG, GIF, 애니메이션 스트립 |

Manabit에서 [프로젝트를 저장하려면](https://manabit.app/docs/features/available-for-free/) 로그인해야 합니다. Xprite에서는 계정 없이 기기에 저장할 수 있습니다.

## 걷는 장면만 GIF로 내보내기

한 파일에 대기, 걷기, 점프 태그가 있다면 다른 프레임을 지우지 않고 걷기만 따로 내보낼 수 있습니다.

1. [뷰어](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online)에서 `.ase` 또는 `.aseprite` 파일을 엽니다.
2. **애니메이션 범위**에서 걷기 태그를 고르고 마지막 프레임과 첫 프레임이 자연스럽게 이어지는지 봅니다.
3. 「내보내기… → 애니메이션 내보내기(.gif)」를 선택합니다. 한 장만 필요하다면 일시 정지하고 「현재 프레임 내보내기(.png)」를 선택합니다.

![이전 버전 뷰어의 파일 메뉴에 표시된 GIF 및 PNG 내보내기 항목](images/viewer-file-menu-en.png)

뷰어에서 배경을 숨기면 내보낸 이미지에도 배경이 빠집니다. **이 파일을 Xprite에서 편집**을 누르면 원본 파일이 열리므로 배경 레이어가 남아 있습니다.

## 레이어를 따로 편집할 수 있게 저장하기

[Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online)는 가입 없이 레이어 그룹, 타일맵, 태그를 불러옵니다. 발이 너무 빨리 떨어지면 땅에 닿은 프레임만 80밀리초에서 120밀리초로 늘리세요. 다른 프레임의 시간은 그대로입니다.

![example.aseprite를 연 Xprite. 아래 타임라인에 레이어와 프레임이 있고 어니언 스킨이 켜져 있습니다](images/editor-with-aseprite-en.png)

**파일 → 다른 이름으로 저장 → 파일 관리자**에서 `.aseprite`로 저장하세요. 이 파일을 보내면 상대방도 Aseprite에서 레이어를 따로 수정할 수 있습니다.

![다른 이름으로 저장 대화 상자. 저장 위치에 브라우저와 파일 관리자가 나란히 있습니다](images/save-as-browser-or-files-en.png)

**브라우저**에 저장하면 같은 기기의 같은 브라우저에서 문서 탭 여러 개를 자동으로 복원할 수 있습니다. 사이트 데이터를 지우면 프로젝트와 복구 사본도 사라집니다. 컴퓨터를 바꾸기 전에 파일로 저장하세요.

Xprite는 가로와 세로 각각 32,768픽셀, 프레임 4,096개, 레이어 256개까지 지원합니다. Aseprite의 [스크립트, 확장 기능, 명령줄 내보내기](https://www.aseprite.org/docs/)는 데스크톱 앱에서 실행하세요.

## 편집기를 바꾸면 달라지는 점

[Pixelorama](https://pixelorama.org/user_manual/installation)는 [v1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2)부터 `.aseprite` 내보내기를 지원합니다. [가져올 때](https://pixelorama.org/user_manual/Import) 슬라이스는 빠지고 회색조는 RGBA로 변환됩니다. 발소리에 동작을 맞추려면 오디오 레이어를 추가할 수 있습니다.

[Novaboard](https://marcel0ll.itch.io/novaboard)는 ORA와 GAL 파일을 열고 MP4로 내보낼 수 있습니다. [Manabit](https://manabit.app/docs/features/advanced-exports/)은 여러 프레임을 PNG 한 장에 배치합니다.

Xprite는 기기에서 PSD와 PSB를 읽습니다. 브라우저가 해독할 수 있는 MP4, MOV, WebM은 구간과 크기, 프레임 속도를 지정해 가져올 수 있습니다. 소리는 제외됩니다.

빛의 방향을 바꾸려면 노멀 맵을 만든 뒤 조명 미리보기에서 원본과 노멀 맵 레이어를 고르세요. 포인터를 움직이면 광원도 따라갑니다.

## 자주 묻는 질문

### Aseprite 공식 웹 버전이 있나요?

없습니다. 공식 배포판은 Windows, macOS, Ubuntu용입니다.

### `.ase`와 `.aseprite`는 다른가요?

같은 형식입니다. Xprite는 두 확장자 모두 열 수 있습니다.

### 브라우저에서 연 파일이 업로드되나요?

Xprite 뷰어는 기기에서 파일을 처리하며 업로드하지 않습니다. **브라우저**에 저장한 작업도 현재 기기에만 남습니다.

---

[뷰어 열기](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) · [GIF로 내보내기](/tools/viewer/#export-gif) · [Xprite에서 편집](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) · [PSD 변환](/ko/compare/psd-to-aseprite/) · [Aseprite 프로젝트](/features/aseprite-projects/) · [아이패드에서 편집](/ko/compare/aseprite-on-ipad/)
