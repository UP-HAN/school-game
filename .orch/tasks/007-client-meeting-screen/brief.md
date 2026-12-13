# 007 — 화면: 회의·토론·투표·결과 창

- 담당: opus-impl
- 선행 작업: 006
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/client/app.js, outputs/code/client/index.html, outputs/code/client/style.css)

## 목표
회의가 열리면 게임 화면 위에 회의 창을 띄워 알림 → 토론 → 투표 → 결과를 보여 주고 투표를 보낸다. 학생·선생님 공용(선생님은 투표 대신 조작 버튼 자리만 비워 둠 — 버튼은 008).

## 참고 자료
- 명세: `outputs/05-spec-impostor.md` 2-7절(회의 규칙·투표 규칙), 4-2절(`room.meeting` 화면용 구조, `vote` 메시지), 5-3절(회의 화면 단계별 모습)
- 관련 파일: 새 파일 `outputs/code/client/meeting.js`, `outputs/code/client/app.js`(`room` 메시지 받기, 게임 화면 전환), `outputs/code/client/index.html`, `outputs/code/client/style.css`, `outputs/code/client/characters.js`(`drawCharacter` — 카드 그림), `outputs/code/shared/config.js`(`playerLabel`, `COLORS`)
- 그래픽: `outputs/04-spec-graphics.md` 3절

## 상세 요구사항
1. `room.meeting` 이 있으면 창을 띄우고 없으면 닫음. 남은 초는 `msLeft` 로 이 화면 시계 기준 계산.
2. 카드: 최대 10장(2줄×5), "색+캐릭터"만(이름 없음), 유령은 회색+얼음, 신고자 확성기, 발견된 얼음 표시, 투표 끝낸 사람 체크.
3. 투표: 카드 누르기 → 한 번 더 확인 → `{t:'vote', target}`. "건너뛰기" 큰 버튼. 자기·유령 카드는 못 누름. `canVote` 가 거짓이면 "이번 회의는 지켜보기만 해요".
4. 결과: 카드별 표 수 점, 제외 문구(정체 공개 여부는 `result.role` 유무로), 동점/건너뛰기 문구.
5. 회의 창이 떠 있는 동안 조이스틱·행동 버튼 숨김, 이동 키 무시. 태블릿 터치 크기 48px 이상.

## 범위 밖 (하지 말 것)
- 선생님 "토론 15초 더"·"바로 투표" 버튼(008), 날아가기·경광등 연출(009 — 자리만 마련), 서버 수정.

## 완료 조건
- [ ] 브라우저 탭 5개로 신고 → 회의 창이 모두에게 뜨고 단계가 시간대로 넘어감
- [ ] 투표하면 다른 탭에 체크 표시, 자기 카드는 눌리지 않음
- [ ] 결과 뒤 창이 닫히고 모두 시작 자리에서 이어 함
- [ ] `npm test` 통과
