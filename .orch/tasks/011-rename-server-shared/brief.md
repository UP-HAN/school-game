# 011 — 이름 바꾸기: 서버·공용 (모드 id, 상수 이름, 맵, 시험, 서버 문구)

- 담당: opus-impl
- 선행 작업: 없음 (06 명세 사용자 승인 뒤 시작)
- 병렬 가능: 아니오 (겹치는 파일: 거의 모든 서버·공용 파일. 모든 다음 작업의 바탕)

## 목표
참고작과 겹치는 이름을 코드 안에서 정리한다. 모드 id·상수 묶음 이름·서버가 보내는 한국어 문구를 06 명세 용어 표대로 바꾸고, 기존 자동 시험이 모두 통과하게 한다.

## 참고 자료
- 명세: `outputs/06-spec-revamp.md` 3절(용어 표, 특히 3-4절 코드 이름), 9-3절(장치 거절 문구), 10-1·10-2절(새 숫자)
- 관련 파일 (모두 `outputs/code/` 아래): `shared/config.js`, `shared/mapgrid.js`, `server/index.js`, `server/test-lobby.js`, `server/test-impostor.js`, `maps/monster-gym.json`, `package.json`
- 화면 파일(`client/`)은 012 가 고친다. 이 작업 뒤 화면이 잠시 옛 이름을 찾아 깨질 수 있으므로, `client/impconst.js` 의 `CFG.IMPOSTOR` 읽기처럼 화면이 직접 읽는 이름은 **옛 이름도 함께 내보내는 임시 별칭**을 `config.js` 에 남긴다 (012 에서 지운다).

## 상세 요구사항
1. 모드 id: `'freeze-tag'` → `'sleep-tag'`, `'impostor'` → `'mafia'`. `MODES` 의 이름은 "잠귀신 술래잡기"/"마피아", `chaser` 는 "잠귀신"/"마피아", 새 칸 `student` 는 "학생"/"시민".
2. 상수 묶음 `TAG` → `CHASE`, `IMPOSTOR` → `MAFIA`. 숫자는 06 명세 10-1·10-2절 새 값으로. `recommendChasers`·`maxChasers`·`chaserCount` 의 모드 비교도 새 id 로.
3. 서버 함수 `isImpostorGame` → `isMafiaGame`. 역할 값 `'student'`·`'chaser'`, 칸 `frozen`·`ghost`·`ejected`, 메시지 이름(`tag`,`alarm`,`emergency`,`thawStart` 등)은 **바꾸지 않는다**.
4. `over.reason` `all_frozen` → `all_asleep`.
5. 맵 `devices[].who` 의 키를 `sleep-tag`·`mafia` 로. 맵 `meetingButton` → `bell` 로 이름을 바꾸고 자리를 무대 앞 `[1400, 640]` 로 (큰 체육관 안, 설 수 있는 칸인지 `validateMap` 으로 확인). `validateMap` 의 who 키 검사도 새 id 로.
6. 서버 `fail` 의 한국어 문구를 06 명세 3절 용어로 (예: "단말기에 더 가까이" → "랜턴에 더 가까이", "이 랜턴은 이미 켰어요…", "긴급회의" → "회의 종" 등). 장치 거절 문구는 모드 역할 이름으로 만든다: "`<장치 이름>`: 잠귀신은 탈 수 없어요!".
7. 장치 `use`: 내 위치가 입구에서 멀고 그 장치의 출구(`exits` 또는 slide 의 `to`) 95 안이면 `not_entrance` "여기는 출구예요. 들어가는 곳은 <입구가 있는 방 이름>에 있어요" (방 이름은 `rooms` 에서 좌표로 찾기).
8. `shared/config.js` 주석의 "참고작" 글자를 지운다. `COLORS` 의 `name`·`adj` 를 맛 이름으로(딸기·귤·바나나·멜론·민트·소다·블루베리·포도·복숭아·초코), 색 값은 06 명세 5-2절 표대로 (012 와 014 가 같은 파일을 동시에 고치지 않도록 여기서 한다).
9. 시험 파일 `server/test-impostor.js` → `server/test-mafia.js` 로 이름 바꾸고 `package.json` `test` 스크립트와 설명 문구("학습용 술래/방해꾼 게임")를 고친다. 시험 안의 모드 id·숫자·문구 기대값을 새 것으로. 시험용 `TEST_OVERRIDES` 가 새 묶음 이름(`MAFIA`, `CHASE`)을 받게.
10. 새 시험: 06 명세 15절 1·3·4번 (옛 id 거부, 장치 거절 문구·`not_entrance`, 코드 폴더에 "참고작" 없음).

## 범위 밖 (하지 말 것)
- `client/` 의 문구·이름 (012), 디자인(013), 안개·보급·구슬 등 새 기능(014~016).
- 역할 값·메시지 이름·저장 칸 이름 바꾸기.
- `outputs/*.md` 문서 고치기 (HANDOFF 는 023).

## 완료 조건 (verifier가 이걸로 판정)
- [ ] `outputs/code` 에서 `npm test` 가 모두 통과하고, 기존 시험 수(82 + 87) 이상이 돈다
- [ ] `outputs/code` (node_modules 제외)에서 `freeze-tag`, `'impostor'`, `IMPOSTOR`(임시 별칭 한 줄 제외), `참고작` 검색 결과가 없다
- [ ] 맵 검사 통과, `bell` 자리가 설 수 있는 칸
- [ ] 15절 1·3·4번 시험이 있다
