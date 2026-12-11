// 선생님용: 내 문제 목록 (10 명세 B). 로그인 없이 이 브라우저 localStorage['sg-qlib'] 에만 저장한다.
//   { v:1, items:[{ id, title, questions:[{q,a,wrong,alts}], from:'upload'|'bank'|'draft'|'file', addedAt, use }] }
//   use = 체크 칸(이번 수업에 쓸 세트). 문제 모양은 qset.js checkRows(...).set 과 같다 (서버로 보내는 세트).
// 선생님 첫 화면의 「내 문제 목록」 상자(initQlibBox)와 관제탑·다음 판 설정(checkedSets)이 함께 쓴다.
import { QLIST_MAX } from './shared/config.js';
import { Q_LIMITS } from './shared/questions.js';
import { checkRows, toRow, readQuestionFile } from './qset.js';

const KEY = 'sg-qlib';
export const QLIB_EVENT = 'sg-qlib-change';
const $ = (id) => document.getElementById(id);

// 세트 하나를 믿을 수 있는 모양으로 (고칠 줄이 있는 문제는 뺀다) → { set, dropped }
export function cleanSet(title, questions) {
  const list = Array.isArray(questions) ? questions : [];
  const rows = list.filter((x) => x && typeof x === 'object').map(toRow);
  const { set, bad } = checkRows(rows, typeof title === 'string' ? title.slice(0, Q_LIMITS.titleMax) : '');
  const over = Math.max(0, set.questions.length - Q_LIMITS.maxQuestions);
  set.questions = set.questions.slice(0, Q_LIMITS.maxQuestions);
  return { set, dropped: bad + over + (list.length - rows.length) };
}

function cleanItem(it) {
  if (!it || typeof it !== 'object') return null;
  const { set } = cleanSet(it.title, it.questions);
  if (!set.questions.length) return null;
  return {
    id: typeof it.id === 'string' && it.id ? it.id.slice(0, 40) : newId(),
    title: set.title,
    questions: set.questions,
    from: ['upload', 'bank', 'draft', 'file'].includes(it.from) ? it.from : 'file',
    addedAt: Number(it.addedAt) || Date.now(),
    use: !!it.use,
  };
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function loadLib() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && Array.isArray(v.items)) return { v: 1, items: v.items.map(cleanItem).filter(Boolean).slice(0, QLIST_MAX) };
  } catch {
    /* 없거나 깨졌으면 빈 목록 */
  }
  return { v: 1, items: [] };
}
// 저장 (용량 초과 등으로 못 하면 false)
export function saveLib(lib) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, items: lib.items }));
  } catch {
    return false;
  }
  window.dispatchEvent(new CustomEvent(QLIB_EVENT));
  return true;
}
// 체크한 세트 (목록 순서대로) → 서버로 보내는 세트 모양 [{ title, questions }]
export function checkedSets() {
  return loadLib().items.filter((x) => x.use).map(({ title, questions }) => ({ title, questions }));
}
const sameSet = (a, b) =>
  a.title === b.title && JSON.stringify(a.questions.map((q) => [q.q, q.a])) === JSON.stringify(b.questions.map((q) => [q.q, q.a]));

/** 세트 하나 담기 → { ok, dropped, msg } */
export function addToLib(title, questions, from) {
  const lib = loadLib();
  const { set, dropped } = cleanSet(title, questions);
  if (!set.questions.length) return { ok: false, msg: `"${set.title}"에는 쓸 수 있는 문제가 없어요.` };
  if (lib.items.some((x) => sameSet(x, set))) return { ok: false, msg: `"${set.title}"은 이미 목록에 있어요.` };
  if (lib.items.length >= QLIST_MAX) return { ok: false, msg: `내 문제 목록은 ${QLIST_MAX}세트까지예요. 안 쓰는 세트를 빼 주세요.` };
  lib.items.push({ id: newId(), title: set.title, questions: set.questions, from, addedAt: Date.now(), use: true });
  if (!saveLib(lib)) return { ok: false, msg: '이 브라우저에 저장할 공간이 모자라요. 안 쓰는 세트를 빼 주세요.' };
  return { ok: true, dropped, msg: `"${set.title}" ${set.questions.length}문제를 내 문제 목록에 담았어요.` + (dropped ? ` (고칠 줄 ${dropped}개는 뺐어요)` : '') };
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
};
function exportLib(toast) {
  const lib = loadLib();
  if (!lib.items.length) return toast('저장할 세트가 없어요.');
  const url = URL.createObjectURL(new Blob([JSON.stringify(lib, null, 1)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `내문제목록_${today()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`내 문제 목록 ${lib.items.length}세트를 파일로 저장했어요. 다른 컴퓨터에서 [목록 파일 불러오기]로 열 수 있어요.`);
}
// 목록 파일 읽어서 합치기 (같은 제목·같은 문제는 건너뜀). 모양이 틀리면 Error 를 던지고 아무것도 바꾸지 않는다.
export function mergeLib(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('목록 파일을 읽지 못했어요. [목록 파일로 저장]으로 만든 .json 파일인지 확인해 주세요.');
  }
  if (!raw || raw.v !== 1 || !Array.isArray(raw.items)) throw new Error('내 문제 목록 파일 모양이 아니에요. 아무것도 바꾸지 않았어요.');
  const incoming = raw.items.map(cleanItem);
  if (incoming.some((x) => !x)) throw new Error('목록 파일 안에 쓸 수 없는 세트가 있어요. 아무것도 바꾸지 않았어요.');
  const lib = loadLib();
  let added = 0;
  let same = 0;
  let over = 0;
  for (const it of incoming) {
    if (lib.items.some((x) => sameSet(x, it))) same++;
    else if (lib.items.length >= QLIST_MAX) over++;
    else {
      lib.items.push({ ...it, id: lib.items.some((x) => x.id === it.id) ? newId() : it.id });
      added++;
    }
  }
  if (added && !saveLib(lib)) throw new Error('이 브라우저에 저장할 공간이 모자라요. 아무것도 바꾸지 않았어요.');
  return `${added}세트를 더했어요.` + (same ? ` 이미 있는 ${same}세트는 건너뛰었어요.` : '') + (over ? ` ${QLIST_MAX}세트가 넘어서 ${over}세트는 못 담았어요.` : '');
}

/**
 * 선생님 첫 화면 「내 문제 목록」 상자.
 * opts: { toast(msg), openBank(), getDraft() → { title, rows }, edit(items, title), onChange() }
 */
export function initQlibBox(opts) {
  const rowsBox = $('ql-rows');
  function render() {
    const lib = loadLib();
    $('ql-count').textContent = `${lib.items.length}/${QLIST_MAX}세트 · 체크 ${lib.items.filter((x) => x.use).length}개`;
    if (!lib.items.length) {
      const p = document.createElement('p');
      p.className = 'hint ql-empty';
      p.textContent = '아직 담은 세트가 없어요. 엑셀 여러 개를 올리거나 문제 은행에서 담아 보세요.';
      rowsBox.replaceChildren(p);
    } else rowsBox.replaceChildren(...lib.items.map(buildRow));
    opts.onChange();
  }
  function buildRow(it) {
    const row = document.createElement('div');
    row.className = 'ql-row';
    const label = document.createElement('label');
    label.className = 'check-row ql-pick';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = it.use;
    cb.setAttribute('aria-label', `${it.title} 이번 수업에 쓰기`);
    cb.addEventListener('change', () => {
      const lib = loadLib();
      const x = lib.items.find((y) => y.id === it.id);
      if (!x) return render();
      x.use = cb.checked;
      if (!saveLib(lib)) opts.toast('이 브라우저에 저장하지 못했어요.');
      render();
    });
    const name = document.createElement('b');
    name.className = 'ql-title';
    name.textContent = it.title;
    const count = document.createElement('span');
    count.className = 'ts-chip ql-n';
    count.textContent = `${it.questions.length}문제`;
    label.append(cb, name, count);
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'btn small';
    edit.textContent = '이 문제로 편집';
    edit.addEventListener('click', () => opts.edit(it.questions, it.title));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn small danger';
    del.textContent = '빼기';
    del.addEventListener('click', () => {
      if (!confirm(`"${it.title}" 세트를 내 문제 목록에서 뺄까요?`)) return;
      const lib = loadLib();
      lib.items = lib.items.filter((y) => y.id !== it.id);
      saveLib(lib);
      render();
    });
    row.append(label, edit, del);
    return row;
  }

  $('ql-upload').addEventListener('click', () => $('ql-files').click());
  $('ql-files').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    const msgs = [];
    let ok = 0;
    for (const file of files) {
      try {
        const { title, items } = await readQuestionFile(file);
        const r = addToLib(title, items, 'upload');
        if (r.ok) ok++;
        if (!r.ok || r.dropped) msgs.push(r.msg);
      } catch (err) {
        msgs.push(`${file.name}: ${err.message}`);
      }
    }
    render();
    $('ql-note').textContent = msgs.join(' / ');
    opts.toast(`파일 ${files.length}개 중 ${ok}개를 목록에 담았어요.` + (msgs.length ? ' 아래 안내를 확인해 주세요.' : ''));
  });
  $('ql-bank').addEventListener('click', () => opts.openBank());
  $('ql-draft').addEventListener('click', () => {
    const d = opts.getDraft();
    const { set, bad } = checkRows(d.rows, d.title);
    if (!set.questions.length) return opts.toast('담을 문제가 없어요. 문제 표에 문제와 정답을 적어 주세요.');
    const r = addToLib(set.title, set.questions, 'draft');
    render();
    opts.toast(r.msg + (r.ok && bad ? ` (고칠 줄 ${bad}개는 뺐어요)` : ''));
  });
  $('ql-export').addEventListener('click', () => exportLib(opts.toast));
  $('ql-import').addEventListener('click', () => $('ql-json').click());
  $('ql-json').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('파일이 너무 커요.');
      const msg = mergeLib(await file.text());
      render();
      opts.toast(msg);
    } catch (err) {
      opts.toast(err.message);
    }
  });
  window.addEventListener('storage', (e) => e.key === KEY && render()); // 다른 탭(관제탑 등)에서 바꿨을 때
  render();
  return { render };
}
