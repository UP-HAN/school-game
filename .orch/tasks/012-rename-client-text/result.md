## 상태
완료

## 변경/생성 파일
- client/mafiaconst.js — (새 파일, impconst.js 대신) CHASE·MAFIA·FOG·LOOT·ITEMS·ENERGY·STREAK 를 config 묶음(*)으로 안전하게 읽고 기본값, `isMafia`, 모드별 이름 `terms()`, 글꼴 목록
- client/impconst.js — 쓰지 않음 (mafiaconst 재수출 2줄, 삭제 대기)
- client/app.js, game.js, meeting.js, mission.js, report.js, qset.js, index.html — 화면 문구 전부 새 용어로 (랜턴·새벽빛·아침까지·꿈에 빠짐·깨우기·꿈도둑·모닥불 회의·지목 투표·기권·추방·호루라기·회의 종·안개 뿌리기·문 막기·변신·퀴즈 리포트·내 퀴즈 노트·참가자 상태판·맛 + 캐릭터)

## 확인한 것
- `node --check` 를 client/*.js 전부(13개)에 실행 → 모두 통과
- import/export 연결 검사 스크립트(모든 `import {…} from` 이름이 대상 파일에 export 되어 있는지) → imports ok
- client/*.js 의 `$('id')` 가 index.html 에 모두 있는지 검사 → 빠진 id 없음
- `npm test` (outputs/code) → 대기방·술래잡기 88 통과, 꿈도둑을 찾아라 87 통과, 실패 0
- 브라우저 확인은 안 함 (오케스트레이터가 서버 완료 뒤 확인하기로 함)

## 가정
- 화면 코드는 옛 이름 `TAG`·`IMPOSTOR`·'freeze-tag'·'impostor' 를 읽지 않는다. 모드 비교는 'sleep-tag'·'mafia'.
- 게임 방식 선택 목록 글씨는 서버 MODES 이름 대신 화면의 `terms(id).mode` 로 보여 준다 (서버 이름이 늦게 바뀌어도 화면이 맞게).
- 화면 줄 012·013·017~021 을 한 번에 진행했다 (같은 파일을 차례로 고쳐서 작업별로 나누어 커밋할 수 없음). 각 result.md 는 같은 변경 묶음을 작업별로 나눠 적은 것.
- 오케스트레이터 지시로 용어를 06 설계서보다 뒤의 최종안으로 맞춤: 방해꾼 모드 화면 이름 '꿈도둑을 찾아라', 상대 '꿈도둑', 우리 편 '학생'(시민·랜턴지기 아님), 잡힘 '꿈에 빠짐', 잡기 '꿈에 빠뜨리기', 풀기 '깨우기', 재우기용 구슬은 서버와 같은 '꿈 구슬'.
- 글꼴은 사용자 지시로 Black Han Sans·Jua 대신 G마켓 산스(CDN @font-face, Bold 700 / Medium 500), 대체 글꼴 'Noto Sans KR', 'Malgun Gothic'.
- `client/impconst.js` 는 지우지 못했다(파일 삭제는 사용자 확인 필요). 내용은 mafiaconst.js 를 다시 내보내는 두 줄로 바꿔 두었고 어디서도 import 하지 않는다 → 사용자 확인 뒤 삭제 필요.
- 금지어 검색에서 '잠귀신 술래잡기'(모드 이름)의 '술래', 코드 주석의 '유령'(꿈도둑 모드 상태 칸 ghost 설명)은 남아 있다. 화면 문구에는 없다.

## 제안 (범위 밖)
- `client/impconst.js` 삭제 (사용자 확인 뒤).
- 서버 report 메시지에 `mode` 를 넣으면 리포트 역할 이름이 정확해진다.
- 06 설계서 용어 표를 최종 용어(꿈도둑·학생·꿈에 빠짐·꿈 구슬)로 정리.
