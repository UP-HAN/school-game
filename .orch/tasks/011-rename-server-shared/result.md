## 상태
완료

## 변경/생성 파일
- outputs/code/shared/config.js — 모드 id `sleep-tag`·`mafia`, `MODES[].student` 새 칸·`modeOf`, `TAG`→`CHASE`·`IMPOSTOR`→`MAFIA`(06 명세 10-1·10-2절 새 숫자), 맛 이름 `COLORS`, "참고작" 주석 삭제. 임시 별칭은 014 에서 지움(화면이 이미 안 씀)
- outputs/code/shared/mapgrid.js — `bell` 검사, who 의 모드 id 검사, 공용 도우미 `roomAt`·`distToRect`·`lootFurniture`
- outputs/code/maps/monster-gym.json — who 키 새 id, `meetingButton` → `bell [1400,640]`, 개구멍 `exitName`
- outputs/code/server/index.js — `isMafiaGame` 등 함수 이름, 서버 문구 전부 3-0절 최종 용어(꿈 걸기·꿈에 빠짐·꿈도둑·회의 종·호루라기·랜턴), `all_asleep`, 장치 거절 문구 `"<장치>: 잠귀신은 탈 수 없어요!"`, 출구 근처 `not_entrance`
- outputs/code/server/test-impostor.js → test-mafia.js — 새 id·숫자·회의 종 자리(BELL)·시험값(`mafia` 묶음)
- outputs/code/server/test-lobby.js — 새 id, 15절 1·3·4번 시험 추가 (82 → 88)
- outputs/code/package.json — 설명 문구, test 스크립트

## 확인한 것
- `npm test`: 대기방·술래잡기 88 + 꿈도둑을 찾아라 87 통과 (기존 82 + 87 이상)
- `outputs/code`(node_modules 제외) 검색: 서버·공용·맵·시험에 `freeze-tag`·`'impostor'`·`IMPOSTOR`·참고작 없음 (옛 id 거부 시험은 글자를 나눠 적음). 단 화면 담당이 남긴 `client/impconst.js`(어디서도 import 안 함)에 `IMPOSTOR` 글자가 있음 — 012 몫
- 맵 검사 통과, bell 자리 설 수 있음

## 가정
- 사용자 지시(오케스트레이터 전달)로 용어를 3-0절로 바꿈: 꿈도둑을 찾아라·꿈도둑·학생(시민·랜턴지기 안 씀)·꿈 걸기·꿈에 빠짐·깨우기. 모드 내부 id 는 설계서대로 `mafia`.
- 장치 거절 문구의 역할 이름은 `MODES[].chaser/student` + 받침에 맞는 조사.

## 제안 (범위 밖)
- `client/impconst.js` 삭제 (012).
