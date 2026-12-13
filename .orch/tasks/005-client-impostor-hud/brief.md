# 005 — 화면: 방해꾼 찾기 역할 안내·정보줄·버튼 묶음

- 담당: opus-impl
- 선행 작업: 004
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/client/app.js, outputs/code/client/game.js, outputs/code/client/index.html, outputs/code/client/style.css)

## 목표
학생 화면에서 방해꾼 찾기를 할 수 있게 역할 안내, 위쪽 정보줄, 상황별 버튼(미션·얼리기·방해·신고·긴급회의·타기·지도)과 키를 만든다.

## 참고 자료
- 명세: `outputs/05-spec-impostor.md` 2-1절(안내), 2-2절(가짜 미션 표시), 2-6절(신고·긴급회의 조건), 5-1절(버튼 표), 5-4절(안내·끝 화면 문구), 4-2절(`me`·`room` 칸, 메시지 이름 `tag`/`sabotage`/`alarm`/`emergency`)
- 관련 파일: `outputs/code/client/app.js`(`renderGameHud`, `showIntro`, 행동 버튼, 끝 화면 `why` 문구), `outputs/code/client/game.js`(상황별 버튼 고르기 함수, 키 처리), `outputs/code/client/index.html`, `outputs/code/client/style.css`, `outputs/code/shared/config.js`(`IMPOSTOR`, `MODES`)
- 그래픽 규칙: `outputs/04-spec-graphics.md` 3절(버튼 최소 48px, 굵은 테두리)

## 상세 요구사항
1. 역할 안내·끝 화면 문구를 모드별로(명세 5-4절). 끝나면 방해꾼 공개 줄.
2. 정보줄: 남은 시간·복구율·"내 미션 n/5"(방해꾼도 같은 모양)·남은 긴급회의.
3. 버튼 묶음과 키: E(미션/타기/긴급회의 — 가장 가까운 것), Q·스페이스(얼리기, 남은 초), F(방해 → 정전·문 잠금·위장 펼침, 1·2·3 키, 남은 초·남은 횟수), R(신고 — 흔적 110 안), M(작은 지도: 방 이름·단말기만). 역할·유령 여부에 따라 보이는 버튼이 다름. 방해꾼에게도 긴급회의 버튼은 보임.
4. 서버 `fail` 안내를 기존 방식대로 짧게 띄움.
5. 얼음땡 화면은 바뀌지 않아야 함.

## 범위 밖 (하지 말 것)
- 맵 위 그리기(유령·흔적·정전·잠긴 문 — 006), 회의 화면(007), 선생님 화면(008), 연출(009), 서버 수정.

## 완료 조건
- [ ] 브라우저에서 방해꾼 탭과 학생 탭의 버튼 묶음이 명세 5-1절 표대로 다름
- [ ] 키 Q/F/1/2/3/R/E/M 이 각각 맞는 메시지를 보냄 (서버 응답으로 확인)
- [ ] 방해꾼 정보줄이 학생과 같은 모양 "내 미션 n/5"
- [ ] 얼음땡으로 한 판 했을 때 이전과 같은 화면
- [ ] `npm test` 통과
