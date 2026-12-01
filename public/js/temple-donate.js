// 第三幕「迴向」：團隊準備一筆公益款，玩家免費投票選一個心理支持計畫（劇本 3-6）。
// 入口：寺廟的「迴向處」（temple-spots.js），以及第一次敲滿木魚後的轉場（temple.js）。
// 投票只記「選了哪個計畫」，不和抱怨內容放在一起；共用計票還沒串接前，選擇只暫存在這台裝置。
// 主要負責：安淇（foraianother8-ann）

/* ---------- 設定：決定好之後只改這裡 ----------
   null 的欄位畫面上會顯示「待確認」。原則（劇本 3-6）：
   只選有立案、公開財報、真的在提供服務的單位；不寫沒有根據的成效數字；
   用對方 logo 或寫「合作」前先取得同意。 */
const CHARITY = {
  amount: null,          // 公益款金額，例如 'NT$ 3,000'
  period: null,          // 投票期間，例如 '2026/12/10 – 2026/12/24'
  voteEndpoint: null,    // 共用計票 API（POST { project }，成功回 { ok: true, counts? }）；null＝還沒串接
  projects: [
    // name：計畫名稱、org：單位、target：服務對象、use：這筆款項的用途、url：官方計畫頁
    { id: 'a', name: null, org: null, target: null, use: null, url: null },
    { id: 'b', name: null, org: null, target: null, use: null, url: null },
    { id: 'c', name: null, org: null, target: null, use: null, url: null },
  ],
  // 捐款完成紀錄：活動結束、實際捐出後填寫
  donation: { recipient: null, amount: null, date: null, receiptUrl: null },
};
const TBD = '待確認';
const HOTLINES = '如果你也需要有人聊聊：安心專線 1925（24 小時）・生命線 1995・張老師 1980';
const STORE_KEY = 'merit-temple:support'; // 只存選了哪個計畫與狀態，和抱怨、功德數分開

/* ---------- 狀態 ---------- */
// status：'none' 還沒看過、'skip' 先不選、'intent' 支持意向已暫存、'voted' 已投票（後端回應成功）
let support = { status: 'none', project: null };
try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && s.project) support = { status: s.status, project: s.project }; } catch (e) {}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...support, at: Date.now() })); } catch (e) {} }

const projectName = (p, i) => p.name || `計畫 ${String.fromCharCode(65 + i)}（${TBD}）`;
function projectById(id) { const i = CHARITY.projects.findIndex(p => p.id === id); return i < 0 ? null : { p: CHARITY.projects[i], i }; }

// 給功德單：迴向這一欄要印的文字
function supportSummary() {
  const f = support.project && projectById(support.project);
  if (support.status === 'voted' && f) return `${projectName(f.p, f.i)}（已投票）`;
  if (support.status === 'intent' && f) return `${projectName(f.p, f.i)}（支持意向已暫存）`;
  if (support.status === 'skip') return '先不選';
  return '還沒選擇';
}

// 送出：有共用計票就送到後端，成功才算「已投票」；沒有就暫存成支持意向
async function submitSupport(projectId) {
  if (!CHARITY.voteEndpoint) { support = { status: 'intent', project: projectId }; save(); return { ok: true, voted: false }; }
  try {
    const r = await fetch(CHARITY.voteEndpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: projectId }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || data.ok === false) throw new Error(r.status);
    support = { status: 'voted', project: projectId }; save();
    return { ok: true, voted: true, counts: data.counts };
  } catch (e) {
    support = { status: 'intent', project: projectId }; save();
    return { ok: false, voted: false };
  }
}

/* ---------- 畫面 ---------- */
const box = document.createElement('div');
box.id = 'donateBox';
box.setAttribute('role', 'dialog');
box.setAttribute('aria-label', '迴向');
document.body.append(box);
let onCloseCb = null, chosen = null;

function make(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
const isTouch = matchMedia('(hover: none)').matches;

function field(label, value) {
  const row = make('div', 'dn-field');
  row.append(make('span', 'dn-k', label), make('span', 'dn-v' + (value ? '' : ' tbd'), value || TBD));
  return row;
}

function renderCards(list, statusEl, confirmBtn) {
  list.replaceChildren();
  CHARITY.projects.forEach((p, i) => {
    const card = make('button', 'dn-card'); card.type = 'button';
    card.setAttribute('aria-pressed', String(chosen === p.id));
    if (chosen === p.id) card.classList.add('on');
    if (support.project === p.id && support.status !== 'skip') card.classList.add('mine');
    const head = make('div', 'dn-card-head');
    head.append(make('b', null, projectName(p, i)));
    if (support.project === p.id && support.status === 'voted') head.append(make('span', 'dn-badge voted', '已投票'));
    else if (support.project === p.id && support.status === 'intent') head.append(make('span', 'dn-badge', '已暫存'));
    card.append(head, field('單位', p.org), field('服務對象', p.target), field('捐款用途', p.use));
    const link = p.url ? make('a', 'dn-link', '官方計畫頁 ↗') : make('span', 'dn-link tbd', `官方連結${TBD}`);
    if (p.url) { link.href = p.url; link.target = '_blank'; link.rel = 'noopener'; link.addEventListener('click', e => e.stopPropagation()); }
    card.append(link);
    card.addEventListener('click', () => { chosen = p.id; renderCards(list, statusEl, confirmBtn); confirmBtn.disabled = false; statusEl.textContent = ''; });
    list.append(card);
  });
}

function renderDonation(el) {
  const d = CHARITY.donation;
  el.replaceChildren(make('b', null, '捐款紀錄'));
  if (!d.recipient && !d.amount && !d.date && !d.receiptUrl) {
    el.append(make('p', null, '活動結束後公布：最後捐給哪個單位、捐了多少、日期與對方開的收據。'));
    return;
  }
  el.append(field('受贈單位', d.recipient), field('金額', d.amount), field('日期', d.date));
  if (d.receiptUrl) { const a = make('a', 'dn-link', '收據 ↗'); a.href = d.receiptUrl; a.target = '_blank'; a.rel = 'noopener'; el.append(a); }
  else el.append(field('收據', null));
}

function statusText() {
  const f = support.project && projectById(support.project);
  if (!f) return '';
  const name = projectName(f.p, f.i);
  if (support.status === 'voted') return `已投票：${name}。謝謝你把這份支持留下來。`;
  if (support.status === 'intent') return CHARITY.voteEndpoint
    ? `支持意向已暫存：${name}。這份選擇先存在這台裝置，還不算正式投票，可以稍後再按一次送出。`
    : `支持意向已暫存：${name}。共用計票還沒開放，這份選擇只存在這台裝置，還不算正式投票。`;
  return '';
}

function openDonate({ onClose } = {}) {
  onCloseCb = onClose || null;
  chosen = support.status === 'intent' || support.status === 'voted' ? support.project : null;
  box.replaceChildren();
  box.className = 'show';
  const head = make('div', 'dn-head');
  head.append(make('b', 'dn-title', '把一份支持，留給下一個人'));
  const x = make('button', 'dn-close', '關閉'); x.type = 'button';
  if (!isTouch) x.append(make('span', 'esc', '（Esc）'));
  x.addEventListener('click', closeDonate);
  head.append(x);
  const scroll = make('div', 'dn-scroll');
  scroll.append(make('p', 'dn-intro', '這筆公益款由我們團隊準備，你不用出錢。選一個你想支持的心理支持計畫，大家的投票會決定這筆錢給誰。投票只記錄你選了哪個計畫，不會和你寫的抱怨放在一起。'));
  const meta = make('div', 'dn-meta');
  meta.append(field('公益款', CHARITY.amount), field('投票期間', CHARITY.period));
  const list = make('div', 'dn-cards');
  const status = make('p', 'dn-status', statusText());
  const ratio = make('p', 'dn-ratio', CHARITY.voteEndpoint ? '' : '投票比例：共用計票開放後顯示。');
  const record = make('div', 'dn-record');
  renderDonation(record);
  scroll.append(meta, list, status, ratio, record, make('p', 'dn-help', HOTLINES));
  const actions = make('div', 'dn-actions');
  const skip = make('button', 'dn-skip', '先不選'); skip.type = 'button';
  const ok = make('button', 'dn-ok', support.status === 'voted' ? '已投票' : '確認支持'); ok.type = 'button';
  ok.disabled = !chosen || support.status === 'voted';
  if (support.status === 'voted') skip.textContent = '收起';
  skip.addEventListener('click', () => {
    if (support.status !== 'intent' && support.status !== 'voted') { support = { status: 'skip', project: null }; save(); }
    closeDonate();
  });
  ok.addEventListener('click', async () => {
    if (!chosen) return;
    ok.disabled = true; ok.textContent = '送出中⋯⋯';
    const res = await submitSupport(chosen);
    status.textContent = res.ok || !CHARITY.voteEndpoint ? statusText() : `正式投票沒有送出成功，先幫你暫存支持意向。${statusText()}`;
    if (res.counts) ratio.textContent = '投票比例：' + Object.entries(res.counts).map(([id, n]) => { const f = projectById(id); return `${f ? projectName(f.p, f.i) : id} ${n}`; }).join('・');
    renderCards(list, status, ok);
    ok.textContent = support.status === 'voted' ? '已投票' : '更新支持';
    ok.disabled = support.status === 'voted';
    skip.textContent = '收起';
  });
  renderCards(list, status, ok);
  actions.append(skip, ok);
  box.append(head, scroll, actions);
}
function closeDonate() {
  if (!box.className) return;
  box.className = ''; box.replaceChildren();
  document.activeElement?.blur();
  const cb = onCloseCb; onCloseCb = null; cb && cb();
}
const donateOpen = () => !!box.className;
addEventListener('keydown', e => { if (e.code === 'Escape' && donateOpen()) { e.preventDefault(); closeDonate(); } });

/* ---------- 金光：第一次敲滿木魚時的轉場 ---------- */
const glow = document.createElement('div');
glow.id = 'goldenLight';
document.body.append(glow);
function goldenLight(x, y) {
  glow.style.setProperty('--x', x + 'px'); glow.style.setProperty('--y', y + 'px');
  glow.classList.remove('on'); void glow.offsetWidth; glow.classList.add('on');
  setTimeout(() => glow.classList.remove('on'), 5200);
}

export { CHARITY, closeDonate, donateOpen, goldenLight, openDonate, supportSummary };
