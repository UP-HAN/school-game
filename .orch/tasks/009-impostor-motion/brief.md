# 009 — 연출: 얼음→유령 변신·회의 경광등·제외 날아가기·정전 깜빡임

- 담당: motion-designer
- 선행 작업: 008
- 병렬 가능: 아니오 (겹치는 파일: outputs/code/client/game.js, outputs/code/client/meeting.js, outputs/code/client/style.css)

## 목표
방해꾼 찾기의 핵심 순간 4가지에 짧은 연출을 넣어 긴장감과 재미를 더한다. 규칙·데이터는 건드리지 않는다.

## 참고 자료
- 명세: `outputs/05-spec-impostor.md` 2-4절(유령), 2-5절(정전 깜빡임), 5-2절, 5-3절(시작 알림·결과 날아가기)
- 분위기: `outputs/04-spec-graphics.md` 1-1절 (밤의 학교, 밝고 코믹한 캐릭터, 피·시체 금지, 초등학생이 웃으며 긴장할 정도)
- 관련 파일: `outputs/code/client/game.js`(서버 `event` 받는 곳 — `freeze`·`meeting`·`blackout`·`lock`, 기존 '꽁!'/'땡!' 팝업 방식), `outputs/code/client/meeting.js`, `outputs/code/client/characters.js`, `outputs/code/client/style.css`

## 상세 요구사항
1. 얼려질 때(얼려진 본인·방해꾼 화면): 얼음이 쩍 갈라지며 반투명 유령이 둥실 빠져나옴, 1초 안팎.
2. 회의 시작 알림: 빨간 경광등 회전 + 큰 글씨 튀어나옴, 2초(`IMPOSTOR.meetingIntroMs`).
3. 투표 결과 제외: 캐릭터 카드가 빙글빙글 돌며 화면 밖으로 날아감 + 정체 문구 타자 치듯, 3.5초 안.
4. 정전: 형광등이 2~3번 깜빡이다 꺼지며 시야가 줄어듦 (006 의 시야 줄이기와 맞춤).
5. 태블릿에서 끊기지 않게 가볍게 (캔버스/CSS 만, 외부 라이브러리·파일 내려받기 금지).

## 범위 밖 (하지 말 것)
- 서버 수정, 규칙 숫자 변경, 소리, Codex 일러스트.

## 완료 조건
- [ ] 4가지 연출이 브라우저에서 보임 (화면 녹화 또는 캡처로 확인)
- [ ] 연출 시간이 명세 시간 안에 끝나 회의 진행을 막지 않음
- [ ] 얼음땡의 기존 연출('꽁!'·'땡!'·장치 타기) 그대로
- [ ] `npm test` 통과
