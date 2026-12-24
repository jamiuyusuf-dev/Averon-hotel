/* AVERON 3D ring gallery: curved photo panels on a ring. Scroll turns it, drag to spin it, pointer tilts it. */
import * as THREE from "../vendor/three.module.js";

const sec = document.getElementById("ring");
const canvas = sec && sec.querySelector("canvas");
if (sec && canvas) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { sec.classList.add("nogl"); }
  if (renderer) {
    const ITEMS = [
      ["/images/lobby.jpg", "The lobby", "Warm timber, deep linen, and a team that knows your name."],
      ["/images/rooms/classic-room.jpg", "Classic Room", "Quiet, calm and beautifully simple."],
      ["/images/experiences/pool.jpg", "Sky Lagoon", "A 25-metre rooftop pool with a golden-hour bar."],
      ["/images/rooms/executive-suite.jpg", "Executive Suite", "A living room, a work desk and a view to match."],
      ["/images/experiences/dining.jpg", "Saffron & Salt", "Modern Nigerian cooking over open fire."],
      ["/images/rooms/lagoon-terrace-suite.jpg", "Lagoon Terrace Suite", "Your own terrace above the water."],
      ["/images/experiences/spa.jpg", "The Still Room", "Steam, stone and nothing to do but breathe."],
      ["/images/rooms/presidential-residence.jpg", "Presidential Residence", "The entire top floor, with a butler."],
      ["/images/experiences/events.jpg", "Events", "A 200-seat ballroom and a garden terrace."],
    ];
    const N = ITEMS.length, STEP = Math.PI * 2 / N, R = 7.2, H = 3.6, LEN = STEP * 0.86;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x04070a, 0.045);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    const ring = new THREE.Group(); scene.add(ring);
    const P = window.Averon || {};
    const panels = ITEMS.map(([key, title, text], i) => {
      const geo = new THREE.CylinderGeometry(R, R, H, 36, 1, true, -LEN / 2, LEN);
      const c = document.createElement("canvas"); c.width = 64; c.height = 64; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 64, 64);
      g.addColorStop(0, "#1c2d26"); g.addColorStop(1, "#3a2f1c"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.FrontSide });
      const mesh = new THREE.Mesh(geo, mat); mesh.rotation.y = i * STEP; ring.add(mesh);
      const src = P.photoSrc && P.hasPhoto(key) ? P.photoSrc(key, 1200) : "";
      if (src) new THREE.TextureLoader().setCrossOrigin("anonymous").load(src, tx => {
        tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
        const ia = tx.image.width / tx.image.height, pa = (LEN * R) / H;
        if (ia > pa) { tx.repeat.x = pa / ia; tx.offset.x = (1 - tx.repeat.x) / 2; } else { tx.repeat.y = ia / pa; tx.offset.y = (1 - tx.repeat.y) / 2; }
        mat.map = tx; mat.needsUpdate = true;
      }, undefined, () => {});
      return { mesh, mat, title, text };
    });
    /* soft floor glow ring */
    const floor = new THREE.Mesh(new THREE.RingGeometry(R - 0.6, R + 6, 64), new THREE.MeshBasicMaterial({ color: 0xd9b46c, transparent: true, opacity: 0.07, side: THREE.DoubleSide }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -H / 2 - 0.25; scene.add(floor);

    const capT = sec.querySelector(".ring-cap h3"), capP = sec.querySelector(".ring-cap p");
    let w = 1, h = 1;
    function resize() { w = canvas.clientWidth; h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 58 : 42; camera.updateProjectionMatrix(); }
    resize(); addEventListener("resize", resize);

    let drag = 0, vel = 0, down = null, ang = 0, shown = -1; const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    canvas.addEventListener("pointerdown", e => { down = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; });
    addEventListener("pointerup", () => { down = null; canvas.style.cursor = ""; });
    addEventListener("pointermove", e => {
      mouse.tx = e.clientX / innerWidth - 0.5; mouse.ty = e.clientY / innerHeight - 0.5;
      if (down !== null) { const dx = e.clientX - down; down = e.clientX; drag += dx * 0.006; vel = dx * 0.006; }
    }, { passive: true });

    let visible = true; new IntersectionObserver(es => (visible = es[0].isIntersecting), { rootMargin: "100px" }).observe(sec);
    let last = performance.now(), t = 0;
    (function frame() {
      requestAnimationFrame(frame);
      const n = performance.now(), dt = Math.min(0.05, (n - last) / 1000); last = n; if (!visible) return; t += dt;
      const r = sec.getBoundingClientRect(), prog = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      if (down === null) { drag += vel; vel *= 0.94; }
      const target = prog * (N - 1) * STEP + drag;
      ang += (target - ang) * (reduce ? 1 : 1 - Math.pow(0.0008, dt));
      ring.rotation.y = -ang;
      mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
      const camZ = R + (camera.aspect < 0.8 ? 11 : 8.4);
      camera.position.set(mouse.x * 2.2, 0.9 - mouse.y * 1.2, camZ); camera.lookAt(0, 0, R - 2);
      ring.rotation.x = -mouse.y * 0.08; ring.position.y = reduce ? 0 : Math.sin(t * 0.6) * 0.05;
      let best = 0, bestD = 9;
      panels.forEach((p, i) => {
        let d = ((i * STEP - ang) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; const ad = Math.abs(d);
        const k = Math.max(0.12, 1 - ad / 1.5); p.mat.color.setScalar(0.18 + 0.82 * k * k);
        p.mesh.scale.setScalar(1 + (1 - Math.min(1, ad / 0.5)) * 0.08);
        if (ad < bestD) { bestD = ad; best = i; }
      });
      if (best !== shown) { shown = best; capT.style.opacity = capP.style.opacity = 0; setTimeout(() => { capT.textContent = panels[best].title; capP.textContent = panels[best].text; capT.style.opacity = capP.style.opacity = 1; }, 150); }
      renderer.render(scene, camera);
    })();
  }
}
