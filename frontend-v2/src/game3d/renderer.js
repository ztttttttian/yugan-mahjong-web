import * as THREE from 'three';

export function createStage(host, { frame, resize, error, context, transparent = false }) {
  const scene = new THREE.Scene();
  scene.background = transparent ? null : new THREE.Color(0x15282c);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 110);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparent });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  host.append(canvas);
  const hemi = new THREE.HemisphereLight(0xf1fbff, 0x78857d, 2.16);
  const key = new THREE.DirectionalLight(0xfff3dc, 2.08);
  key.position.set(-7, 15, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 17, bottom: -17, far: 48 });
  key.shadow.normalBias = 0.025;
  key.shadow.intensity = 0.45;
  const fill = new THREE.DirectionalLight(0xdbf6ff, 0.46);
  fill.position.set(9, 10, -8);
  scene.add(hemi, key, fill);
  let raf = 0;
  let disposed = false;
  let lost = false;
  let width = 1, height = 1;
  let animationQuality = false;
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const graphics = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const software = /swiftshader|llvmpipe|software/i.test(graphics);
  if (software) key.shadow.mapSize.set(512, 512);
  const stats = { frames: 0, draws: 0, triangles: 0, textures: 0, geometries: 0, renderMs: 0 };
  const frameTimes = [];
  let lastFrame = 0;
  function invalidate() {
    if (raf || disposed || lost) return;
    raf = requestAnimationFrame(at => {
      raf = 0;
      const interval = at - lastFrame;
      if (animationQuality && lastFrame && interval > 0 && interval < 1000) {
        frameTimes.push(interval);
        if (frameTimes.length > 240) frameTimes.shift();
      }
      lastFrame = animationQuality ? at : 0;
      if (frame?.()) invalidate();
      const start = performance.now();
      renderer.render(scene, camera);
      const { render, memory } = renderer.info;
      Object.assign(stats, { frames: stats.frames + 1, draws: render.calls, triangles: render.triangles,
        textures: memory.textures, geometries: memory.geometries, renderMs: performance.now() - start });
    });
  }
  function profile() {
    const sorted = frameTimes.slice().sort((a,b) => a - b);
    return {
      ...stats, framesSampled: sorted.length,
      medianFrameMs: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null,
      pixelRatio: renderer.getPixelRatio(),
      averageFrameMs: sorted.length ? sorted.reduce((sum, time) => sum + time,0) / sorted.length : null,
      p95FrameMs: sorted.length ? sorted[Math.ceil(sorted.length * 0.95) - 1] : null,
    };
  }
  const observer = new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    if (!width || !height) return;
    sizeRenderer();
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    resize(width, height);
    invalidate();
  });
  observer.observe(host);

  function sizeRenderer() {
    const budget = animationQuality && software ? 760 / width : Infinity;
    renderer.setPixelRatio(Math.min(devicePixelRatio, width < 800 ? 1.4 : 1.65, budget));
    renderer.setSize(width, height, false);
  }
  function setAnimationQuality(active) {
    if (animationQuality === active) return;
    animationQuality = active;
    if (software && width > 1) sizeRenderer();
    invalidate();
  }

  function contextLost(event) {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(raf);
    raf = 0;
    error('三维渲染已暂停，正在等待图形设备恢复。');
    context?.(true);
  }
  function contextRestored() {
    lost = false;
    error('');
    context?.(false);
    invalidate();
  }
  canvas.addEventListener('webglcontextlost', contextLost);
  canvas.addEventListener('webglcontextrestored', contextRestored);

  function dispose() {
    disposed = true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', contextLost);
    canvas.removeEventListener('webglcontextrestored', contextRestored);
    key.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    scene.clear();
    canvas.remove();
  }
  return { scene, camera, renderer, canvas, invalidate, dispose, stats, profile, setAnimationQuality, graphics, lights: { hemi, key, fill },
    get size() { return { width, height }; } };
}
