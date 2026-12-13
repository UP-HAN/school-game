# 008 — 화면: 선생님 화면 (대기방 설정·현황·회의 조작·기록 역할 열)

- 담당: opus-impl
- 선행 작업: 007
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/client/app.js, outputs/code/client/index.html, outputs/code/client/style.css, outputs/code/client/report.js)

## 목표
선생님이 방해꾼 찾기를 설정하고 진행할 수 있게 대기방 설정 3가지, 게임 중 현황·역할 보기, 회의 조작 버튼, 학습 기록의 역할 열을 만든다.

## 참고 자료
- 명세: `outputs/05-spec-impostor.md` 1-4절(방해꾼 직접 고르기), 2-7절(선생님 회의 조작), 4-2절(`settings`·`pickChasers`·`picked`·`meetingCtl`), 5-5절(선생님 화면 변화 전부)
- 관련 파일: `outputs/code/client/app.js`(선생님 대기방 설정 `sendSettings`, `renderSide` 학생 현황, 위치 보기 버튼), `outputs/code/client/index.html`, `outputs/code/client/style.css`, `outputs/code/client/report.js`(기록 창·CSV)

## 상세 요구사항
1. 대기방(방해꾼 찾기일 때만): "긴급회의 횟수"(0~5), "제외된 사람 정체 공개"(켜기/끄기), "방해꾼 고르기 열기" 버튼 → 학생 체크 목록 → `pickChasers`. `picked` 를 받아 체크 상태 표시. 지정 인원이 제한을 넘으면 안내.
2. 게임 중 현황 목록: 상태(살아 있음/유령/제외됨/끊김), "역할 보기" 버튼(기본 숨김)을 켜야 역할 칸과 지도 위 방해꾼 이름표가 보임. 방해꾼 진행 수 옆 "(가짜)". 위쪽에 남은 긴급회의.
3. 회의 중: 회의 창을 크게, "토론 15초 더"(남은 횟수 표시)·"바로 투표로" → `meetingCtl`.
4. 학습 기록 창·CSV 에 "역할" 열(학생/방해꾼)과 유령 때 푼 문제 표시. 얼음땡 기록도 역할 열이 깨지지 않게.

## 범위 밖 (하지 말 것)
- 서버 수정, 학생 화면, 연출.

## 완료 조건
- [ ] 선생님 화면을 TV 에 띄운 상태(역할 보기 끔)에서 역할·지정 목록이 어디에도 안 보임
- [ ] 방해꾼을 직접 골라 시작하면 그 학생이 방해꾼 안내를 받음
- [ ] 회의 중 "토론 15초 더"가 2번까지만 되고 "바로 투표로"가 동작
- [ ] CSV 에 역할 열이 있음
- [ ] `npm test` 통과
