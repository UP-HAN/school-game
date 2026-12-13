# 014 — 서버: 잠 안개(줄어드는 빛 구역)·시간 흐름·단계별 보정·졸음

- 담당: opus-impl
- 선행 작업: 011
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/shared/config.js, server/index.js, shared/mapgrid.js, maps/monster-gym.json, package.json). 화면 작업 012·013·017·018 과는 같이 해도 됨

## 목표
게임 시간이 갈수록 빛 구역이 3단계로 좁혀지고, 밖은 패널티·안은 균형 보정이 걸리는 규칙을 서버에 만든다.

## 참고 자료
- 명세: `outputs/06-spec-revamp.md` 6절 전체, 10-3절 `FOG`, 12절(메시지·상태 순서), 15절 5~14번(시험)
- 관련 파일 (`outputs/code/`): `shared/config.js`, `server/index.js`(`start`, `stateTick`, `pos`, `tag`, `thawEnd`, `answer`, 오답 도움 `helpFor`, `checkAllFrozen`, `roomView`/`viewFor`), `shared/mapgrid.js`(`validateMap`), `maps/monster-gym.json`, `server/test-lobby.js`(시험 짜는 방식 참고)
- 마피아 회의 중 시계 멈춤: `room.pausedLeft` 처리 (05 명세 2-7절)

## 상세 요구사항
0. 011 이 `config.js` 에 남긴 임시 별칭(옛 이름 `IMPOSTOR` 등)을 지운다. 012 가 끝나지 않았다면 화면이 쓰는지 `client/` 를 검색해 확인한 뒤 지운다 (쓰고 있으면 남기고 보고).
1. `config.js` 에 `FOG` 묶음 (10-3절 값). 선생님 설정 `settings.fogLoot`(기본 true, 대기방 `settings` 메시지로 바꿈).
2. 맵에 `fog: { centers: [{ pos, bonus: [[x,y],[x,y]] }, …], radii?: [...] }` 를 넣는다. 몬스터 체육관 후보 3곳(큰 체육관·남쪽 복도 근처 등 걸을 수 있는 곳)과 각 임시 랜턴 2자리. `validateMap` 에 6-2절 검사 3가지.
3. 게임 시간(마피아 회의 중 멈춤) 기준으로 예고·단계 시작·반지름 계산. `room.fog` 를 12-1절 모양으로 모두에게.
4. 안개 밖 효과: 위치 검사 속도 × 0.75 허용(느려진 사람을 되돌리지 않기 — 검사는 "더 빠른지"만 본다), 안개 속에서 연 퀴즈 오답 잠금 8초. 시야 배율은 화면이 `room.fog` 로 계산(서버는 값만).
5. 졸음: 잠귀신 술래잡기의 깨어 있는 학생만. 안개 속 누적 12초면 잠듦(재우기와 같은 처리, 열린 퀴즈 닫기, `event tag` 에 `by: 'fog'`), 빛 구역 안에서는 2배 빠르기로 줄어듦, 장치 타는 동안 멈춤. `me.drowsy`(0~1)·`me.inFog`. 모두 잠들면 `all_asleep`.
6. 단계별 보정 (6-4절 표): 재우기 쿨타임, 깨우기 누르는 시간(서버 `thawEnd` 검사 값), 깨운 뒤 보호, 빛 구역 안 오답 잠금, 오답 도움 시작 횟수, 마피아 재우기 쿨타임, 3단계 "안개 뿌리기(blackout)" 거부(`fail` 코드 `fog_night`), 3단계 잠귀신 속도 × 1.1 (위치 검사에 반영).
7. 마지막 밤: `room.bonusTerminals` 2개. 이 id 로 `open` 가능, 누구나 한 번씩, 일반 랜턴처럼 새벽빛 오름. 끝나도 남아 있음.
8. `fogLoot` 꺼짐이면 안개 관련 모든 것이 없다 (지금과 같은 게임).
9. 새 시험 파일 `server/test-fog.js` (15절 5~14번), `package.json` `test` 에 추가. 시험용 짧은 판·짧은 예고는 `TEST_OVERRIDES` 로.

## 범위 밖 (하지 말 것)
- 보급 상자·아이템 (015), 잠 구슬·수첩 (016), 화면 그리기 (019).

## 완료 조건
- [ ] `npm test` 모두 통과, `test-fog.js` 가 15절 5~14번을 모두 확인
- [ ] 기존 시험 기대값을 바꿨다면 06 명세 근거가 있는 것만 (단계 0 값 = 10-1·10-2절 새 값)
- [ ] 맵 검사가 안개 후보·임시 랜턴을 확인한다
