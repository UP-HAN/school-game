# 001 — 방해꾼 찾기: 역할 이름 통일·설정·시작·정체 숨기기

- 담당: opus-impl
- 선행 작업: 없음
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/server/index.js, outputs/code/shared/config.js — 002~004 가 같은 파일을 이어서 고침)

## 목표
방해꾼 찾기 모드를 "시작할 수 있는" 상태로 만든다. 역할 이름을 맞추고, 새 규칙 숫자를 넣고, 선생님 설정과 방해꾼 배정을 만들고, 학생 화면에 정체가 새지 않도록 서버가 받는 사람마다 다른 정보를 보내게 한다.

## 참고 자료
- 명세: `outputs/05-spec-impostor.md` 1절(역할·인원·지정·도중 입장), 4-1절, 4-2절(settings·pickChasers·picked), 4-3절(정체 숨기기 표), 6절(상수), 7-1절 S1~S5
- 관련 파일: `outputs/code/server/index.js`(`roomView`, `broadcast`, `start`, `settings`, `initPlayerGame`, `stateTick`, `join`), `outputs/code/shared/config.js`(`chaserCount`), `outputs/code/shared/mapgrid.js`(`validateMap`), `outputs/code/maps/monster-gym.json`(devices 의 who), `outputs/01-spec.md` 3절 예시, 기존 시험 `outputs/code/server/test-lobby.js`
- 프로젝트 규칙: `CLAUDE.md`, `HANDOFF.md` (쉬운 한국어 주석, 참고작 코드 복사 금지)

## 상세 요구사항
1. 맵 `who.impostor` 의 `"saboteur"` → `"chaser"` (장치 2개). `validateMap` 에 who 값이 `student`/`chaser` 가 아니면 경고 추가. `01-spec.md` 3절 예시 JSON 도 고침.
2. `config.js` 에 05 명세 6절의 `IMPOSTOR`·`MEETINGS` 추가. `chaserCount` 는 모드가 `impostor` 이면 최대 `Math.floor((n-1)/2)`(최소 1).
3. 대기방 `settings` 에 `meetings`(MEETINGS 중, 기본 3), `reveal`(true/false, 기본 true). 새 메시지 `pickChasers {ids}`(선생님·대기방만) → `room.pickedChasers` 에 저장, 선생님에게만 `{t:'picked', ids}` 회신. `settings` 에는 넣지 않는다. 나간/내보낸 학생은 목록에서 뺀다.
4. `start`: `mode_not_ready` 막음 제거. 방해꾼 찾기면 지정 목록 우선(명세 1-4절 규칙, 제한 초과면 `fail(ws,'too_many_chasers', ...)`). `initPlayerGame` 에 `ghost`, `ghostKnown`, `ejected`, `usedButton`, `disguise`, `disguiseLeft` 추가, 방해꾼 찾기는 `tagReadyAt = now + IMPOSTOR.freezeGraceMs`. 방에 `meetingsLeft`, `marks: []`, `sabo`, `meeting: null`, `buttonReadyAt`, `pausedLeft` 초기화.
5. `viewFor(room, 받는사람)`: 얼음땡이면 지금 `roomView` 와 똑같은 결과. 방해꾼 찾기면 명세 4-3절 표대로(남의 role·solved·ghost·유령 위치·위장, 게임 끝나면 모두 공개). `broadcast` 는 받는 사람마다 `viewFor` 로 보낸다. `stateTick` 의 `state` 도 살아 있는 사람에게는 유령 위치를 뺀다. `me` 메시지에 `ghost`, `mates`(방해꾼만) 추가.
6. 자동 시험: 새 파일 `outputs/code/server/test-impostor.js` 를 만들고 `package.json` 의 `npm test` 가 기존 시험과 이 파일을 모두 돌리게 한다. 명세 8절 1~5번, 27번을 넣는다.

## 범위 밖 (하지 말 것)
- 얼리기·유령·미션 변경·승패(002), 방해(003), 회의(004), 화면 코드(`client/`) 수정.
- 얼음땡 규칙 변경.

## 완료 조건
- [ ] `npm test` 통과 (기존 82개 + 새 항목). 얼음땡 시험이 하나도 깨지지 않음
- [ ] 방해꾼 찾기 모드로 `start` 하면 `phase: 'game'` 이 되고 역할이 배정됨
- [ ] 학생이 받는 `room` 메시지에 다른 사람의 `role`·`solved` 가 없음(시험으로 확인), 방해꾼은 동료 역할을 받음, 선생님은 모두 받음
- [ ] 학생이 받는 어떤 메시지에도 `pickedChasers` 내용이 없음
- [ ] 맵 파일에 `saboteur` 문자열이 없음, 서버 시작 시 맵 경고 없음
