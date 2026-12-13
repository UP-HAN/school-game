## 상태
완료

## 변경/생성 파일
- outputs/code/shared/config.js — `LOOT`·`lootCount`·`ITEMS`·`ITEM_POOLS`
- outputs/code/shared/mapgrid.js — `lootFurniture`(방 안 가구 + 둘레 90 안 설 자리), `distToRect`, `roomAt`
- outputs/code/server/index.js — 떨어뜨리기(때·인원별 개수·서로 다른 방·빛 구역 우선·바로 전 가구 피함), 수명·`crateGone`, 사람별 `crates`(시야+100, 선생님 모두), `lootStart/End/Cancel`(1.5초, 움직임·꿈 걸림·회의 취소, `bag_full`, 먼저 채운 사람만), 아이템 8종·`useItem`·`chance`, 우산(막고 구슬 안 씀)·나팔·베개·망토(`cloak`)·운동화/바람 망토 위치 검사, `event item/shieldPop`(볼 수 있는 사람), 회의 동안 효과·상자 시계 멈춤
- outputs/code/server/test-loot.js (새), outputs/code/package.json

## 확인한 것
- `node server/test-loot.js`: 20 통과 (15절 15~21번). 학생 room·state 에 상자 자리 없음, 시야 밖 상자는 crates 에 없음을 시험으로 확인. `npm test` 전체 통과

## 가정
- 상자를 보여 주는 거리 = 시야 340 × (안개 0.6) × (손전등 1.5) + 100.
- 꿈에 빠진 사람은 아이템을 못 쓴다(`asleep`). 찬스 카드는 `useItem`·`chance` 둘 다 받되 열린 퀴즈가 있어야 한다.
- 시험 전용 `testGive`·`itemSeq`·`lootFurniture` 는 `TEST_OVERRIDES` 가 있을 때만 동작.
- 아이템 쓰는 이벤트는 `{kind:'item', id, item}` (06 명세 12-5절에 계약 변경 기록).

## 제안 (범위 밖)
- 바람 망토·안개 망토의 실제 연출·반투명은 화면(020).
