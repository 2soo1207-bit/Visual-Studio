# 프로젝트 구성

이 프로젝트는 React/Vue 없이 Vite `vanilla-ts`로 시작한 TypeScript 웹 앱입니다. `index.html` → `src/main.ts`가 진입점이며, 상단 탭과 `#해시`로 16개 화면을 바꿉니다. `고무 인간`, `MineCraft`, `HUMAN PAC-MAN`도 기존 프로젝트를 유지하는 독립 예제로 추가했습니다.

## 화면과 모듈

| 주소 해시 | 예제 | 주요 모듈·표현 방식 |
| --- | --- | --- |
| `#night` | 밤하늘 | `main.ts`, `fireworks.ts`, `atmosphere.ts` · Canvas 폭죽·구름·달 |
| `#bubbles` | 뽁뽁이 | `bubbles.ts`, `pop-audio.ts` · 포인터 입력·복원·Web Audio |
| `#smile` | 스마일 구 | `smile.ts` · SVG·CSS 얼굴·시선·윙크 |
| `#icecream` | 아이스크림 | `ice-cream.ts`, `cream-*`, `soft-serve-model.ts` · 크림 쌓기·붕괴·맛 |
| `#ikebana` | IKEBANA | `ikebana.ts`, `ikebana/` · 소재·화기 편집·렌더링·저장 |
| `#typing` | 타자 게임 | `typing.ts`, `typing/` · 한글 입력·문자 낙하·피하기 |
| `#claw` | 인형뽑기 | `claw.ts`, `claw/` · Three.js 인형·기계와 Rapier 강체 물리 |
| `#park` | 놀이공원 | `park.ts`, `park/` · Three.js 맵·탑승·NPC·멀티플레이 |
| `#tetris` | 테트리스 | `tetris.ts`, `tetris/` · 3D 기계·LCD·게임 규칙·사운드 |
| `#water` | WaterTouch | `watertouch.ts`, `watertouch/` · 손 추적·물결·소용돌이 셰이더 |
| `#cotton` | Cotton Candy | `cotton-candy.ts`, `cotton-candy/` · 회전·Pinch·섬유 시뮬레이션 |
| `#botanical` | Flower & Leaf | `flower-leaf.ts`, `flower-leaf/` · 꽃잎·풀잎 잡기·날씨 |
| `#christmas` | Christmas | `christmas.ts`, `christmas/` · Santa·눈·트리·소품·로컬 영상 녹화 |
| `#rubber` | 고무 인간 | `rubber-human.ts`, `rubber-human/` · 얼굴 Pinch·곡면 변형·탄성 복귀 |
| `#minecraft` | MineCraft | `minecraft.ts`, `minecraft/` · 전후면 카메라·1인칭 3D 검·HumanSeg/MagicTouch·5회 공격 수집·인벤토리 저장 |
| `#pacman` | HUMAN PAC-MAN | `human-pacman.ts`, `human-pacman/` · 얼굴 입술 추적·벌림/다물림 먹기·60초 AR 게임 |

`main.ts`의 `selectScene`은 이전 화면의 `deactivate()`를 호출하고 다음 화면의 `activate()`를 실행합니다. 각 예제의 입력·애니메이션·카메라 수명 주기는 해당 모듈에서 관리합니다. Three.js 렌더러는 필요한 화면에서 지연 로딩하는 구조를 따릅니다. 새 기능의 상태와 CSS는 `rh-`, `mc-`, `hp-` 접두어로 분리했습니다.

## 카메라·트래킹

- 카메라는 브라우저 `getUserMedia`로 연결하고 영상은 기기에서 처리합니다.
- MediaPipe의 WASM과 손·얼굴·인물 분할 모델은 `public/mediapipe/`에 있습니다.
- `watertouch/tracking.ts`의 화면 맞춤·좌우 반전 좌표 계산을 여러 카메라 예제가 공유합니다.
- 고무 인간은 기존 `christmas/vision-worker.ts`의 손·얼굴 워커 로더를 재사용하고, 카메라·제스처·변형 모델은 독립적으로 관리합니다. Christmas의 동작은 수정하지 않습니다.
- 고무 인간의 얼굴은 112×152 셀 메시입니다. Gaussian 이동장을 24단계 적분해 긴 당기기에서도 곡선이 이어지도록 하며, 놓으면 감쇠 스프링으로 복귀합니다.
- 변형 중에는 마지막으로 손에 가리지 않은 얼굴 텍스처를 사용합니다. 원래 얼굴 영역은 네 곳의 볼 랜드마크 주변에서 평균한 피부색으로 덮어 이목구비가 남지 않도록 합니다.
- 카테고리 이동·탭 숨김·카메라 끄기 시 새 예제의 미디어 트랙과 워커를 종료합니다. 다시 표시되면 카메라 버튼으로 재연결할 수 있습니다.

## 서버와 저장

- `vite.config.ts`: `0.0.0.0` HTTPS 개발 서버와 놀이공원·테트리스 플러그인.
- `server/dev-https.mjs`, `scripts/setup-https.mjs`: 현재 IP·localhost가 포함된 mkcert 인증서 검증·생성. `.certs/`는 비공개 개발 인증서 위치이며 `public/` 밖에 있습니다.
- `server/park-server.mjs`, `park-world.mjs`: HTTP 명령과 SSE를 통한 실시간 공유 상태. 사용자·탑승·채팅은 서버 월드가 관리합니다.
- `server/tetris-server.mjs`: SQLite 랭킹과 서버 게임 기록 검증. 기본 데이터는 `data/tetris.sqlite`에 있습니다.
- 정적 `dist/`만 배포하면 놀이공원·테트리스의 Node API 기능을 별도로 제공해야 합니다.

## 실행·검증

```sh
npm run dev
npm run build
node tests/rubber-human.test.mjs
```

개발 서버가 출력하는 HTTPS `Network` URL에 `/#rubber`를 붙이면 고무 인간을 직접 엽니다. 로컬 IP가 바뀌면 `npm run setup:https` 후 개발 서버를 다시 시작합니다. 다른 장치의 카메라는 해당 장치에서도 HTTPS 인증서를 신뢰하고 카메라 권한을 허용해야 합니다.

HUMAN PAC-MAN은 독립 `hp-` 화면으로 추가했습니다. 선택 시에만 카메라와 기존 Face Landmarker 워커를 시작하고, 이탈·탭 숨김 시 종료합니다. 입술 13/14 및 안쪽 입술 78/308을 사용하며, 얼굴 크기에 정규화한 벌림/다물림 임계값과 거울·cover 좌표 변환을 적용합니다. 원본 웹캠 영상 위에 2D Canvas 먹이만 그립니다.
