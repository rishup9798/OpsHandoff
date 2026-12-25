/**
 * An original tawny barn owl on a perch. The body is static; the head is its own
 * group on a neck pivot, so the face, eyes, lids and beak turn together.
 * It receives only a state name and a 0–1 reading position, never typed text.
 */
import * as THREE from 'three';

const YAW = 0.7, PITCH = 0.35; // about 40 and 20 degrees
// lid: 0 open, 1 closed. A null yaw means "follow the pointer".
const STATES = {
  idle: { yaw: null, pitch: null, tilt: 0, lid: 0 },
  hover: { yaw: null, pitch: null, tilt: 0.12, lid: 0 },
  email: { yaw: 0.5, pitch: 0.12, tilt: 0.03, lid: 0.08 },
  password: { yaw: -0.3, pitch: 0.12, tilt: 0.05, lid: 1 },
  loading: { yaw: 0.35, pitch: 0, tilt: 0, lid: 0.15 },
  success: { yaw: 0.1, pitch: -0.12, tilt: -0.14, lid: 0.45 },
  error: { yaw: 0.25, pitch: 0.18, tilt: 0.2, lid: 0.3 },
};
const clamp = (v) => Math.max(-1, Math.min(1, v));

export function createOwlScene(host, { reducedMotion = false, lowPower = false, onLost } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 1.75));
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x4a3024, 1.7));
  const key = new THREE.DirectionalLight(0xffe2b8, 1.9);
  key.position.set(-3, 4, 5);
  scene.add(key);

  const ball = new THREE.SphereGeometry(1, 40, 30);
  const mats = {};
  const mat = (c, r = 0.8) => (mats[c] ??= new THREE.MeshStandardMaterial({ color: c, roughness: r }));
  const add = (parent, color, pos, scale = [1, 1, 1], geo = ball, rough) => {
    const m = new THREE.Mesh(geo, mat(color, rough));
    m.position.set(...pos);
    m.scale.set(...scale);
    parent.add(m);
    return m;
  };
  const TAWNY = 0xb9783f, DARK = 0x80502f, CREAM = 0xf0ddbc, FACE = 0xfbf0da, HORN = 0xd9b98a;

  // Desk and lamp. The lamp brightens after a confirmed sign-in.
  const rod = new THREE.CylinderGeometry(1, 1, 1, 20);
  add(scene, 0x4a4c4f, [-0.25, -0.12, 0.1], [4.2, 0.2, 1.7], new THREE.BoxGeometry(1, 1, 1), 0.55);
  const METAL = 0xb08d57;
  add(scene, METAL, [-1.7, 0.04, 0], [0.3, 0.1, 0.3], rod, 0.35);
  const limb = (from, to) => {
    const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a);
    const m = add(scene, METAL, a.clone().addScaledVector(d, 0.5).toArray(), [0.035, d.length(), 0.035], rod, 0.35);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    add(scene, METAL, from, [0.065, 0.065, 0.065]);
  };
  limb([-1.7, 0.05, 0], [-1.95, 1.05, 0]);
  limb([-1.95, 1.05, 0], [-1.4, 1.95, 0]);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, 0.38, 32, 1, true),
    new THREE.MeshStandardMaterial({ color: METAL, roughness: 0.35, side: THREE.DoubleSide }));
  shade.position.set(-1.3, 1.88, 0);
  shade.rotation.z = 0.6;
  scene.add(shade);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc56b });
  const bulb = new THREE.Mesh(ball, glow);
  bulb.position.set(-1.23, 1.78, 0);
  bulb.scale.setScalar(0.12);
  scene.add(bulb);
  const lamp = new THREE.SpotLight(0xffb454, 8, 7, 0.75, 0.7, 1.5);
  lamp.position.copy(bulb.position);
  lamp.target.position.set(-0.8, 0, 0.3);
  lamp.castShadow = true;
  lamp.shadow.bias = -0.001;
  scene.add(lamp, lamp.target);

  // Body, wings, speckles and feet (none of these move).
  add(scene, TAWNY, [0, 0.9, 0], [0.68, 0.95, 0.56]);
  add(scene, CREAM, [0, 0.84, 0.18], [0.52, 0.82, 0.46]);
  for (let i = 0; i < 16; i++) {
    const x = ((i % 4) - 1.5) * 0.17 + (Math.floor(i / 4) % 2) * 0.07;
    const y = 1.2 - Math.floor(i / 4) * 0.21;
    const d = 1 - (x / 0.52) ** 2 - ((y - 0.84) / 0.82) ** 2;
    add(scene, DARK, [x, y, 0.18 + 0.46 * Math.sqrt(Math.max(0, d))], [0.022, 0.035, 0.012]);
  }
  for (const s of [-1, 1]) {
    add(scene, DARK, [s * 0.62, 0.8, -0.02], [0.17, 0.74, 0.4]).rotation.z = s * 0.13;
    for (const t of [-1, 0, 1]) add(scene, HORN, [s * 0.22 + t * 0.075, 0.03, 0.22], [0.032, 0.045, 0.13]);
  }
  add(scene, DARK, [0, 0.05, -0.42], [0.25, 0.5, 0.08]).rotation.x = 0.5;

  // Head rig: neck pivot > head > face, beak and eyes.
  const neck = new THREE.Group();
  neck.position.set(0, 1.68, 0);
  scene.add(neck);
  const head = new THREE.Group();
  head.position.y = 0.42;
  neck.add(head);
  add(head, TAWNY, [0, 0, 0], [0.82, 0.74, 0.68]);
  for (const s of [-1, 1]) {
    add(head, DARK, [s * 0.25, 0, 0.46], [0.43, 0.5, 0.23]);
    add(head, FACE, [s * 0.23, 0.01, 0.5], [0.38, 0.45, 0.24]);
  }
  add(head, TAWNY, [0, 0.4, 0.55], [0.09, 0.24, 0.16]);
  const cone = new THREE.ConeGeometry(1, 1, 20);
  add(head, HORN, [0, -0.17, 0.76], [0.085, 0.32, 0.075], cone, 0.4).rotation.x = Math.PI - 0.2;

  const cap = (r, top) => new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2);
  const rim = new THREE.TorusGeometry(0.172, 0.01, 6, 32, Math.PI);
  const eyes = [-1, 1].map((s) => {
    const socket = new THREE.Group();
    socket.position.set(s * 0.26, 0.05, 0.7);
    head.add(socket);
    add(socket, 0x1c100b, [0, 0, 0], [0.155, 0.155, 0.155], ball, 0.2);
    const look = new THREE.Group();
    socket.add(look);
    add(look, 0xc4832a, [0, 0, 0.135], [0.098, 0.098, 0.018], ball, 0.3);
    add(look, 0x0d0705, [0, 0, 0.148], [0.066, 0.066, 0.01], ball, 0.15);
    add(look, 0xffffff, [-0.032, 0.038, 0.158], [0.017, 0.017, 0.006]);
    const upper = new THREE.Group(), lower = new THREE.Group();
    socket.add(upper, lower);
    add(upper, 0xe8cda4, [0, 0, 0], [1, 1, 1], cap(0.172, true));
    add(upper, DARK, [0, 0, 0], [1, 1, 1], rim).rotation.x = Math.PI / 2;
    add(lower, 0xe8cda4, [0, 0, 0], [1, 1, 1], cap(0.169, false));
    return { look, upper, lower };
  });

  renderer.shadowMap.enabled = !lowPower;
  scene.traverse((o) => { if (o.isMesh && o !== bulb) o.castShadow = o.receiveShadow = true; });

  // One animation controller: everything eases towards the current target.
  const now = { yaw: 0, pitch: 0, tilt: 0, lid: 0, blink: 0, nod: 0, lamp: 0 };
  const pointer = { x: 0, y: 0, hover: false };
  let state = 'idle', reading = 0, frame = 0, last = 0, timer = 0, open = 0, disposed = false;

  function target() {
    const name = state === 'idle' && pointer.hover ? 'hover' : state;
    const t = { ...STATES[name] };
    t.yaw ??= reducedMotion ? 0 : pointer.x * YAW;
    t.pitch ??= reducedMotion ? 0 : pointer.y * PITCH;
    if (name === 'email') t.yaw += (reading - 0.5) * 0.3;
    return t;
  }
  function tick(time) {
    frame = 0;
    const dt = Math.min(0.05, last ? (time - last) / 1000 : 0.016);
    last = time;
    const goal = { ...target(), blink: now.blinking ? 1 : 0, nod: 0, lamp: state === 'success' ? 1 : 0 };
    let moving = false;
    for (const [k, rate] of [['yaw', 6], ['pitch', 6], ['tilt', 5], ['lid', 11], ['blink', 28], ['nod', 4], ['lamp', 3.5]]) {
      const gap = goal[k] - now[k];
      if (Math.abs(gap) > 0.002) {
        now[k] += reducedMotion ? gap : gap * (1 - Math.exp(-rate * dt));
        moving = true;
      } else now[k] = goal[k];
    }
    neck.rotation.set(now.pitch + Math.sin(now.nod * 9) * 0.12 * now.nod, now.yaw, now.tilt, 'YXZ');
    const shut = Math.max(now.lid, now.blink);
    for (const { look, upper, lower } of eyes) {
      upper.rotation.x = -0.82 + shut * 1.1; // closed lids overlap
      lower.rotation.x = 0.85 - shut * 1.1;
      look.rotation.set(state === 'password' ? 0 : now.pitch * 0.3, state === 'password' ? 0 : now.yaw * 0.22, 0);
    }
    lamp.intensity = 8 + now.lamp * 30;
    glow.color.set(0xffc56b).multiplyScalar(0.6 + now.lamp * 0.7);
    Object.assign(host.dataset, { lamp: now.lamp.toFixed(2) });
    Object.assign(host.dataset, { yaw: now.yaw.toFixed(2), pitch: now.pitch.toFixed(2), lids: shut.toFixed(2) });
    renderer.render(scene, camera);
    if (moving) wake();
    else last = 0;
  }
  function wake() {
    if (!frame && !disposed && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function blink() {
    clearTimeout(timer);
    if (reducedMotion || disposed) return;
    timer = setTimeout(() => {
      now.blinking = true;
      wake();
      open = setTimeout(() => { now.blinking = false; wake(); }, 160);
      blink();
    }, 2400 + Math.random() * 2800);
  }

  const move = (e) => {
    const r = host.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    pointer.x = clamp(dx / Math.max(1, (dx < 0 ? r.left + r.width / 2 : window.innerWidth - r.left - r.width / 2) * 0.9));
    pointer.y = clamp((e.clientY - (r.top + r.height * 0.35)) / (window.innerHeight * 0.45));
    pointer.hover = Boolean(e.target.closest?.('.auth-button:not(:disabled)'));
    wake();
  };
  const rest = () => { Object.assign(pointer, { x: 0, y: 0, hover: false }); wake(); };
  const out = (e) => { if (!e.relatedTarget) rest(); };
  const up = (e) => { if (e.pointerType === 'touch') rest(); };
  const visibility = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    clearTimeout(open);
    frame = last = 0;
    now.blinking = false;
    if (!document.hidden) { wake(); blink(); }
  };
  const lost = (e) => { e.preventDefault(); onLost?.(); };
  const listeners = [[window, 'pointermove', move], [window, 'pointerdown', move], [window, 'pointerup', up],
    [document, 'pointerout', out], [window, 'blur', rest], [document, 'visibilitychange', visibility], [canvas, 'webglcontextlost', lost]];
  for (const [el, type, fn] of listeners) el.addEventListener(type, fn);

  const observer = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(-0.35, 2, Math.max(7.8, 9.4 / camera.aspect));
    camera.lookAt(-0.35, 1.25, 0);
    camera.updateProjectionMatrix();
    wake();
  });
  observer.observe(host);
  blink();

  return {
    set(next, nextReading = 0) {
      if (next === 'success' && state !== 'success' && !reducedMotion) now.nod = 1;
      state = STATES[next] ? next : 'idle';
      reading = nextReading;
      wake();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clearTimeout(open);
      observer.disconnect();
      for (const [el, type, fn] of listeners) el.removeEventListener(type, fn);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
