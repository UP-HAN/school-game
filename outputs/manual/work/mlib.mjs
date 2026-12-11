// 설명서 캡처 도우미: 영상용 캡처 도구(lib.mjs)를 그대로 쓰고, 캡처할 때 "빨간 박스를 그릴 자리"를 함께 적어 둔다.
// - 캡처 원본: outputs/manual/shots/<이름>.jpg (박스 없음)
// - 박스 자리: outputs/manual/shots/shots.json  { 이름: { w, h, boxes:[{x,y,w,h,n}] } }
// 박스는 설명서 HTML 에서 그림 위에 겹쳐 그린다(build.mjs). 포트는 3360~3369 만 쓴다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const L = await import('file:///C:/Users/HAN/Desktop/Workspace/school-game/outputs/video/guide/capture/lib.mjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MANUAL = path.resolve(HERE, '..').split(path.sep).join('/') + '/';
export const SHOTS = MANUAL + 'shots/';
const JSONF = SHOTS + 'shots.json';
fs.mkdirSync(SHOTS, { recursive: true });

const db = fs.existsSync(JSONF) ? JSON.parse(fs.readFileSync(JSONF, 'utf8')) : {};
export const sleep = L.sleep;
export const log = L.log;

// 대상 하나의 화면 위 사각형. t = { sel, nth?, frame?, pad?, n, rect?, union? }
async function rectOf(page, t) {
  if (t.rect) return t.rect;
  const root = t.frame || page;
  const sels = t.union || [t.sel];
  let r = null;
  for (const s of sels) {
    const loc = root.locator(s).nth(t.nth || 0);
    const b = await loc.boundingBox({ timeout: 3000 }).catch(() => null);
    if (!b) {
      log('WARN no box', s);
      continue;
    }
    if (!r) r = { ...b };
    else {
      const x2 = Math.max(r.x + r.width, b.x + b.width);
      const y2 = Math.max(r.y + r.height, b.y + b.height);
      r.x = Math.min(r.x, b.x);
      r.y = Math.min(r.y, b.y);
      r.width = x2 - r.x;
      r.height = y2 - r.y;
    }
  }
  if (!r) return null;
  if (t.frame && t.frameOffset) {
    r.x += t.frameOffset.x;
    r.y += t.frameOffset.y;
  }
  return { x: r.x, y: r.y, w: r.width, h: r.height };
}

// 캡처 + 박스 기록. targets: [{ sel, n, pad }] (n = 번호. 0 이면 번호 없이 박스만)
export async function step(page, name, targets = [], { quality = 78, settle = 350 } = {}) {
  await sleep(settle);
  const [w, h] = await page.evaluate(() => [innerWidth, innerHeight]);
  const boxes = [];
  for (const t of targets) {
    const r = await rectOf(page, t);
    if (!r) continue;
    const pad = t.pad ?? 6;
    const x = Math.max(2, r.x - pad);
    const y = Math.max(2, r.y - pad);
    const x2 = Math.min(w - 2, r.x + r.w + pad);
    const y2 = Math.min(h - 2, r.y + r.h + pad);
    if (x2 - x < 8 || y2 - y < 8) {
      log('WARN off-screen box', name, t.sel || t.union);
      continue;
    }
    boxes.push({ x: Math.round(x), y: Math.round(y), w: Math.round(x2 - x), h: Math.round(y2 - y), n: t.n ?? 0, at: t.at || null });
  }
  await page.mouse.move(w - 3, h - 3).catch(() => {}); // 마우스 올림 효과 치우기
  await page.screenshot({ path: SHOTS + name + '.jpg', type: 'jpeg', quality });
  db[name] = { w, h, boxes };
  fs.writeFileSync(JSONF, JSON.stringify(db, null, 1));
  log('STEP', name, boxes.length + ' boxes');
}

export function watch(p, tag, errors) {
  p.on('pageerror', (e) => errors.push(tag + ': ' + e.message));
  p.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.location()?.url || '') && errors.push(tag + ' console: ' + m.text().slice(0, 160)));
  p.on('dialog', (d) => d.accept());
}

// 예시 문제 정답표 (봇이 퀴즈를 풀 때)
const EX = await import('file:///C:/Users/HAN/Desktop/Workspace/school-game/outputs/code/client/examples.js');
const ANS = new Map(EX.EXAMPLES.map((q) => [q.q, q.a]));
// 봇 한 명이 퀴즈 수첩으로 n 문제 풀기 (rate = 맞힐 확률)
export async function botQuiz(b, n, rate = 0.7) {
  for (let i = 0; i < n; i++) {
    b.send({ t: 'open', terminal: 'notebook' });
    const q = await b.next((m) => m.t === 'question' || m.t === 'error', 4000).catch(() => null);
    if (!q || q.t === 'error') return;
    if (q.lockMs) await sleep(q.lockMs + 50);
    const a = ANS.get(q.text);
    const right = Math.random() < rate;
    let value;
    if (q.kind === 'short') value = right ? a : '모름';
    else {
      const ri = q.choices.indexOf(a);
      value = right ? ri : (ri + 1) % q.choices.length;
    }
    b.send({ t: 'answer', value });
    const r = await b.next((m) => m.t === 'result', 4000).catch(() => null);
    if (r && !r.ok) {
      // 틀리면 잠깐 잠긴다 → 창 닫고 다음
      b.send({ t: 'closeq' });
      await sleep(200);
    }
    await sleep(150);
  }
  b.send({ t: 'closeq' });
}
