---
name: animation-styles
description: Use when the user wants a short (about 5 seconds) 2D animation of a simple scene, or wants the same scene redrawn in a named art style (whiteboard, 민화, pixel art, neon, watercolor, ASCII, 80s retro, stained glass and more). Every frame is drawn in code on an HTML canvas. No image or video generation model is used.
---

# animation-styles

같은 5초 장면을 코드로 그리고, 스타일만 바꿔서 여러 번 다시 그리는 스킬입니다.
이 폴더의 `engine.js`는 노란 주전자로 보리차를 따르는 장면을 20가지 스타일로 그리는 완성된 예시이고, `player.html`은 미리보기와 영상 저장 도구입니다.

## 사용자가 "[아이디어]를 5초 영상으로, [스타일]로 만들어 줘"라고 하면

1. **장면을 한 문장으로 정리합니다.** 물체 2~4개, 동작 1개. 예: "고양이가 탁자 위 컵을 앞발로 민다." 애매하면 한 번만 물어보고, 아니면 바로 진행합니다.
2. **`engine.js`를 복사해서 장면만 바꿉니다.**
   - 좌표계는 800×1000(4:5). 물체는 점 배열(polygon/polyline)로 정의합니다. `bez()`, `ellipse()` 헬퍼를 쓰세요.
   - `sceneAt(t)`가 t(0~5초)마다 각 물체의 위치·회전·상태를 돌려줍니다. 시작 0.5초 안에 동작이 시작되고, 4.5초 전후로 정리되게 이징(`ease`)을 씁니다.
   - `paint(ctx, S, options)`가 물체를 그립니다. 스타일은 `fills`(색), `stroke`, `lw`, `jit`(손떨림), `passes`(덧그리기), `smooth`, `hatchFn`, `drawProg`(한 획씩 그리기)와 후처리(`grain`, `vignette`, 저해상도 업스케일)로 만듭니다.
   - 새 물체를 추가하면 `paint()` 안에 그 물체를 그리는 줄을 추가합니다.
3. **스타일을 고릅니다.** `STYLES` 배열에서 id를 고르거나, 아래 표를 참고해 새 스타일을 추가합니다.
4. **미리보기:** `player.html?style=<id>`를 브라우저에서 엽니다.
5. **영상 저장:**
   - 가장 쉬운 방법: `player.html`의 "5초 녹화해서 저장" 버튼 → WebM 저장. MP4가 필요하면 `ffmpeg -i in.webm -c:v libx264 -pix_fmt yuv420p out.mp4`.
   - 프레임 단위로 정확하게: Playwright 등으로 페이지를 열고 `ANIM.render(canvas, id, n/30)`을 n=0..149까지 호출하며 캔버스를 PNG로 저장한 뒤 `ffmpeg -framerate 30 -i f_%03d.png -c:v libx264 -pix_fmt yuv420p out.mp4`.
6. **"이번엔 픽셀 아트로"** 같은 요청은 장면 코드는 그대로 두고 style id만 바꿔 다시 저장합니다.

## 스타일 레시피 (engine.js에 구현됨)

| id | 이름 | 핵심 기법 |
|---|---|---|
| flat | 플랫 벡터 | 단색 면 + 하이라이트 한 겹 |
| whiteboard | 화이트보드 | `drawProg`로 선을 길이만큼만 그리기 + 마커 아이콘 |
| chalk | 칠판 분필 | 어두운 녹색 배경, 반투명 흰 선 3번 덧그리기, 노이즈 |
| pixel | 픽셀 아트 | 100×125 오프스크린에 그리고 smoothing 끄고 확대 |
| blueprint | 설계도 | 파란 배경 격자, 얇은 흰 선, 점선, 치수 글자 |
| neon | 네온사인 | 검은 배경, `shadowBlur` 발광 선 |
| riso | 리소그래프 | 2색 레이어를 어긋나게 `multiply` 합성 + 거친 노이즈 |
| watercolor | 수채화 | 흔들린 면을 blur로 3번 겹치기 + 연한 외곽선 |
| pencil | 연필 스케치 | 회색 선 4번 덧그리기 + 해칭 |
| stained | 스테인드글라스 | 색유리 격자 배경 + 굵은 검정 납선 |
| synth | 80년대 레트로 | 노을 그라데이션, 줄무늬 태양, 움직이는 원근 격자 |
| papercut | 종이 오리기 | 흔들린 면 + 그림자 오프셋 + 종이 질감 |
| oneline | 원라인 드로잉 | 단색 배경, 채우지 않은 한 줄 선 |
| ascii | 아스키 아트 | 저해상도로 그린 뒤 밝기를 문자로 치환 |
| silhouette | 그림자극 | 노을 배경 + 전부 검정 실루엣 |
| crayon | 크레용 | 프레임마다 바뀌는 손떨림 + 크레용 해칭 |
| halftone | 만화 망점 | 밝기에 따라 점 크기를 바꾼 망점 + 굵은 외곽선 |
| silent | 무성영화 | 흑백, 필름 그레인, 깜빡임, 스크래치, 비네트 |
| hologram | 홀로그램 | 시안 발광 선, 스캔라인, HUD 모서리 |
| minhwa | 민화 | 한지 질감, 먹선, 구름 문양, 낙관 |

## 품질 체크

- 첫 프레임(0초)만 봐도 무엇이 있는지 알아볼 수 있어야 합니다.
- 4:5 화면 밖으로 물체가 잘리지 않는지 0초, 2.5초, 4.5초 세 장면을 꼭 확인합니다.
- 스타일이 바뀌어도 장면과 타이밍은 같아야 합니다. 바뀌는 것은 그리는 방식뿐입니다.
