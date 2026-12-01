// 結局：功德單之後按「回到公司」→ 靈魂飄回趴在桌上的身體 → 醒來、顏色恢復
// → 自動走到茶水間泡咖啡 → 走到窗邊開窗，鏡頭飛出窗外 → 在窗外的風景裡浮出字句 → 結尾字句、重新開始。
// 每個地點有 3 個按鈕（也可以按空白鍵）；字句直接浮在畫面上，不放在卡片裡。
// 對應劇本 docs/劇本.md 的「結局｜回到公司：重新開始」。
// 主要負責：趙芸（chaoyun）
import * as THREE from 'three';
import { show } from './ui.js';
import { canvasTex, cyl, mat, mesh, rbox, renderer, sphere } from './core.js';
import { ensureAudio, audio, noise, tone } from './audio.js';
import {
  OFF, OBACK, ocam, office, officeScene, SOUL_HOVER,
  goTo, holdInHand, sitDown, soulGlow, soulOpacity, soulPose, standUp, woosh,
} from './office.js';

const $ = (id) => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => 1 - (1 - k) ** 3;
const lerp = THREE.MathUtils.lerp;

const END = { phase: null, t0: 0, from: V(0, 0, 0), i: -1, step: null, waiting: false, pressedAt: null, holding: false, wind: 0, sky: 0 };
window.__ending = { END, OFF, ocam };   // 除錯用：在瀏覽器主控台看結局的狀態

/* ---------- 位置 ---------- */
const COFFEE = { x: -1.0, z: -5.35, face: Math.PI };   // 站在咖啡機前，面向後牆（頭很大，要留距離，杯子舉到嘴邊才不會撞到機器）
const WIN = { x: 0, z: -5.4, face: Math.PI };         // 站在中間那扇窗前（退半步，窗扇推開才不會碰到）
const CUP_TRAY = V(-1.0, 0.966, OBACK + 0.02 + 0.5);    // 咖啡機出水口下面（滴水盤上），在機身前面

/* ---------- 鏡頭：shot(鏡頭位置, 看的位置) ---------- */
const shot = (p, t, fov = 55) => ({ pos: V(...p), tgt: V(...t), fov });   // fov：特寫用窄一點（42），其他用 55
const SHOTS = {
  wideAisle: shot([3.4, 5.0, 3.0], [-0.6, 0.6, -3.2]),     // 遠景：辦公室側上方看走道
  coffeeMed: shot([-0.15, 1.55, -6.15], [-1.0, 1.05, -5.0]), // 中景：咖啡機旁看主角走過來
  cupClose: shot([-0.15, 1.5, -5.6], [-0.95, 1.05, -6.15], 42),   // 特寫：手和杯子
  pourClose: shot([-0.4, 1.25, -5.72], [-1.0, 1.06, -6.12], 42), // 特寫：咖啡流進杯子
  sipSide: shot([0.75, 1.5, -5.75], [-1.0, 1.35, -5.55]),   // 中景：從右側看主角用右手喝咖啡
  winBack: shot([0.3, 1.85, -3.4], [0, 1.9, -6.4]),         // 背影：看得到整扇窗
  winSide: shot([2.0, 1.9, -5.0], [0, 1.75, -6.0]),         // 中景：側面看主角推開窗
  face: shot([0.1, 1.5, -6.35], [0, 1.45, -5.4], 50),      // 特寫：從兩片窗扇中間看主角的臉
  over1: shot([0.55, 1.95, -4.4], [0, 2.1, -6.5]),          // 過肩看窗外
  over2: shot([0.45, 2.0, -4.6], [0, 2.1, -6.5]),           // 慢慢推近窗外
  outWin: shot([0.3, 2.05, -7.8], [0.8, -18, -45], 60),     // 剛飛出窗外：往下看公園、河和城市
  outFar: shot([1.2, 4.5, -12], [3, -6, -80], 60),          // 再往外飄一點：公園、天際線、遠山、天空
  outEnd: shot([2.4, 6, -15], [5, -8, -90], 60),            // 收尾：在窗外慢慢往遠處飄，字句浮在天空上
};
function setShot(s, speed = 2.4) {
  OFF.camShot = s; OFF.camSpeed = s ? speed : 3.2;
  OFF.camFov = s ? s.fov + (OFF.portrait ? 15 : 0) : undefined;
}

/* ---------- 道具：咖啡機、會開的窗、窗簾、時鐘秒針、熱氣 ---------- */
const P = {};
function buildProps() {
  if (P.built) return; P.built = true;
  // 茶水間的櫃檯與咖啡機（靠後牆，在飲水機右邊）
  const zWall = OBACK + 0.02;
  mesh(rbox(0.8, 0.9, 0.5, 0.03), mat('#efe9dd'), officeScene, -1.0, 0.45, zWall + 0.28);
  mesh(rbox(0.86, 0.05, 0.54, 0.02), mat('#c8a57c'), officeScene, -1.0, 0.92, zWall + 0.28);
  const body = mat('#2f3238', { roughness: 0.35, metalness: 0.3 });
  mesh(rbox(0.36, 0.42, 0.3, 0.04), body, officeScene, -1.0, 1.15, zWall + 0.22);
  mesh(rbox(0.36, 0.05, 0.22, 0.02), body, officeScene, -1.0, 1.31, zWall + 0.46);   // 上面的出水頭，往前伸出機身
  mesh(cyl(0.02, 0.016, 0.05, 10), mat('#8d9290', { metalness: 0.6 }), officeScene, -1.0, 1.26, zWall + 0.5);
  mesh(rbox(0.22, 0.02, 0.2, 0.01), mat('#8d9290', { metalness: 0.5 }), officeScene, -1.0, 0.955, zWall + 0.48);  // 滴水盤，往前伸出機身
  P.light = mesh(sphere(0.018, 10, 8), new THREE.MeshStandardMaterial({ color: '#552', emissive: '#ffb347', emissiveIntensity: 0 }), officeScene, -0.88, 1.24, zWall + 0.375);
  const sg = new THREE.CylinderGeometry(0.008, 0.008, 1, 8); sg.translate(0, -0.5, 0);   // 從上端往下長
  P.stream = mesh(sg, mat('#5a3420', { roughness: 0.3 }), officeScene, -1.0, 1.235, zWall + 0.5);
  P.stream.visible = false;
  // 架上的杯子
  for (const x of [-1.3, -1.2]) mesh(cyl(0.04, 0.034, 0.09, 12), mat('#f4f2ec'), officeScene, x, 0.99, zWall + 0.2);

  // 我的馬克杯（裡面有咖啡，會慢慢變滿）
  P.cup = glassCup(); P.cup.visible = false; officeScene.add(P.cup);

  // 中間那扇窗：兩片可以往內推開的窗扇（鉸鍊在兩側）
  const fr = mat('#f7f5ef'), pane = new THREE.MeshStandardMaterial({ color: '#dff0ff', transparent: true, opacity: 0.18, roughness: 0.1 });
  P.sash = [];
  for (const s of [-1, 1]) {
    const hinge = new THREE.Group(); hinge.position.set(s * 1.0, 2.05, OBACK + 0.08); officeScene.add(hinge);
    const g = new THREE.Group(); g.position.x = -s * 0.5; hinge.add(g);
    for (const [w, h, dx, dy] of [[1.0, 0.06, 0, 0.67], [1.0, 0.06, 0, -0.67], [0.06, 1.4, -0.47, 0], [0.06, 1.4, 0.47, 0]]) mesh(new THREE.BoxGeometry(w, h, 0.05), fr, g, dx, dy, 0);
    const gl = mesh(new THREE.PlaneGeometry(0.9, 1.3), pane, g, 0, 0, 0); gl.castShadow = false;
    P.sash.push({ hinge, s });
  }
  // 窗簾：上緣固定，下襬被風吹起
  const cloth = new THREE.MeshStandardMaterial({ color: '#f3ead8', roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  P.curtains = [];
  for (const s of [-1, 1]) {
    const top = new THREE.Group(); top.position.set(s * 1.3, 2.9, OBACK + 0.14); officeScene.add(top);
    const c = mesh(new THREE.PlaneGeometry(0.5, 1.75), cloth, top, 0, -0.87, 0); c.castShadow = false;
    P.curtains.push({ top, s });
  }
  mesh(cyl(0.02, 0.02, 3.0, 8), mat('#c8a57c'), officeScene, 0, 2.92, OBACK + 0.14).rotation.z = Math.PI / 2;

  // 牆上時鐘的秒針（時鐘在 office.js，這裡加一根會走的紅色秒針）
  P.second = new THREE.Group(); P.second.position.set(0, 3.3, OBACK + 0.035); officeScene.add(P.second);
  mesh(rbox(0.012, 0.24, 0.005, 0.002), mat('#c0392b'), P.second, 0, 0.09, 0);

  // 熱氣
  P.steam = [];
  for (let i = 0; i < 7; i++) {
    const s = mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }), officeScene);
    s.castShadow = false; s.visible = false; P.steam.push({ s, ph: i / 7 });
  }

  // 窗外的天空可以慢慢捲動（雲在飄）
  // 後牆的三片窗玻璃：有 emissiveMap、貼在後牆上（螢幕也有 emissiveMap，但不在後牆）
  P.glass = [];
  officeScene.traverse(o => { if (o.isMesh && o.material && o.material.emissiveMap && Math.abs(o.position.z - (OBACK + 0.02)) < 0.01) P.glass.push(o.material); });
  if (P.glass[0]) { const t = P.glass[0].map; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; }
  // 中間那扇窗打開後看到的風景：藍天、白雲、遠處的大樓和樹（比原本的窗景清楚、顏色飽和）
  officeScene.traverse(o => { if (o.isMesh && o.material && o.material.emissiveMap && Math.abs(o.position.z - (OBACK + 0.02)) < 0.01 && Math.abs(o.position.x) < 0.1) P.centerGlass = o; });
  P.outside = canvasTex(1024, 720, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.75); sky.addColorStop(0, '#3f93dd'); sky.addColorStop(1, '#a9d8f4');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.95)';
    for (const [x, y, r] of [[160, 150, 46], [215, 135, 60], [275, 155, 42], [640, 95, 38], [690, 80, 52], [745, 100, 36], [860, 230, 30], [900, 220, 40]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    // 遠處的大樓
    for (let i = 0; i < 14; i++) { const bw = 50 + (i * 37) % 40, bh = 120 + (i * 53) % 150, x = i * 76 - 10; g.fillStyle = ['#8fa9bd', '#9fb6c8', '#7f9bb0'][i % 3]; g.fillRect(x, h * 0.72 - bh, bw, bh + 10);
      g.fillStyle = 'rgba(255,255,255,.35)'; for (let y = h * 0.72 - bh + 12; y < h * 0.72; y += 22) for (let xx = x + 8; xx < x + bw - 8; xx += 16) g.fillRect(xx, y, 7, 10); }
    // 樹
    g.fillStyle = '#5e9f5b'; for (let x = 0; x < w; x += 46) { g.beginPath(); g.arc(x + 20, h * 0.78, 34 + (x % 3) * 6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#4f8a4d'; g.fillRect(0, h * 0.8, w, h * 0.2);
  });
  P.outside.wrapS = THREE.RepeatWrapping;
  officeScene.traverse(o => { if (o.isPointLight && o.color.getHexString() === 'dff0ff') P.winLight = o; });
}

// 玻璃杯：高 0.12、杯口半徑 0.05；杯底原點在 0。P.fill 是裡面的咖啡（scale.y 就是咖啡高度）
const CUP_H = 0.12, CUP_R = 0.05;
function glassCup() {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#eef6fb', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const wall = mesh(new THREE.CylinderGeometry(CUP_R, CUP_R * 0.86, CUP_H, 24, 1, true), glass, g, 0, CUP_H / 2, 0);
  wall.renderOrder = 2; wall.castShadow = false;
  const base = mesh(new THREE.CylinderGeometry(CUP_R * 0.86, CUP_R * 0.86, 0.012, 24), glass, g, 0, 0.006, 0);
  base.renderOrder = 2;
  // 杯口一圈，看得出是杯子
  const rim = mesh(new THREE.TorusGeometry(CUP_R, 0.003, 6, 32), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 }), g, 0, CUP_H, 0);
  rim.rotation.x = Math.PI / 2;
  const fg = new THREE.CylinderGeometry(CUP_R * 0.92, CUP_R * 0.8, 1, 24); fg.translate(0, 0.5, 0);
  P.fill = mesh(fg, new THREE.MeshStandardMaterial({ color: '#5a3420', roughness: 0.25 }), g, 0, 0.012, 0);
  P.fill.renderOrder = 1; P.fill.visible = false;
  return g;
}
const setFill = (h) => { P.fill.visible = h > 0.002; P.fill.scale.y = Math.max(h, 0.001); };   // h：咖啡高度（0 ~ 0.1）
const fillTop = () => P.cup.position.y + 0.012 + P.fill.scale.y;   // 咖啡液面的世界高度（杯子放在滴水盤上時）

/* ---------- 窗外：後牆外面的城市花園 ----------
   辦公室後牆在 z = OBACK（-6.5），外面往 -z 延伸；地面比辦公室低很多，像在高樓往下看。
   由近到遠：公園（步道、池塘噴泉、花圃、櫻花樹、長椅、路燈）→ 河與拱橋 → 馬路（車子）→ 大樓（屋頂花園、地標大樓）→ 遠山。
   樹、花、矮樹叢數量多，用 InstancedMesh 一次畫完，手機也跑得動。 */
const OUT = { clouds: [], birds: [], cars: [], people: [], jets: [] };
const G = -22;                                     // 地面高度
function buildOutside() {
  if (OUT.built) return; OUT.built = true;
  ocam.far = 520; ocam.updateProjectionMatrix();   // 辦公室鏡頭原本只看到 80 公尺，看不到天空和遠山
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); officeScene.add(o); return o; };
  const flat = (g, m, x, y, z) => { const o = add(g, m, x, y, z); o.rotation.x = -Math.PI / 2; return o; };

  // 重複的小東西（樹、花、樹叢、窗台）先記下位置，最後用 InstancedMesh 一次畫
  const INST = new Map(), dummy = new THREE.Object3D();
  function inst(key, geo, matl, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, color = null) {
    if (!INST.has(key)) INST.set(key, { geo, matl, list: [] });
    INST.get(key).list.push({ x, y, z, sx, sy, sz, ry, color });
  }
  function flushInst() {
    for (const { geo, matl, list } of INST.values()) {
      const im = new THREE.InstancedMesh(geo, matl, list.length);
      list.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z); dummy.scale.set(p.sx, p.sy, p.sz); dummy.rotation.set(0, p.ry, 0); dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        if (p.color) im.setColorAt(i, new THREE.Color(p.color));
      });
      officeScene.add(im);
    }
  }

  // 天空：包住整個場景的大球，上深藍、地平線淡藍（顏色沿用原本的）
  const skyTex = canvasTex(64, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2a6fc9'); gr.addColorStop(0.42, '#62aee9'); gr.addColorStop(0.5, '#cfeafa'); gr.addColorStop(0.56, '#e9f5ee'); gr.addColorStop(1, '#cfe6d6');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, toneMapped: false, depthWrite: false }));
  sky.position.set(0, 0, -80); sky.renderOrder = -10; officeScene.add(sky);
  // 太陽與光暈
  add(new THREE.SphereGeometry(7, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6d8', toneMapped: false }), 90, 75, -300);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,248,220,.9)'); gr.addColorStop(0.3, 'rgba(255,236,180,.35)'); gr.addColorStop(1, 'rgba(255,236,180,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }), transparent: true, depthWrite: false, toneMapped: false }));
  halo.position.set(90, 75, -300); halo.scale.set(80, 80, 1); officeScene.add(halo);

  // 地面與遠山（越遠越淡）
  flat(new THREE.PlaneGeometry(700, 520), std('#7cc168'), 0, G, -200);
  for (const [x, z, sx, sy, c] of [[-150, -330, 120, 46, '#9cc6b6'], [0, -350, 150, 60, '#a8cfc4'], [150, -330, 120, 44, '#9cc6b6'], [-60, -300, 80, 28, '#8dbca6'], [80, -300, 80, 26, '#8dbca6']]) {
    add(new THREE.SphereGeometry(1, 32, 16), std(c), x, G, z).scale.set(sx, sy, 40);
  }

  /* --- 公園：z -26 ~ -58 --- */
  const PARK = { z0: -30, z1: -66 };
  flat(new THREE.PlaneGeometry(260, PARK.z0 - PARK.z1), std('#86c96f'), 0, G + 0.02, (PARK.z0 + PARK.z1) / 2);
  for (let i = 0; i < 26; i++) {   // 草地深淺不一的區塊
    const d = flat(new THREE.CircleGeometry(rnd(4, 9), 24), std(pick(['#93d27a', '#79bd63', '#9bd884'])), rnd(-90, 90), G + 0.03, rnd(PARK.z1 + 4, PARK.z0 - 4));
    d.scale.y = rnd(0.5, 0.9);
  }
  // 彎曲的步道（平的帶子），回傳曲線讓小人可以沿著走
  function ribbon(pts, w, color, y = G + 0.06) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, y, z)));
    const N = 120, pos = [], idx = [], p = V(0, 0, 0), t = V(0, 0, 0);
    for (let i = 0; i <= N; i++) {
      curve.getPointAt(i / N, p); curve.getTangentAt(i / N, t);
      const nx = -t.z, nz = t.x, l = Math.hypot(nx, nz) || 1;
      pos.push(p.x + nx / l * w / 2, y, p.z + nz / l * w / 2, p.x - nx / l * w / 2, y, p.z - nz / l * w / 2);
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, std(color, { side: THREE.DoubleSide }), 0, 0, 0);
    return curve;
  }
  const paths = [
    ribbon([[-130, -50], [-80, -42], [-44, -56], [-10, -58], [22, -48], [60, -42], [100, -52], [130, -46]], 3.2, '#efe2c4'),
    ribbon([[-70, -32], [-50, -44], [-28, -60], [-6, -63], [4, -67]], 2.6, '#efe2c4'),   // 通到拱橋
    ribbon([[40, -32], [48, -48], [38, -60], [22, -66]], 2.4, '#efe2c4'),
  ];
  // 池塘與噴泉
  const POND = { x: -24, z: -48, r: 7 };
  flat(new THREE.CircleGeometry(POND.r + 0.8, 40), std('#d9d2c2'), POND.x, G + 0.07, POND.z);
  flat(new THREE.CircleGeometry(POND.r, 40), std('#5fb8ec', { roughness: 0.15, metalness: 0.2 }), POND.x, G + 0.1, POND.z);
  add(cyl(1.4, 1.8, 0.8, 24), std('#e8e2d4'), POND.x, G + 0.4, POND.z);
  add(cyl(0.25, 0.35, 2.2, 12), std('#e8e2d4'), POND.x, G + 1.6, POND.z);
  add(cyl(0.9, 0.5, 0.3, 20), std('#e8e2d4'), POND.x, G + 2.7, POND.z);
  const water = new THREE.MeshStandardMaterial({ color: '#e6f6ff', transparent: true, opacity: 0.75, emissive: '#cfefff', emissiveIntensity: 0.4 });
  for (let i = 0; i < 14; i++) OUT.jets.push({ m: add(new THREE.SphereGeometry(0.16, 8, 6), water, POND.x, G + 3, POND.z), a: i / 14 * Math.PI * 2, ph: i / 14 });
  for (let i = 0; i < 6; i++) flat(new THREE.CircleGeometry(0.7, 12), std('#5aa55a'), POND.x + Math.cos(i * 1.7) * 4.5, G + 0.12, POND.z + Math.sin(i * 1.7) * 3.8);   // 睡蓮葉

  // 樹：圓樹、松樹、櫻花樹（大小不一）
  const trunkGeo = cyl(0.22, 0.3, 1, 6), crownGeo = new THREE.IcosahedronGeometry(1, 1), coneGeo = new THREE.ConeGeometry(1, 1, 8);
  const trunkMat = std('#8a6a4a'), leafMat = std('#ffffff', { flatShading: true }), pineMat = std('#ffffff', { flatShading: true });
  const LEAF = ['#4f9a4a', '#62ad55', '#77bf62', '#5aa34f'], BLOSSOM = ['#f7b6c8', '#f9c6d4', '#f4a6bd'];
  function tree(x, z, s = 1, kind = 'round', y = G) {
    if (kind === 'pine') {
      inst('trunk', trunkGeo, trunkMat, x, y + 0.6 * s, z, s, 1.2 * s, s);
      inst('pine', coneGeo, pineMat, x, y + 3 * s, z, 1.5 * s, 4.2 * s, 1.5 * s, rnd(0, 6), pick(['#3f8a4a', '#4c9455', '#3a7f45']));
      return;
    }
    inst('trunk', trunkGeo, trunkMat, x, y + 0.9 * s, z, s, 1.8 * s, s);
    const col = kind === 'cherry' ? BLOSSOM : LEAF;
    for (let j = 0; j < 3; j++) inst('crown', crownGeo, leafMat, x + rnd(-0.6, 0.6) * s, y + (2.5 + j * 0.55) * s, z + rnd(-0.6, 0.6) * s, rnd(1.2, 1.6) * s, rnd(1.0, 1.3) * s, rnd(1.2, 1.6) * s, rnd(0, 6), pick(col));
  }
  const nearPath = (x, z, d) => paths.some(c => { for (let k = 0; k <= 40; k++) { const p = c.getPointAt(k / 40); if (Math.hypot(p.x - x, p.z - z) < d) return true; } return false; });
  for (let i = 0; i < 150; i++) {
    const x = rnd(-120, 120), z = rnd(PARK.z1 + 2, PARK.z0 - 1);
    if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 3 || nearPath(x, z, 3.2)) continue;
    tree(x, z, rnd(0.9, 1.5), Math.random() < 0.2 ? 'cherry' : Math.random() < 0.25 ? 'pine' : 'round');
  }
  // 池塘邊一圈櫻花
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3; tree(POND.x + Math.cos(a) * (POND.r + 4), POND.z + Math.sin(a) * (POND.r + 3), rnd(1.1, 1.4), 'cherry'); }

  // 花圃：沿著步道兩側一叢一叢，加上池塘邊
  const flowerGeo = new THREE.IcosahedronGeometry(0.32, 0), flowerMat = std('#ffffff', { roughness: 0.6 });
  const FLOWER = ['#f59ab8', '#ffd34d', '#b39ddb', '#ffffff', '#ff8a80', '#ffb74d'];
  const bushGeo = new THREE.IcosahedronGeometry(1, 1);
  function bed(cx, cz, w, d, ry = 0) {
    const col = pick(FLOWER), col2 = pick(FLOWER);
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let u = -w / 2; u <= w / 2; u += 0.55) for (let v = -d / 2; v <= d / 2; v += 0.55) {
      const x = cx + u * c - v * s, z = cz + u * s + v * c;
      inst('flower', flowerGeo, flowerMat, x + rnd(-0.12, 0.12), G + 0.3 + rnd(0, 0.12), z + rnd(-0.12, 0.12), 1, 1, 1, rnd(0, 6), Math.random() < 0.7 ? col : col2);
      inst('flowerLeaf', flowerGeo, flowerMat, x, G + 0.12, z, 1.3, 0.5, 1.3, 0, '#5aa34f');
    }
  }
  const tg = V(0, 0, 0);
  for (const c of paths) for (let k = 0.04; k < 0.97; k += 0.07) {
    const p = c.getPointAt(k), t = c.getTangentAt(k, tg), side = (Math.floor(k * 100) % 2) ? 1 : -1;
    const ry = Math.atan2(t.z, t.x);
    bed(p.x - t.z * side * 3.4, p.z + t.x * side * 3.4, 4.5, 1.4, ry);
    if (Math.random() < 0.6) inst('bush', bushGeo, leafMat, p.x + t.z * side * 3.2, G + 0.5, p.z - t.x * side * 3.2, rnd(0.9, 1.4), 0.75, rnd(0.9, 1.4), 0, pick(['#4f9a4a', '#5aa34f']));
  }
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; bed(POND.x + Math.cos(a) * (POND.r + 1.7), POND.z + Math.sin(a) * (POND.r + 1.5), 1.6, 0.8, a + Math.PI / 2); }

  // 長椅、路燈（沿著主步道）
  const wood = std('#b07a4a'), iron = std('#4a5560'), lampMat = new THREE.MeshStandardMaterial({ color: '#fff2c4', emissive: '#ffe08a', emissiveIntensity: 0.6 });
  OUT.benches = [];
  for (let k = 0.08; k < 0.95; k += 0.12) {
    const p = paths[0].getPointAt(k), t = paths[0].getTangentAt(k, tg), ry = -Math.atan2(t.z, t.x);
    const b = new THREE.Group(); b.position.set(p.x + t.z * 2.4, G, p.z - t.x * 2.4); b.rotation.y = ry; officeScene.add(b);
    mesh(new THREE.BoxGeometry(2, 0.12, 0.6), wood, b, 0, 0.55, 0).castShadow = false;
    mesh(new THREE.BoxGeometry(2, 0.5, 0.1), wood, b, 0, 0.85, -0.28).castShadow = false;
    for (const sx of [-0.85, 0.85]) mesh(new THREE.BoxGeometry(0.08, 0.55, 0.5), iron, b, sx, 0.27, 0).castShadow = false;
    OUT.benches.push(b);
    const lx = p.x - t.z * 2.4, lz = p.z + t.x * 2.4;
    add(cyl(0.07, 0.09, 3.4, 8), iron, lx, G + 1.7, lz);
    add(new THREE.SphereGeometry(0.28, 12, 8), lampMat, lx, G + 3.5, lz);
  }

  /* --- 河與拱橋：z -70 --- */
  const RIVER_Z = -70;
  flat(new THREE.PlaneGeometry(700, 2), std('#c9c2b0'), 0, G + 0.04, RIVER_Z + 4.6);
  flat(new THREE.PlaneGeometry(700, 8), std('#4aa8e8', { roughness: 0.15, metalness: 0.2 }), 0, G + 0.05, RIVER_Z);
  flat(new THREE.PlaneGeometry(700, 2), std('#c9c2b0'), 0, G + 0.04, RIVER_Z - 4.6);
  const bridge = new THREE.Group(); bridge.position.set(4, G, RIVER_Z); officeScene.add(bridge);
  // 拱橋：兩側各一道壓扁的半圓拱，上面鋪橋面
  for (const sx of [-1.6, 1.6]) { const a = mesh(new THREE.TorusGeometry(5.6, 0.35, 8, 24, Math.PI), std('#e8dcc8'), bridge, sx, 0, 0); a.rotation.y = Math.PI / 2; a.scale.y = 0.38; a.castShadow = false; }
  const deck = mesh(new THREE.BoxGeometry(3.6, 0.3, 11.6), std('#d8c8ae'), bridge, 0, 2.25, 0); deck.castShadow = false;
  for (const sx of [-1.7, 1.7]) mesh(new THREE.BoxGeometry(0.15, 0.6, 11.6), std('#b07a4a'), bridge, sx, 2.7, 0).castShadow = false;
  // 小船
  for (const [x, c] of [[-40, '#ff8a65'], [55, '#ffffff']]) { const b = add(new THREE.BoxGeometry(3, 0.6, 1.2), std(c), x, G + 0.3, RIVER_Z + rnd(-1.5, 1.5)); OUT.boat = OUT.boat || []; OUT.boat.push({ m: b, x0: x, sp: rnd(0.6, 1.1) }); }

  /* --- 馬路：z -79（兩線道）--- */
  const ROAD_Z = -79;
  flat(new THREE.PlaneGeometry(700, 2.2), std('#e9e4da'), 0, G + 0.05, ROAD_Z + 4.6);
  flat(new THREE.PlaneGeometry(700, 7), std('#8d969e'), 0, G + 0.06, ROAD_Z);
  flat(new THREE.PlaneGeometry(700, 2.2), std('#e9e4da'), 0, G + 0.05, ROAD_Z - 4.6);
  for (let x = -340; x < 340; x += 6) inst('dash', new THREE.BoxGeometry(2.4, 0.04, 0.22), std('#ffffff'), x, G + 0.08, ROAD_Z);
  for (let x = -200; x < 200; x += 11) tree(x + rnd(-1, 1), ROAD_Z + 4.8, rnd(0.8, 1.0));   // 行道樹
  const CAR = ['#ff6b6b', '#4dabf7', '#ffd43b', '#ffffff', '#69db7c', '#f783ac', '#adb5bd'];
  for (let i = 0; i < 12; i++) {
    const dir = i % 2 ? 1 : -1, c = new THREE.Group(); officeScene.add(c);
    const bus = i === 3;
    mesh(new THREE.BoxGeometry(bus ? 8 : 3.6, bus ? 2.2 : 1.0, 1.8), std(bus ? '#ffb74d' : CAR[i % CAR.length], { roughness: 0.4 }), c, 0, bus ? 1.3 : 0.75, 0).castShadow = false;
    if (!bus) mesh(new THREE.BoxGeometry(2.0, 0.8, 1.6), std('#cfe8f7', { roughness: 0.2 }), c, -0.2, 1.6, 0).castShadow = false;
    else mesh(new THREE.BoxGeometry(7.6, 0.6, 1.85), std('#cfe8f7', { roughness: 0.2 }), c, 0, 1.7, 0).castShadow = false;
    for (const wx of [-1.1, 1.1]) for (const wz of [-0.9, 0.9]) { const w = mesh(cyl(0.38, 0.38, 0.3, 12), std('#2b2f33'), c, wx * (bus ? 2.6 : 1), 0.38, wz); w.rotation.x = Math.PI / 2; w.castShadow = false; }
    c.rotation.y = dir > 0 ? 0 : Math.PI;
    OUT.cars.push({ g: c, dir, x: rnd(-160, 160), z: ROAD_Z + (dir > 0 ? 1.7 : -1.7), sp: rnd(7, 11) * (bus ? 0.7 : 1) });
  }

  /* --- 大樓：z -90 ~ -210，越遠越高（但大多比視線低，留出天空）--- */
  const winTex = canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(70,120,170,.55)';
    for (let y = 8; y < h - 6; y += 16) for (let x = 6; x < w - 6; x += 14) g.fillRect(x, y, 8, 10);
  });
  const glassTex = canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.0)';
    g.strokeStyle = 'rgba(60,100,140,.35)'; g.lineWidth = 2;
    for (let y = 0; y <= h; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  });
  for (const t of [winTex, glassTex]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const pal = ['#f3d9b8', '#d6e6f5', '#b8d4ee', '#f7e8d6', '#a8c8e6', '#e8c9a8', '#cfe3d4'];
  const hazeCol = new THREE.Color('#d4e8f4');
  const roofGreen = std('#7cc168'), tankMat = std('#c9ced3'), acMat = std('#aab3bb');
  function texFor(base, w, h) { const t = base.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, Math.round(w / 2.5)), Math.max(1, Math.round(h / 3))); return t; }
  function building(x, z, w, d, h, kind, garden) {
    const haze = Math.min(1, (-z - 90) / 130);
    const col = new THREE.Color(pick(pal)).lerp(hazeCol, haze * 0.5);
    let top = h, tw = w, td = d;
    if (kind === 'glass') {
      const m = new THREE.MeshStandardMaterial({ color: new THREE.Color('#c4def3').lerp(hazeCol, haze * 0.5), map: texFor(glassTex, w, h), roughness: 0.2, metalness: 0.15 });
      add(new THREE.BoxGeometry(w, h, d), m, x, G + h / 2, z);
    } else if (kind === 'round') {
      add(new THREE.CylinderGeometry(w / 2, w / 2, h, 24), new THREE.MeshStandardMaterial({ color: col, map: texFor(winTex, w * 3, h), roughness: 0.7 }), x, G + h / 2, z);
      td = tw = w * 0.7;
    } else if (kind === 'step') {
      let y = 0, cw = w, cd = d;
      for (const f of [0.5, 0.3, 0.2]) {
        const hh = h * f;
        add(new THREE.BoxGeometry(cw, hh, cd), new THREE.MeshStandardMaterial({ color: col, map: texFor(winTex, cw, hh), roughness: 0.7 }), x, G + y + hh / 2, z);
        if (garden && f !== 0.2) { add(new THREE.BoxGeometry(cw - 0.4, 0.3, cd - 0.4), roofGreen, x, G + y + hh + 0.15, z); tree(x + cw * 0.35, z + cd * 0.35, 0.55, 'round', G + y + hh); }
        y += hh; cw *= 0.75; cd *= 0.75;
      }
      tw = cw / 0.75; td = cd / 0.75;
    } else {
      add(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col, map: texFor(winTex, w, h), roughness: 0.7 }), x, G + h / 2, z);
    }
    // 屋頂：屋頂花園或水塔、冷氣
    if (garden) {
      add(new THREE.BoxGeometry(tw * 0.9, 0.35, td * 0.9), roofGreen, x, G + top + 0.17, z);
      for (let j = 0; j < 3; j++) tree(x + rnd(-tw, tw) * 0.3, z + rnd(-td, td) * 0.3, rnd(0.45, 0.7), Math.random() < 0.3 ? 'cherry' : 'round', G + top + 0.3);
      inst('bush', bushGeo, leafMat, x, G + top + 0.6, z + td * 0.38, tw * 0.35, 0.4, 0.4, 0, '#5aa34f');
    } else if (kind !== 'round') {
      if (Math.random() < 0.6) add(cyl(0.9, 0.9, 1.6, 12), tankMat, x + tw * 0.2, G + top + 0.8, z - td * 0.15);
      inst('ac', new THREE.BoxGeometry(1, 0.6, 1), acMat, x - tw * 0.2, G + top + 0.3, z + td * 0.2, 1, 1, 1);
    }
  }
  // 市區地面（淺灰米色）與街樹，讓大樓之間不是一片空草地
  flat(new THREE.PlaneGeometry(700, 150), std('#dcdccf'), 0, G + 0.03, -84 - 75);
  for (let x = -200; x < 200; x += 9) tree(x + rnd(-1, 1), -86, rnd(0.7, 0.9));
  for (let i = 0; i < 160; i++) tree(rnd(-180, 180), rnd(-90, -200), rnd(0.7, 1.1), Math.random() < 0.15 ? 'cherry' : 'round');
  // 靠近馬路的一排矮樓（商店、住宅）
  for (let x = -190; x < 190; x += rnd(11, 16)) building(x, rnd(-93, -100), rnd(7, 10), rnd(6, 9), rnd(5, 10), Math.random() < 0.2 ? 'step' : 'box', Math.random() < 0.4);
  // 地標大樓（遠方中間，構成天際線）
  building(-14, -180, 12, 12, 58, 'glass', false);
  building(14, -195, 10, 10, 70, 'step', false);
  building(40, -175, 11, 11, 50, 'round', false);
  building(-44, -188, 13, 11, 46, 'glass', true);
  for (let i = 0; i < 130; i++) {
    const x = rnd(-180, 180), z = rnd(-92, -215);
    if (Math.abs(x - 10) < 34 && z < -165) continue;   // 留給地標大樓
    const far = (-z - 90) / 125;
    const w = rnd(6, 11), d = rnd(6, 11), h = rnd(6, 14) + far * rnd(6, 24);
    const r = Math.random();
    const kind = r < 0.18 ? 'glass' : r < 0.33 ? 'step' : r < 0.43 ? 'round' : 'box';
    building(x, z, w, d, h, kind, Math.random() < 0.33);
  }

  /* --- 公園裡的小人：沿步道散步，有些坐在長椅上 --- */
  const SKIN = ['#f6d6be', '#e8b896', '#f3cfb0'], SHIRT = ['#ff8a80', '#4dabf7', '#ffd43b', '#9775fa', '#69db7c', '#ffffff', '#f783ac'], HAIR = ['#3a2a24', '#5a3a2a', '#1f1a18', '#8a5a3a'];
  function person() {
    const g = new THREE.Group(); officeScene.add(g);
    const body = mesh(new THREE.CapsuleGeometry(0.32, 0.55, 4, 10), std(pick(SHIRT)), g, 0, 0.85, 0); body.castShadow = false;
    const head = mesh(new THREE.SphereGeometry(0.34, 14, 10), std(pick(SKIN)), g, 0, 1.62, 0); head.castShadow = false;
    const hair = mesh(new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), std(pick(HAIR)), g, 0, 1.66, -0.02); hair.castShadow = false;
    const legs = [];
    for (const sx of [-0.13, 0.13]) { const l = mesh(new THREE.CapsuleGeometry(0.1, 0.35, 3, 6), std('#4a5568'), g, sx, 0.3, 0); l.castShadow = false; legs.push(l); }
    g.scale.setScalar(1.15);
    return { g, legs };
  }
  for (let i = 0; i < 18; i++) {
    const p = person(), curve = paths[i % paths.length];
    OUT.people.push({ ...p, curve, u: Math.random(), sp: rnd(0.9, 1.4) / curve.getLength() * (Math.random() < 0.5 ? 1 : -1), off: rnd(-0.8, 0.8), ph: rnd(0, 6) });
  }
  for (const b of OUT.benches.filter((_, i) => i % 2 === 0)) {   // 坐在長椅上的人
    const p = person(); p.g.position.copy(b.position); p.g.rotation.y = b.rotation.y; p.g.position.y = G + 0.15;
    p.g.translateZ(0.05); for (const l of p.legs) { l.rotation.x = -Math.PI / 2; l.position.set(l.position.x, 0.55, 0.25); }
  }

  flushInst();

  // 雲：一團一團的白球，慢慢往右飄
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 1 });
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(); g.position.set(rnd(-160, 160), rnd(24, 60), rnd(-120, -240)); officeScene.add(g);
    for (let j = 0; j < 6; j++) { const c = add(new THREE.SphereGeometry(rnd(4, 8), 16, 12), cloudMat, 0, 0, 0); g.add(c); c.position.set(j * 5 - 12, rnd(-1.4, 2.4), rnd(-2.5, 2.5)); c.scale.y = 0.7; }
    OUT.clouds.push({ g, speed: rnd(0.6, 1.4) });
  }
  // 鳥：小小的 V 字，拍著翅膀飛過
  const birdMat = new THREE.MeshBasicMaterial({ color: '#3a4150' });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(); officeScene.add(g);
    const L = new THREE.Group(), R = new THREE.Group(); g.add(L, R);
    L.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.14), birdMat)); L.children[0].position.x = -0.3;
    R.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.14), birdMat)); R.children[0].position.x = 0.3;
    OUT.birds.push({ g, L, R, x0: -36 - i * 3, y: 5 + i * 0.9 + Math.random(), z: -20 - i * 1.6, ph: i * 0.7 });
  }
}
const _pp = V(0, 0, 0), _pt = V(0, 0, 0);
function outsideTick(t, dt) {
  if (!OUT.built) return;
  for (const c of OUT.clouds) { c.g.position.x += c.speed * dt; if (c.g.position.x > 180) c.g.position.x = -180; }
  for (const b of OUT.birds) {
    b.g.position.set(b.x0 + ((t * 3.2) % 80), b.y + Math.sin(t * 1.3 + b.ph) * 0.6, b.z);
    const f = Math.sin(t * 9 + b.ph) * 0.6; b.L.rotation.z = f; b.R.rotation.z = -f;
  }
  for (const c of OUT.cars) {
    c.x += c.dir * c.sp * dt; if (c.x > 200) c.x = -200; if (c.x < -200) c.x = 200;
    c.g.position.set(c.x, G + 0.05, c.z);
  }
  for (const b of OUT.boat || []) b.m.position.x = b.x0 + Math.sin(t * 0.05 * b.sp) * 30;
  for (const p of OUT.people) {
    p.u = (p.u + p.sp * dt + 1) % 1;
    p.curve.getPointAt(p.u, _pp); p.curve.getTangentAt(p.u, _pt);
    const s = Math.sign(p.sp);
    p.g.position.set(_pp.x - _pt.z * p.off, G + Math.abs(Math.sin(t * 7 + p.ph)) * 0.06, _pp.z + _pt.x * p.off);
    p.g.rotation.y = Math.atan2(_pt.x * s, _pt.z * s);
    const sw = Math.sin(t * 7 + p.ph) * 0.5; p.legs[0].rotation.x = sw; p.legs[1].rotation.x = -sw;
  }
  for (const j of OUT.jets) {   // 噴泉：水珠往上噴再落回池子
    const u = (t * 0.6 + j.ph) % 1, r = 0.3 + u * 2.6;
    j.m.position.set(-24 + Math.cos(j.a) * r, G + 3 + Math.sin(u * Math.PI) * 1.6 - u * 2.4, -48 + Math.sin(j.a) * r);
  }
}

/* ---------- 音效（Web Audio 合成） ---------- */
const now = () => (ensureAudio(), audio.ctx.currentTime);
const SFX = {
  cup() { const t = now(); tone('triangle', 900, 600, t, 0.22, 0.08); },
  coffee(dur) {
    const t = now();
    for (let i = 0; i < dur / 0.35; i++) noise(t + i * 0.35, 0.06, 0.55, 'lowpass', 260, 1);
    for (let i = 0; i < 10; i++) tone('sine', 1500 + Math.random() * 400, 900, t + 0.6 + i * 0.25 + Math.random() * 0.1, 0.05, 0.07);
  },
  sip() { const t = now(); noise(t, 0.1, 0.9, 'bandpass', 700, 0.7); },
  windowOpen() { const t = now(); noise(t, 0.18, 0.6, 'bandpass', 520, 1.5); tone('sine', 300, 200, t, 0.05, 0.4); },
  wind(dur, peak = 0.05) { const t = now(); for (let i = 0; i < dur / 0.3; i++) noise(t + i * 0.3, peak * (0.7 + Math.random() * 0.6), 0.7, 'lowpass', 500 + Math.random() * 200, 0.7); },
  birds() { const t = now(); for (let i = 0; i < 4; i++) { const s = t + 0.4 + i * 0.7 + Math.random() * 0.3; tone('sine', 3000, 4300, s, 0.04, 0.09); tone('sine', 3400, 4800, s + 0.13, 0.035, 0.08); } },
};

/* ---------- 字句：浮在畫面上，淡入淡出 ---------- */
const caption = $('endCaption'); let captionTimer = 0;
function line(text, sec = 5) {
  clearTimeout(captionTimer);
  caption.textContent = text; caption.classList.add('show');
  captionTimer = setTimeout(() => caption.classList.remove('show'), sec * 1000);
}

/* ---------- 按鈕 ---------- */
const actBtn = $('endAct'), actLabel = $('endActLabel'), skipBtn = $('endSkip');
function askButton(label) { actLabel.textContent = label; actBtn.classList.add('show'); END.waiting = true; }
function press() {
  if (!END.waiting) return;
  END.waiting = false; actBtn.classList.remove('show');
  END.pressedAt = show.clock;
}
actBtn.addEventListener('click', press);
addEventListener('keydown', e => {
  if (END.phase && e.code === 'Space' && END.waiting) { e.preventDefault(); press(); }
});

/* ---------- 流程：一步一步 ---------- */
// kind：walk（自動走過去）、act（按按鈕後做動作）、wait（等幾秒）
const STEPS = [
  // 茶水間
  { kind: 'walk', to: COFFEE, shots: [[0, SHOTS.wideAisle], [2.4, null]], near: [2.4, SHOTS.coffeeMed] },
  { kind: 'act', label: '拿杯子', shot: SHOTS.cupClose, dur: 1.6, run: grabCup },
  { kind: 'act', label: '按下咖啡機', shot: SHOTS.pourClose, dur: 3.6, run: brew, start: () => SFX.coffee(3.4) },
  { kind: 'act', label: '喝一口', shot: SHOTS.sipSide, dur: 3.0, run: sip, start: () => { setTimeout(SFX.sip, 1100); } ,
    end: () => line('一天中給自己一段安靜的時光，\n先照顧自己，再照顧工作。', 6) },
  { kind: 'wait', dur: 4.0 },
  // 窗邊
  { kind: 'walk', to: WIN, shots: [[0, null]], near: [1.3, SHOTS.winBack] },
  { kind: 'act', label: '打開窗戶', shot: SHOTS.winSide, dur: 2.2, run: openWindow, start: () => { SFX.windowOpen(); SFX.wind(3); } },
  { kind: 'act', label: '深呼吸', shot: SHOTS.face, dur: 3.4, run: breathe, start: () => { SFX.wind(3.4, 0.04); SFX.birds(); } },
  { kind: 'act', label: '看看外面', shot: SHOTS.over1, dur: 8.0, run: lookOut, start: () => { SFX.wind(8, 0.07); SFX.birds(); setTimeout(SFX.birds, 4000); } },
  // 看完窗外就進到收尾（startRest），不再走回座位
];

function nextStep(t) {
  END.i += 1; END.t0 = t; END.pressedAt = null; END.nearDone = false;
  const s = END.step = STEPS[END.i];
  if (!s) { startRest(t); return; }
  if (s.kind === 'walk') {
    OFF.frozen = false;
    if (OFF.state === 'seated') standUp(true);
    goTo(s.to.x, s.to.z);
    setShot(s.shots[0][1], s.shots[0][2]);   // 第三個數字是鏡頭速度，很大就是直接切過去
  } else if (s.kind === 'act') {
    OFF.frozen = true;
    setShot(s.shot);
    askButton(s.label);
  }
}

function stepTick(t) {
  const s = END.step, since = t - END.t0;
  if (!s) return;
  if (s.kind === 'walk') {
    for (const [at, sh] of s.shots) if (at > 0 && since >= at && since - at < 0.05) setShot(sh);
    const pos = OFF.me.root.position, d = Math.hypot(pos.x - s.to.x, pos.z - s.to.z);
    if (s.near && !END.nearDone && d < s.near[0]) { END.nearDone = true; setShot(s.near[1]); }
    if (!OFF.path.length && d < 0.25) {
      pos.x = s.to.x; pos.z = s.to.z;
      // 轉向要面對的方向，轉好再往下
      let diff = s.to.face - OFF.me.root.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      OFF.me.root.rotation.y += diff * 0.15;
      OFF.frozen = true; standStill();
      if (Math.abs(diff) < 0.05) nextStep(t);
    }
  } else if (s.kind === 'act') {
    if (END.pressedAt == null) { standStill(); return; }
    const k = Math.min((t - END.pressedAt) / s.dur, 1);
    if (!s.started) { s.started = true; s.start && s.start(); }
    s.run(k, t - END.pressedAt, t);
    if (k >= 1) { s.end && s.end(); nextStep(t); }
  } else if (s.kind === 'wait') {
    standStill();
    if (since >= s.dur) nextStep(t);
  }
}

// 站著不動時的姿勢（拿著咖啡就把杯子拿在胸前）
function standStill() {
  const me = OFF.me; if (OFF.state !== 'walk') return;
  me.root.position.y = 0;
  for (const l of me.legs) l.rotation.x = 0;
  holdPose();
}
function holdPose() {
  const me = OFF.me;
  if (END.holding) { me.arms[0].rotation.set(-1.35, 0, 0.35); P.cup.position.set(0, -0.37, 0.07); keepUpright(0); }   // 右手拿著咖啡，杯口朝上
}
// 喝的時候把杯子移到嘴巴前面：角色的頭很大、手很短，光靠舉手會把杯子塞進頭裡
const _mouth = new THREE.Vector3(), _hand = new THREE.Vector3();
function cupToMouth(u, tilt) {
  const me = OFF.me, arm = P.cup.parent; if (!arm || arm === officeScene) return;
  me.root.updateMatrixWorld(true);
  me.root.localToWorld(_mouth.set(0.05, 1.03, 0.55));   // 角色前方（+z 是臉朝的方向）、下巴高度
  arm.localToWorld(_hand.set(0, -0.37, 0.07));
  _hand.lerp(_mouth, u);
  P.cup.position.copy(arm.worldToLocal(_hand));
  keepUpright(tilt);
}
// 杯子黏在手上會跟著手臂轉；每一格把它轉回來，讓杯口朝上。tilt：喝的時候往嘴巴方向傾斜（弧度）
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qt = new THREE.Quaternion(), _xAxis = new THREE.Vector3(1, 0, 0);
function keepUpright(tilt) {
  const arm = P.cup.parent; if (!arm || arm === officeScene) return;
  OFF.me.root.updateMatrixWorld(true);
  arm.getWorldQuaternion(_qa); OFF.me.root.getWorldQuaternion(_qb);
  _qt.setFromAxisAngle(_xAxis, -tilt);
  P.cup.quaternion.copy(_qa.invert()).multiply(_qb).multiply(_qt);
}

/* ---------- 每個動作 ---------- */
function grabCup(k) {
  const me = OFF.me;
  const reach = k < 0.5 ? ease(k * 2) : 1 - ease((k - 0.5) * 2);
  me.arms[0].rotation.set(lerp(0, -1.5, reach), 0, lerp(0.12, -0.25, reach));   // 右手伸去拿杯子
  if (k > 0.45 && !P.cup.visible) {
    P.cup.position.copy(CUP_TRAY); P.cup.visible = true; setFill(0); SFX.cup();
  }
}
function brew(k, sec, t) {
  P.light.material.emissiveIntensity = k < 1 ? 2.2 : 0;
  setFill(lerp(0, 0.095, Math.min(1, Math.max(0, (k - 0.12) / 0.74))));
  P.stream.visible = k > 0.08 && k < 0.88;
  P.stream.scale.set(1 + Math.sin(t * 30) * 0.15, 1.235 - fillTop(), 1 + Math.sin(t * 30) * 0.15);   // 接到液面
  steamAt(P.cup, t, k > 0.3 ? 1 : 0);
}
function sip(k, sec, t) {
  const me = OFF.me;
  if (!END.holding) {
    // 從咖啡機下面拿起來
    holdInHand(me, 0, P.cup); P.cup.position.set(0, -0.37, 0.07); END.holding = true;   // 右手
    P.light.material.emissiveIntensity = 0;
  }
  const up = k < 0.75 ? ease(Math.min(k / 0.4, 1)) : 1 - ease((k - 0.75) / 0.25) * 0.6;
  me.arms[0].rotation.set(lerp(-1.35, -1.85, up), 0, lerp(0.35, 0.2, up));
  cupToMouth(up, up * 0.75);   // 杯子移到嘴巴前面、往嘴巴傾斜
  me.head.rotation.set(lerp(0, -0.2, up), 0, 0);
  // 喝完肩膀放鬆一下
  me.torso.rotation.set(k > 0.7 ? -0.05 * Math.sin((k - 0.7) / 0.3 * Math.PI) : 0, 0, 0);
  steamAt(P.cup, t, 1);
}
function openWindow(k) {
  const me = OFF.me, push = k < 0.5 ? ease(k * 2) : 1 - ease((k - 0.5) * 2) * 0.7;
  me.arms[1].rotation.set(lerp(0, -1.55, push), 0, -0.12);   // 左手推開窗
  holdPose();
  const open = ease(Math.min(Math.max((k - 0.25) / 0.6, 0), 1));
  if (open > 0 && P.centerGlass && P.centerGlass.material.map !== P.outside) {
    P.centerGlass.material = P.centerGlass.material.clone();
    P.centerGlass.material.map = P.centerGlass.material.emissiveMap = P.outside;
    P.centerGlass.material.emissiveIntensity = 0.75; P.centerGlass.material.needsUpdate = true;
  }
  for (const { hinge, s } of P.sash) hinge.rotation.y = s * 0.6 * open;    // 兩片都往房間裡推開一半
  END.wind = Math.max(END.wind, open);
}
function breathe(k, sec, t) {
  const me = OFF.me, b = Math.sin(Math.min(k / 0.85, 1) * Math.PI);
  me.head.rotation.set(-0.28 * b, 0, 0);
  me.torso.scale.set(1 + 0.04 * b, 1 + 0.03 * b, 1 + 0.05 * b);
  me.torso.rotation.set(-0.08 * b, 0, 0);
  me.arms[1].rotation.set(0, 0, -0.12 - 0.2 * b);
  holdPose();
}
function lookOut(k) {
  const me = OFF.me;
  me.torso.scale.set(1, 1, 1); me.torso.rotation.set(0, 0, 0);
  me.head.rotation.set(-0.08, 0, 0);
  holdPose();
  // 越過肩膀推近窗戶 → 穿出窗外 → 在外面慢慢往遠處飄
  if (k > 0.03 && k < 0.22 && OFF.camShot !== SHOTS.over2) setShot(SHOTS.over2, 1.1);
  if (k >= 0.22 && k < 0.55 && OFF.camShot !== SHOTS.outWin) setShot(SHOTS.outWin, 0.9);
  if (k >= 0.55 && OFF.camShot !== SHOTS.outFar) {
    setShot(SHOTS.outFar, 0.28);
    line('與自己和解，把喧囂留在身後；\n天還很大，事情沒有那麼大。', 6.0);   // 飄出去時浮出字句
  }
  END.sky = Math.max(END.sky, ease(k));
}
const _cup = V(0, 0, 0);
function steamAt(obj, t, on) {
  obj.getWorldPosition(_cup);
  for (const st of P.steam) {
    const u = (t * 0.45 + st.ph) % 1;
    st.s.visible = !!on;
    st.s.position.set(_cup.x + Math.sin((u + st.ph) * 9) * 0.04, _cup.y + 0.14 + u * 0.5, _cup.z + Math.cos((u + st.ph) * 7) * 0.03);
    st.s.scale.setScalar(0.6 + u * 1.5);
    st.s.material.opacity = 0.5 * Math.sin(u * Math.PI);
  }
}

/* ---------- 收尾：停在窗外的風景裡 → 第三句字句 → 結尾字句 ----------
   第二句「與自己和解⋯⋯」在 lookOut 飛出窗外時浮出，約在收尾開始後 2.4 秒淡掉 */
const REST = { line3: 3.4, final: 10.4 };        // 收尾開始後幾秒：第三句、結尾字句
function startRest(t, skipped = false) {
  END.phase = 'rest'; END.t0 = t; END.skipped = skipped;
  OFF.frozen = true;
  setShot(SHOTS.outEnd, skipped ? 60 : 0.12);   // 很慢地繼續往遠處飄（按略過時直接切過去）
  $('endWarm').classList.add('on');
  skipBtn.classList.remove('show');
  SFX.wind(6, 0.05); setTimeout(SFX.birds, 1500);
}
function restTick(t) {
  const since = t - END.t0;
  standStill();
  END.sky = 1;
  if (!END.skipped && since > REST.line3 && !END.said3) { END.said3 = true; line('用自己的步調，一件一件來。', 5); }
  if (since > (END.skipped ? 1.2 : REST.final) && !END.finalShown) { END.finalShown = true; $('endFinal').classList.add('show'); }
}

// 結局的鏡頭都在後方走道，走來走去的同事會擋到：先請他們停下來，站到旁邊
function parkMovers() {
  for (const p of OFF.people) {
    if (p.kind !== 'walk') continue;
    const boss = p.path.some(([, z]) => z < -4.8);
    p.c.root.position.set(boss ? 3.05 : 2.2, 0, boss ? -4.55 : 8.25);
    p.c.root.rotation.y = boss ? -Math.PI / 2 : Math.PI * 0.8;
    p.kind = 'wait'; p.ph = Math.random() * 3;
  }
}

/* ---------- 開始結局 ---------- */
function startEnding() {
  if (END.phase) return;
  $('complete').classList.remove('show', 'printing');
  show.mode = 'ending';
  document.body.classList.add('ending');
  office.flash.classList.add('on');
  woosh(0.9, 1400, 300);
  setTimeout(() => {
    // 切回辦公室：還停在靈魂出竅時的樣子（身體趴在桌上），先是黑白的
    office.active = true;
    office.el.classList.remove('gone', 'soul', 'exit');
    document.body.classList.add('office-on');
    renderer.domElement.style.transition = 'none';
    renderer.domElement.style.filter = 'grayscale(1)';
    officeScene.add(OFF.soulModel); officeScene.add(OFF.tail.mesh);
    OFF.tail.mesh.visible = false;
    OFF.soulT0 = null;                       // 讓 office.js 不再控制靈魂，這裡接手
    OFF.state = 'soul'; OFF.frozen = false; OFF.camShot = null;
    $('walkHint').textContent = '';
    buildProps(); buildOutside(); parkMovers();
    END.phase = 'descend'; END.t0 = show.clock;
    END.from.copy(SOUL_HOVER).add(V(0, 1.6, 0));
    office.flash.classList.remove('on');
    skipBtn.classList.add('show');
  }, 550);
}

const _head = V(0, 0, 0), _p = V(0, 0, 0);

// main.js 的主迴圈在 officeTick 之後呼叫，所以這裡設定的姿勢會蓋過 office.js
function endingTick(t) {
  if (!END.phase) return;
  const me = OFF.me, since = t - END.t0;
  if (P.second) P.second.rotation.z = -Math.floor(t) * (Math.PI / 30);   // 秒針一格一格走
  windTick(t);

  if (END.phase === 'descend') {
    // 靈魂從上面飄下來，鑽回頭頂
    const k = Math.min(since / 2.2, 1), e = ease(k), s = OFF.soulModel, G = OFF.headGlow;
    me.head.getWorldPosition(_head); _head.y += 0.3;
    _p.copy(END.from).lerp(_head, e); _p.y += Math.sin(t * 1.7) * 0.05 * (1 - e);
    s.visible = true; s.position.copy(_p);
    s.scale.setScalar(lerp(1, 0.12, e)); s.rotation.y = 0;
    soulPose(s, t, 0, -1); soulOpacity(s, 1 - e * 0.7); soulGlow(s, e * 2.2);
    G.visible = true; G.position.copy(_head); G.scale.setScalar(0.4 + e * 0.8); G.material.opacity = e;
    OFF.soulLight.position.copy(_p); OFF.soulLight.intensity = 6;
    if (k >= 1) { s.visible = false; OFF.soulLight.intensity = 0; woosh(0.5, 1800, 500); END.phase = 'wake'; END.t0 = t; }
  } else if (END.phase === 'wake') {
    // 身體慢慢坐直，頭頂的光散開
    const k = Math.min(since / 0.9, 1), e = ease(k), G = OFF.headGlow;
    G.scale.setScalar(1.2 + e * 2.5); G.material.opacity = 1 - e;
    me.torso.rotation.x = lerp(0.72, 0.08, e);
    me.head.rotation.set(lerp(0.45, 0.1, e), 0, lerp(0.25, 0, e));
    if (k >= 1) {
      G.visible = false;
      sitDown();                              // 回到第一人稱，看著自己的螢幕
      renderer.domElement.style.transition = 'filter 1.8s ease';   // 顏色從中間暈開恢復
      requestAnimationFrame(() => { renderer.domElement.style.filter = 'grayscale(0)'; });
      const r = $('endRipple'); r.classList.remove('go'); void r.offsetWidth; r.classList.add('go');
      END.phase = 'look'; END.t0 = t;
    }
  } else if (END.phase === 'look') {
    if (since > 1.4 && !END.saidCoffee) { END.saidCoffee = true; line('先去倒杯咖啡吧。', 3.2); }
    if (since > 4.2) {
      renderer.domElement.style.filter = '';
      standUp(true);
      END.phase = 'seq'; END.i = -1; nextStep(t);
    }
  } else if (END.phase === 'seq') {
    stepTick(t);
    if (END.holding && OFF.state === 'walk' && !OFF.frozen) holdPose();
    if (P.cup.visible && P.fill.visible) steamAt(P.cup, t, OFF.camShot === SHOTS.face ? 0 : 1);   // 熱氣跟著杯子走（臉部特寫時先藏起來，不然會擋在臉前面）
  } else if (END.phase === 'rest') {
    restTick(t);
  }
}

// 窗戶開了以後：窗簾被風吹、窗外的雲飄、天空變亮
function windTick(t) {
  if (!P.built) return;
  outsideTick(t, Math.min(0.05, t - (END.lastT || t))); END.lastT = t;
  const w = END.wind;
  for (const { top, s } of P.curtains) {
    top.rotation.x = -w * (0.18 + Math.sin(t * 1.7 + s) * 0.12);
    top.rotation.z = s * w * Math.sin(t * 1.3) * 0.05;
  }
  if (w > 0) {
    if (P.glass[0]) P.glass[0].map.offset.x = (P.glass[0].map.offset.x + 0.0003) % 1;
    P.outside.offset.x = (P.outside.offset.x + 0.00015 * (1 + END.sky * 2)) % 1;   // 雲慢慢飄
  }
  for (const m of P.glass) m.emissiveIntensity = 0.8 + END.sky * 0.15;   // 只亮一點，雲才看得到
  if (P.centerGlass && P.centerGlass.material.map === P.outside) P.centerGlass.material.emissiveIntensity = 0.75 + END.sky * 0.2;
  if (P.winLight) P.winLight.intensity = 12 + END.sky * 6;
}

// 略過：直接跳到窗外的最後畫面（站在打開的窗前，鏡頭在窗外），出現結尾字句
skipBtn.addEventListener('click', () => {
  if (!END.phase || END.phase === 'rest' || END.phase === 'descend' || END.phase === 'wake') return;
  actBtn.classList.remove('show'); END.waiting = false;
  caption.classList.remove('show'); clearTimeout(captionTimer);
  if (!P.built) buildProps();
  if (OFF.state === 'seated') standUp(true);
  OFF.path = [];
  const me = OFF.me; me.root.position.set(WIN.x, 0, WIN.z); me.root.rotation.y = WIN.face;
  for (const l of me.legs) l.rotation.x = 0;
  me.torso.scale.set(1, 1, 1); me.torso.rotation.set(0, 0, 0); me.head.rotation.set(-0.08, 0, 0);
  if (!END.holding) { P.cup.visible = false; for (const st of P.steam) st.s.visible = false; }
  openWindow(1); me.arms[1].rotation.set(0, 0, -0.12);
  renderer.domElement.style.filter = '';
  END.step = null;
  startRest(show.clock, true);
});

// 重新開始：重新載入，從第一幕的辦公室重新開始（功德數會保留在瀏覽器裡）
$('endAgain').addEventListener('click', () => location.reload());
$('toOffice').addEventListener('click', startEnding);

// 測試用捷徑：網址加 ?ending 會跳過前面，載入完直接進結局
if (new URLSearchParams(location.search).has('ending')) {
  const wait = setInterval(() => { if (window.__ready && OFF.me) { clearInterval(wait); setTimeout(startEnding, 800); } }, 200);
}

export { endingTick };
