# 004 — 방해꾼 찾기: 신고·긴급회의·토론·투표·제외

- 담당: opus-impl
- 선행 작업: 003
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/server/index.js, outputs/code/server/test-impostor.js)

## 목표
얼음 흔적 신고와 긴급회의 버튼으로 회의를 열고, 토론 → 투표 → 결과 → 이어 하기를 서버가 진행한다. 회의 중에는 게임 시계가 멈춘다.

## 참고 자료
- 명세: `outputs/05-spec-impostor.md` 2-6절(신고·긴급회의), 2-7절(회의·투표·제외 규칙·선생님 조작), 4-1절(`room.meeting` 구조), 4-2절(`alarm`·`emergency`·`vote`·`meetingCtl`, `room.meeting` 화면용 구조), 4-4절(처리 순서), 1-5절(회의 중 도중 입장)
- 관련 파일: `outputs/code/server/index.js`(`stateTick`, `join`, `pos`, `open`, `tag`, `sabotage`, `closeCurrent`, `spawnPoint`, `sweep`, `viewFor`), `outputs/code/maps/monster-gym.json`(`meetingButton.pos`)

## 상세 요구사항
1. `alarm {mark}`: 살아 있는 사람, 흔적에서 `reportReach` 안. `emergency`: 살아 있는 학생만, `buttonReach` 안, `usedButton` 아님, `meetingsLeft > 0`, `buttonReadyAt` 지남. 방해꾼이 보내면 `fail('not_now', '지금은 누를 수 없어요.')`(학생이 조건 미달일 때와 같은 문구).
2. `startMeeting`: 남은 시간 `pausedLeft` 에 저장, 모든 열린 문제 `'cancel'` 로 닫기 + `closeq`, `clearSabotage`, 흔적 비우기, 지금까지의 유령 `ghostKnown=true`, 투표자 = 살아 있고 연결된 사람, `stage:'intro'`, 이벤트 `{kind:'meeting', reason}`. 긴급회의면 `reporter` 를 화면에 보내지 않는다.
3. `stateTick` 에서 단계 진행(intro `meetingIntroMs` → discuss `discussMs` → vote `voteMs` → result `resultMs`). 투표자 전원이 내면 바로 result. 회의 중에는 시간 끝 확인 안 함, `pos`/`open`/`answer`/`tag`/`sabotage`/`use`/`alarm`/`emergency` 무시(`pos` 는 `fix`).
4. `vote {target}`: vote 단계, 투표자만, 한 번만, 자기 자신 불가, 대상은 살아 있는 사람 또는 `'skip'`.
5. 결과: 단독 최다 && 건너뛰기보다 많음 → 제외(`ghost`, `ejected`, `ghostKnown` = true). `result.counts` 는 카드별 수만, `votes`(누가 누구를)는 어디에도 보내지 않음. `settings.reveal` 이 true 일 때만 `result.role`.
6. `endMeeting`: 승패 확인(002 의 함수) → 아니면 모두 `spawnPoint` 둘레로, `endsAt = now + pausedLeft`, 방해꾼 `tagReadyAt = now + freezeAfterMeetingMs`, `buttonReadyAt = now + buttonGraceMs`, `meeting = null`.
7. 선생님 `meetingCtl {action}`: `'extend'`(토론 단계, `extendMax` 번까지 `extendMs` 추가), `'vote'`(토론 → 투표 바로). 학생이 보내면 무시.
8. 회의 중 도중 입장자는 투표자가 아님. 60초 정리로 빠지는 사람은 투표자에서도 뺀다.
9. 자동 시험: 명세 8절 14~19, 23(회의 중 시간 안 끝남), 24, 25, 28. 시험이 오래 걸리지 않게 시험용으로 회의 시간을 줄이는 방법(예: 환경 변수 또는 시험 전용 설정)을 쓰되 실제 기본값은 바꾸지 않는다.

## 범위 밖 (하지 말 것)
- 회의 화면(007), 선생님 화면 버튼(008), 연출.

## 완료 조건
- [ ] `npm test` 전부 통과
- [ ] 회의 전후 남은 게임 시간이 같음(시험)
- [ ] 동점·건너뛰기 동률이면 아무도 제외 안 됨(시험)
- [ ] 학생·선생님이 받는 어떤 메시지에도 "누가 누구를 찍었는지"가 없음(시험)
- [ ] 회의 때 열려 있던 문제가 학습 기록에 남지 않음(시험)
