# 016 — 서버: 잠 구슬(술래 퀴즈)·퀴즈 수첩·연속 정답 힌트·기록 출처

- 담당: opus-impl
- 선행 작업: 015
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/shared/config.js, server/index.js, package.json). 화면 작업과는 같이 해도 됨

## 목표
잠귀신·마피아도 퀴즈를 맞혀야 재우기용 잠 구슬이 생기게 하고, 어디서나 여는 퀴즈 수첩과 연속 정답 보상(보급 상자 위치 힌트)을 만든다.

## 참고 자료
- 명세: `outputs/06-spec-revamp.md` 8절 전체, 10-3절 `ENERGY`·`STREAK`, 12-3·12-4절, 15절 22~28번
- 관련 파일 (`outputs/code/`): `server/index.js`(`open`, `answer`, `closeq`, `closeCurrent`, `pickQuestion`, `goalOf`, `tag`, `sendMe`, `report`, `myreport`), `shared/config.js`, `client/report.js`(기록 칸 이름만 확인, 고치지 않음)
- 015 의 `room.crates`, 014 의 단계별 오답 잠금

## 상세 요구사항
1. 잠 구슬: 역할·모드별 시작·최대·정답당 증가(8-1절 표). 재우기 성공마다 −1, 0이면 재우기 거부(`no_energy`, 헛손질 쉼 없음). 헛손질·우산 막힘은 안 줄어듦. `me.energy`·`me.energyMax`.
2. 잠귀신 랜턴: 잠귀신 술래잡기의 잠귀신도 `open` 가능. "같은 랜턴 한 번" 대신 같은 랜턴 30초 뒤 다시. 정답은 새벽빛(`solvedTotal`)에 안 들어감. `goalOf` 는 그대로(학생 수 기준). 마피아는 지금 규칙 그대로 + 구슬.
3. 퀴즈 수첩: `open {terminal: 'notebook'}` — 거리 검사 없음, `done` 에 안 넣음, 새벽빛 없음, 오답 잠금 3초, 잠든 학생 가능, `settings.notebook` 꺼지면 거부(`notebook_off`). 정답 뒤 다음 문제는 화면이 다시 `open` 을 보내는 방식(서버는 같은 처리).
4. 연속 정답: 첫 시도 정답 +1, 오답(첫 오답 순간)·못 풀고 닫기·잠듦으로 닫힘이면 0. 3에서 방 이름 힌트(가장 가까운 상자), 5·10·15…에서 가구 힌트. `me.hint`(12-3절 모양), 상자가 없으면 `hintBank`(최대 1)에 모았다가 다음 `drop` 때 바로. `event streak {n, reward}` 본인에게만.
5. 학습 기록 한 줄에 `source: 'lantern' | 'notebook'`. 선생님 `report` 에 같이 보냄.
6. 끝 화면용: `room.over` 에 잠귀신별 맞힌 수(`chaserSolved`)를 넣는다 (술래잡기만).
7. 새 시험 `server/test-streak.js` (15절 22~28번), `package.json` 에 추가.

## 범위 밖 (하지 말 것)
- 화면 (021), 연출 (022).

## 완료 조건
- [ ] `npm test` 모두 통과, `test-streak.js` 가 15절 22~28번을 확인
- [ ] 힌트가 본인 외 누구에게도 가지 않는다 (시험)
