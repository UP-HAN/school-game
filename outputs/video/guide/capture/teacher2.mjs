// 선생님 영상 v2 캡처 (2026-12-11): 새 기능 — 내 문제 목록 · 자동 시작 · 몰래 정하기 · 딴짓 표시 · 다음 판 설정 · 관제탑
// 브라우저 = 선생님, 학생은 봇. 비밀번호 없는 시험 서버만 쓴다(운영 서버 접속 없음).
// 사용: node teacher2.mjs   (포트 PORT=3370, 자동 시작 결과 창용 두 번째 서버 PORT+1)
// 결과: shots/v2_*.png + shots/v2_rects.json (화면 요소 위치, 1600×900 기준 [x0,y0,x1,y1])
import fs from 'node:fs';
import * as L from './lib.mjs';
const { sleep, log, shot } = L;
const MAP = 'night-park';
const PORT = Number(process.env.PORT || 3370);
const BANK = L.CODE + 'client/bank/';
const F1 = BANK + '6학년_사회_2학기3단원_1_세계의_인구_분포.xlsx';
const F2 = BANK + '6학년_사회_2학기3단원_2_지구촌의_문제와_지속가능한_미래.xlsx';
const fails = [];
const rects = {};
const step = async (name, fn) => {
  try {
    log('▶', name);
    await fn();
  } catch (e) {
    log('✖', name, e.stack || e.message);
    fails.push(name + ': ' + e.message);
  }
};
// 요소 위치 기록 (보이는 화면 기준)
const R = async (page, key, sels) => {
  rects[key] = rects[key] || {};
  for (const s of sels) {
    rects[key][s] = await page
      .evaluate((s) => {
        const e = document.querySelector(s);
        if (!e) return null;
        const r = e.getBoundingClientRect();
        return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)];
      }, s)
      .catch(() => null);
  }
};
const S = async (page, name, sels = []) => {
  await shot(page, 'v2_' + name);
  await R(page, name, sels);
};
const center = (page, sel, block = 'center') => page.evaluate(([s, b]) => document.querySelector(s).scrollIntoView({ block: b }), [sel, block]);

const srv = await L.server(PORT, { fog: { stages: [{ at: 0.85, shrinkMs: 40000 }, { at: 0.92, shrinkMs: 30000 }, { at: 0.97, shrinkMs: 10000 }] }, fogCenter: 0 });
await L.launch();
const page = await L.newPage();
page.on('dialog', (d) => d.accept());
page.on('pageerror', (e) => log('[pageerror]', e.message));
let bots = [];
const allBots = [];
try {
  await page.goto(`http://127.0.0.1:${PORT}/teacher/`);
  await sleep(1200);
  await page.evaluate((qs) => {
    const rows = qs.questions.map((q) => ({ q: q.q, a: q.a, wrong: [0, 1, 2].map((k) => (q.wrong || [])[k] || ''), alts: '' }));
    localStorage.setItem('sg-qdraft', JSON.stringify({ title: qs.title, rows }));
  }, L.QSET);
  await page.reload();
  await sleep(1500);
  await S(page, 'home', ['#ts-upload', '#ts-template', '#ts-bank', '#ts-prompt', '#ts-tower', '#ts-create', '#ts-rows', '#ts-h-q']);

  // ── 내 문제 목록: 편집 중 문제 + 엑셀 2개 → 순서대로 ──
  await step('qlib', async () => {
    await page.click('#ql-draft');
    await sleep(500);
    await page.setInputFiles('#ql-files', [F1, F2]);
    await page.waitForFunction(() => document.querySelectorAll('#ql-rows .ql-row').length >= 3, null, { timeout: 8000 });
    await page.selectOption('#ql-rotate', 'seq');
    await sleep(500);
    await center(page, '#ql-box');
    await sleep(600);
    await S(page, 'qlib', ['#ql-box', '#ql-h', '#ql-count', '#ql-rotate', '#ql-rows', '#ql-upload', '#ql-bank', '#ql-draft', '#ql-rotate-hint', '#ts-create', '#ts-create-sub']);
  });

  // ── 놀이 방법 · 맵 · 자세히 설정(끝나면 자동 시작 · 맵 무작위 · 지난 판 빼기) ──
  await step('setup', async () => {
    await page.click(`#ts-maps [data-id="${MAP}"], #ts-maps [data-map="${MAP}"]`).catch(async () => {
      const cards = await page.$$('#ts-maps > *');
      for (const c of cards) if ((await c.textContent()).includes('놀이공원')) await c.click();
    });
    await page.evaluate(() => (document.getElementById('ts-more').open = true));
    await sleep(400);
    await page.selectOption('#ts-auto', '30');
    await sleep(200);
    await page.check('#ts-automap').catch((e) => log('automap', e.message));
    await page.check('#ts-norepeat').catch((e) => log('norepeat', e.message));
    await sleep(400);
    await center(page, '#ts-h-mode', 'start');
    await page.evaluate(() => window.scrollBy(0, -20));
    await sleep(500);
    await S(page, 'modes', ['#ts-h-mode', '#ts-modes', '#ts-h-map', '#ts-maps']);
    await center(page, '#ts-auto');
    await sleep(500);
    await S(page, 'auto', ['#ts-more', '#ts-auto', '#ts-automap', '#ts-norepeat', '#ts-norepeat-text', '#ts-minutes', '#ts-chasers', '#ts-create']);
    await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(300);
  });

  // ── 방 만들기 → 대기방 ──
  let code;
  await step('lobby', async () => {
    await page.click('#ts-create');
    await page.waitForSelector('#view-teacher:not([hidden])', { timeout: 8000 });
    code = await page.evaluate(() => document.getElementById('t-code').textContent.trim());
    log('room', code);
    bots = await L.addBots(PORT, code, L.NAMES.slice(0, 8), MAP, ['cat', ...L.CHARS.slice(1, 8)]);
    allBots.push(...bots);
    await sleep(1800);
    await page.evaluate(() => window.scrollTo(0, 0));
    await S(page, 'lobby', ['#t-code', '#t-link', '#t-qr-box', '#t-players', '#t-start', '#q-status', '#t-count']);
  });

  // ── 설정 바꾸기: 지난 판 빼기 · 몰래 정하기 ──
  await step('secret', async () => {
    await page.evaluate(() => (document.querySelector('#view-teacher details.t-more').open = true));
    await sleep(400);
    await page.click('#t-pick-toggle');
    await sleep(400);
    const boxes = await page.$$('#t-pick-rows input[type=checkbox]');
    if (boxes[2]) await boxes[2].check();
    await sleep(800);
    await center(page, '#t-pick');
    await sleep(500);
    await S(page, 'secret', ['#t-pick', '#t-pick-toggle', '#t-pick-rows', '#t-pick-hint', '#t-norepeat', '#t-norepeat-text', '#t-auto', '#t-automap', '#t-qrotate', '#t-hint']);
    await center(page, '#t-auto');
    await sleep(400);
    await S(page, 'lobbyset', ['#t-auto', '#t-automap', '#t-qrotate', '#t-norepeat', '#t-pick-toggle', '#t-mode', '#t-map']);
    // TV 에 띄울 때처럼 다시 닫기 (몰래 정한 것은 그대로)
    await page.click('#t-pick-toggle');
    await page.evaluate(() => (document.querySelector('#view-teacher details.t-more').open = false));
    await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(300);
  });

  // ── 딴짓 표시: 학생 하나가 다른 화면 ──
  await step('away-lobby', async () => {
    bots[3].send({ t: 'focus', away: true });
    await sleep(2600);
    await center(page, '#t-players');
    await sleep(400);
    await S(page, 'lobby_away', ['#t-players', '#t-players .away-dot.is-away']);
    await page.evaluate(() => window.scrollTo(0, 0));
  });

  // ── 게임 시작 → 진행 화면 ──
  let stop = false;
  await step('live', async () => {
    await page.click('#t-start');
    await page.waitForSelector('#view-game:not([hidden])', { timeout: 8000 });
    await sleep(4300);
    for (const b of bots) b.syncPos();
    const terms = L.nav(MAP).MAP.terminals;
    const room = () => bots[0].room;
    const roleOf = (b) => room().players.find((p) => p.id === b.id).role;
    for (const b of bots) {
      if (roleOf(b) === 'chaser') {
        b.anchor = [1600, 1250, 500];
        continue;
      }
      b.task(async (bb) => {
        const order = [...terms].sort(() => Math.random() - 0.5);
        for (const t of order) {
          if (stop) break;
          if (!(await bb.goTo(t.pos[0], t.pos[1], 60))) continue;
          bb.send({ t: 'open', terminal: t.id });
          const q = await bb.next((m) => m.t === 'question' || m.t === 'error', 4000).catch(() => null);
          if (!q || q.t === 'error') continue;
          await sleep(700);
          if (Math.random() < 0.45) {
            const wrong = q.kind === 'short' ? '모름' : q.choices.findIndex((c) => c !== L.answerOf(q.text));
            bb.send({ t: 'answer', value: wrong });
            const r = await bb.next((m) => m.t === 'result', 4000).catch(() => null);
            await sleep((r && r.lockMs ? r.lockMs : 5000) + 300);
          }
          bb.send({ t: 'answer', value: L.botAnswer(q) });
          await bb.next((m) => m.t === 'result', 4000).catch(() => null);
          await sleep(400);
        }
        bb.anchor = [1600, 1250, 400];
      });
    }
    await sleep(12000);
    await page.click('#g-tmenu-btn');
    await sleep(400);
    await page.click('#g-reveal');
    await sleep(500);
    await page.click('#g-tmenu-btn');
    await sleep(1500);
    await S(page, 'live', ['#g-side', '#g-side-body', '#g-side-body .away-legend', '#g-side-body .side-row .away-dot.is-away', '#g-tmenu-btn']);
    // 딴짓한 학생 줄 전체
    rects.live.awayRow = await page.evaluate(() => {
      const d = document.querySelector('#g-side-body .side-row .away-dot.is-away');
      if (!d) return null;
      const r = d.closest('.side-row').getBoundingClientRect();
      return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)];
    });
  });

  // ── 다음 판 설정 ──
  await step('next', async () => {
    await page.click('#g-tmenu-btn');
    await sleep(300);
    await page.click('#g-next-btn');
    await sleep(500);
    const sels = await page.$$('#nx-body select');
    await sels[0].selectOption('mafia');
    await page.waitForFunction(() => document.getElementById('g-nextline').textContent.includes('꿈도둑'), null, { timeout: 4000 });
    await sels[1].selectOption('moon-library');
    await sleep(800);
    await S(page, 'next_dialog', ['#dlg-next', '#nx-body', '#nx-body select', '#nx-body .nx-foot', '#nx-close']);
    await page.click('#nx-close');
    await sleep(800);
    await S(page, 'next_line', ['#g-nextline', '#g-tmenu-btn']);
  });

  // ── 퀴즈 리포트 ──
  await step('report', async () => {
    await sleep(8000);
    await page.click('#g-tmenu-btn');
    await sleep(300);
    await page.click('#g-report');
    await page.waitForSelector('#dlg-report[open]', { timeout: 5000 });
    await sleep(1200);
    await S(page, 'report', ['#dlg-report']);
    await page.keyboard.press('Escape');
    await sleep(400);
  });
  stop = true;
  await step('end', async () => {
    await page.click('#g-tmenu-btn');
    await sleep(300);
    await page.click('#g-end');
    await page.waitForSelector('#view-teacher:not([hidden])', { timeout: 8000 });
    await sleep(1000);
    await page.evaluate(() => window.scrollTo(0, 0));
    await S(page, 'lobby_next', ['#t-mode', '#t-map', '#q-status', '#t-code']);
  });

  // ── 관제탑 (같은 브라우저 → 내 문제 목록 · 설정을 그대로 씀) ──
  await step('tower', async () => {
    const W = await page.context().newPage();
    W.on('dialog', (d) => d.accept());
    W.on('pageerror', (e) => log('[tower pageerror]', e.message));
    await W.setViewportSize({ width: 1600, height: 900 });
    await W.goto(`http://127.0.0.1:${PORT}/tower.html`);
    await sleep(1200);
    const codes = [];
    for (let i = 0; i < 4; i++) {
      await W.click('#tw-add');
      await W.waitForFunction((n) => document.querySelectorAll('.tw-code').length >= n && /\d{4}/.test([...document.querySelectorAll('.tw-code')][n - 1].textContent), i + 1, { timeout: 8000 });
      await sleep(1400);
    }
    for (const c of await W.$$eval('.tw-code', (es) => es.map((e) => e.textContent.trim()))) codes.push(c);
    log('tower rooms', codes.join(','));
    const counts = [5, 6, 4, 3];
    const names = ['하늘', '별이', '구름', '바다', '햇살', '무지개', '솜사탕', '도토리', '바람', '새싹'];
    const tb = [];
    for (let i = 0; i < 4; i++) {
      const bs = await L.addBots(PORT, codes[i], names.slice(i, i + counts[i]), MAP, L.CHARS.slice(0, counts[i]));
      tb.push(bs);
      allBots.push(...bs);
    }
    await sleep(1500);
    // 방 3: 모드·자동 시작 바꿔 보기 (그 방에만)
    const cells = await W.$$('.tw-cell');
    const c3 = cells[2];
    await (await c3.$('select[aria-label="모드 고르기"]')).selectOption('mafia');
    await (await c3.$('select[aria-label="끝나면 자동 시작"]')).selectOption('30');
    await sleep(500);
    const am = await c3.$$('.tw-check input');
    if (am[0]) await am[0].check();
    if (am[1]) await am[1].check();
    tb[3][1].send({ t: 'focus', away: true });
    await sleep(1200);
    await S(W, 'tw_lobby', ['#tw-grid', '#tw-add', '#tw-startall', '#tw-summary']);
    rects.tw_lobby.cells = await W.$$eval('.tw-cell', (cs) => cs.map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }));
    rects.tw_lobby.c3side = await c3.evaluate((c) => { const r = c.querySelector('.tw-side').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; });
    // 방 1·2 시작
    for (const k of [0, 1]) {
      const cs = await W.$$('.tw-cell');
      await (await cs[k].$('.tw-btns .btn.primary')).click();
      await sleep(600);
    }
    await sleep(5000);
    for (const bs of tb.slice(0, 2)) for (const b of bs) { b.syncPos(); b.anchor = [1600 + Math.random() * 600 - 300, 1250 + Math.random() * 400 - 200, 300]; }
    tb[0][2].send({ t: 'focus', away: true });
    await sleep(4000);
    await S(W, 'tw_game', ['#tw-grid', '#tw-dots', '#tw-startall']);
    rects.tw_game.cells = await W.$$eval('.tw-cell', (cs) => cs.map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }));
    rects.tw_game.tools = await W.$$eval('.tw-cell .tw-tools', (cs) => cs.map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }));
    rects.tw_game.awayline = await W.$$eval('.tw-awayline', (cs) => cs.filter((c) => !c.hidden).map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }));
    // 크게 보기 (방 1)
    const cs = await W.$$('.tw-cell');
    const bigBtn = (await cs[0].$$('.tw-tools .btn'))[1];
    await bigBtn.click();
    await sleep(5500);
    await S(W, 'tw_big', ['#tw-big', '#tw-big-back', '#tw-big-title']);
    await W.click('#tw-big-back');
    await sleep(3000);
    // 새로 고침 → 방이 그대로
    await W.reload();
    await W.waitForFunction(() => document.querySelectorAll('.tw-cell').length >= 4, null, { timeout: 10000 });
    await sleep(4500);
    await S(W, 'tw_restored', ['#tw-grid']);
    rects.tw_restored.cells = await W.$$eval('.tw-cell', (cs) => cs.map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }));
  });
} catch (e) {
  log('FATAL', e.stack || e.message);
  fails.push('fatal: ' + e.message);
}
for (const b of allBots) b.dead = true;
await L.closeBrowser();
await srv.stop();

// ── 두 번째 서버: 판이 저절로 끝나 "○초 뒤 다음 판" 결과 창 (1분 = 1.5초로 줄임) ──
await step('auto-over', async () => {
  const P2 = PORT + 1;
  const s2 = await L.server(P2, { minuteMs: 1500 });
  await L.launch();
  const p = await L.newPage();
  try {
    await p.goto(`http://127.0.0.1:${P2}/teacher/`);
    await sleep(1000);
    await p.evaluate((qs) => {
      const rows = qs.questions.map((q) => ({ q: q.q, a: q.a, wrong: [0, 1, 2].map((k) => (q.wrong || [])[k] || ''), alts: '' }));
      localStorage.setItem('sg-qdraft', JSON.stringify({ title: qs.title, rows }));
    }, L.QSET);
    await p.reload();
    await sleep(1200);
    await p.evaluate(() => (document.getElementById('ts-more').open = true));
    await p.selectOption('#ts-auto', '30');
    await p.click(`#ts-maps [data-id="${MAP}"], #ts-maps [data-map="${MAP}"]`).catch(() => {});
    await sleep(300);
    await p.click('#ts-create');
    await p.waitForSelector('#view-teacher:not([hidden])', { timeout: 8000 });
    const c = await p.evaluate(() => document.getElementById('t-code').textContent.trim());
    const bs = await L.addBots(P2, c, L.NAMES.slice(0, 5), MAP, L.CHARS.slice(0, 5));
    await sleep(1200);
    await p.click('#t-start');
    await p.waitForSelector('#g-over-auto:not([hidden])', { timeout: 60000 });
    await sleep(6500);
    await S(p, 'over_auto', ['#g-over', '#g-over-auto', '#g-over-title']);
    for (const b of bs) b.dead = true;
  } finally {
    await L.closeBrowser();
    await s2.stop();
  }
});

fs.writeFileSync(L.SHOTS + 'v2_rects.json', JSON.stringify(rects, null, 1));
log('FAILS', JSON.stringify(fails));
process.exit(0);
