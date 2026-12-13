# 002 — 방해꾼 찾기: 얼리기·유령·가짜 미션·승패

- 담당: opus-impl
- 선행 작업: 001
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/server/index.js, outputs/code/server/test-impostor.js)

## 목표
방해꾼이 학생을 얼리면 그 학생이 유령이 되어 미션을 계속 풀게 하고, 방해꾼은 가짜 미션을 풀며, 승패 4가지가 판정되게 한다.

## 참고 자료
- 명세: `outputs/05-spec-impostor.md` 2-2절(미션·가짜 미션), 2-3절(얼리기), 2-4절(유령), 2-8절(승패), 3절(재사용 표), 4-2절(`event freeze` 받는 사람), 7-1절 S6~S8
- 관련 파일: `outputs/code/server/index.js`(`tag`, `open`, `answer`, `closeCurrent`, `goalOf`, `endGame`, `checkAllFrozen`, `stateTick`, `sweep`, `leave`, `kick`), `outputs/code/shared/config.js`(`IMPOSTOR` — 001에서 추가됨), `outputs/code/server/test-impostor.js`

## 상세 요구사항
1. `tag` 메시지: 얼음땡이면 지금 그대로, 방해꾼 찾기면 얼리기 (거리 `freezeReach`, 쿨타임 `freezeCooldownMs`, 살아 있는 학생만, 보호·장치 타는 중 제외, 회의 중 불가, 헛손질 0.8초). 대상 `ghost=true`, `ghostKnown=false`, 문제 창 닫기(`'unsolved'`)+`closeq`, `room.marks` 에 흔적 추가. 이벤트 `{kind:'freeze'}` 는 방해꾼들과 얼려진 사람에게만.
2. 땡(`thawStart/thawEnd`)은 방해꾼 찾기에서 무시.
3. 미션: 방해꾼 찾기에서는 방해꾼·유령도 `open` 가능. 방해꾼 정답은 본인 `solved`·`done` 만 오르고 `room.solvedTotal` 은 그대로. 기록 한 줄에 `role`, `ghost` 칸 추가(두 모드 공통). `closeCurrent` 에 `'cancel'` 결과 추가(기록 안 남기고 `missed` 에만 넣음 — 004 회의에서 사용).
4. 승패 확인 함수 `checkImpostorWin(room)`: 명세 2-8절 순서 ①~④, reason `all_found`/`restored`/`outnumbered`/`time_up`. 얼리기 뒤·정답 뒤·사람이 나가거나 내보내지거나 60초 정리된 뒤·매 틱에 부른다. 얼음땡의 `checkAllFrozen` 은 얼음땡에서만.
5. 자동 시험: 명세 8절 6~10, 20(①은 방해꾼을 내보내기로 시험), 21, 22, 23(회의 없는 경우), 26.

## 범위 밖 (하지 말 것)
- 방해 3종(003), 신고·회의·투표(004), 화면 코드.

## 완료 조건
- [ ] `npm test` 전부 통과 (얼음땡 시험 포함)
- [ ] 얼려진 학생이 문제를 맞히면 복구율이 오름(시험)
- [ ] 방해꾼이 문제를 맞혀도 복구율이 그대로, 기록에 `role:'chaser'`(시험)
- [ ] 다른 살아 있는 학생은 `freeze` 이벤트를 받지 않음(시험)
- [ ] 승패 4가지가 각각 시험으로 확인됨
