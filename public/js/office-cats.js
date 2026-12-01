import * as THREE from 'three';
import { canvasTex, mat, mesh, sphere } from './core.js';

function catFaceTex(o = {}) {
  const fur = o.fur || '#e2a263', muzzle = o.muzzle || '#fbf2e4', eye = o.eye, stripe = o.stripe || '#b9814d';
  const ink = o.ink || '#2b2119', whisk = o.whisk || ink, nose = o.nose || '#e08a86';
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = fur; g.fillRect(0, 0, w, h);
    const cx = 128, cy = 126;
    g.fillStyle = muzzle; g.beginPath(); g.ellipse(cx, cy + 26, 52, 40, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = ink;
    if (o.shut) {
      g.strokeStyle = ink; g.lineWidth = 5; g.lineCap = 'round';
      for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 31, cy - 14, 13, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); }
    }
    for (const s of [-1, 1]) {
      if (o.shut) break;
      if (eye) {
        g.fillStyle = eye; g.beginPath(); g.ellipse(cx + s * 31, cy - 8, 15, 15, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = ink; g.beginPath(); g.ellipse(cx + s * 31, cy - 8, 5.5, 13, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + s * 31 + 5, cy - 14, 3.4, 0, Math.PI * 2); g.fill();
        g.fillStyle = ink;
        continue;
      }
      g.beginPath(); g.ellipse(cx + s * 30, cy - 6, 9, 12, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + s * 30 + 3, cy - 10, 3.2, 0, Math.PI * 2); g.fill(); g.fillStyle = ink;
    }
    g.fillStyle = nose; g.beginPath(); g.moveTo(cx - 7, cy + 16); g.lineTo(cx + 7, cy + 16); g.lineTo(cx, cy + 25); g.closePath(); g.fill();
    g.strokeStyle = ink; g.lineWidth = 2.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy + 25); g.lineTo(cx, cy + 31); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 9, cy + 31, 9, Math.PI * 0.1, Math.PI * 0.9); g.stroke(); }
    g.strokeStyle = whisk; g.lineWidth = 2.4;
    for (const s of [-1, 1]) for (const dy of [-7, 0, 7]) { g.beginPath(); g.moveTo(cx + s * 26, cy + 22 + dy * 0.4); g.lineTo(cx + s * 76, cy + 16 + dy); g.stroke(); }
    // 額頭的虎斑
    if (!o.plain) {
      g.strokeStyle = stripe; g.lineWidth = 7;
      for (const dx of [-16, 0, 16]) { g.beginPath(); g.moveTo(cx + dx, cy - 56); g.lineTo(cx + dx * 0.7, cy - 34); g.stroke(); }
    }
  });
}

export const catWalkSpeed = 0.46;
export const catMat = { x: 1.5, z: -3.3, radius: 0.36, height: 0.014 };
const mix = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;
const tau = Math.PI * 2;
const bodyLength = 0.85;
const legLength = 0.5;
const originalStandingHeight = 0.269;

function floorAt(x, z) {
  return catMat.height * (1 - smooth(Math.hypot(x - catMat.x, z - catMat.z), catMat.radius, catMat.radius + 0.01));
}

// Each cross section runs around the spine. The pale bib and tabby markings
// follow the same surface as the fur, including when the shoulders tilt.
function makeCoat(c, opt) {
  const geo = sphere(1, 64, 56);
  const pos = geo.attributes.position;
  const colors = [], base = new THREE.Color(opt.furC), bib = new THREE.Color(opt.creamC);
  const stripe = base.clone().multiplyScalar(0.52), tint = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), along = pos.getY(i), top = -pos.getZ(i);
    const rump = Math.exp(-((along + 0.47) ** 2) / 0.1);
    const shoulder = Math.exp(-((along - 0.52) ** 2) / 0.1);
    const width = (0.126 + 0.019 * rump + 0.017 * shoulder) * c.bulk;
    const depth = (0.133 + 0.019 * rump + 0.014 * shoulder) * c.bulk;
    pos.setXYZ(i, width * x, depth * top + 0.023 * along, 0.275 * along);
    const stripes = opt.tabby ? smooth(Math.cos(along * 25 + 2.3 * Math.abs(x)), 0.45, 0.92) * smooth(top, -0.3, 0.42) : 0;
    const bibMask = smooth(along - 0.34 * top - 0.70 * x * x, 0.64, 0.76);
    tint.copy(base).lerp(stripe, stripes).lerp(bib, bibMask);
    colors.push(tint.r, tint.g, tint.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // Flex the spine sideways for a curled sleeping silhouette.
  const curled = pos.clone(), normal = geo.attributes.normal.clone(), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i), x = pos.getX(i), turn = 0.94 * smooth(z, -0.15, 0.275);
    curled.setXYZ(i, x * Math.cos(turn) + 0.075 * smooth(z, -0.12, 0.275),
      pos.getY(i), z - 0.063 * smooth(z, -0.12, 0.275) - x * Math.sin(turn));
    v.fromBufferAttribute(normal, i);
    normal.setXYZ(i, v.x * Math.cos(turn) + v.z * Math.sin(turn), v.y, v.z * Math.cos(turn) - v.x * Math.sin(turn));
  }
  geo.morphAttributes.position = [curled]; geo.morphAttributes.normal = [normal];
  geo.scale(1, 1, bodyLength);
  // BufferGeometry.scale transforms the base mesh only. Match the sleeping shape.
  for (let i = 0; i < curled.count; i++) {
    curled.setZ(i, curled.getZ(i) * bodyLength);
    v.fromBufferAttribute(normal, i); v.z /= bodyLength; v.normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeBoundingBox();
  c.bellyDepth = -geo.boundingBox.min.y;
  return mesh(geo, mat('#ffffff', { vertexColors: true, roughness: 0.94 }), c.root);
}

// A single deformable surface runs along each limb and the tail. Ring vertices
// are shared around the circumference, so highlights stay continuous at bends.
function makeSweep(parent, material, radii, sides) {
  const rings = radii.length;
  const coords = new THREE.Float32BufferAttribute(new Float32Array(rings * sides * 3), 3);
  const geo = new THREE.BufferGeometry(), indices = [], circle = [];
  for (let j = 0; j < sides; j++) circle.push([Math.cos(tau * j / sides), Math.sin(tau * j / sides)]);
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + (j + 1) % sides;
    indices.push(a, b, a + sides, b, b + sides, a + sides);
  }
  geo.setAttribute('position', coords.setUsage(THREE.DynamicDrawUsage)); geo.setIndex(indices);
  mesh(geo, material, parent);
  const points = Array.from({ length: 5 }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.38);
  const previous = points.map(() => new THREE.Vector3(Infinity, Infinity, Infinity));
  const path = radii.map(() => new THREE.Vector3());
  const tangent = new THREE.Vector3(), across = new THREE.Vector3(), around = new THREE.Vector3();
  function update() {
    // Planted legs can reuse their mesh while the coat breathes above them.
    if (points.every((v, i) => v.distanceToSquared(previous[i]) < 1e-10)) return;
    points.forEach((v, i) => previous[i].copy(v));
    for (let i = 0; i < rings; i++) curve.getPoint(i / (rings - 1), path[i]);
    for (let i = 0; i < rings; i++) {
      const p = path[i];
      tangent.subVectors(path[Math.min(i + 1, rings - 1)], path[Math.max(0, i - 1)]).normalize();
      if (i === 0) across.set(1, 0, 0);
      across.addScaledVector(tangent, -across.dot(tangent)).normalize();
      around.crossVectors(tangent, across);
      for (let j = 0; j < sides; j++) {
        const a = circle[j][0] * radii[i], b = circle[j][1] * radii[i];
        coords.setXYZ(i * sides + j, p.x + a * across.x + b * around.x,
          p.y + a * across.y + b * around.y, p.z + a * across.z + b * around.z);
      }
    }
    coords.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere(); // picking uses the current pose
  }
  return { points, update };
}

function makeLeg(c, side, front, phase) {
  const upper = (front ? 0.048 : 0.072) * c.bulk;
  const radii = Array.from({ length: 15 }, (_, i) => {
    const u = i / 14;
    return mix(upper, 0.021, smooth(u, 0.12, 0.77)) * mix(0.04, 1, smooth(u, 0, 0.25));
  });
  const limb = makeSweep(c.root, c.fur, radii, 12);
  const pawGeo = sphere(1, 24, 16), pos = pawGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), z = pos.getZ(i);
    pos.setY(i, y + Math.max(0, y) * 0.48 * smooth(-z, -0.4, 0.7));
  }
  pawGeo.computeVertexNormals();
  const paw = mesh(pawGeo, c.pawMat, c.root);
  paw.scale.set(0.033 * c.bulk, 0.024, 0.047);
  return { side, front, phase, limb, paw, lift: 0, planted: new THREE.Vector3(), liftOff: new THREE.Vector3(), swinging: false };
}

export function makeCat(options) {
  const opt = { furC: '#e2a263', creamC: '#fbf2e4', earC: '#f0bfae', ...options };
  const c = { root: new THREE.Group(), head: new THREE.Group(), bulk: opt.fluffy ? 1.14 : 1,
    sit: 1, rest: 0, sleep: 0, stretch: 0, groom: 0, look: 0, phase: 0, lastPos: new THREE.Vector3() };
  c.root.add(c.head);
  c.fur = mat(opt.furC, { roughness: 0.93 });
  c.pawMat = mat(new THREE.Color(opt.furC).lerp(new THREE.Color(opt.creamC), 0.56).getStyle(), { roughness: 0.93 });
  c.coat = makeCoat(c, opt);
  c.faceOpen = catFaceTex(opt.face); c.faceShut = catFaceTex({ ...opt.face, shut: true });
  c.faceMat = new THREE.MeshStandardMaterial({ map: c.faceOpen, roughness: 0.94 });
  const skull = sphere(1, 48, 36), facePos = skull.attributes.position;
  for (let i = 0; i < facePos.count; i++) {
    const x = facePos.getX(i), y = facePos.getY(i), z = facePos.getZ(i);
    const muzzle = Math.exp(-6 * x * x - 10 * (y + 0.28) ** 2) * Math.max(0, z);
    facePos.setXYZ(i, x * (0.86 + 0.14 * smooth(y, -0.8, -0.12)), y, z + 0.19 * muzzle);
  }
  skull.computeVertexNormals();
  mesh(skull, c.faceMat, c.head).scale.set(0.14 * c.bulk, 0.13, 0.126);
  for (const side of [-1, 1]) {
    const earGeo = sphere(1, 30, 24), pos = earGeo.attributes.position, colors = [];
    const outer = new THREE.Color(opt.furC), pink = new THREE.Color(opt.earC), tint = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), u = (y + 1) / 2;
      const taper = 1 - 0.91 * u;
      pos.setXYZ(i, x * 0.076 * taper + side * 0.013 * u, y * 0.062, z * 0.043 * taper - 0.019 * u);
      tint.copy(outer).lerp(pink, smooth(z, 0.58, 0.81) * smooth(u, 0.26, 0.41));
      colors.push(tint.r, tint.g, tint.b);
    }
    earGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    earGeo.computeVertexNormals();
    mesh(earGeo, mat('#ffffff', {vertexColors: true, roughness: 0.94}), c.head, side * 0.083 * c.bulk, 0.110, -0.016);
  }
  if (opt.scarf) {
    const scarf = new THREE.Group(); c.head.add(scarf);
    scarf.position.set(0, -0.083, 0.010);
    const cloth = mat(opt.scarf, { roughness: 0.9 });
    const collar = mesh(new THREE.TorusGeometry(0.105, 0.014, 10, 36), cloth, scarf);
    collar.rotation.x = Math.PI * 0.5 + 0.14; collar.scale.x = 1.12;
    const fold = mesh(new THREE.ConeGeometry(0.061, 0.073, 3), cloth, scarf, 0, -0.046, 0.104);
    fold.rotation.x = Math.PI + 0.23; fold.scale.z = 0.32;
  }
  c.legs = [makeLeg(c, -1, false, 0), makeLeg(c, -1, true, 0.75),
    makeLeg(c, 1, false, 0.5), makeLeg(c, 1, true, 0.25)];
  const tailRadius = opt.fluffy ? 0.047 : 0.032;
  const tailRadii = Array.from({ length: 33 }, (_, i) => {
    const u = i / 32;
    return tailRadius * (1 - 0.50 * u) * Math.sqrt(Math.max(0.0001, 1 - smooth(u, 0.93, 1)));
  });
  c.tail = makeSweep(c.root, c.fur, tailRadii, 16);
  return c;
}

const footTarget = new THREE.Vector3(), localFoot = new THREE.Vector3(), joint = new THREE.Vector3();

function poseLeg(c, leg, walking, dt, stride, speed) {
  const { side, front, paw, limb } = leg;
  const root = c.root, scale = root.scale.x;
  const z = (front ? 0.16 : -0.164) * bodyLength;
  const standing = Math.max(0, 1 - c.rest - c.sit - c.stretch);
  // The leg also begins lower inside the coat, so its full standing height
  // and its visible length below the belly are both half their original size.
  const legTop = 0.040 - standing * (1 - legLength) * (0.040 + c.bellyDepth);
  joint.set(side * (front ? 0.061 : 0.065) * c.bulk, legTop, z).applyEuler(c.coat.rotation).add(c.coat.position);
  joint.x += c.sleep * (front ? 0.036 : 0);
  const homeX = side * (front ? 0.073 : 0.090) * c.bulk + c.sleep * (front ? 0.057 : 0);
  const homeZ = front ? 0.17 + 0.077 * c.rest - 0.039 * c.sleep + 0.112 * c.stretch - 0.006 * c.sit : -0.17 + 0.098 * c.sit + 0.045 * c.rest;
  const phase = (c.phase + leg.phase) % 1;
  const swing = walking && phase >= 0.70;
  const progress = swing ? (phase - 0.70) / 0.30 : 0;
  // Plant in office coordinates. A turn moves the shoulder around the paw,
  // while the planted paw stays exactly where it touched the carpet.
  const lead = walking ? stride * 0.5 * speed : 0;
  footTarget.set(homeX, 0, homeZ * bodyLength + lead);
  root.localToWorld(footTarget);
  if (!c.initialized) leg.planted.copy(footTarget);
  if (swing) {
    if (!leg.swinging) leg.liftOff.copy(leg.planted);
    leg.planted.lerpVectors(leg.liftOff, footTarget, smooth(progress, 0, 1));
  } else if (!walking) {
    leg.planted.lerp(footTarget, 1 - Math.exp(-dt * 12));
  }
  leg.swinging = swing;
  leg.lift = walking ? Math.sin(Math.PI * progress) ** 2 * 0.052 * legLength : Math.max(0, leg.lift - dt * 0.30);
  leg.planted.y = floorAt(leg.planted.x, leg.planted.z) + scale * (paw.scale.y + leg.lift);
  root.worldToLocal(localFoot.copy(leg.planted));
  paw.position.copy(localFoot);
  const ankleZ = localFoot.z - 0.016, ankleY = localFoot.y + 0.009;
  const fold = Math.max(c.rest, front ? c.stretch : c.sit);
  const bend = front ? -0.046 - fold * 0.035 : 0.062 + fold * 0.009;
  const pts = limb.points;
  pts[0].copy(joint);
  pts[1].set(mix(joint.x, localFoot.x, 0.27) + side * (front ? 0.009 : 0.024), mix(joint.y, ankleY, 0.32),
    mix(joint.z, ankleZ, 0.31) + bend * 0.74);
  pts[2].set(mix(joint.x, localFoot.x, 0.57), mix(joint.y, ankleY, 0.62),
    mix(joint.z, ankleZ, 0.57) + 0.74 * (front ? bend * 0.70 : -0.039 - fold * 0.021));
  pts[3].set(localFoot.x, mix(joint.y, ankleY, 0.85), ankleZ - (front ? 0.007 : 0.025));
  pts[4].set(localFoot.x, ankleY, ankleZ);
  limb.update();
}

function poseTail(c, t) {
  const pts = c.tail.points;
  pts[0].set(0, 0.038, -0.235 * bodyLength).applyEuler(c.coat.rotation).add(c.coat.position);
  const curl = Math.min(1, c.rest + c.sit * 0.90);
  const sway = Math.sin(t * mix(1.75, 0.68, c.sleep)) * mix(0.048, 0.008, curl);
  const y = pts[0].y;
  pts[1].set(mix(0.015, 0.075, curl), mix(y + 0.032, 0.080, curl), -0.315);
  pts[2].set(mix(0.028, 0.185, curl) + sway * 0.35, mix(y + 0.14, 0.039, curl), mix(-0.386, -0.221, curl));
  pts[3].set(mix(0.066, 0.211, curl) + sway * 0.72, mix(y + 0.245, 0.033, curl), mix(-0.371, -0.027, curl));
  pts[4].set(mix(0.09, 0.157, curl) + sway, mix(y + 0.25, 0.033, curl), mix(-0.31, 0.16, curl));
  for (let i = 1; i < pts.length; i++) pts[i].z *= bodyLength;
  c.tail.update();
}

export function poseCat(p, t, dt, walking) {
  const c = p.c, root = c.root;
  const ease = 1 - Math.exp(-dt * 7);
  const act = p.act, pet = p.petT == null ? 0 : Math.max(0, 1 - (t - p.petT) / 1.3);
  c.rest = mix(c.rest, Number(act === 'lie' || act === 'sleep'), ease);
  c.sleep = mix(c.sleep, Number(act === 'sleep'), ease);
  c.sit = mix(c.sit, Number(act === 'sit' || act === 'groom'), ease);
  c.groom = mix(c.groom, Number(act === 'groom'), ease);
  c.stretch = mix(c.stretch, Number(act === 'stretch'), ease);
  const ground = floorAt(root.position.x, root.position.z);
  root.position.y = ground; root.scale.setScalar(p.base);
  root.updateMatrixWorld(true);
  const distance = c.initialized ? Math.hypot(root.position.x - c.lastPos.x, root.position.z - c.lastPos.z) / p.base : 0;
  const turned = c.initialized ? Math.abs(root.rotation.y - c.lastYaw) : 0;
  const stride = 0.22;
  if (walking) c.phase = (c.phase + (distance + turned * 0.145) / stride) % 1;
  const speed = Math.min(1, distance / Math.max(0.0001, catWalkSpeed * dt / p.base));
  c.lastPos.copy(root.position); c.lastYaw = root.rotation.y;
  const breath = Math.sin(t * mix(2.2, 1.1, c.sleep) + p.ph);
  const standingHeight = c.bellyDepth + (originalStandingHeight - c.bellyDepth) * legLength;
  const sittingHeight = 0.171, restingHeight = c.bellyDepth + 0.002, stretchHeight = standingHeight - 0.018;
  const height = standingHeight + (sittingHeight - standingHeight) * c.sit
    + (restingHeight - standingHeight) * c.rest + (stretchHeight - standingHeight) * c.stretch;
  c.coat.position.set(0, height, -0.014 * c.sit);
  c.coat.rotation.x = -0.70 * c.sit + 0.31 * c.stretch;
  c.coat.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1);
  c.coat.morphTargetInfluences[0] = c.sleep;
  c.head.position.set(0, 0.105, 0.218 * bodyLength).applyEuler(c.coat.rotation).add(c.coat.position);
  c.head.position.x += 0.102 * c.sleep;
  c.head.position.y -= 0.088 * c.rest + 0.038 * c.groom;
  c.head.position.z += (0.029 * c.rest - 0.051 * c.sleep + 0.05 * c.stretch) * bodyLength;
  c.head.rotation.set(0.10 * c.rest + 0.38 * c.groom + Math.sin(t * 8) * 0.10 * c.groom - 0.15 * pet,
    c.look * (1 - c.sleep) * (1 - c.groom) + 1.77 * c.sleep + 0.52 * c.groom,
    -0.38 * c.sleep + 0.09 * pet + 0.07 * Number(!!p.hover) * (1 - c.sleep));
  const face = c.sleep > 0.55 ? c.faceShut : c.faceOpen;
  if (c.faceMat.map !== face) c.faceMat.map = face;
  for (const leg of c.legs) poseLeg(c, leg, walking, dt, stride, speed);
  poseTail(c, t + p.ph);
  c.initialized = true;
}
