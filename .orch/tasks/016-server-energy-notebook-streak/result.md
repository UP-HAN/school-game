## 상태
완료

## 변경/생성 파일
- outputs/code/shared/config.js — `ENERGY`(모드별)·`STREAK`
- outputs/code/server/index.js — 꿈 구슬(시작·최대·정답 증가, 꿈 걸기 −1, 0 이면 `no_energy`, 헛손질·우산은 안 줄어듦), 잠귀신 랜턴(새벽빛 없이 +2, 같은 랜턴 30초 `lantern_cooldown`, `me.lanternMs`), 퀴즈 수첩(`open {terminal:'notebook'}`, 어디서나·꿈에 빠져도, 새벽빛 없음, 오답 3초, 여는 동안 이동 불가, `notebook_off`), 연속 정답·힌트(3 방 / 5·10·15 가구, 상자 없으면 1개 모아 두고 다음 보급 때), `event streak` 본인만, 기록·내 노트 `source`, `over.chaserSolved`
- outputs/code/server/test-streak.js (새), outputs/code/package.json

## 확인한 것
- `node server/test-streak.js`: 34 통과 (15절 22~28번, 힌트가 본인 외에게 안 감 포함). `npm test` 전체 5개 파일 통과

## 가정
- 회의 때문에 닫힌 퀴즈(기록 없음)는 연속 정답을 끊지 않는다.
- 모아 둔 힌트는 가구 힌트가 방 힌트보다 앞선다. 안개·보급이 꺼져 있으면 힌트 보상 없음(알림만).
- 꿈도둑을 찾아라 꿈도둑의 랜턴은 예전처럼 "같은 랜턴 한 번" + 구슬 +1.

## 제안 (범위 밖)
- 끝 화면 "잠귀신이 맞힌 퀴즈 n개"는 `room.over.chaserSolved` 로 화면(021)이 그린다.
