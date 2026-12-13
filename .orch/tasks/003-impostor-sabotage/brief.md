# 003 — 방해꾼 찾기: 방해 3종 (정전·문 잠금·위장)

- 담당: opus-impl
- 선행 작업: 002
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/server/index.js, outputs/code/shared/mapgrid.js, outputs/code/server/test-impostor.js)

## 목표
방해꾼이 정전·문 잠금·위장을 쓸 수 있게 서버 규칙을 만든다. 문 잠금은 서버와 화면이 같이 쓰는 충돌 계산에 반영한다.

## 참고 자료
- 명세: `outputs/05-spec-impostor.md` 2-5절(방해 표·세부 규칙), 4-1절(`room.sabo`), 4-2절(`sabotage` 메시지, `room`·`me` 추가 칸, `blackout`/`lock` 이벤트), 4-3절(위장 보이기), 6절 상수
- 관련 파일: `outputs/code/server/index.js`(`pos`, `viewFor`, `sendMe`, `stateTick`), `outputs/code/shared/mapgrid.js`(`canStand`, `buildGrid`), `outputs/code/maps/monster-gym.json`(`doors[].lockable`)

## 상세 요구사항
1. 새 메시지 `sabotage {kind}`: 살아 있는 방해꾼만, 회의 중·게임 끝 불가, 시작 뒤 `sabotageGraceMs` 안 불가.
2. 정전: `room.sabo.blackoutUntil`, 쿨타임 팀 공용 `blackoutCooldownMs`. `room` 에 `sabo.blackoutMs`(남은 ms). 이벤트 `{kind:'blackout'}` 는 모두에게, 쓴 사람 id 없음.
3. 문 잠금: 방해꾼에게 가장 가까운 `lockable` 문(문 사각형 중심 기준, `lockReach` 안). 없으면 `fail('no_door', '근처에 잠글 문이 없어요.')` 하고 쿨타임 안 씀. `lockMs` 동안 잠금, 팀 공용 쿨타임. `mapgrid.js` 에 잠긴 문 사각형 목록을 받아 막힌 칸으로 보는 방법 추가(예: `canStand(g, x, y, r, blocked)` 선택 인자). `pos` 처리에서 지금 위치가 잠긴 문과 이미 겹치면 그 문은 막지 않는다(끼임 방지). `room` 에 `sabo.lockedDoor`, `sabo.lockMs`.
4. 위장: 사람마다 `disguisePerGame` 회, `disguiseMs` 동안. 대상은 살아 있는 학생 중 무작위(자기 제외). 살아 있는 학생·유령이 받는 `room` 에서 그 방해꾼의 `color`·`character` 를 위장 모습으로. 방해꾼·선생님은 진짜 모습 + `disguised: true`.
5. `me` 에 `saboMs: {blackout, lock}`, `disguiseLeft`, 위장 남은 ms. 효과가 끝나는 순간 `stateTick` 에서 `broadcast`.
6. 회의 시작 때 모두 풀리는 함수 `clearSabotage(room)` 를 만들어 둔다(004에서 호출).
7. 자동 시험: 명세 8절 11~13.

## 범위 밖 (하지 말 것)
- 화면 그리기(정전 시야·잠긴 문 그림·위장 표시는 006), 회의(004).

## 완료 조건
- [ ] `npm test` 전부 통과
- [ ] 잠긴 문을 지나가는 `pos` 가 `fix` 로 되돌려짐, 문 칸에 있던 사람은 빠져나옴(시험)
- [ ] 정전 쿨타임이 방해꾼 2명 사이에 공용(시험)
- [ ] 위장 3번째는 거부, 10초 뒤 원래 모습(시험)
- [ ] 얼음땡 모드에서 `sabotage` 는 무시됨
