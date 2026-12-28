/* 우리그룹 성공시스템 3D
   모델: assets/success-system.glb (블렌더에서 제작)
   3D가 안 되는 기기에서도 포스터 이미지와 설명 탭은 그대로 동작합니다. */

const STEPS = [
  ['꿈과 목표', '원하는 것을 명확히 정합니다.'],
  ['열정의 결단', '시스템에 내 시간을 씁니다.'],
  ['명단 작성', '종이에 100명을 적습니다.'],
  ['만남 · 초청', '꿈을 드라이버로 삼아 초청합니다.'],
  ['사업설명', '열정 · 믿음 · 확신으로 전합니다.'],
  ['후속조치', '설명 직후 바로 합니다.'],
  ['상담', '스폰서와 함께 합니다.'],
  ['복제', '내가 먼저 해내고 그대로 전합니다.']
];
const CORES = ['책 읽기', '미디어 듣기', '미팅 참석', '제품 100% 애용', '사업설명', '소비자 관리', '상담', '신뢰 쌓기'];

const li = (c, t, d) => `<li style="--lc:var(--c-${c})"><b>${t}</b>${d}</li>`;
const PANEL = {
  all: `<h3>토대 위를 한 칸씩 오르고, 다시 새 사람의 1단계로 이어집니다</h3>
    <p>3원칙이 바닥을 받치고, 그 위에서 8단계를 차례로 오릅니다. 가운데 8-CORE 두 고리는 매일 돌며 힘을 만들고, 꼭대기에 선 사람은 53235로 파트너를 후원합니다. 그 파트너도 똑같은 토대, 똑같은 1단계에서 출발합니다.</p>
    <ul class="w3d-list">${li('base', '성공의 3원칙', '기본 중의 기본. 모든 것이 이 위에 섭니다.')}${li('step', '성공의 8단계', '차례로 밟는 사업 매뉴얼. 건너뛰지 않습니다.')}${li('core', '8-CORE', '성공자가 매일 되풀이하는 습관 여덟 가지.')}${li('net', '53235 후원시스템', '멤버십을 넓히는 우리그룹만의 후원 방식.')}</ul>`,
  p3: `<h3>세 겹의 토대가 없으면 계단도 설 수 없습니다</h3>
    <p>기본 중의 기본입니다. 8단계 어디에 서 있든 발밑에는 늘 이 세 가지가 있습니다.</p>
    <ul class="w3d-list">${li('base', '1. 100% 제품 애용', '내가 써 봐야 경험담이 됩니다.')}${li('base', '2. 미팅 참석', '세미나는 절대 원칙입니다.')}${li('base', '3. 추천 및 후원', '당당하게 추천하고, 계산 없이 후원합니다.')}</ul>`,
  s8: `<h3>한 칸씩 직접 올라가 보세요</h3>
    <p>번호를 순서대로 누르면 다음 계단이 켜집니다. 앞 단계를 비워 두고는 올라갈 수 없습니다.</p>
    <div class="w3d-steps" role="group" aria-label="성공의 8단계 오르기">${STEPS.map((s, i) => `<button type="button" data-step="${i + 1}"><i>${i + 1}</i>${s[0]}</button>`).join('')}</div>
    <p class="w3d-say" aria-live="polite"></p><button type="button" class="w3d-reset" hidden>처음부터 다시 오르기</button>`,
  c8: `<h3>맞물린 두 고리가 매일 함께 돕니다</h3>
    <p>우리그룹 로고의 두 고리입니다. 한쪽은 혼자 하는 성장, 한쪽은 상대가 있어야 하는 성장이고, 둘이 맞물려야 8-CORE가 됩니다. 바닥의 눈금 24개는 하루 24시간입니다.</p>
    <ul class="w3d-list">${li('core', '혼자 하는 성장 (1~4)', CORES.slice(0, 4).map((c, i) => `${i + 1} ${c}`).join(' · '))}${li('core', '상대가 있어야 하는 성장 (5~8)', CORES.slice(4).map((c, i) => `${i + 5} ${c}`).join(' · '))}</ul>`,
  n5: `<h3>주력 라인 한 사람에게 내 시간의 절반을 씁니다</h3>
    <p>선이 굵을수록 시간을 많이 쓰는 곳입니다. 세 라인을 세우고, 후원은 5단계까지 내려갑니다. 선 끝의 작은 계단은 파트너가 똑같이 세운 자기 시스템입니다.</p>
    <ul class="w3d-list">${li('net', '5 · 주력 라인 1명', '내 시간과 노력의 50%')}${li('net', '3 · 나머지 라인 2명', '두 사람에게 나누어 30%')}${li('net', '2 · 새 소비자와 신규 소개', '새 사람을 만나는 일에 20%')}${li('net', '3 · 3라인 찾아주기', '주력 파트너에게도 세 라인이 서도록 돕습니다.')}${li('net', '5 · 5단계 후원', '5단계까지 내려가 나보다 큰 파트너를 만납니다.')}</ul>`
};

function start(root) {
  const $ = (s, r = root) => r.querySelector(s);
  const stage = $('.w3d-stage'), panel = $('.w3d-panel'), tabs = [...root.querySelectorAll('[role=tab]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const app = { mode: 'all', step: 0, reduce, onMode() {}, onStep() {}, tryStep };
  let sayText = '';

  function setMode(m) {
    app.mode = m;
    tabs.forEach(t => { const on = t.dataset.mode === m; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) panel.setAttribute('aria-labelledby', t.id); });
    panel.innerHTML = PANEL[m];
    if (m === 's8') { app.step = 0; sayText = '지금은 출발선입니다. <b>1단계 꿈과 목표</b>부터 눌러 보세요.'; paintSteps(); }
    app.onMode(m);
  }
  function paintSteps() {
    panel.querySelectorAll('[data-step]').forEach(b => {
      const n = +b.dataset.step; b.classList.toggle('done', n <= app.step); b.classList.toggle('next', n === app.step + 1);
    });
    const say = $('.w3d-say', panel); if (say) say.innerHTML = sayText;
    const r = $('.w3d-reset', panel); if (r) r.hidden = app.step === 0;
  }
  function tryStep(n) {
    if (app.mode !== 's8') return;
    if (n <= app.step) sayText = `<b>${n}단계 ${STEPS[n - 1][0]}</b> ${STEPS[n - 1][1]}`;
    else if (n === app.step + 1) {
      app.step = n; app.onStep(n);
      sayText = n < 8 ? `<b>${n}단계 ${STEPS[n - 1][0]}</b> ${STEPS[n - 1][1]} 다음은 ${n + 1}단계 ${STEPS[n][0]}입니다.`
        : `<b>8단계 복제</b> ${STEPS[7][1]} 이제 파트너가 똑같이 1단계부터 시작합니다.`;
    } else {
      const need = app.step + 1;
      sayText = `${n}단계로 건너뛸 수 없습니다. 먼저 <b>${need}단계 ${STEPS[need - 1][0]}</b>부터 해야 합니다.`;
      const b = $(`[data-step="${n}"]`, panel); if (b) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
    }
    paintSteps();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => setMode(t.dataset.mode));
    t.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return;
      e.preventDefault(); const n = tabs[(i + k + tabs.length) % tabs.length]; n.focus(); setMode(n.dataset.mode);
    });
  });
  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-step]'); if (b) return tryStep(+b.dataset.step);
    if (e.target.closest('.w3d-reset')) { app.step = 0; app.onStep(0); sayText = '다시 출발선입니다. <b>1단계 꿈과 목표</b>부터 시작합니다.'; paintSteps(); }
  });
  setMode('all');

  const go = () => boot(root, stage, app).catch(err => console.warn('[성공시스템 3D] 이미지로 표시합니다:', err));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '500px' });
    io.observe(stage);
  } else go();
}

async function boot(root, stage, app) {
  const THREE = await import('three');
  const [{ GLTFLoader }, { OrbitControls }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'), import('three/addons/controls/OrbitControls.js')
  ]);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '성공시스템 3D 모형. 세 겹 토대 위에 여덟 계단이 있고, 가운데 맞물린 두 고리가 돌며, 꼭대기에서 세 갈래 후원 라인이 뻗어 나갑니다.');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 16 / 9, 1, 200);
  const V = (x, y, z) => new THREE.Vector3(x, z, -y);              /* 블렌더 좌표(x,y,z) → 웹 좌표 */

  const gltf = await new GLTFLoader().loadAsync(root.dataset.model);
  const model = gltf.scene, drop = [];
  const N = {}; model.traverse(o => { N[o.name] = o; if (o.isLight || o.isCamera || o.name === 'ENV_floor') drop.push(o); });
  drop.forEach(o => o.removeFromParent());
  scene.add(model);

  /* 빛: 블렌더 장면과 같은 방향 */
  scene.add(new THREE.HemisphereLight(0xfff9f0, 0xe9dfcd, 1.75));
  const sun = new THREE.DirectionalLight(0xfff6e8, 1.95);
  sun.target.position.copy(V(3, 0, 0)); sun.position.copy(V(3, 0, 0)).add(V(-11.3, -15.6, 23));
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -14, near: 1, far: 60 });
  scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ opacity: .15, color: 0x3b2c18 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  /* 묶음별 재질: 고른 시스템만 제 색, 나머지는 옅게 */
  const groupOf = n => /^P\d/.test(n) ? 'p3' : /^S\d/.test(n) ? 's8' : /^(RING|CORE|DIAL)/.test(n) ? 'c8' : 'n5';
  const mats = new Map(), pale = new THREE.Color('#EFE8DA'), ivory = new THREE.Color('#F3ECDD');
  model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = !/_num$|^DIAL/.test(o.name); o.receiveShadow = true;
    const g = groupOf(o.name), key = g + '|' + o.material.name;
    if (!mats.has(key)) { const m = o.material.clone(); mats.set(key, { m, g, base: m.color.clone(), want: m.color.clone(), name: m.name }); }
    o.material = mats.get(key).m;
  });

  /* 위치 */
  const Z0 = 1.35, SH = .56, rad = d => d * Math.PI / 180;
  const stepPos = (n, r = 3.95) => n ? V(r * Math.cos(rad(219 - 27.6 * (n - 1))), r * Math.sin(rad(219 - 27.6 * (n - 1))), Z0 + SH * n) : V(-1.5, -3.75, Z0);
  const me = N.ME, home = me.position.clone();
  const at = n => N[n].position.clone();
  const lineCurve = k => new THREE.CatmullRomCurve3([home.clone().add(V(0, 0, .8)), at(`L${k}_N1`), at(`L${k}_N2`), at(`L${k}_N3`), at(`L${k}_N4`), at(`MINI_${k}`).add(V(0, 0, .5))]);
  const curves = [1, 2, 3].map(lineCurve);

  /* 순환 흐름: 1단계 → 8단계 → 후원 라인 → 새 사람 → 다시 1단계 */
  const news = [...Array(10)].map((_, i) => N['NEW_' + (i + 1)]);
  const loop = new THREE.CatmullRomCurve3([
    ...[1, 2, 3, 4, 5, 6, 7].map(n => stepPos(n, 4.78).add(V(0, 0, .25))), home.clone().add(V(0, 0, 1.7)),
    ...[.2, .4, .6, .8, .97].map(t => curves[0].getPoint(t).add(V(0, 0, .42))),
    at('MINI_1').add(V(-2.4, -1.3, .5)), ...news.slice().reverse().map(o => o.position.clone().add(V(0, 0, .55))),
    V(-4.5, -4.3, 1.5)
  ], true, 'centripetal');
  const FLOW = 26, flow = new THREE.InstancedMesh(new THREE.SphereGeometry(.105, 12, 8), new THREE.MeshBasicMaterial({ color: '#F0701F' }), FLOW), mtx = new THREE.Matrix4();
  flow.frustumCulled = false; scene.add(flow);

  /* 이름표 */
  const box = root.querySelector('.w3d-labels'), labels = [];
  const label = (modes, html, pos, color, opt = {}) => {
    const el = document.createElement('div'); el.className = 'w3d-l' + (opt.dim ? ' dim' : ''); el.innerHTML = html;
    if (color) el.style.setProperty('--lc', `var(--c-${color})`); box.append(el);
    labels.push({ el, modes, pos: typeof pos === 'function' ? pos : () => pos, ...opt });
  };
  label(['all'], '성공의 3원칙<small>모든 것의 토대</small>', V(1.0, -5.7, .7), 'base');
  label(['all'], '성공의 8단계<small>차례로, 건너뛰지 않고</small>', V(-4.6, 2.6, 4.3), 'step');
  label(['all'], '8-CORE<small>매일 도는 습관</small>', V(.4, -2.7, 1.4), 'core');
  label(['all'], '53235 후원시스템<small>3라인 · 5단계</small>', at('L1_N2').add(V(1.6, 0, 1.9)), 'net');
  [['1. 제품 애용', -3.4, -5.45, .22], ['2. 미팅 참석', 0, -5.95, .67], ['3. 추천 · 후원', 3.2, -4.4, 1.13]].forEach(a => label(['p3'], a[0], V(a[1], a[2], a[3]), 'base'));
  STEPS.forEach((s, i) => label(['s8'], `${i + 1}. ${s[0]}`, () => stepPos(i + 1, 5.75).add(V(0, 0, -.1)), 'step', { step: i + 1 }));
  const tmp = new THREE.Vector3();
  CORES.forEach((c, i) => label(['c8'], `${i + 1}<span class="nm">. ${c}</span>`, () => N['CORE_' + (i + 1)].getWorldPosition(tmp).clone(), 'core', { dim: i < 4, lift: 26 }));
  label(['n5'], '나', home.clone().add(V(0, 0, 1.9)), 'net');
  label(['n5'], '주력 라인 50%<small>한 사람에게 집중</small>', at('L1_N3').add(V(-.9, -1.2, -.9)), 'net');
  label(['n5'], '나머지 라인 30%<small>두 사람에게 나누어</small>', at('L2_N3').add(V(.6, 1, 1.5)), 'net');
  label(['n5'], '새 사람 20%<small>새 소비자 · 신규 소개</small>', at('NEW_6').add(V(0, 0, 1)), 'step');
  label(['n5'], '5단계까지 후원', at('MINI_1').add(V(.2, -1.2, -.3)), 'net', { dim: true });

  /* 카메라: [목표점, 방위각, 높이각, 거리] — 세로 화면은 따로 */
  const VIEW = {
    wide: { all: [V(3.35, -.5, 2.7), -93, 31, 35.5], p3: [V(0, -.4, 2.2), -88, 21, 27], s8: [V(0, -.3, 3.1), -92, 40, 28.5], c8: [V(-.15, -.6, 3.1), -90, 14, 15.5], n5: [V(4.9, -1, 2.9), -86, 31, 33] },
    tall: { all: [V(3.2, -.6, 1.9), -112, 33, 29], p3: [V(0, -.6, 1.4), -88, 24, 24], s8: [V(-.2, .2, 2.6), -92, 42, 21], c8: [V(-.15, -.6, 3.3), -90, 14, 11.5], n5: [V(4.0, -1, 2.4), -92, 35, 30] }
  };
  const ctl = new OrbitControls(cam, canvas);
  Object.assign(ctl, { enableZoom: false, enablePan: false, enableDamping: true, dampingFactor: .08, rotateSpeed: .55, minPolarAngle: rad(35), maxPolarAngle: rad(84) });
  let W = 1, Hh = 1, tween = null, aspect = 1, dirty = true;
  const place = v => { const [t, a, e, d] = v, c = Math.cos(rad(e)); return { t: t.clone(), p: t.clone().add(V(Math.cos(rad(a)) * c * d, Math.sin(rad(a)) * c * d, Math.sin(rad(e)) * d)) }; };
  const view = () => place(VIEW[aspect > 1.25 ? 'wide' : 'tall'][app.mode]);
  function toView(now) {
    const g = view();
    if (now || app.reduce) { cam.position.copy(g.p); ctl.target.copy(g.t); ctl.update(); tween = null; }
    else tween = { t0: performance.now(), p0: cam.position.clone(), q0: ctl.target.clone(), ...g };
    dirty = true;
  }
  ctl.addEventListener('start', () => { tween = null; stage.classList.add('touched'); });
  ctl.addEventListener('change', () => { dirty = true; });
  function resize() {
    W = stage.clientWidth; Hh = stage.clientHeight; if (!W || !Hh) return;
    const was = aspect > 1.25; aspect = W / Hh; renderer.setSize(W, Hh, false); cam.aspect = aspect;
    cam.fov = 2 * Math.atan(Math.tan(rad(39.6) / 2) / Math.max(aspect, .92)) * 180 / Math.PI; cam.updateProjectionMatrix();
    labels.forEach(l => { l.w = l.h = 0; });
    if (was !== aspect > 1.25) toView(true); dirty = true;
  }

  /* 상태 */
  let hop = null;
  function paint() {
    mats.forEach(x => {
      const off = app.mode !== 'all' && x.g !== app.mode, tr = x.name.match(/tread_(\d)/);
      x.want.copy(x.base);
      if (x.g === 's8' && tr && app.mode === 's8' && +tr[1] > app.step) x.want.copy(ivory);
      if (off) x.want.lerp(pale, x.name === 'MAT_ink' ? .6 : .8);
    });
    news.forEach(o => { o.visible = app.mode === 'all' || app.mode === 'n5'; });
    /* '나'는 8단계 화면에서도 제 색을 지킵니다 */
    meMat.color.set('#16493A'); if (app.mode === 'p3' || app.mode === 'c8') meMat.color.lerp(pale, .8);
    flow.visible = app.mode === 'all'; dirty = true;
  }
  const meMat = me.material.clone(); me.traverse(o => { if (o.isMesh) o.material = meMat; });
  function moveMe(to) {
    if (app.reduce) { me.position.copy(to); hop = null; } else hop = { a: me.position.clone(), b: to.clone(), t0: performance.now() };
    dirty = true;
  }
  const spot = n => n === 8 ? home : stepPos(n);
  app.onMode = m => { paint(); moveMe(m === 's8' ? stepPos(0) : home); toView(); };
  app.onStep = n => { paint(); moveMe(spot(n)); };

  /* 계단을 직접 눌러도 같은 규칙 */
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(); let down = null;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || app.mode !== 's8') return;
    const r = canvas.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(pt, cam); const h = ray.intersectObject(model, true).find(x => /^S\d/.test(x.object.name)); if (h) app.tryStep(+h.object.name[1]);
  });

  const p = new THREE.Vector3(), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function drawLabels() {
    for (const l of labels) {
      let on = l.modes.includes(app.mode);
      if (on && l.step) on = W < 560 ? l.step === Math.max(app.step, 1) : l.step <= app.step + 1;
      l.el.classList.toggle('on', on); if (!on) continue;
      if (l.step) l.el.classList.toggle('dim', l.step > app.step);
      p.copy(l.pos()).project(cam);
      const w = l.w || (l.w = l.el.offsetWidth), h = l.h || (l.h = l.el.offsetHeight);
      const x = Math.min(W - w - 6, Math.max(6, (p.x + 1) / 2 * W - w / 2)), y = Math.min(Hh - h - 6, Math.max(6, (1 - p.y) / 2 * Hh - h / 2 - (l.lift || 0)));
      /* 좁은 화면의 단계 이름표는 하나뿐이라, 숫자와 말을 가리지 않게 왼쪽 위에 고정 */
      if (l.step && W < 560) { l.el.style.transform = 'translate(12px,12px)'; continue; }
      l.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
  }
  let last = 0, spin = 0, seen = true;
  function frame(ts) {
    if (!seen || document.hidden) return;
    const dt = Math.min(.05, (ts - last) / 1000); last = ts;
    let live = !app.reduce;
    if (tween) {
      const k = Math.min(1, (ts - tween.t0) / 1100), e = ease(k);
      /* 목표점 둘레를 돌아가며 이동 */
      const a = new THREE.Spherical().setFromVector3(tween.p0.clone().sub(tween.q0)), b = new THREE.Spherical().setFromVector3(tween.p.clone().sub(tween.t));
      let dth = b.theta - a.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
      ctl.target.lerpVectors(tween.q0, tween.t, e);
      cam.position.setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + dth * e)).add(ctl.target);
      if (k === 1) tween = null; live = true;
    }
    ctl.update();
    mats.forEach(x => { if (!x.m.color.equals(x.want)) { if (app.reduce) x.m.color.copy(x.want); else { x.m.color.lerp(x.want, 1 - Math.pow(.001, dt * 1.6)); live = true; } dirty = true; } });
    if (hop) {
      const k = Math.min(1, (ts - hop.t0) / 520); me.position.lerpVectors(hop.a, hop.b, ease(k)); me.position.y += Math.sin(Math.PI * k) * .7;
      if (k === 1) hop = null; live = true;
    }
    if (!app.reduce) {
      spin += dt * (app.mode === 'c8' ? .16 : .42);
      if (flow.visible) for (let i = 0; i < FLOW; i++) { loop.getPointAt(((i / FLOW) + ts / 46000) % 1, p); mtx.makeTranslation(p); flow.setMatrixAt(i, mtx); }
      if (news[0].visible) news.forEach((o, i) => { o.position.y = .25 + Math.max(0, Math.sin(ts / 520 + i * .75)) * .16; });
    } else if (flow.visible) for (let i = 0; i < FLOW; i++) { loop.getPointAt(i / FLOW, p); mtx.makeTranslation(p); flow.setMatrixAt(i, mtx); }
    flow.instanceMatrix.needsUpdate = true;
    N.RING_A.rotation.y = spin; N.RING_B.rotation.y = -spin;
    if (live || dirty) { renderer.render(scene, cam); drawLabels(); dirty = false; }
  }
  stage.insertBefore(canvas, box);
  resize(); paint(); mats.forEach(x => x.m.color.copy(x.want)); toView(true);
  me.position.copy(app.mode === 's8' ? spot(app.step) : home);
  new ResizeObserver(resize).observe(stage);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { labels.forEach(l => { l.w = l.h = 0; }); dirty = true; });
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; dirty = true; }).observe(stage);
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('is-live'));
  renderer.setAnimationLoop(frame);
  canvas.style.touchAction = 'pan-y';
  root.classList.add('is-live');
  root.__w3d = { scene, cam, ctl, N, app, renderer, VIEW, V, place };
}

const root = document.getElementById('w3d');
if (root) start(root);
