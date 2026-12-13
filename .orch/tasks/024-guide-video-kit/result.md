## 상태
완료 (틀 + 부품 시연까지. 영상 3편의 실제 구성은 범위 밖)

## 변경/생성 파일
모두 `outputs/video/guide/` 아래 (게임 코드는 읽기만 함, git 작업 없음)
- `work/lib.js` — seek(t) 엔진 `makeVideo({bpm, mood, scenes})`, 부품 `Q.*` 21종, 글자 등장 7종 `MG.text`, 전환 7종, 조절 토큰 `TOK`
- `work/video.css` — 밤 테마(남색~보라 배경, 랜턴 노랑/주황 주색, 민트 강조 1개, 게임 종이 카드·잉크 테두리), Pretendard 는 이 PC 의 글꼴 파일, Jua 는 웹폰트
- `work/demo.html` — 부품 시연 구성: 기본 = 전 부품 19장면 104초, `?cut=reel` = 7장면 29초, `?mood=`·`?bpm=`·`?ui=1`(시간 손잡이)
- `work/demo_assets/seq/night-park/0001~0048.jpg` — flipbook 시연용(게임 녹화 mp4 에서 ffmpeg 로 뽑음)
- `_common.mjs`, `events.mjs`, `audio.mjs`, `render.mjs`, `thumbs.mjs`, `preview.mjs` — 파이프라인
- `README.md` — 부품 인자 표, scenes 형식, 명령, 효과음 이름 (다음 담당용 사용법)
- `work/demo_thumbs/` — 부품별 2장(38장) + `transitions/` 전환 중간 9장, `work/transitions_sheet.jpg`
- `output/demo.mp4` — 29.06초, 1920x1080, 30fps, H.264 + AAC, 15.7MB
- `output/demo_full.mp4` — 전 부품 104초 (확인용)
- `work/music|sfx|mix_*.wav`, `work/events_*.json` — 합성 음원·사건 목록 (홍보/선생님/학생 3분위기)

## 부품과 인자 (짧은 사용 예)
공통: `badge`(단계 이름표), `caps:[[시작,끝,'자막 <b>노랑</b> <em>민트</em>']]`. 그림 경로 `'x.png'`→shots/, `'@art/…'`→outputs/art/, 없으면 회색 자리표시.
- 기존 개조: `logo{bg,title,tag,sub,litAt}` · `hero`/`title{bg?,lines:[{t,style,y,size,at,mark}],chips}` · `tiles{title,tiles:[[아이콘,제목,설명]]}` · `device{device:'laptop'|'tablet'|'phone',img,img2,swap,path:[[도착초,배율,cx,cy]],enter,callouts,chips,rings}` (+`laptop/tablet/phone` 별칭) · `dual{pc,mob}` · `address{device,img,rows:[[누구,주소,색]]}` · `maps{maps:[[그림,이름]],focusAt,focusStep}` · `end{dur:c.dur,title,sub,urls,cta}`
- `lanternReveal{img,lx,ly,at,r,openAt,title,sub}` — 랜턴이 날아와 켜지고 빛 원이 그림을 드러냄
- `fogShrink{img,cx,cy,stages:[{at,r,label}],warn,title}` — 다음 구역 노란 점선 → 안개가 좁혀 옴, 단계 숫자 넘김
- `modeSplit{left,right:{icon,title,line,items,color},focus:[{at,side}]}` — 대각선 분할 + VS, 항목 좌우 번갈아, 한쪽 확대
- `likeCard{title,pairs:[[재미,우리 게임]]}` — 글자 카드 + 화살표 그려짐 (다른 게임 로고·캐릭터 없음)
- `flipbook{name|dir,frames,fps,speed,loop,pingpong,device?}` — shots/seq/<name>/0001.png…
- `quizPop{bg,q,choices,answer,at,pickAt,gauge:{from,to}}` — 창 튀어나옴 → 보기 → 손가락 선택 → 정답! 도장 → 랜턴 → 새벽빛 게이지
- `gauge{type:'dawn'|'moon'|'both',from,to,clock:{from,to}}` — 새벽빛 % 카운트업(하늘이 따뜻해짐) + 달 시계 카운트다운
- `steps{title,steps:[[아이콘,제목,설명]]}` — 점선 길이 그려지며 작은 랜턴이 이동, ①②③ 도착 시 카드
- `roleCards{cards,reveal:{index,icon,name,desc,at}}` — 부채꼴 → 한 장 들려 3D 뒤집기 → 정체 공개
- `itemRain{items:[[이모지,이름]]}` — 중력+튕김(해석식) 착지, 불규칙 간격
- `spinCrash{text,icon,hitAt,spin,sub}` — 가속 돌진 → 쿵!(화면 흔들림) → 2초 빙글빙글 + 어지러운 별
- `meeting{people:[[이모지,이름,색]],target,bellAt,voteAt,result}` — 모닥불 둘레 착석 → 종 → 표가 포물선으로 한 명에게 → 지목
- 전환(scene.trans): `lantern`(tx,ty) · `fog` · `slide`(미끄럼틀 곡선+별똥별) · `door` · `flip` · `punch` · `push`
- 글자 등장(style): `pop` · `type` · `mask` · `wobble` · `stack` · `marker` · `glow`

## 구성 파일(scenes) 형식
`makeVideo({ bpm:112, mood:'teacher', scenes:[{ name, bars, bg, trans, tx, ty, section:'build'|'drop'|'outro', still, moon, build:(el,c)=>Q.x(el,{…, dur:c.dur}) }] })` — 자세한 표는 README.md.

## 확인한 것 (직접 실행)
- `node thumbs.mjs demo --out work/demo_thumbs` → 38장, 오류 없음(없는 그림 1개는 의도한 자리표시 시연). 19장면 전부 열어 봄: 글자 잘림·겹침 없음. 처음 확인 때 고친 것: 형광펜이 글자를 덮어 보이던 것(→ 진한 바탕+잉크색 글자), 정답 도장이 문제 글을 가리던 것(→ 정답 칸 옆), 회의 장면 0표 배지 노출, likeCard 3줄이 자막 자리까지 내려오던 것, 역할 카드 흐리기(투명도→밝기)
- 전환 7종 중간 프레임 9장 확인(`work/transitions_sheet.jpg`)
- `node render.mjs demo --q "cut=reel" --out output/demo.mp4` → 872프레임 85초 소요. ffprobe: h264 1920x1080 30/1, aac, 29.03초. volumedetect 평균 -14.7dB, 최고 -1.2dB. 9초 지점 프레임 확인
- 분위기 3종 음원 합성: promo 128 / teacher 112 / student 136 BPM, 초당 음량 측정으로 인트로~드롭~끝맺음 흐름 확인(처음엔 인트로가 너무 작고, 엔드카드가 마디 중간에 시작하면 마지막 화음이 빠지던 버그 → 고침)
- `node render.mjs demo --out output/demo_full.mp4` → 전 부품 104.03초, 3122프레임, 300초 소요, pageerror 없음. ffprobe: h264 1920x1080 + aac

## 가정
- 시연 문구·주소(`lantern.example.kr`)·모드 설명 항목은 예시다. 실제 규칙·주소는 다음 단계 담당이 확인해 넣는다.
- "demo 20~30초 mp4"와 "부품마다 썸네일"을 함께 만족하려고 demo.html 을 두 구성(전체/`?cut=reel`)으로 나눴다.
- 역할·캐릭터 카드는 이모지로 그렸다(게임 캐릭터 그림은 캡처가 오면 `device`/`hero` 로 대체 가능).

## 알려진 한계 (추측 포함)
- 음악은 귀로 들어 보지 못했다 — 음량 측정만 함. 멜로디 느낌은 사람이 한 번 들어 봐야 함(확인 필요).
- 원 와이프·안개·미끄럼틀 전환은 clip-path/mask 를 매 프레임 바꾼다(transform/opacity 만은 아님). 렌더는 프레임 캡처라 문제없지만 실시간 재생용은 아님.
- Jua 는 구글 웹폰트 링크라 오프라인이면 Pretendard 로 대체됨. 이모지 모양은 Windows 글꼴 기준.
- flipbook 은 장 수(`frames`)를 직접 적어야 한다(file:// 에서 폴더 목록을 못 읽음). 수백 장이면 메모리 사용이 큼.
- `?calm=1` 은 흔들림·번쩍임·회전만 줄인다. 렌더 속도 약 10프레임/초(1분 영상 ≈ 3분).

## 제안 (범위 밖)
- 실제 캡처가 `shots/` 에 들어오면 `node preview.mjs <이름>` 장면표로 한 번에 점검하는 흐름을 권장.
