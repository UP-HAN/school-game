## 상태
완료

## 변경/생성 파일
- outputs/code/shared/config.js — `FOG` 묶음(10-3절 값), `stageValue(key, stage, base)`, 임시 별칭 `TAG`·`IMPOSTOR` 삭제(화면 검색 결과 사용처 없음)
- outputs/code/maps/monster-gym.json — `fog.centers` 3곳(큰 체육관 가운데·남쪽 복도·서쪽 복도) + 각 임시 랜턴 2자리
- outputs/code/shared/mapgrid.js — `validateMap` 안개 후보 검사 3가지(설 수 있는 중심·임시 랜턴 자리/반지름·갈 수 있는 칸)
- outputs/code/server/index.js — `settings.fogLoot`, 게임 시간(회의 중 멈춤) 기준 예고·단계·반지름, `room.fog`, 졸음(술래잡기 학생만, 빛 구역 2배 회복, 장치 타는 동안 멈춤) → `event tag {by:'fog'}`·`drowsySleep`, `all_asleep`, 단계별 보정(쿨타임·깨우기·보호·오답 잠금·도움·꿈도둑 쿨타임), 3단계 `fog_night`, 마지막 밤 잠귀신 속도 ×1.1·위치 검사 배율, 안개 속 오답 잠금 8초, 임시 랜턴 `bonusTerminals`
- outputs/code/server/test-fog.js (새) · outputs/code/server/testkit.js (새, 015·016 시험과 공용 도구)
- outputs/code/package.json — test 에 추가

## 확인한 것
- `node server/test-fog.js`: 32 통과 (15절 5~14번 모두). `npm test` 전체 통과
- 시험값: 게임 1분 = 4초, 예고 1.5초, 졸음 2.5초, 반지름 600·560·320 (`TEST_OVERRIDES`)

## 가정
- 1단계 시작 반지름 = 중심에서 맵 네 귀퉁이까지 가장 먼 거리 (맵 전체에서 줄어듦).
- 좁혀지는 동안 room 을 1초마다 다시 보낸다 (화면은 `shrinkMsLeft` 로 이어 그림).
- 꿈도둑을 찾아라의 꿈에 빠진 학생은 안개 영향 없음(`inFog` false).
- 0단계 보정 값은 `CHASE`·`MAFIA` 값을 써서 시험값이 그대로 먹게 했다 (표의 0열과 같은 숫자).

## 제안 (범위 밖)
- 시야 배율(0.6)·느려짐(0.75)은 화면이 `room.fog`·`me.inFog` 로 적용해야 한다 (019).
