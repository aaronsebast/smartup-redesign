/* =====================================================================
   Smart Up — hero WebGL scene (Three.js, MIT).
   A soft "constellation of knowledge": drifting particles plus floating
   geometric solids (a nod to the geometry/maths in the brand artwork),
   reacting to pointer and scroll. Falls back silently without WebGL.
   ===================================================================== */
import * as THREE from "../vendor/three.module.min.js";

const host = document.querySelector(".hero__gl");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (e) { return false; }
}

if (host && webglOK()) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0c0913, 0.045);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 14);

  /* lights */
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 6, 8); scene.add(key);
  const rim = new THREE.PointLight(0xede60f, 30, 40); rim.position.set(-6, -3, 4); scene.add(rim);
  const violet = new THREE.PointLight(0x9a68df, 40, 40); violet.position.set(7, 3, 2); scene.add(violet);

  /* particles */
  const isSmall = window.innerWidth < 700;
  const COUNT = isSmall ? 900 : 2200;
  const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT);
  const cA = new THREE.Color(0x9a68df), cB = new THREE.Color(0xede60f), cC = new THREE.Color(0xffffff);
  for (let i = 0; i < COUNT; i++) {
    const r = 6 + Math.random() * 16, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th) * 1.4;
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.8;
    pos[i * 3 + 2] = r * Math.cos(ph) - 6;
    const pick = Math.random(), c = pick < 0.12 ? cB : pick < 0.55 ? cA : cC;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    seed[i] = Math.random();
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  // round, soft sprite
  const spr = document.createElement("canvas"); spr.width = spr.height = 64;
  const g = spr.getContext("2d"); const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.35, "rgba(255,255,255,.55)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const sprite = new THREE.CanvasTexture(spr);
  const pMat = new THREE.PointsMaterial({ size: 0.09, map: sprite, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const points = new THREE.Points(pGeo, pMat);
  scene.add(points);

  /* floating solids */
  const group = new THREE.Group(); scene.add(group);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x7a45c4, metalness: 0.15, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.15, transparent: true, opacity: 0.92 });
  const sun = new THREE.MeshStandardMaterial({ color: 0xede60f, metalness: 0.2, roughness: 0.35, emissive: 0x3a3500 });
  const ochre = new THREE.MeshStandardMaterial({ color: 0xc98a1e, metalness: 0.35, roughness: 0.3 });
  const wire = new THREE.MeshBasicMaterial({ color: 0xede60f, wireframe: true, transparent: true, opacity: 0.35 });
  const wireV = new THREE.MeshBasicMaterial({ color: 0xbf9bf6, wireframe: true, transparent: true, opacity: 0.28 });

  const solids = [
    { m: new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 0), glass), p: [-9.6, 4.6, -3], s: 1 },
    { m: new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.26, 32, 96), sun), p: [0.4, -5.6, -1], s: 1 },
    { m: new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), ochre), p: [6.6, -2.6, -2], s: 1 },
    { m: new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), wire), p: [5.4, 2.8, -5], s: 1 },
    { m: new THREE.Mesh(new THREE.TorusKnotGeometry(0.7, 0.2, 160, 24), glass), p: [1.5, 4.2, -4], s: 0.9 },
    { m: new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 16), wireV), p: [-8, -1, -9], s: 1 },
    { m: new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.1, 4), sun), p: [3.6, -4.4, 0], s: 0.9 }
  ];
  solids.forEach((o, i) => {
    o.m.position.set(...o.p); o.m.scale.setScalar(o.s);
    o.base = new THREE.Vector3(...o.p); o.spin = 0.15 + Math.random() * 0.25; o.phase = i * 1.3;
    group.add(o.m);
  });
  if (isSmall) group.scale.setScalar(0.72);

  /* sizing */
  function resize() {
    const w = host.clientWidth || window.innerWidth, h = host.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%";
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  /* interaction */
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  window.addEventListener("pointermove", e => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
    target.y = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
  let scrollK = 0;
  window.addEventListener("scroll", () => { scrollK = Math.min(1, window.scrollY / (window.innerHeight || 1)); }, { passive: true });

  /* run only while visible */
  let visible = true, running = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { threshold: 0 }).observe(host);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });

  const clock = new THREE.Clock();
  let intro = 0;
  function frame() {
    if (!visible || document.hidden) { running = false; return; }
    const t = clock.getElapsedTime();
    const k = reduce ? 0 : 1;
    intro = Math.min(1, intro + 0.012);
    const ease = 1 - Math.pow(1 - intro, 3);

    cur.x += (target.x - cur.x) * 0.05; cur.y += (target.y - cur.y) * 0.05;
    camera.position.x = cur.x * 1.2 * k;
    camera.position.y = -cur.y * 0.8 * k - scrollK * 2;
    camera.position.z = 14 + (1 - ease) * 6;
    camera.lookAt(0, -scrollK * 2, 0);

    points.rotation.y = t * 0.025 * k;
    points.rotation.x = Math.sin(t * 0.1) * 0.05 * k;

    solids.forEach(o => {
      o.m.rotation.x += 0.004 * o.spin * 4 * k;
      o.m.rotation.y += 0.006 * o.spin * 4 * k;
      o.m.position.y = o.base.y + Math.sin(t * 0.6 + o.phase) * 0.35 * k;
      o.m.position.x = o.base.x + Math.cos(t * 0.4 + o.phase) * 0.18 * k;
    });
    group.rotation.y = cur.x * 0.12 * k;
    group.rotation.x = cur.y * 0.06 * k;
    renderer.domElement.style.opacity = String((1 - scrollK * 0.8) * ease);

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function start() { if (running) return; running = true; requestAnimationFrame(frame); }
  start();
}
