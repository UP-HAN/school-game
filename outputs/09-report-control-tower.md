# 09. 관제탑 화면 구현 보고 (coder)

작성 2026-12-10 · 기준: `outputs/08-spec-control-tower.md` 2~13절 · 서버 코드(`server/index.js`)는 고치지 않음.

## 1. 만든 것 (체크리스트)
| 명세 | 내용 | 결과 |
|---|---|---|
| 2절 | `client/tower.html`, 상대 주소만 사용(BASE_PATH 대응), 선생님 첫 화면 버튼 [방 여러 개 한 화면에서 (관제탑)] → 같은 탭에서 `tower.html` | 완료 |
| 2절 | 문제 `sg-qdraft`(고칠 줄은 빼고), 설정 `sg-tsetup` 그대로 사용. 문제가 없으면 예시 문제 + "예시 문제로 열었어요" | 완료 |
| 2·9절 | 위쪽 막대: [+ 방 추가] · [모두 시작] · [모든 방 위치 표시] 토글 · `방 N/5` · "문제: ○○ · N문제 / 설정 요약" · [선생님 첫 화면으로 (문제·설정 바꾸기)] | 완료 |
| 3절 | 첫 방은 비밀번호 없이 create → `bad_password` 면 비밀번호 칸 표시, 메모리에만 보관. 서버 오류 글(locked·too_fast 등) 그대로 표시 | 완료 |
| 4절 | 방마다 웹소켓 1개: create → created → questions → settings. 누른 뒤 1.2초 버튼 잠금, 5개면 "최대 5개예요". 이름표 방 1~5 + 방 번호. 대기 칸에서 그 방만 맵 바꾸기 | 완료 |
| 5절 | 바둑판 1 / 2 / 2×2 / 3×2, 화면 높이에 맞춤. 900px 미만은 한 줄에 하나(스크롤) | 완료 |
| 6절 | 대기 칸: 큰 방 번호, QR(`./?room=번호`), `학생 N/10명` + 이름, 맵 고르기, [시작](4명 미만·문제 없음이면 꺼짐 + 이유 한 줄), [크게 보기], [방 닫기](확인 창), "○초 뒤 시작"(autoLeft) | 완료 |
| 7절 | 게임 칸: 맵을 한 번만 그려(renderMap → renderOverview, 여러 층 맵은 층 칸) 캐시, 같은 맵·같은 크기는 그림 공유. 점은 state + room.players (잠귀신 빨강·꿈도둑 보라 테두리, 꿈에 빠지면 흐리게), floorPanels 로 층 좌표 변환. 기본 숨김("위치 숨김" 표시). 숫자 줄: 새벽빛 %, 남은 시간, 학생·잠귀신·꿈에 빠짐 수. 판 끝 결과 줄 + 자동 시작 남은 초. 1초에 10번 그림+점만 | 완료 |
| 8절 | 크게 보기: sessionStorage 에 {code, token, role} → iframe `teacher/` → 관제탑 연결 4000 replaced(다시 연결 안 함, 칸에 "크게 보는 중") → [관제탑으로 돌아가기]: iframe 제거 → 같은 code·token 으로 resume → sessionStorage 키 삭제. 게임 칸의 지도를 눌러도 열림. 한 번에 한 방 | 완료 |
| 10절 | 끊기면(4000 제외) 1·2·4·8…초(최대 15초) 간격 resume + "다시 연결 중". resume_failed·closed 면 "방이 닫혔어요" + [칸 지우기]. 방이 있으면 beforeunload 확인 창 | 완료 |
| 12절 | `server/test-tower.js`(①②③) + `package.json` test 줄 | 완료 |
| 13절 | 쉬운 한국어, style.css 의 btn·primary·small·danger·card 사용, 제목 "관제탑 · 한밤의 랜턴 대작전" | 완료 |

## 2. 바꾼·만든 파일
- 새로: `outputs/code/client/tower.html`, `client/tower.js`, `client/tower.css`, `server/test-tower.js` (CRLF 줄 끝)
- 고침: `client/teacher-home.part.html`(관제탑 버튼 1줄), `client/style.css`(`.ts-tower` 1줄), `package.json`(test 줄에 `node server/test-tower.js`)

## 3. 시험 결과
- `node server/test-tower.js`: **통과 32 · 실패 0** (포트 3996·3997(/lantern)·3998)
  - ① tower.html·tower.js·tower.css 200 (BASE_PATH 있음/없음), 상대 주소만, 선생님 첫 화면 버튼
  - ② 비밀번호 없이 → bad_password, 실제 제한값(1초 간격·같은 주소 8개)에서 연결 5개로 방 5개(문제·설정 들어감), 1초 안에 또 → too_fast
  - ③ 이어받기 → 앞 연결 4000 replaced, 같은 token 으로 다시 이어받기(두 번 왕복), 돌아온 연결이 게임 중 방 정보·state(학생 4명 위치)를 받음, 다른 방 연결은 영향 없음, 닫힌 방은 resume_failed
- `npm test` 전체 (1회차): 잠귀신·꿈도둑·잠 안개는 통과, **test-loot 1회 "시간 초과"로 실패 → 사슬이 멈춤**. test-loot 만 다시 돌림 → **통과 20 · 실패 0**.
- 나머지는 하나씩 실행: streak 34/0, cooldown 9/0, auto 20/0, basepath 52/0, proxy 12/0, rooms 30/0, park-rules 28/0, qr 16/0, guide 30/0, bank 22/0, tower 32/0, map-library 38/0, map-school 25/0, map-park 35/0.
  - **test-map-academy: 두 번 모두 "전체 시간 초과"** — 원인은 포트 3281 **EADDRINUSE**(다른 프로그램 PID 15884 가 3281 을 쓰고 있었음). 임시 복사본으로 포트만 3990·3991 로 바꿔 돌림 → **통과 37 · 실패 0**, 복사본은 지움. 기존 시험 파일은 고치지 않음.

## 4. 브라우저 확인 (lib.mjs, 1600×900, 시험 서버 minuteMs 3000)
방 3개(몬스터 체육관·달빛 대도서관·별빛 학원) + 봇 5·5·4명 → 대기 칸 → [모두 시작] → 게임 칸(숨김/표시) → 크게 보기(iframe 선생님 화면이 게임을 이어받음) → 돌아가기(iframe 제거·sessionStorage 키 삭제·다시 연결) → 판 끝 결과 줄("잠귀신 승리 (시간이 끝났어요)" + "14초 뒤 다음 판 자동 시작") → 자동 시작 "○초 뒤 시작" → 방 5개에서 1600×900·1366×768·1920×1080 세로 스크롤 없음, 800px 폭 세로 쌓기 → [방 닫기] → 비밀번호 서버에서 bad_password → 칸 표시 → 입력 후 생성, 저장소에 비밀번호 안 남음. 확인 항목 29개 모두 OK.
- 페이지 오류(pageerror) 0개. console.error 2개는 브라우저가 스스로 요청하는 `/favicon.ico` 404 (프로젝트에 파비콘이 없음, 모든 페이지 공통 — 관제탑 코드와 무관함을 요청 기록으로 확인).
- 캡처: `C:\Users\HAN\AppData\Local\Temp\claude\s\888885758245\scratchpad\tower\`
  tower-0-empty · 1-lobby · 2-game-hidden · 3-game-dots · 4-big · 5-back · 6-over · 7-autostart · 8-five-1600 · 9-five-1366 · 10-five-1920 · 11-narrow · 12-password (.png)
- 캡처 스크립트(임시)는 지움.

## 5. 명세와 다르게 한 것 / 확인 못 한 것
- 스타일은 `style.css` 에 넣지 않고 관제탑 전용 `client/tower.css` 로 분리(지시에서 허용한 방식). style.css 에는 첫 화면 버튼용 1줄만 추가.
- [방 닫기]를 관제탑에서 누른 경우는 "방이 닫혔어요" 대신 칸을 바로 지운다(본인이 닫았으므로). 서버 정리·다른 화면에서 닫힌 경우만 "방이 닫혔어요" + [칸 지우기].
- 설정 요약에서 "처음 맵"이라고 적음(방마다 맵을 바꿀 수 있어서).
- 꿈도둑을 찾아라 모드의 게임 칸은 코드로는 처리했지만(꿈도둑 보라 테두리·ghost 흐리게) **브라우저로 직접 확인하지 않음**. 실제 학생 기기·TV·아이패드에서도 확인하지 않음(봇·헤드리스 크로미움만).
- 운영 주소(`…/lantern/tower.html`)는 자동 시험의 BASE_PATH '/lantern' 서버로만 확인. 실서버 배포는 하지 않음.

## 6. 제안
- 제안: 크게 보기 안에서 선생님이 방을 닫고 **새 방을 만들면** 그 방은 관제탑이 모른다(돌아가면 원래 방은 "방이 닫혔어요"). 돌아갈 때 sessionStorage 의 방 번호가 다르면 그 방을 칸으로 이어받게 하거나, 크게 보기 안에서는 첫 화면 대신 안내를 띄우는 방법.
- 제안: 새로 고친 뒤 방 목록 되살리기(명세 10절대로 이번엔 하지 않음) — code·token 을 sessionStorage 에 두면 가능.
- 제안: 파비콘(`client/favicon.ico`) 추가 — 모든 페이지의 콘솔 404 한 줄이 사라진다.
- 제안: 이 PC 의 시험 포트 충돌(3281 등)이 잦으면 각 시험이 빈 포트를 스스로 고르게(포트 0) 바꾸는 것.
