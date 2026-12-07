// 手機版方向鍵：站起來走動時才出現（辦公室的 'walk'、寺廟的 'roam'）。
// 有滑鼠鍵盤的桌機不顯示，鍵盤走法不變。畫面正下方置中，輸入框打開時會自己往上讓位（css/dpad.css）。
// 兩個場景各自呼叫 showDpad(要不要顯示, 誰呼叫的)，只要有一邊要顯示就顯示。
// 主要負責：欣亞（cynthia）

// 沒有滑鼠停留、或有觸控點的裝置才給方向鍵
const TOUCH = matchMedia('(hover: none)').matches || navigator.maxTouchPoints > 0;
// 被按住的方向；office.js 與 temple-walk.js 直接讀這個物件（不重新賦值）
const dpad = { up: false, down: false, left: false, right: false };

const ARROW = {
  up: 'M12 19V6M5 12l7-7 7 7',
  down: 'M12 5v13M5 12l7 7 7-7',
  left: 'M19 12H6M12 5l-7 7 7 7',
  right: 'M5 12h13M12 5l7 7-7 7',
};
const LABEL = { up: '往前', down: '往後', left: '往左', right: '往右' };
const owners = new Set();
let el = null;

function clear() {
  for (const k of Object.keys(dpad)) dpad[k] = false;
  if (el) for (const b of el.children) b.classList.remove('on');
}

function bind(btn, k) {
  const press = e => {
    e.preventDefault();
    dpad[k] = true; btn.classList.add('on');
    btn.setPointerCapture?.(e.pointerId);
  };
  const release = () => { dpad[k] = false; btn.classList.remove('on'); };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
  btn.addEventListener('contextmenu', e => e.preventDefault());
}

function build() {
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = 'css/dpad.css';
  document.head.append(css);
  el = document.createElement('div');
  el.id = 'dpad';
  el.hidden = true;
  for (const k of Object.keys(ARROW)) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = `dk ${k}`;
    btn.setAttribute('aria-label', LABEL[k]);
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROW[k]}"/></svg>`;
    bind(btn, k);
    el.append(btn);
  }
  document.body.append(el);
  addEventListener('blur', clear);
}

// on：這個場景現在要不要方向鍵；who：'office' 或 'temple'
function showDpad(on, who) {
  if (!TOUCH) return;
  if (!el) build();
  on ? owners.add(who) : owners.delete(who);
  const want = owners.size > 0;
  if (want === !el.hidden) return;
  el.hidden = !want;
  document.body.classList.toggle('dpad-on', want);
  if (!want) clear();
}

export { dpad, showDpad };
