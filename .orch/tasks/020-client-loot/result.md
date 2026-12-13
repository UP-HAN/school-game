## 상태
완료

## 변경/생성 파일
- client/game.js — `crates` 받은 상자 가구에 별가루, 상자 열기(꾹 1.5초 `lootStart/lootEnd/lootCancel`, 가방 차면 회색 '가방이 꽉 찼어요'), 아이템 효과 그림(운동화·바람 망토 꼬리, 우산 방울·shieldPop '펑!', 손전등 시야×1.5 + 안 켠 랜턴 화살표, 안개 망토 쓴 잠귀신 학생 화면 반투명·이름표 숨김), 힌트 방향 화살표·정확한 자리 반짝임(시야 밖도)·작은 지도 별, 선생님은 모든 상자
- client/app.js — drop 큰 글씨 2초 + 소식 띠, crateOpened/crateGone, 가방(이름표 옆 + 작은 버튼, Q → useItem), 힌트 소식
- client/mission.js — 가방에 찬스 카드가 있으면 [찬스 카드 쓰기] → `chance`

## 확인한 것
- `node --check` 를 client/*.js 전부(13개)에 실행 → 모두 통과
- import/export 연결 검사 스크립트(모든 `import {…} from` 이름이 대상 파일에 export 되어 있는지) → imports ok
- client/*.js 의 `$('id')` 가 index.html 에 모두 있는지 검사 → 빠진 id 없음
- `npm test` (outputs/code) → 대기방·술래잡기 88 통과, 꿈도둑을 찾아라 87 통과, 실패 0
- 브라우저 확인은 안 함 (오케스트레이터가 서버 완료 뒤 확인하기로 함)

## 가정
- 아이템 id 는 서버 config ITEMS 키(shoes·umbrella·flashlight·chance·bugle·windcape·fogcape·pillow), 효과 시간 `me.effects`, 연출 `event item {id, item}`.
- 화면 줄 012·013·017~021 을 한 번에 진행했다 (같은 파일을 차례로 고쳐서 작업별로 나누어 커밋할 수 없음). 각 result.md 는 같은 변경 묶음을 작업별로 나눠 적은 것.
- 오케스트레이터 지시로 용어를 06 설계서보다 뒤의 최종안으로 맞춤: 방해꾼 모드 화면 이름 '꿈도둑을 찾아라', 상대 '꿈도둑', 우리 편 '학생'(시민·랜턴지기 아님), 잡힘 '꿈에 빠짐', 잡기 '꿈에 빠뜨리기', 풀기 '깨우기', 재우기용 구슬은 서버와 같은 '꿈 구슬'.
- 글꼴은 사용자 지시로 Black Han Sans·Jua 대신 G마켓 산스(CDN @font-face, Bold 700 / Medium 500), 대체 글꼴 'Noto Sans KR', 'Malgun Gothic'.
- `client/impconst.js` 는 지우지 못했다(파일 삭제는 사용자 확인 필요). 내용은 mafiaconst.js 를 다시 내보내는 두 줄로 바꿔 두었고 어디서도 import 하지 않는다 → 사용자 확인 뒤 삭제 필요.


## 제안 (범위 밖)
- `client/impconst.js` 삭제 (사용자 확인 뒤).
- 서버 report 메시지에 `mode` 를 넣으면 리포트 역할 이름이 정확해진다.
- 06 설계서 용어 표를 최종 용어(꿈도둑·학생·꿈에 빠짐·꿈 구슬)로 정리.
