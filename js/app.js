// Detal AR — marker asosidagi WebAR (MindAR) + kamerasiz 3D ko'rish.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadFromUrl, loadFromFiles, UserError } from './loaders.js';

const $ = id => document.getElementById(id);
const MARKER_SRC = new URLSearchParams(location.search).get('marker') === 'gayka'
  ? 'markers/marker-gayka.mind' : 'markers/marker.mind';
const AR_MODEL_SIZE = 0.65;   // modelning eng katta o'lchami, marker kengligiga nisbatan

const BUILTIN = [
  { id: 'gayka',   label: 'Gayka',                 url: 'models/gayka.glb' },
  { id: 'birikma', label: 'Bolt + shayba + gayka', url: 'models/birikma.glb' },
];
const SVARKA = { id: 'svarka', label: 'Svarka detali', url: 'models/Svarka_detali.glb' };

/* ---------- Model ierarxiyasi ----------
   root > seat > scaler > orient > spin > norm > model            */
const root = new THREE.Group(), seat = new THREE.Group(), scaler = new THREE.Group(),
      orient = new THREE.Group(), spin = new THREE.Group(), norm = new THREE.Group();
root.add(seat); seat.add(scaler); scaler.add(orient); orient.add(spin); spin.add(norm);

const state = {
  mode: null,               // null | '3d' | 'ar'
  modelId: null,
  parts: [],                // {obj, home, offset}
  explode: 0, explodeTarget: 0,
  stand: false, standQ: new THREE.Quaternion(),
  autoSpin: false, axis: 'y',
  rot: { x: 0, y: 0, z: 0 },
  scale: 1,
};

function disposeObject(obj) {
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [].concat(o.material)) {
      for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
      m.dispose();
    }
  });
}

function findParts(model, box) {
  const meshes = [];
  model.traverse(o => { if (o.isMesh) meshes.push(o); });
  if (meshes.length < 2) return [];
  model.updateMatrixWorld(true);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  const long = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
  const info = meshes.map(obj => ({
    obj, c: new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3())
  })).sort((a, b) => a.c[long] - b.c[long]);
  return info.map(({ obj, c }, i) => {
    let off;
    if (obj.userData.explode) off = new THREE.Vector3().fromArray(obj.userData.explode);
    else {
      off = c.clone().sub(center).multiplyScalar(.9);
      if (off.length() < maxDim * .08) {       // markazlari ustma-ust qismlar
        off.set(0, 0, 0);
        off[long] = (i - (info.length - 1) / 2) * maxDim * .35;
      }
    }
    // siljishni qismning ota koordinatalariga o'tkazish
    const inv = new THREE.Matrix3().setFromMatrix4(obj.parent.matrixWorld).invert();
    return { obj, home: obj.position.clone(), offset: off.applyMatrix3(inv) };
  });
}

function setModel(object, id) {
  for (const old of [...norm.children]) { norm.remove(old); disposeObject(old); }
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  if (!isFinite(maxDim) || maxDim <= 0) throw new UserError('Model o‘lchamini aniqlab bo‘lmadi.');
  state.parts = findParts(object, box);
  const k = 1 / maxDim;
  norm.scale.setScalar(k);
  norm.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-k);
  norm.add(object);

  // "Tik" holati: eng uzun o'q vertikal bo'ladi; yassi detal qirrasiga turadi
  const e = new THREE.Euler();
  if (size.x > size.y * 1.05 && size.x >= size.z) e.z = Math.PI / 2;
  else e.x = Math.PI / 2;
  state.standQ.setFromEuler(e);
  state.modelId = id;
  resetModel(true);
  document.querySelectorAll('#models button').forEach(b =>
    b.setAttribute('aria-pressed', b.dataset.id === id));
}

function resetModel(instant) {
  Object.assign(state, { stand: false, autoSpin: false, axis: 'y', scale: 1, explodeTarget: 0 });
  state.rot = { x: 0, y: 0, z: 0 };
  if (instant) { state.explode = 0; orient.quaternion.identity(); }
  $('rotPanel').hidden = true;
  syncUI();
  if (state.mode === '3d') setView('iso');
}

function syncUI() {
  $('btnSpin').setAttribute('aria-pressed', state.autoSpin);
  $('btnStand').setAttribute('aria-pressed', state.stand);
  $('btnJoin').setAttribute('aria-pressed', state.explodeTarget === 0);
  document.querySelectorAll('[data-axis]').forEach(b =>
    b.setAttribute('aria-pressed', b.dataset.axis === state.axis));
  syncSliders();
}
function syncSliders() {
  document.querySelectorAll('[data-rot]').forEach(s => {
    const v = Math.round(state.rot[s.dataset.rot]);
    s.value = v; s.nextElementSibling.value = v + '°';
  });
}

let toastTimer;
function toast(text, ms = 3200) {
  const t = $('toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
function busy(text) {
  $('busy').hidden = !text;
  if (text) $('busyText').textContent = text;
}
function chip(id, s, text) {
  const c = $(id);
  c.hidden = !text; c.dataset.s = s; c.textContent = text || '';
}

/* ---------- Har kadr ---------- */
const bounds = new THREE.Box3(), inv = new THREE.Matrix4(), ident = new THREE.Quaternion();
function update(dt) {
  const a = 1 - Math.exp(-8 * dt);
  if (state.autoSpin) {
    state.rot[state.axis] = (state.rot[state.axis] + 45 * dt) % 360;
    syncSliders();
  }
  const d = THREE.MathUtils.degToRad;
  spin.rotation.set(d(state.rot.x), d(state.rot.y), d(state.rot.z));
  orient.quaternion.slerp(state.stand ? state.standQ : ident, a);
  state.explode += (state.explodeTarget - state.explode) * a;
  for (const p of state.parts) p.obj.position.copy(p.home).addScaledVector(p.offset, state.explode);

  if (state.mode === 'ar') {
    // detal tagi har doim marker tekisligida tursin
    scaler.scale.setScalar(AR_MODEL_SIZE * state.scale / (1 + .9 * state.explode));
    seat.position.set(0, 0, 0);
    root.updateWorldMatrix(true, true);
    bounds.setFromObject(scaler);
    bounds.applyMatrix4(inv.copy(root.matrixWorld).invert());
    if (isFinite(bounds.min.y) && !bounds.isEmpty()) seat.position.y = -bounds.min.y;
  } else {
    scaler.scale.setScalar(1 / (1 + .9 * state.explode));   // ajratilganda kadrga sig'sin
    seat.position.set(0, 0, 0);
  }
}

function addLights(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), .04).texture;
  pmrem.dispose();
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);
}

/* ---------- Kamerasiz 3D ---------- */
let v3 = null;
function init3d() {
  if (v3) return v3;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch { throw new UserError('Brauzerda WebGL ishlamayapti. Chrome’ni yangilang yoki apparat tezlatishni yoqing.'); }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  $('viewer').append(renderer.domElement);
  const scene = new THREE.Scene();
  addLights(scene, renderer);
  const camera = new THREE.PerspectiveCamera(38, 1, .01, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = .5;
  controls.maxDistance = 10;
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();
  const clock = new THREE.Clock();
  const loop = () => {
    // pastki panel modelni to'sib qolmasligi uchun tasvirni yuqoriga suramiz
    const shift = matchMedia('(max-height:520px) and (orientation:landscape)').matches ? 0 : $('bottom').offsetHeight * .4;
    camera.setViewOffset(innerWidth, innerHeight, 0, shift, innerWidth, innerHeight);
    update(Math.min(clock.getDelta(), .1));
    controls.update();
    renderer.render(scene, camera);
  };
  return (v3 = { renderer, scene, camera, controls, loop });
}

const VIEWS = { front: [0, 0, 1], top: [0, 1, .0001], side: [1, 0, 0], iso: [1, .9, 1.2] };
function setView(name) {
  const { camera, controls } = v3;
  const dist = 2.35 / Math.min(1, camera.aspect * 1.15);
  camera.position.fromArray(VIEWS[name]).setLength(dist);
  controls.target.set(0, 0, 0);
  controls.update();
}

function open3d() {
  const { scene, renderer } = init3d();
  state.mode = '3d';
  scene.add(root);
  root.rotation.set(0, 0, 0);
  showUI();
  $('viewer').hidden = false;
  chip('chipCam', '', 'Kamerasiz 3D rejim');
  chip('chipMarker', '', '');
  setView('iso');
  renderer.setAnimationLoop(v3.loop);
}

/* ---------- Markerli AR ---------- */
let ar = null;
const CAMERA_ERRORS = {
  NotAllowedError: 'Kameraga ruxsat berilmadi. Manzil satridagi qulf belgisini bosib, Kamera → Ruxsat berish ni tanlang va sahifani yangilang.',
  NotFoundError: 'Bu qurilmada kamera topilmadi. «Kamerasiz 3D ko‘rish» tugmasidan foydalaning.',
  NotReadableError: 'Kamerani boshqa dastur band qilgan. Uni yoping va qayta urinib ko‘ring.',
  OverconstrainedError: 'Mos kamera topilmadi.',
};

async function openAR() {
  $('error').textContent = '';
  if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    $('error').textContent = 'Kamera faqat HTTPS manzilda ishlaydi. Saytni https:// orqali (masalan GitHub Pages) oching.';
    return;
  }
  busy('Kamera ishga tushmoqda…');
  let mindar = null;
  try {
    const probe = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    probe.getTracks().forEach(t => t.stop());

    const res = await fetch(MARKER_SRC).catch(() => null);
    if (!res?.ok) throw new UserError('markers/marker.mind fayli topilmadi. Uni ham GitHub’ga yuklaganingizni tekshiring.');
    const targetUrl = URL.createObjectURL(await res.blob());

    const { MindARThree } = await import('../vendor/mindar/mindar-image-three.prod.js');
    $('ar').hidden = false;
    mindar = new MindARThree({
      container: $('ar'), imageTargetSrc: targetUrl,
      uiLoading: 'no', uiScanning: 'no', uiError: 'no',
      filterMinCF: .0005, filterBeta: .01, warmupTolerance: 3, missTolerance: 8,
    });
    addLights(mindar.scene, mindar.renderer);
    const anchor = mindar.addAnchor(0);
    anchor.onTargetFound = () => chip('chipMarker', 'ok', 'Marker topildi');
    anchor.onTargetLost = () => chip('chipMarker', 'warn', 'Marker yo‘qoldi — qayta qarating');
    await mindar.start();
    URL.revokeObjectURL(targetUrl);

    ar = { mindar, anchor };
    state.mode = 'ar';
    anchor.group.add(root);
    root.rotation.set(Math.PI / 2, 0, 0);   // modelning "yuqorisi" = marker normali
    showUI();
    chip('chipCam', 'ok', 'Kamera yoqilgan');
    chip('chipMarker', 'warn', 'Markerni qidiryapman…');
    const clock = new THREE.Clock();
    mindar.renderer.setAnimationLoop(() => {
      update(Math.min(clock.getDelta(), .1));
      mindar.renderer.render(mindar.scene, mindar.camera);
    });
  } catch (e) {
    console.error(e);
    stopMindar(mindar);
    $('error').textContent = e instanceof UserError ? e.message
      : CAMERA_ERRORS[e?.name] || 'AR ishga tushmadi: ' + (e?.message || e || 'noma’lum xatolik');
  } finally {
    busy(null);
  }
}

function stopMindar(mindar) {
  if (mindar) {
    try { mindar.renderer.setAnimationLoop(null); } catch {}
    try { mindar.video?.srcObject?.getTracks().forEach(t => t.stop()); } catch {}
    try { mindar.stop(); } catch {}
    try { mindar.renderer.dispose(); mindar.renderer.forceContextLoss(); } catch {}
  }
  $('ar').replaceChildren();
  $('ar').hidden = true;
}

/* ---------- Ekranlar ---------- */
function showUI() {
  $('start').hidden = true;
  $('top').hidden = $('bottom').hidden = false;
  $('views').style.display = state.mode === '3d' ? 'contents' : 'none';
}
function goHome() {
  root.removeFromParent();
  if (state.mode === '3d') v3.renderer.setAnimationLoop(null);
  if (state.mode === 'ar') { stopMindar(ar.mindar); ar = null; }
  state.mode = null;
  state.autoSpin = false;
  syncUI();
  $('viewer').hidden = $('top').hidden = $('bottom').hidden = $('rotPanel').hidden = true;
  $('start').hidden = false;
}

async function selectBuiltin(m) {
  busy('Model yuklanmoqda…');
  try { setModel(await loadFromUrl(m.url), m.id); }
  catch (e) {
    console.error(e);
    toast(`«${m.label}» modelini yuklab bo‘lmadi. ${m.url} fayli joyida ekanini tekshiring.`, 6000);
  } finally { busy(null); }
}

/* ---------- Tugmalar ---------- */
$('btn3d').onclick = () => {
  $('error').textContent = '';
  try { open3d(); } catch (e) { state.mode = null; $('error').textContent = e.message; }
};
$('btnCamera').onclick = openAR;
$('btnBack').onclick = goHome;
$('btnSpin').onclick = () => {
  state.autoSpin = !state.autoSpin;
  $('rotPanel').hidden = !state.autoSpin && !$('rotPanel').hidden;
  if (state.autoSpin) $('rotPanel').hidden = false;
  syncUI();
};
$('btnStand').onclick = () => { state.stand = !state.stand; syncUI(); };
$('btnJoin').onclick = () => {
  if (state.parts.length < 2) {
    toast('Bu model bitta qismdan iborat. Birikishni ko‘rish uchun «Bolt + shayba + gayka» modelini tanlang.');
    return;
  }
  state.explodeTarget = state.explodeTarget ? 0 : 1;
  toast(state.explodeTarget ? 'Qismlar ajratildi. Yig‘ish uchun yana «Birikish»ni bosing.' : 'Qismlar birikmoqda.', 2200);
  syncUI();
};
$('btnReset').onclick = () => resetModel(false);
document.querySelectorAll('[data-axis]').forEach(b => b.onclick = () => {
  state.axis = b.dataset.axis; state.autoSpin = true; syncUI();
});
document.querySelectorAll('[data-rot]').forEach(s => s.oninput = () => {
  state.autoSpin = false;
  state.rot[s.dataset.rot] = +s.value;
  syncUI();
});
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
$('btnCenter').onclick = () => setView('iso');
$('btnFull').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { toast('Bu brauzer to‘liq ekran rejimini qo‘llamaydi.'); }
};
document.addEventListener('fullscreenchange', () => {
  $('btnFull').textContent = document.fullscreenElement ? 'Ekrandan chiqish' : 'To‘liq ekran';
});

async function openFiles(files) {
  if (!files.length) return;
  busy('Model o‘qilmoqda…');
  try {
    const { object, name, missing } = await loadFromFiles(files);
    setModel(object, 'fayl');
    toast(missing.length ? `${name} ochildi, lekin bu fayllar tanlanmagan: ${missing.join(', ')}` : `${name} ochildi.`, missing.length ? 7000 : 2500);
  } catch (e) {
    toast(e instanceof UserError ? e.message : 'Modelni ochib bo‘lmadi: ' + e.message, 6000);
  } finally { busy(null); }
}
$('btnOpen').onclick = () => $('fileInput').click();
$('fileInput').onchange = e => { openFiles([...e.target.files]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault();
  if (state.mode) openFiles([...e.dataTransfer.files]);
});

/* AR rejimida: bir barmoq — aylantirish, ikki barmoq / g'ildirak — kattalik */
const touches = new Map();
let pinch = 0;
const arEl = $('ar');
arEl.addEventListener('pointerdown', e => {
  arEl.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  pinch = 0;
});
arEl.addEventListener('pointermove', e => {
  const prev = touches.get(e.pointerId);
  if (!prev) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 1) {
    state.autoSpin = false;
    state.rot.y = ((state.rot.y + (e.clientX - prev[0]) * .5) % 360 + 360) % 360;
    state.rot.x = ((state.rot.x + (e.clientY - prev[1]) * .5) % 360 + 360) % 360;
    syncUI();
  } else if (touches.size === 2) {
    const [p, q] = [...touches.values()];
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (pinch) state.scale = THREE.MathUtils.clamp(state.scale * d / pinch, .3, 3);
    pinch = d;
  }
});
for (const t of ['pointerup', 'pointercancel'])
  arEl.addEventListener(t, e => { touches.delete(e.pointerId); pinch = 0; });
arEl.addEventListener('wheel', e => {
  e.preventDefault();
  state.scale = THREE.MathUtils.clamp(state.scale * Math.exp(-e.deltaY * .001), .3, 3);
}, { passive: false });

/* ---------- Boshlash ---------- */
(async () => {
  const list = [...BUILTIN];
  const has = await fetch(SVARKA.url, { method: 'HEAD' }).then(r => r.ok, () => false);
  if (has) list.unshift(SVARKA);
  for (const m of list) {
    const b = document.createElement('button');
    b.textContent = m.label; b.dataset.id = m.id;
    b.setAttribute('aria-pressed', false);
    b.onclick = () => selectBuiltin(m);
    $('models').append(b);
  }
  await selectBuiltin(list[0]);
  $('btnCamera').disabled = $('btn3d').disabled = false;
  document.body.dataset.ready = 1;
})();

/* Internetsiz ishlash + telefonga o'rnatish */
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(console.warn);
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('btnInstall').hidden = false; });
$('btnInstall').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('btnInstall').hidden = true; };

window.__detalAR = { state, root };   // sinov uchun
