---
published: 2026-10-10
updated: 2027-01-01
---

# 아이패드에서 Aseprite 파일을 열고 수정하는 방법

[Aseprite](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite)는 공식 아이패드 앱을 배포하지 않습니다. Safari에서 [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad)를 열고 「파일 → 열기...」에서 `.ase` 또는 `.aseprite` 파일을 고르면 컴퓨터에서 그리던 그림을 이어 그릴 수 있습니다. Xprite는 무료 오픈 소스 편집기로 설치나 가입이 필요 없습니다.

걷는 동작에서 발이 땅에 닿는 프레임을 50밀리초 늘렸다고 해 볼까요. GIF로 내보내면 달라진 움직임을 볼 수 있습니다. 나중에 그림자 레이어만 따로 고치려면 `.aseprite` 파일도 저장해 두세요.

![example.aseprite를 연 Xprite. 아래 타임라인에 레이어와 프레임이 있고 어니언 스킨이 켜져 있습니다](images/editor-with-aseprite-en.png)

## 아이패드 앱마다 달라지는 저장 방식

| 편집기 | Xprite | Pixquare | Resprite | Pixaki Pro |
| --- | --- | --- | --- | --- |
| 가격 | 🆓 무료 오픈 소스 | 💰 한 번 구매 | 💰 구독 또는 한 번 구매 | 💰 유료 |
| `.aseprite` 가져오기 | ✅ 레이어, 태그, 프레임 시간 | ✅ 원래 형식 선택 가능 | ⚠️ `.resprite`로 변환 | ✅ 레이어와 프레임 |
| `.aseprite` 저장 | ✅ 다른 이름으로 저장 | ✅ 내보내기 | ⚠️ 사본 내보내기 | ✅ 레이어와 셀 유지 |
| 오프라인 작업 | ⚠️ 처음에는 온라인으로 열기 | ✅ 기기에 저장한 프로젝트 | ✅ 기기에 저장한 프로젝트 | ✅ 기기에 저장한 프로젝트 |
| 기기 간 동기화 | ⚠️ 직접 파일 저장 | ✅ iCloud | ⚠️ 직접 내보내기 `.resprite` | ✅ iCloud |
| Apple Pencil 더블 탭 | ❌ | ✅ | ✅ | ✅ |
| Apple Pencil Pro 스퀴즈 | ❌ | ✅ | ✅ | — |

[Pixquare](https://docs.pixquare.art/pixquare-file/create-import)에서 원래 형식을 유지하면 자동 저장과 자동 백업, 타임랩스 녹화가 꺼집니다. 이 기능을 쓰려면 `.px`로 변환해서 작업한 뒤 `.aseprite`로 [내보내세요](https://docs.pixquare.art/pixquare-file/exporting).

[Resprite](https://resprite.fengeon.com/docs/files/aseprite)는 태그를 서로 겹치지 않는 클립으로 바꿉니다. 반복 횟수는 사라집니다. 걷기와 뒤돌기가 한 프레임을 공유했다면 가져온 뒤 두 클립의 경계를 확인하세요.

[Pixaki Pro](https://pixaki.com/user-guide/export/)에서는 한 그림을 몇 프레임 동안 보여 줄지 정합니다. 10fps에서 세 프레임이면 0.3초입니다. QuickTime 동영상으로도 내보낼 수 있습니다.

## Apple Pencil로 그리고 손가락으로 화면 옮기기

기본 설정에서는 처음에 손가락으로 그릴 수 있습니다. Apple Pencil로 한 번 그린 뒤부터는 손가락 하나로 캔버스를 옮깁니다. 처음부터 이동만 하려면 **환경설정 → 터치**에서 한 손가락 동작을 바꾸세요.

![환경설정의 터치 페이지. 한 손가락 동작이 '자동: 펜을 쓰기 전까지 손가락으로 그리기'로 설정되어 있습니다](images/touch-settings-en.png)

연필로 가로선을 그릴 때 펜 끝이 칸 경계에서 흔들리면 옆줄에 점이 찍히기도 합니다. **픽셀 퍼펙트**를 켜면 펜 끝이 경계를 약 0.25픽셀 넘어가야 다음 칸으로 이동합니다.

펜이 없다면 **손가락 트랙패드 커서**를 선택하세요. 그림 옆에서 손가락을 밀어 십자선을 옮기고 탭하면 그 자리에 점이 찍힙니다. 약 160밀리초 누른 뒤 밀면 선을 그릴 수 있습니다.

- 도구 모음에서 지우개를 손가락으로 누른 채 펜으로 지우세요. 손가락을 떼면 원래 도구로 돌아갑니다.
- 두 손가락으로 탭하면 실행 취소, 세 손가락으로 탭하면 다시 실행합니다. [터치 제스처](/ko/help/#손가락과-펜)의 햅틱 피드백은 기기와 브라우저가 지원해야 작동합니다.
- [단축 도구 모음](/ko/help/#단축-도구-모음)의 화살표를 한 번 누르면 선택 영역이 한 픽셀 움직입니다.

![창 왼쪽 가장자리를 따라 있는 단축 도구 모음. 화살표 버튼과 아래쪽에 아이콘을 더 보여 주는 버튼이 있습니다](images/shortcut-toolbar-en.png)

Pixquare, Resprite, Pixaki는 Apple Pencil 본체 더블 탭을 지원합니다. Apple Pencil Pro를 꾹 쥐면 [Pixquare](https://docs.pixquare.art/interface-and-gestures/gestures-and-quick-actions)에서는 팔레트를, [Resprite](https://resprite.fengeon.com/docs/drawing/gesture)에서는 원형 메뉴를 열 수 있습니다. Xprite에는 두 동작을 설정하는 옵션이 없습니다.

## 컴퓨터로 파일 옮기기

```article-diagram
{
  "kind": "flow",
  "label": "컴퓨터와 아이패드 사이에서 .aseprite 파일 하나 쓰기",
  "steps": [
    {
      "label": "프로젝트 가져오기",
      "detail": "Safari에서 Xprite를 열고 .aseprite 파일을 가져옵니다. 레이어와 프레임이 함께 들어옵니다."
    },
    {
      "label": "레이어와 프레임 편집",
      "detail": "아이패드에서 계속 그리거나 애니메이션을 다듬습니다."
    },
    {
      "label": ".aseprite로 저장",
      "detail": "파일 → 다른 이름으로 저장 → 파일 관리자로 이 기기에 파일을 저장합니다."
    },
    {
      "label": "컴퓨터로 다시 복사",
      "detail": "평소 쓰는 에디터에서 열어 작업을 이어 갑니다."
    }
  ]
}
```

**다른 이름으로 저장**에서 **파일 관리자**를 선택하세요. 저장 창이 뜨지 않으면 다운로드 폴더에서 파일을 찾을 수 있습니다.

![다른 이름으로 저장 대화 상자. 저장 위치에 브라우저와 파일 관리자가 나란히 있습니다](images/save-as-browser-or-files-en.png)

**브라우저**에 저장하면 같은 아이패드의 같은 브라우저에서 문서 탭 여러 개를 자동으로 복원할 수 있습니다. 사이트 데이터를 지우면 프로젝트와 [복구용 사본](/ko/help/#저장과-복구)도 삭제됩니다.

Procreate에서 그린 밑그림은 PSD로 내보낸 뒤 [Aseprite 형식으로 변환](/ko/compare/psd-to-aseprite/)하세요. [홈 화면에 추가](/ko/help/#바탕-화면에-추가하고-오프라인으로-사용하기)했다면 인터넷에 연결된 상태에서 한 번 열고 오프라인에서도 열리는지 확인하세요.

## 자주 묻는 질문

### 아이패드용 Aseprite가 있나요?

공식 앱은 없습니다. Safari에서 Xprite로 `.aseprite` 파일을 열 수 있습니다.

### `.aseprite` 파일 없이도 Xprite를 쓸 수 있나요?

네. 새 캔버스에 그림을 그리고 타임라인에 프레임을 추가하면 됩니다.

### 두 손가락 탭은 Apple Pencil 더블 탭과 같은가요?

두 손가락 탭은 화면을 두 손가락으로 동시에 누르는 동작입니다. Apple Pencil 더블 탭은 펜 본체를 두 번 두드리는 동작으로, Xprite에서는 지원하지 않습니다.

---

[프로젝트를 미리 보거나](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) [Safari에서 편집하세요](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad). 움직임만 보여 주려면 [GIF로 내보내기](/tools/viewer/#export-gif)를, 컴퓨터에서 계속 그리려면 [브라우저에서 Aseprite 파일 편집하기](/ko/compare/aseprite-online/)를 참고하세요.
