// 대기방 미니 게임 화면 (14 명세): 연습 모드 · 랜턴 대전(2~3인). 정답 판정은 서버가 하고, 여기서는 고른 답을 보내고 결과만 그린다.
// 서버 메시지 형식은 server/minigames.js 맨 위 설명 참고.
import { MINI } from './shared/config.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
// 받침에 따라 이/가
const iga = (w) => {
  const c = String(w).charCodeAt(String(w).length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '이' : '가';
};

/** opts: { send(msg), toast(text), getRoom(), myId(), charCanvas(kind, color, size) } */
export function initLobbyMini(opts) {
  const { send, toast } = opts;
  // ───────────── 연습 모드 ─────────────
  const prac = { open: false, cur: null, answered: false };
  const dlgP = $('dlg-prac');
  const WAIT_MS = 2500; // 서버 답이 이만큼 안 오면(메시지 수 제한에 걸린 경우 등) 다시 받기
  let pracWait = 0;
  // 연습 문제 요청. 답이 안 오면 [다시 받기] 버튼을 보여 준다
  function requestPrac() {
    clearTimeout(pracWait);
    $('pr-next').hidden = true;
    send({ t: 'pracNext' });
    pracWait = setTimeout(() => {
      if (!prac.open) return;
      if (!prac.cur) $('pr-q').replaceChildren(el('p', 'mission-text', '문제를 못 받았어요. [다시 받기]를 눌러 주세요.'));
      else $('pr-feedback').textContent = '답이 전달되지 않았어요. [다시 받기]를 눌러 주세요.';
      $('pr-next').textContent = '다시 받기';
      $('pr-next').hidden = false;
    }, WAIT_MS);
  }

  function openPractice() {
    if (duel) return toast('대전 중에는 연습할 수 없어요.');
    prac.open = true;
    prac.cur = null;
    $('pr-q').replaceChildren(el('p', 'mission-text', '문제를 가져오는 중이에요…'));
    $('pr-feedback').textContent = '';
    $('pr-next').hidden = true;
    if (!dlgP.open) dlgP.showModal();
    requestPrac();
  }
  function closePractice(tell = true) {
    if (!prac.open) return;
    prac.open = false;
    clearTimeout(pracWait);
    if (tell) send({ t: 'pracClose' });
    if (dlgP.open) dlgP.close();
  }
  function showStats(s) {
    $('pr-stats').textContent = `푼 문제 ${s.n} · 맞힌 문제 ${s.ok} · 연속 ${s.streak} (최고 ${s.best})`;
  }
  // 문제 칸 그리기 (연습·대전 같이 씀). onPick(value)
  function drawQuestion(box, q, onPick, prefix) {
    const text = el('p', 'mission-text', q.text);
    const choices = el('div', 'choices');
    const form = el('form', 'short');
    form.autocomplete = 'off';
    box.replaceChildren(text);
    if (q.kind === 'choice') {
      q.choices.forEach((c, i) => {
        const b = el('button', 'btn choice', c);
        b.type = 'button';
        b.addEventListener('click', () => {
          b.classList.add('picked');
          onPick(i);
        });
        choices.append(b);
      });
      box.append(choices);
    } else {
      const input = el('input');
      input.maxLength = 60;
      input.placeholder = '답을 적어요';
      input.setAttribute('aria-label', '답');
      input.id = prefix + '-input';
      const ok = el('button', 'btn primary', '확인');
      ok.type = 'submit';
      form.append(input, ok);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = input.value.trim();
        if (v) onPick(v);
      });
      box.append(form);
      setTimeout(() => input.focus(), 50);
    }
  }
  function lockQuestion(box, answer) {
    for (const b of box.querySelectorAll('button, input')) b.disabled = true;
    if (answer == null) return;
    for (const b of box.querySelectorAll('.choice')) if (b.textContent === answer) b.classList.add('right');
  }

  const onPrac = {
    pracQ(m) {
      if (!prac.open) return;
      clearTimeout(pracWait);
      $('pr-next').textContent = '다음 문제';
      prac.cur = m;
      prac.answered = false;
      showStats(m.stats);
      $('pr-feedback').textContent = '';
      $('pr-feedback').className = 'mission-feedback';
      $('pr-next').hidden = true;
      drawQuestion($('pr-q'), m, (value) => {
        if (prac.answered) return;
        prac.answered = true;
        send({ t: 'pracAnswer', value });
        // 결과가 안 오면 같은 문제를 다시 받는다 (답하기 전이면 서버는 같은 문제를 보낸다)
        clearTimeout(pracWait);
        pracWait = setTimeout(() => {
          if (!prac.open || !prac.answered || $('pr-next').hidden === false) return;
          $('pr-feedback').textContent = '답이 전달되지 않았어요. [다시 받기]를 눌러 주세요.';
          $('pr-next').textContent = '다시 받기';
          $('pr-next').hidden = false;
        }, WAIT_MS);
      }, 'pr');
    },
    pracResult(m) {
      if (!prac.open) return;
      clearTimeout(pracWait);
      $('pr-next').textContent = '다음 문제';
      prac.answered = true;
      showStats(m.stats);
      lockQuestion($('pr-q'), m.answer);
      const fb = $('pr-feedback');
      fb.textContent = m.ok ? (m.stats.streak >= 2 ? `정답! ${m.stats.streak}연속!` : '정답!') : `아쉬워요. 정답: ${m.answer}`;
      fb.className = 'mission-feedback ' + (m.ok ? 'ok' : 'no');
      $('pr-next').hidden = false;
      $('pr-next').focus();
    },
  };
  $('pr-next').addEventListener('click', requestPrac);
  $('pr-close').addEventListener('click', () => closePractice());
  dlgP.addEventListener('close', () => closePractice()); // Esc 로 닫아도 그만하기

  // ───────────── 랜턴 대전 ─────────────
  const dlgD = $('dlg-duel');
  let list = []; // 참가할 수 있는 대전
  let duel = null; // 내가 들어간 대전 (서버가 보낸 마지막 모습)
  let deadline = 0; // 카운트다운·제한 시간·다시 하기 가능 시각 (performance.now 기준)
  let qSig = ''; // 지금 그려 둔 문제 (같은 라운드면 다시 그리지 않는다)
  let picked = false; // 이번 라운드에 답을 냈나 (서버 답을 기다리는 중)
  let tick = 0;

  function openDuel() {
    if (prac.open) closePractice();
    if (!dlgD.open) dlgD.showModal();
    renderDuel();
  }
  const nameOf = (id) => (duel && duel.members.find((m) => m.id === id) || {}).name || '';
  function rows(d) {
    const box = el('div', 'du-rows');
    for (const m of d.members) {
      const row = el('div', 'du-row');
      if (m.left) row.classList.add('left');
      if (m.id === opts.myId()) row.classList.add('me');
      if (d.state === 'over' && m.id === d.winner) row.classList.add('win');
      const who = el('div', 'du-who');
      who.append(opts.charCanvas(m.character, m.color, 40), el('span', 'du-name', m.name + (m.id === opts.myId() ? ' (나)' : '')));
      const lamps = el('div', 'du-lamps');
      lamps.setAttribute('aria-label', `랜턴 ${m.lit}개`);
      for (let i = 0; i < (d.goal || MINI.lanterns); i++) lamps.append(el('span', 'du-lamp' + (i < m.lit ? ' on' : '')));
      const note = el('span', 'du-note', m.left ? '나감' : d.state === 'over' && m.again ? '다시 하기!' : '');
      row.append(who, lamps, note);
      box.append(row);
    }
    return box;
  }
  function button(text, cls, fn) {
    const b = el('button', 'btn ' + cls, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function renderDuel() {
    if (!dlgD.open) return;
    const body = $('du-body');
    const foot = $('du-foot');
    const room = opts.getRoom();
    if (!duel) {
      qSig = '';
      const intro = el('p', 'hint', `같은 문제를 먼저 맞히면 내 랜턴이 켜져요. 랜턴 ${MINI.lanterns}개를 먼저 켜면 우승! 틀리면 그 문제는 더 못 내요.`);
      const make = el('div', 'row du-make');
      const can = !!(room && room.qset);
      for (const n of MINI.duelSizes) {
        const b = button(`${n}인 대전 만들기`, n === 2 ? 'primary' : 'accent', () => send({ t: 'duelCreate', size: n }));
        b.disabled = !can;
        make.append(b);
      }
      const title = el('h3', 'du-sub', '참가할 수 있는 대전');
      const box = el('div', 'du-list');
      if (!list.length) box.append(el('p', 'hint', '아직 열린 대전이 없어요. 직접 만들어 보세요!'));
      for (const x of list) {
        const row = el('div', 'du-row');
        const who = el('div', 'du-who');
        who.append(opts.charCanvas(x.character, x.color, 40), el('span', 'du-name', `${x.host}의 ${x.size}인 대전`));
        const b = button('참가', 'small primary', () => send({ t: 'duelJoin', id: x.id }));
        b.disabled = !can;
        row.append(who, el('span', 'du-note', `${x.n}/${x.size}명`), b);
        box.append(row);
      }
      body.replaceChildren(intro, make, ...(can ? [] : [el('p', 'hint', '선생님이 문제를 올리면 할 수 있어요.')]), title, box);
      foot.replaceChildren(button('닫기', 'primary', () => dlgD.close()));
      return;
    }
    const d = duel;
    const me = opts.myId();
    const head = el('p', 'du-head');
    const tail = el('div', 'du-tail');
    if (d.state === 'wait') {
      head.textContent = `친구를 기다리는 중… (${d.members.length}/${d.size}명)`;
      tail.append(el('p', 'hint', '친구가 대기방에서 [⚔️ 랜턴 대전] → [참가]를 누르면 시작해요.'));
      foot.replaceChildren(button(d.host === me ? '취소' : '나가기', 'small ghost', () => send({ t: 'duelLeave' })));
    } else if (d.state === 'count') {
      head.id = 'du-clock';
      tail.append(el('p', 'hint', '같은 문제가 나와요. 먼저 맞히면 랜턴이 켜져요!'));
      foot.replaceChildren(button('나가기', 'small ghost', leaveAsk));
    } else if (d.state === 'round' || d.state === 'reveal') {
      head.textContent = `${d.round}번째 문제`;
      foot.replaceChildren(button('나가기', 'small ghost', leaveAsk));
    } else if (d.state === 'over') {
      const w = nameOf(d.winner);
      head.textContent = d.winner === me ? '🏆 내가 우승했어요!' : `🏆 ${w}${iga(w)} 우승했어요!`;
      head.classList.add('win');
      const mine = d.members.find((m) => m.id === me);
      const again = button(mine && mine.again ? '친구를 기다리는 중…' : '다시 하기', 'primary', () => send({ t: 'duelAgain' }));
      again.id = 'du-again';
      again.disabled = !d.canAgain || (mine && mine.again) || performance.now() < deadline;
      if (!d.canAgain) tail.append(el('p', 'hint', '같이 할 친구가 나갔어요. 나가서 새 대전을 만들어 보세요.'));
      foot.replaceChildren(button('나가기', 'small ghost', () => send({ t: 'duelLeave' })), again);
    }
    // 문제 칸: 같은 라운드면 그대로 두고 잠김·결과만 바꾼다
    let q = $('du-q');
    const sig = d.state === 'round' || d.state === 'reveal' ? `${d.id}:${d.round}` : '';
    if (!q || qSig !== sig) {
      q = el('div', 'du-q');
      q.id = 'du-q';
      if (d.state === 'round') {
        picked = false;
        drawQuestion(q, d.q, (value) => {
          if (picked) return;
          picked = true;
          send({ t: 'duelAnswer', value });
          // 답이 전달되지 않았으면(메시지 수 제한 등) 다시 낼 수 있게
          const round = d.round;
          setTimeout(() => {
            if (duel && duel.id === d.id && duel.state === 'round' && duel.round === round && !duel.locked) picked = false;
          }, WAIT_MS);
        }, 'du');
      }
      qSig = sig;
    }
    if (d.state === 'round' && d.locked) {
      lockQuestion(q, null);
      tail.append(el('p', 'mission-feedback no', '틀렸어요. 다음 문제를 기다려요'));
    } else if (d.state === 'round') {
      // 답을 냈는데 아직 결과가 없으면(맞힌 답이 늦게 도착) 그대로 둔다
      tail.append(el('p', 'du-time', ''));
    }
    if (d.state === 'reveal') {
      lockQuestion(q, d.reveal.answer);
      const by = d.reveal.by;
      const msg = by == null ? `아무도 못 켰어요. 정답: ${d.reveal.answer}` : by === me ? `내 랜턴이 켜졌어요! 정답: ${d.reveal.answer}` : `${nameOf(by)}${iga(nameOf(by))} 먼저 맞혔어요. 정답: ${d.reveal.answer}`;
      tail.append(el('p', 'mission-feedback ' + (by === me ? 'ok' : 'no'), msg));
    }
    // 위(제목·랜턴 줄) / 문제 / 아래(안내) 세 칸. 같은 문제 칸이 이미 화면에 있으면 그 칸은 그대로 두고
    // 위·아래만 바꾼다 → 상대가 틀리거나 나가도 주관식 입력칸의 포커스·입력 글자가 유지된다(태블릿 키보드가 안 닫힘)
    const top = el('div', 'du-top');
    top.append(head, rows(d));
    tail.classList.add('du-tail');
    const showQ = d.state === 'round' || d.state === 'reveal';
    if (showQ && q.parentNode === body && body.firstElementChild && body.firstElementChild.classList.contains('du-top') && body.lastElementChild.classList.contains('du-tail')) {
      body.firstElementChild.replaceWith(top);
      body.lastElementChild.replaceWith(tail);
    } else body.replaceChildren(top, ...(showQ ? [q] : []), tail);
    updateClock();
  }
  function leaveAsk() {
    if (confirm('대전에서 나갈까요?')) send({ t: 'duelLeave' });
  }
  function updateClock() {
    if (!duel) return;
    const left = Math.max(0, deadline - performance.now());
    const s = Math.ceil(left / 1000);
    if (duel.state === 'count') {
      const c = $('du-clock');
      if (c) c.textContent = s > 0 ? `곧 시작해요! ${s}` : '시작!';
    } else if (duel.state === 'round') {
      const t = document.querySelector('#du-body .du-time');
      if (t) {
        t.textContent = `남은 시간 ${s}초`;
        t.classList.toggle('hurry', s <= 5);
      }
    } else if (duel.state === 'over') {
      const b = $('du-again');
      const mine = duel.members.find((m) => m.id === opts.myId());
      if (b) b.disabled = !duel.canAgain || (mine && mine.again) || left > 0;
    }
  }

  const onDuel = {
    duels(m) {
      list = Array.isArray(m.list) ? m.list : [];
      if (!duel) renderDuel();
    },
    duel(m) {
      const was = duel;
      duel = m;
      const ms = m.state === 'count' ? m.startMs : m.state === 'round' ? m.msLeft : m.state === 'over' ? m.againMs : 0;
      deadline = performance.now() + (ms || 0);
      if (!was) {
        if (prac.open) closePractice();
        if (!dlgD.open) dlgD.showModal();
      }
      renderDuel();
    },
    duelEnd(m) {
      duel = null;
      qSig = '';
      if (m.reason === 'game') {
        if (dlgD.open) dlgD.close();
        return;
      }
      const why = {
        cancelled: '만든 친구가 대전을 취소했어요.',
        opponent_left: '상대가 나갔어요. 대전이 끝났어요.',
        expired: '결과 화면이 오래 지나서 대전을 정리했어요.',
      };
      if (why[m.reason]) toast(why[m.reason]);
      renderDuel();
    },
  };
  // Esc: 대전 중에는 닫히지 않게 (나가기 버튼으로)
  dlgD.addEventListener('cancel', (e) => {
    if (duel) e.preventDefault();
  });
  tick = setInterval(updateClock, 250);

  // 대기방 버튼
  $('s-prac').addEventListener('click', openPractice);
  $('s-duel').addEventListener('click', openDuel);

  return {
    onMessage: { ...onPrac, ...onDuel },
    // 서버가 거절했을 때 (문제 없음·대전 중 등) 열어 둔 연습 창을 닫는다
    onError(code) {
      if (prac.open && !prac.cur && ['no_questions', 'in_duel'].includes(code)) closePractice(false);
    },
    // 대기방 화면을 다시 그릴 때: 문제가 없으면 버튼을 흐리게
    render(room) {
      const can = !!room.qset;
      $('s-prac').disabled = !can;
      $('s-duel').disabled = !can && !duel;
      $('s-mini-note').hidden = can;
      if (dlgD.open && !duel) renderDuel();
    },
    // 본 게임 시작 · 방 나감 · 연결 끊김: 창을 모두 닫고 지운다 (서버도 정리한다)
    reset() {
      closePractice(false);
      duel = null;
      list = [];
      qSig = '';
      if (dlgD.open) dlgD.close();
    },
    stop: () => clearInterval(tick),
  };
}
