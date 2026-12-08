// 第三幕「迴向」：介紹提供心理健康服務的公益團體，玩家願意的話可以到對方的官方捐款頁支持（劇本 3-6）。
// 入口：寺廟的「迴向處」（temple-spots.js），以及第一次敲滿木魚後的轉場（temple.js）。
// 捐款由各團體受理，遊戲不經手金額、不記錄有沒有捐款；連結在新分頁開啟，遊戲進度不受影響。
// 主要負責：安淇（foraianother8-ann）

/* ---------- 公益團體：要改只改這裡 ----------
   原則（劇本 3-6）：只放有立案、真的在提供服務的單位；不寫沒有根據的成效數字；
   只用文字寫團體名稱，用對方 logo 或寫「合作」前要先取得同意。 */
const ORGS = [
  {
    name: '財團法人「張老師」基金會',
    intro: '支持心理輔導服務設備、輔導志工培訓與心理健康推廣。',
    url: 'https://online1980.sino1.com.tw/DonatePage.aspx?ActID=1',
    action: '前往捐款',
  },
  {
    name: '董氏基金會心理衛生中心',
    intro: '支持憂鬱症防治與心理健康教育，讓更多人認識情緒、壓力與求助資源。',
    url: 'https://donate.newebpay.com/jtf/mental',
    action: '前往捐款',
  },
  {
    name: '社團法人台北市生命線協會',
    intro: '支持諮商輔導、生命關懷與心理健康推廣。',
    url: 'https://www.lifeline.org.tw/donate/index/15',
    action: '查看捐款方式',
  },
];
const HOTLINES = '如果你也需要有人聊聊：安心專線 1925（24 小時）・生命線 1995・張老師 1980';

// 舊版（投票、支持意向暫存）留在瀏覽器的資料，用不到了，順手清掉
try { localStorage.removeItem('merit-temple:support'); } catch (e) {}

/* ---------- 畫面 ---------- */
const box = document.createElement('div');
box.id = 'donateBox';
box.setAttribute('role', 'dialog');
box.setAttribute('aria-label', '迴向');
document.body.append(box);
let onCloseCb = null;

function make(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
const isTouch = matchMedia('(hover: none)').matches;

function card(org) {
  const c = make('div', 'dn-card');
  c.append(make('b', 'dn-name', org.name), make('p', 'dn-intro', org.intro));
  // 新分頁開啟官方頁面；遊戲留在原分頁，進度不變
  const a = make('a', 'dn-go', `${org.action} ↗`);
  a.href = org.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.setAttribute('aria-label', `${org.action}：${org.name}（在新分頁開啟官方頁面）`);
  c.append(a);
  return c;
}

function openDonate({ onClose } = {}) {
  onCloseCb = onClose || null;
  box.replaceChildren();
  box.className = 'show';
  const head = make('div', 'dn-head');
  head.append(make('b', 'dn-title', '把一份支持，留給下一個人'));
  const scroll = make('div', 'dn-scroll');
  scroll.append(
    make('p', 'dn-lead', '如果你願意，可以前往以下公益團體的官方捐款頁，選擇適合自己的方式支持心理健康服務。'),
    make('p', 'dn-note', '捐款由各團體受理，金額與收據依各團體頁面說明。'),
  );
  const list = make('div', 'dn-cards');
  list.append(...ORGS.map(card));
  scroll.append(list, make('p', 'dn-help', HOTLINES));
  const actions = make('div', 'dn-actions');
  const back = make('button', 'dn-back', '返回寺廟'); back.type = 'button';
  if (!isTouch) back.append(make('span', 'esc', '（Esc）'));
  back.addEventListener('click', closeDonate);
  actions.append(back);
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

export { ORGS, closeDonate, donateOpen, goldenLight, openDonate };
