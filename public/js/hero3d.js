/* AVERON home hero: a golden archway tunnel you glide through as you scroll, with drifting light dust.
   Three.js (kept in /vendor so the site works offline). Reacts to mouse, phone tilt and scroll. */
import * as THREE from "../vendor/three.module.js";
import { RoomEnvironment } from "../vendor/RoomEnvironment.js";

const canvas = document.getElementById("gl");
const hero = canvas && canvas.closest(".hero");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = () => innerWidth < 760;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); }
catch (e) { document.documentElement.classList.add("no-gl"); }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0c1411, 0.045);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 80);
  camera.position.set(0, 0.2, 15);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  /* arch outline (a door-shaped ring) */
  const W = 5.2, H = 6.4, T = 0.34;
  /* one U-shaped outline (outer arch down the left, over the top, down the right, then back up the inside) */
  const iw = W - T * 2, ih = H - T;
  const outer = new THREE.Shape();
  outer.moveTo(-W / 2, 0); outer.lineTo(-W / 2, H - W / 2); outer.absarc(0, H - W / 2, W / 2, Math.PI, 0, true); outer.lineTo(W / 2, 0);
  outer.lineTo(iw / 2, 0); outer.lineTo(iw / 2, ih - iw / 2); outer.absarc(0, ih - iw / 2, iw / 2, 0, Math.PI, false); outer.lineTo(-iw / 2, 0); outer.closePath();
  const geo = new THREE.ExtrudeGeometry(outer, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3, curveSegments: 28 });
  geo.translate(0, -H / 2, 0);

  const N = small() ? 7 : 10, GAP = 3.1;
  const arches = [];
  const tunnel = new THREE.Group(); scene.add(tunnel);
  for (let i = 0; i < N; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xf0c56e, metalness: 0.5, roughness: 0.34, emissive: 0xd9962f, emissiveIntensity: 0.0, envMapIntensity: 1.4 });
    const m = new THREE.Mesh(geo, mat); m.position.z = -i * GAP; m.userData.i = i; tunnel.add(m); arches.push(m);
  }
  /* warm light at the end of the tunnel + soft rim lights that follow the pointer */
  const glow = new THREE.PointLight(0xffd08a, 60, 40, 1.8); glow.position.set(0, 0, -N * GAP + 2); scene.add(glow);
  const l1 = new THREE.PointLight(0x7fd1b5, 30, 30), l2 = new THREE.PointLight(0xffc97a, 40, 30); scene.add(l1, l2);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 32), new THREE.MeshBasicMaterial({ color: 0xfff6e0, fog: false, toneMapped: false }));
  orb.position.copy(glow.position); orb.scale.setScalar(1.6); scene.add(orb);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,226,170,.95)"); g.addColorStop(.35, "rgba(255,200,120,.35)"); g.addColorStop(1, "rgba(255,190,100,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  halo.scale.setScalar(11); halo.position.copy(glow.position); scene.add(halo);

  /* floor reflection plane */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, N * GAP + 20), new THREE.MeshStandardMaterial({ color: 0x0f1a16, metalness: 0.85, roughness: 0.22, envMapIntensity: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -H / 2 - 0.02, -(N * GAP) / 2 + 4); scene.add(floor);

  /* dust */
  const P = small() ? 500 : 1100, pos = new Float32Array(P * 3), speed = new Float32Array(P);
  for (let i = 0; i < P; i++) { pos.set([(Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, 10 - Math.random() * (N * GAP + 14)], i * 3); speed[i] = 0.1 + Math.random() * 0.4; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dc = document.createElement("canvas"); dc.width = dc.height = 64; const dx = dc.getContext("2d"), dg = dx.createRadialGradient(32, 32, 0, 32, 32, 32); dg.addColorStop(0, "#fff"); dg.addColorStop(.3, "rgba(255,225,170,.7)"); dg.addColorStop(1, "rgba(255,200,120,0)"); dx.fillStyle = dg; dx.fillRect(0, 0, 64, 64);
  const dust = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.085, map: new THREE.CanvasTexture(dc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
  scene.add(dust);

  /* aurora shader: slow flowing gold + emerald light that follows the pointer (a full-screen layer drawn behind everything) */
  const aur = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uA: { value: 1 }, uM: { value: new THREE.Vector2() }, uR: { value: new THREE.Vector2(1, 1) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: `precision highp float; varying vec2 vUv; uniform float uT,uA; uniform vec2 uM,uR;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.02+vec2(3.1,1.7);a*=.5;}return s;}
      void main(){
        vec2 p=(vUv-.5)*vec2(uR.x/uR.y,1.)*2.4+uM*.45; float t=uT*.06;
        vec2 q=vec2(fbm(p+t),fbm(p+vec2(5.2,1.3)-t)); float f=fbm(p+3.*q+t*1.4);
        vec3 gold=vec3(.9,.7,.34), em=vec3(.1,.9,.68), bl=vec3(.28,.45,1.);
        vec3 c=mix(em,gold,smoothstep(.25,.85,f)); c=mix(c,bl,q.x*.3);
        float v=smoothstep(1.25,.15,length(vUv-.5)*1.35);
        float a=pow(f,2.4)*uA*v; gl_FragColor=vec4(c*a*1.5,a);
      }` }));
  aur.frustumCulled = false; aur.renderOrder = -10; scene.add(aur);

  /* a real photo/video behind us? then keep only the drifting gold dust and hide the tunnel (checked live, so it comes back if the photo fails to load) */
  const photoMode = () => hero.classList.contains("has-hero-media");
  const showTunnel = on => { aur.material.uniforms.uA.value = on ? 0.9 : 0.5; tunnel.visible = floor.visible = orb.visible = halo.visible = glow.visible = on; scene.fog = on ? fog : null; };
  const fog = scene.fog; let lastMode = null;

  /* sizing + input */
  let w = 1, h = 1;
  function resize() { w = hero.clientWidth; h = hero.clientHeight; aur.material.uniforms.uR.value.set(w, h); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 62 : 46; if (w / h > 1.25) camera.setViewOffset(w, h, -w * 0.2, 0, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
  resize(); addEventListener("resize", resize);
  const m = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", e => { m.tx = e.clientX / innerWidth - 0.5; m.ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  addEventListener("deviceorientation", e => { if (e.gamma == null) return; m.tx = THREE.MathUtils.clamp(e.gamma / 50, -0.5, 0.5); m.ty = THREE.MathUtils.clamp((e.beta - 50) / 100, -0.5, 0.5); }, { passive: true });

  let visible = true, tabOn = true;
  new IntersectionObserver(es => (visible = es[0].isIntersecting), { threshold: 0 }).observe(hero);
  document.addEventListener("visibilitychange", () => (tabOn = !document.hidden));

  let last = performance.now(), elapsed = 0, cz = 0, intro = 0;
  const tick = () => { const n = performance.now(), d = (n - last) / 1000; last = n; elapsed += Math.min(d, 0.05); return Math.min(d, 0.05); };
  function frame() {
    requestAnimationFrame(frame);
    if (!visible || !tabOn) { tick(); return; }
    const dt = tick(), t = elapsed;
    if (photoMode() !== lastMode) { lastMode = photoMode(); showTunnel(!lastMode); }
    intro = Math.min(1, intro + dt / 2.6);
    const ease = 1 - Math.pow(1 - intro, 3);
    const prog = Math.min(1.4, scrollY / Math.max(1, h));
    const targetZ = 15 - ease * 2.4 - prog * (N * GAP * 0.62);              // glide forward with scroll
    cz += (targetZ - cz) * (1 - Math.pow(0.002, dt));
    m.x += (m.tx - m.x) * 0.05; m.y += (m.ty - m.y) * 0.05;
    camera.position.set(m.x * 1.4, 0.3 - m.y * 0.8 + Math.sin(t * 0.4) * 0.05 * (reduce ? 0 : 1), cz);
    camera.lookAt(m.x * 0.8, 0.4, cz - 12);
    arches.forEach(a => { // a soft wave of light travels down the tunnel
      const k = reduce ? 0.25 : (Math.sin(t * 1.1 - a.userData.i * 0.7) * 0.5 + 0.5);
      a.material.emissiveIntensity = 0.28 + k * 0.55;
      a.rotation.z = reduce ? 0 : Math.sin(t * 0.3 + a.userData.i) * 0.012;
    });
    l1.position.set(-4 + m.x * 6, 2, cz - 2); l2.position.set(4 + m.x * 6, -1, cz - 4);
    halo.material.opacity = 0.85 + Math.sin(t * 1.4) * 0.08;
    const p = pg.attributes.position;
    if (!reduce) for (let i = 0; i < P; i++) { let z = p.getZ(i) + speed[i] * dt * 0.6, y = p.getY(i) + Math.sin(t * speed[i] + i) * 0.002; if (z > cz + 4) z -= N * GAP + 14; p.setZ(i, z); p.setY(i, y); }
    p.needsUpdate = true;
    aur.material.uniforms.uT.value = t; aur.material.uniforms.uM.value.set(m.x, -m.y);
    renderer.render(scene, camera);
  }
  frame();
  document.documentElement.classList.add("gl-ready");
}
