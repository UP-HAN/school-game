# 015 — 서버: 보급 상자·가방·아이템

- 담당: opus-impl
- 선행 작업: 014
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/shared/config.js, server/index.js, package.json). 화면 작업과는 같이 해도 됨

## 목표
게임 시간에 맞춰 방 안 가구에 보급 상자를 숨기고, 꾹 눌러 열면 아이템을 받아 쓰는 규칙을 서버에 만든다. 상자 자리는 볼 수 있는 사람에게만 보낸다.

## 참고 자료
- 명세: `outputs/06-spec-revamp.md` 7절 전체, 10-3절 `LOOT`·`ITEMS`, 12절, 15절 15~21번
- 관련 파일 (`outputs/code/`): `server/index.js`(`stateTick`, `tag`(재우기), `pos`, 깨우기 `thawStart/End/Cancel` — 꾹 누르기 방식 참고, `sendEvent`, 사람별 보내기 `viewFor`), `shared/config.js`, `shared/mapgrid.js`(설 수 있는 칸 계산), `maps/monster-gym.json`(`rooms`, `furniture`)
- 014 의 `room.fog`(빛 구역), `settings.fogLoot`

## 상세 요구사항
1. 떨어뜨리기: `LOOT.dropsAt`(게임 시간 비율), 인원별 개수, 방 안 가구만(가구 사각형이 어느 `rooms` 사각형 안에 있는지로 판단), 둘레 90 안에 설 수 있는 칸, 서로 다른 방, 안개 뒤에는 빛 구역 안 우선, 바로 전과 같은 가구 피하기. `event drop {count}` 모두에게. 90초 뒤 `crateGone`.
2. 보내기: 상자 자리는 `room`·`state` 에 넣지 않는다. 사람마다 시야(`GAME.vision`)+100 안의 상자만 `crates` 메시지로(바뀔 때만), 선생님은 모두. `room.cratesLeft` 는 모두에게.
3. 열기: `lootStart {crate}` → 1.5초 → `lootEnd`. 거리 90(가구 사각형까지 거리), 움직임 20 넘으면 취소, 재워지거나 회의 시작이면 취소, 가방이 차 있으면 `bag_full`, 잠든 학생·꿈나라 거부, 먼저 채운 사람만. `event crateOpened {}` (누군지 없음).
4. 아이템: 7-4절 표. 역할별 목록(마피아 모드는 모두 시민 목록), 무작위 1개를 `me.item` 으로. `useItem` 으로 쓰기, 효과 남은 시간 `me.effects`. 위치 검사에 속도 배율 반영. 우산은 재우기 1번 막기(쿨타임은 쓰고 구슬은 안 씀 — 구슬은 016, 이 작업에선 막기만), 기상 나팔 250 안 잠든 학생 깨우기, 안개 망토는 학생이 받는 `room.players[]` 에 `cloak: true`, 긴 베개는 다음 재우기 거리 115. 찬스 카드는 `chance` 메시지로 열린 퀴즈에 도움 적용(선다 틀린 보기 2개 지움 / 주관식 글자 수 + 첫 글자).
5. 쓰는 연출 `event item {id, kind}` 는 그 사람을 볼 수 있는 사람에게(마피아 모드 꿈나라 규칙 지키기).
6. 마피아 회의 동안 효과 시계 멈춤.
7. 새 시험 `server/test-loot.js` (15절 15~21번), `package.json` 에 추가.

## 범위 밖 (하지 말 것)
- 잠 구슬·연속 정답 힌트 (016), 화면 (020).

## 완료 조건
- [ ] `npm test` 모두 통과, `test-loot.js` 가 15절 15~21번을 확인
- [ ] 학생이 받는 어떤 메시지에도 시야 밖 상자 자리가 없다 (시험으로 확인)
