'use strict';
(async () => {
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const root = document.documentElement, space = $('#space'), stage = $('#stage'), panel = $('#panel'), labelsEl = $('#labels'), svg = labelsEl.querySelector('svg');

// ===== 1. Content. Each project is one Markdown file in projects/ (the list is projects/index.json). The copy below is only a fallback. =====
const BUILTIN = [
  {id: 'campus-radar', module: 'radar', port: 'front', title: 'Campus Radar', status: 'Beta', hue: '#6ad7ff', short: 'Friends on campus',
    tagline: 'See which of your friends are at TUHH right now.',
    points: ['Detects "on campus" automatically. GPS stays on the phone; the server only ever gets at uni, not at uni or hidden.', 'One status row per person, overwritten every time, so there is no location history to leak.', 'Android beta 1.1 added the Mensa menu and a library-card wallet; iPhone testers join through TestFlight.'],
    skills: ['React Native', 'Expo', 'TypeScript', 'Supabase', 'PostgreSQL', 'Row-level security'], crew: [],
    links: [['Code on GitHub', 'https://github.com/ahmedk282005/uni-radar'], ['Try the beta', 'https://ahmedk282005.github.io/uni-radar']]},
  {id: 'twinfloor', module: 'test-floor', port: 'truss', title: 'TwinFloor', status: 'Hackathon prototype', hue: '#ffb36b', short: 'Robot warehouse',
    tagline: 'A 3D warehouse twin where a Claude agent runs a simulated robot fleet.',
    points: ['Beat a simple "closest free robot" rule in 4 of 5 scenarios and tied the fifth.', 'A fast simulator with A* pathfinding moves the robots; the agent is only called when something happens.', 'Built in about 80 minutes at Claude Code Build Day Hamburg on 30 November 2026.'],
    skills: ['Python', 'FastAPI', 'WebSockets', 'Three.js', 'A* pathfinding', 'AI agents', 'pytest'], crew: ['Tom Stephan (simulator, scenarios, scoring)'],
    links: [['Code on GitHub', 'https://github.com/ahmedk282005/twinfloor']]},
  {id: 'twinspace', module: 'habitat', port: 'aft', title: 'TwinSpace', status: 'In development', hue: '#b9a4ff', short: 'Rooms in 3D',
    tagline: 'Turns phone photos of a room into a clickable 3D twin in one HTML file.',
    points: ['Claude Code builds the room from the photos, checks it against them and opens it in the browser.', 'Works offline: no server, no API key, and the photos stay in your folder.', 'A Playground to move, resize and recolour furniture, plus a printable floor plan.'],
    skills: ['Three.js', 'Python', 'Claude Code skills', 'SVG', 'unittest'], crew: [],
    links: [['Code on GitHub', 'https://github.com/ahmedk282005/twinspace']]}
];
const CATS = [
  ['Mobile apps', ['React Native', 'Expo', 'TypeScript'], '#6ad7ff'],
  ['Backend and data', ['Python', 'FastAPI', 'WebSockets', 'Supabase', 'PostgreSQL', 'Row-level security'], '#59f0a8'],
  ['3D and simulation', ['Three.js', 'A* pathfinding', 'SVG'], '#b9a4ff'],
  ['AI and testing', ['AI agents', 'Claude Code skills', 'pytest', 'unittest'], '#ffb36b']
];
// Read one project file: the lines between the two --- marks are its details (key: value), then the first paragraph is the tagline and the "- " lines are the points.
function parseProject(id, md) {
  const m = md.replace(/\r/g, '').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/); if (!m) return null;
  const p = {id, crew: [], links: [], points: [], skills: []};
  m[1].split('\n').forEach(line => { const i = line.indexOf(':'); if (i < 1) return; const k = line.slice(0, i).trim(), v = line.slice(i + 1).trim(); if (!v) return;
    if (k === 'link') { const j = v.indexOf('|'); if (j > 0) p.links.push([v.slice(0, j).trim(), v.slice(j + 1).trim()]); }
    else if (k === 'crew') p.crew.push(v); else if (k === 'skills') p.skills = v.split(',').map(x => x.trim()).filter(Boolean);
    else if (k === 'color') p.hue = v; else p[k] = v; });
  const paras = m[2].trim().split(/\n\s*\n/); p.tagline = (paras.find(x => !x.trim().startsWith('- ')) || '').replace(/\s+/g, ' ').trim();
  m[2].split('\n').forEach(l => { if (l.trim().startsWith('- ')) p.points.push(l.trim().slice(2)); });
  return p.title && p.tagline ? Object.assign({hue: '#dfe6f0', status: '', short: ''}, p) : null;
}
async function loadProjects() {
  try { const list = await (await fetch('projects/index.json', {cache: 'no-cache'})).json();
    const out = await Promise.all(list.map(async f => parseProject(f.replace(/\.md$/, ''), await (await fetch('projects/' + f, {cache: 'no-cache'})).text())));
    return out.length && out.every(Boolean) ? out : BUILTIN; } catch (e) { return BUILTIN; }
}
const PROJECTS = await loadProjects();
// Three modules are built into the station; a project names one of them with "module:" (and its port). A new project without one waits at the free port.
const BUILT = {radar: 'campus-radar', 'test-floor': 'twinfloor', habitat: 'twinspace'};
const DOCK = {}; PROJECTS.forEach(p => { if (BUILT[p.module] === p.id) DOCK[p.id] = {module: p.module, port: p.port}; });
const WAITING = PROJECTS.filter(p => !DOCK[p.id]);
const proj = id => PROJECTS.find(p => p.id === id);
const order = PROJECTS.filter(p => DOCK[p.id]).map(p => p.id);

// ===== 2. "Stable orbit": one switch that stops every animation =====
const reduce = matchMedia('(prefers-reduced-motion: reduce)'), calmBtn = $('#calm');
let calm = reduce.matches;
try { const v = localStorage.getItem('pf-calm'); if (v !== null) calm = v === '1'; } catch (e) {}
function setCalm(v) { calm = v; root.classList.toggle('calm', v); calmBtn.setAttribute('aria-pressed', String(v)); }
calmBtn.addEventListener('click', () => { setCalm(!calm); try { localStorage.setItem('pf-calm', calm ? '1' : '0'); } catch (e) {} });
setCalm(calm);

// ===== 3. Text version (always there, also the fallback without 3D) =====
$('#tlist').innerHTML = PROJECTS.map(p => `<article class="prow" style="--c:${p.hue}"><div><h3>${esc(p.title)}</h3><span class="st">${esc(p.status)}</span></div><div><p class="tag">${esc(p.tagline)}</p><ul>${p.points.map(t => `<li>${esc(t)}</li>`).join('')}</ul><p class="tech">${p.skills.map(esc).join(' · ')}</p>` +
  (p.crew.length ? `<p class="crew">Built with ${p.crew.map(esc).join(', ')}</p>` : '') + `<div class="acts">${p.links.map(([t, u], i) => `<a class="lnk${i ? '' : ' go'}" href="${esc(u)}">${esc(t)} ↗</a>`).join('')}</div></div></article>`).join('');
$('#tskills').innerHTML = CATS.map(([n, list, k]) => `<div style="--k:${k}"><h3><i></i>${esc(n)}</h3><ul>${list.map(s => `<li>${esc(s)}<span>${esc(PROJECTS.filter(p => p.skills.includes(s)).map(p => p.title).join(', '))}</span></li>`).join('')}</ul></div>`).join('');
const CV_READY = true; // false hides every CV link and the capsule label until the real PDF is in the folder
if (!CV_READY) root.classList.add('no-cv');
// CV download: a plain link on a normal website. Inside Claude, the page asks the viewer to save the file instead.
const CV = {file: 'cv.pdf', name: 'Ahmed-Khamis-CV.pdf', host: !!(window.claude && typeof window.claude.use === 'function'), save: null, buf: null};
if (CV.host) { root.classList.add('cv-wait');
  Promise.resolve(window.claude.use('downloads')).then(ns => ns && fetch(CV.file).then(r => r.ok ? r.arrayBuffer() : null).then(b => { if (b) { CV.save = ns; CV.buf = b; root.classList.remove('cv-wait'); } })).catch(() => {}); }
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-cv]'); if (!a || !CV.host) return; e.preventDefault(); if (!CV.save) return;
  const box = a.closest('.panel,.wrap'), note = box && box.querySelector('[data-cvnote]');
  CV.save.save({filename: CV.name, data: CV.buf.slice(0)}).then(() => { if (note) note.textContent = 'CV saved.'; }, er => { if (note) note.textContent = er && er.code === 'declined' ? '' : 'The CV could not be saved here. Please try again in a moment.'; }); });
const bar = $('#bar');
new IntersectionObserver(es => bar.classList.toggle('solid', !es[0].isIntersecting), {rootMargin: '-70px 0px 0px 0px'}).observe(space);

let renderer = null;
try { if (!window.THREE) throw new Error('three.js did not load'); renderer = new THREE.WebGLRenderer({antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance'}); }
catch (e) { console.warn(e); root.classList.add('no3d'); return; }

// ===== 4. Real sky maths for this moment: the Sun's position and Earth's rotation =====
const R = 6371, ALT = 420, D2R = Math.PI / 180, V3 = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), Y = V3(0, 1, 0);
const QS = new URLSearchParams(location.search), qTime = QS.get('time') && new Date(QS.get('time')); // ?time=2026-12-09T20:00Z shows any moment (for testing day and night)
const nowD = qTime && !isNaN(qTime) ? qTime : new Date(), Dn = nowD.getTime() / 864e5 + 2440587.5 - 2451545;
const GMST = ((280.46061837 + 360.98564736629 * Dn) % 360 + 360) % 360;
const sunEq = (() => { const g = (357.528 + .9856003 * Dn) * D2R, L = 280.46 + .9856474 * Dn, lam = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * D2R, e = (23.439 - 4e-7 * Dn) * D2R;
  return [Math.atan2(Math.cos(e) * Math.sin(lam), Math.cos(lam)) / D2R, Math.asin(Math.sin(e) * Math.sin(lam)) / D2R]; })();
function dirRD(ra, dec) { const a = ra * D2R, d = dec * D2R; return V3(Math.cos(d) * Math.cos(a), Math.sin(d), -Math.cos(d) * Math.sin(a)); }
const sunDir = dirRD(sunEq[0], sunEq[1]);
const HH0 = dirRD(9.99 + GMST, 53.55); // Hamburg, as seen from Earth's centre
// The station is parked 420 km above Egypt, over the Nile near Edfu. (A real station circles Earth every 93 minutes; this one stays put so Egypt stays in view.)
// It sits at the origin (keeps 3D maths precise); Earth's centre is straight below it.
const EG = {lat: +QS.get('lat') || 24.6, lon: +QS.get('lon') || 32.8, head: QS.get('head') ? +QS.get('head') : -.12}; // head: the main view looks a little west of north, up the Nile to Cairo and the delta
const Sd = dirRD(EG.lon + GMST, EG.lat);
const EC = Sd.clone().multiplyScalar(-(R + ALT));
const east0 = V3().crossVectors(Y, Sd).normalize(), north0 = V3().crossVectors(Sd, east0);
const PHI = .78 + Math.PI / 2 + EG.head; // turn the station so its main view faces north
const xs = north0.clone().multiplyScalar(Math.cos(PHI)).addScaledVector(east0, Math.sin(PHI)), east = V3().crossVectors(xs, Sd);
const qSt = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xs, Sd, east)), qInv = qSt.clone().invert();
// Night: is the station in Earth's shadow right now? Then the Sun is hidden and the station's own floodlights come on.
const hitsEarth = (o, d, r) => { const oc = o.clone().sub(EC), b = oc.dot(d), h = b * b - (oc.lengthSq() - r * r); return h > 0 && -b - Math.sqrt(h) > 0; };
const NIGHT = hitsEarth(V3(), sunDir, R + 20), GROUND = sunDir.dot(Sd); // GROUND: how high the Sun stands over Egypt (-1 midnight, 1 overhead)
const toCity = (lat, lon) => dirRD(lon + GMST, lat), EGH = toCity(26.8, 30.8); // EGH: the middle of Egypt
const toW = v => V3(v[0], v[1], v[2]).applyQuaternion(qSt).multiplyScalar(.001); // station metres -> world km
const toL = w => w.clone().multiplyScalar(1000).applyQuaternion(qInv);          // world km -> station metres
const phone = () => innerWidth <= 900;
const DPR = Math.min(devicePixelRatio || 1, 2);

renderer.setPixelRatio(DPR);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .0005, 4e5);
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const P = {};

function canvasTex(w, h, draw, rep, srgb) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb !== false) t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = maxAniso; return t; }
function kelvin(k) { const t = clamp(k, 1800, 30000) / 100; let r, g, b;
  r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -.1332); g = t <= 66 ? 99.47 * Math.log(t) - 161.1 : 288.1 * Math.pow(t - 60, -.0755); b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305;
  return [r, g, b].map(v => (clamp(v, 0, 255) / 255) * .62 + .38); }
const TONE = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n';
const NOISE = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * vn(p); p *= 2.03; a *= .5; } return s; }`;

// ===== 5. Space: reflections, 41,000 real stars, the Milky Way and the Sun =====
{
  const envTex = canvasTex(128, 64, (x, w, h) => { const img = x.createImageData(w, h), day = NIGHT ? .035 : Math.max(.12, GROUND);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) { const u = (px + .5) / w, v = 1 - (py + .5) / h, ph = (u - .5) * 2 * Math.PI, la = (v - .5) * Math.PI;
      const d = V3(Math.cos(ph) * Math.cos(la), Math.sin(la), Math.sin(ph) * Math.cos(la)), e = clamp((-d.dot(Sd) + .2) / .55, 0, 1), sn = Math.pow(Math.max(0, d.dot(sunDir)), 300);
      const c = [40, 68, 110].map(k => Math.min(255, k * day * e * e * (3 - 2 * e) * 1.6 + sn * 255));
      img.data.set([c[0], c[1], c[2], 255], (py * w + px) * 4); }
    x.putImageData(img, 0, 0); });
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(envTex).texture; pm.dispose();

  const raw = Uint8Array.from(atob(STARS_B64), c => c.charCodeAt(0)), dv = new DataView(raw.buffer), N = raw.length / 6;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), siz = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const ra = dv.getUint16(6 * i, true) / 65535 * 360, dec = dv.getInt16(6 * i + 2, true) / 32767 * 90, m = raw[6 * i + 4] / 25 - 1.5, bv = raw[6 * i + 5] / 100 - .5;
    const d = dirRD(ra, dec); pos[3 * i] = d.x * 1e5; pos[3 * i + 1] = d.y * 1e5; pos[3 * i + 2] = d.z * 1e5;
    const T = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)), c = kelvin(T), I = Math.min(2.4, Math.pow(10, -.4 * (m - 2) * .58));
    col[3 * i] = c[0] * I; col[3 * i + 1] = c[1] * I; col[3 * i + 2] = c[2] * I;
    siz[i] = clamp(4.1 - .45 * m, 1.2, 5.4);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); sg.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));
  P.starMat = new THREE.ShaderMaterial({uniforms: {gain: {value: 1}, px: {value: DPR}}, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aColor; attribute float aSize; uniform float px, gain; varying vec3 vC; void main(){ vC = aColor * gain; gl_PointSize = max(aSize * px, 1.6); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord - .5; float a = exp(-dot(q, q) * 14.); gl_FragColor = vec4(vC * a, 1.);' + TONE + '}'});
  P.stars = new THREE.Points(sg, P.starMat); P.stars.frustumCulled = false; P.stars.renderOrder = -10; scene.add(P.stars);

  const NGP = dirRD(192.859, 27.128), GC = dirRD(266.405, -28.936);
  P.mwMat = new THREE.ShaderMaterial({side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {ngp: {value: NGP}, gc: {value: GC}, gain: {value: 1}},
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 ngp, gc; uniform float gain; varying vec3 vD; ${NOISE}
      void main(){ vec3 d = normalize(vD); float b = asin(clamp(dot(d, ngp), -1., 1.)); vec3 e2 = normalize(cross(ngp, gc)); float l = atan(dot(d, e2), dot(d, gc));
        float band = exp(-pow(b / .17, 2.)) * (.3 + .7 * exp(-pow(l / 1.4, 2.))); float bulge = exp(-(pow(l / .4, 2.) + pow(b / .2, 2.)));
        float n1 = fbm(d * 7.), n2 = fbm(d * 19. + 3.), n3 = fbm(d * 48.); float dust = 1. - .85 * smoothstep(.42, .72, n1) * exp(-pow((b - .012) / .07, 2.));
        float m = (band * (.4 + n2 * .8 + n3 * .35) + bulge * .9) * dust;
        vec3 c = mix(vec3(.55, .62, .82), vec3(1., .85, .68), clamp(bulge * 1.6 + .15, 0., 1.)) * m * .07 * gain;
        gl_FragColor = vec4(c, 1.);${TONE}}`});
  { const rt = new THREE.WebGLCubeRenderTarget(phone() ? 256 : 512, {type: THREE.HalfFloatType}), cc = new THREE.CubeCamera(1, 2e5, rt), bake = new THREE.Scene(), m0 = P.mwMat.clone();
    m0.toneMapped = false; m0.blending = THREE.NoBlending; bake.add(new THREE.Mesh(new THREE.SphereGeometry(9e4, 96, 48), m0)); cc.update(renderer, bake); m0.dispose();
    P.mwMat = new THREE.ShaderMaterial({side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {mw: {value: rt.texture}, gain: {value: 1}},
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform samplerCube mw; uniform float gain; varying vec3 vD; void main(){ gl_FragColor = vec4(textureCube(mw, normalize(vD)).rgb * gain, 1.);${TONE}}`}); }
  P.mw = new THREE.Mesh(new THREE.SphereGeometry(9e4, 48, 24), P.mwMat); P.mw.frustumCulled = false; P.mw.renderOrder = -11; scene.add(P.mw);

  const sunTex = canvasTex(256, 256, (x, w) => { const c = w / 2, g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, '#fff'); g.addColorStop(.045, '#fffaf0'); g.addColorStop(.12, 'rgba(255,226,180,.42)'); g.addColorStop(.4, 'rgba(255,200,150,.06)'); g.addColorStop(1, 'rgba(255,200,150,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w); x.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 6; k++) { x.save(); x.translate(c, c); x.rotate(k * Math.PI / 3 + .3); const s = x.createLinearGradient(0, 0, c, 0); s.addColorStop(0, 'rgba(255,240,220,.55)'); s.addColorStop(1, 'rgba(255,240,220,0)'); x.fillStyle = s; x.fillRect(0, -.8, c, 1.6); x.rotate(Math.PI); x.fillRect(0, -.8, c, 1.6); x.restore(); } });
  P.sun = new THREE.Sprite(new THREE.SpriteMaterial({map: sunTex, blending: THREE.AdditiveBlending, depthWrite: false})); P.sun.scale.setScalar(1.6e4); scene.add(P.sun);
}

// ===== 6. Earth: NASA day map, city lights, real clouds, ocean glint and a thin atmosphere =====
const earthG = new THREE.Group(); earthG.position.copy(EC); scene.add(earthG);
const hhDir = () => HH0.clone().applyQuaternion(earthG.quaternion);
const hhWorld = alt => hhDir().multiplyScalar(R + (alt || 0)).add(EC);
const loading = {n: 0, need: 4};
{
  const big = renderer.capabilities.maxTextureSize >= 4096 && Math.max(innerWidth, innerHeight) * DPR > 1300;
  const loader = new THREE.TextureLoader();
  const earthU = {dayMap: {value: null}, lightsMap: {value: null}, waterMap: {value: null}, regDay: {value: null}, regAux: {value: null}, regOn: {value: 0}, sunDir: {value: sunDir}, ready: {value: 0}};
  const cloudU = {cloudMap: {value: null}, sunDir: {value: sunDir}, ready: {value: 0}};
  let eN = 0;
  const done = () => { if (++loading.n >= loading.need) { $('#loading').classList.add('gone'); } };
  const tex = (U, u, file, isEarth) => loader.load(file, t => { t.anisotropy = maxAniso; t.encoding = THREE.LinearEncoding; U[u].value = t; if (isEarth) { if (++eN === 3) earthU.ready.value = 1; } else cloudU.ready.value = 1; done(); }, undefined, () => done());
  tex(earthU, 'dayMap', big ? 'earth-day-4k.jpg' : 'earth-day-2k.jpg', 1); tex(earthU, 'lightsMap', big ? 'earth-lights-4k.jpg' : 'earth-lights-2k.jpg', 1); tex(earthU, 'waterMap', 'earth-water.jpg', 1);
  tex(cloudU, 'cloudMap', big ? 'clouds-4k.jpg' : 'clouds-2k.jpg', 0);
  // Egypt and its neighbours in 10 m detail (ESA WorldCover 2021 Sentinel-2 composite, scaled to about 500 m): loads after the globe, then fades in
  { let rN = 0; const reg = (u, f) => loader.load(f, t => { t.anisotropy = maxAniso; t.encoding = THREE.LinearEncoding; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; earthU[u].value = t; if (++rN === 2) P.regFade = 1; });
    reg('regDay', big ? 'egypt-day-4k.jpg' : 'egypt-day-2k.jpg'); reg('regAux', big ? 'egypt-aux-4k.jpg' : 'egypt-aux-2k.jpg'); P.earthU = earthU; }
  P.earthReady = () => earthU.ready.value > 0;
  const vtx = '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vUv; varying vec3 vN, vW, vP; void main(){ vUv = uv; vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;\n#include <logdepthbuf_vertex>\n}';
  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 128), new THREE.ShaderMaterial({uniforms: earthU, vertexShader: vtx,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform sampler2D dayMap, lightsMap, waterMap, regDay, regAux; uniform vec3 sunDir; uniform float ready, regOn; varying vec2 vUv; varying vec3 vN, vW, vP;
      void main(){\n#include <logdepthbuf_fragment>\n vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        vec3 day = pow(texture2D(dayMap, vUv).rgb, vec3(2.2)); float lights = pow(texture2D(lightsMap, vUv).r, 1.4), water = texture2D(waterMap, vUv).r;
        // inside 14-36 N, 22-44 E the sharp regional images take over, with a soft edge
        vec2 ru = vec2((vUv.x * 360. - 202.) / 22., (vUv.y * 180. - 104.) / 22.);
        float rw = regOn * smoothstep(0., .05, ru.x) * smoothstep(1., .95, ru.x) * smoothstep(0., .05, ru.y) * smoothstep(1., .95, ru.y);
        if (rw > 0.) { vec3 rd = pow(texture2D(regDay, ru).rgb, vec3(2.2)), ra = texture2D(regAux, ru).rgb;
          day = mix(day, rd, rw); water = mix(water, ra.r, rw); lights = mix(lights, pow(ra.g, 1.3) * 1.3, rw); }
        float ndl = dot(N, sunDir), lit = smoothstep(-.12, .18, ndl), mu = max(dot(N, V), 0.);
        vec3 col = day * (pow(max(ndl, 0.), .65) * 1.6 + .003);
        vec3 H = normalize(sunDir + V); col += vec3(1., .93, .8) * pow(max(dot(N, H), 0.), 160.) * water * .7 * smoothstep(0., .12, ndl);
        col += vec3(1., .66, .34) * lights * .95 * (1. - lit);
        // the air between the camera and the ground: a little extinction and blue haze, stronger the more slanted the view
        float air = 1. / max(mu, .035), sl = smoothstep(-.25, .2, ndl);
        col *= exp(-air * vec3(.012, .02, .036));
        vec3 haze = mix(vec3(1., .45, .2), vec3(.3, .55, 1.), smoothstep(-.05, .3, ndl)) * sl;
        col += haze * (1. - exp(-air * .045)) * .42;
        float fres = pow(1. - mu, 5.);
        col = mix(col, haze * .7, fres * .45);
        gl_FragColor = vec4(col * ready, 1.);${TONE}}`}));
  earth.rotation.y = GMST * D2R; earthG.add(earth);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R + 6, 256, 128), new THREE.ShaderMaterial({uniforms: cloudU, vertexShader: vtx, transparent: true, depthWrite: false,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform sampler2D cloudMap; uniform vec3 sunDir; uniform float ready; varying vec2 vUv; varying vec3 vN, vW, vP; ${NOISE}
      void main(){\n#include <logdepthbuf_fragment>\n vec3 N = normalize(vN); float ndl = dot(N, sunDir);
        float c = texture2D(cloudMap, vUv).r, amt = smoothstep(6000., 700., length(cameraPosition - vW));
        float n = amt > 0. ? .6 * vn(vP * .075) + .4 * vn(vP * .19) : .5;
        c = clamp((c - .05 - (n - .5) * .55 * amt) / .82, 0., 1.); c = c * c * (3. - 2. * c);
        vec3 tint = mix(vec3(1., .6, .36), vec3(1.), smoothstep(0., .3, ndl));
        vec3 col = tint * (pow(max(ndl, 0.), .7) * 1.08 + .006);
        gl_FragColor = vec4(col, c * .96 * ready);${TONE}}`}));
  clouds.rotation.y = GMST * D2R; clouds.renderOrder = 1; earthG.add(clouds);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R + 160, 192, 96), new THREE.ShaderMaterial({side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {sunDir: {value: sunDir}, R: {value: R}, Hs: {value: 22}, center: {value: EC}}, vertexShader: vtx,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform vec3 sunDir, center; uniform float R, Hs; varying vec2 vUv; varying vec3 vN, vW, vP;
      void main(){\n#include <logdepthbuf_fragment>\n vec3 co = cameraPosition - center, rd = normalize(vW - cameraPosition); float tc = max(dot(-co, rd), 0.); vec3 cp = co + rd * tc;
        float I = exp(-max(length(cp) - R, 0.) / Hs); float s = dot(normalize(cp), sunDir);
        vec3 c = mix(vec3(1., .42, .18), vec3(.35, .6, 1.), smoothstep(-.05, .35, s)) * smoothstep(-.3, .15, s);
        float h = length(cp) - R; vec3 glow = vec3(.3, 1., .42) * exp(-pow((h - 95.) / 7., 2.)) * .05 * (1. - smoothstep(-.15, .1, s));
        gl_FragColor = vec4(c * I * 1.3 + glow, 1.);${TONE}}`}));
  atm.position.copy(EC); atm.renderOrder = 2; scene.add(atm);

  const sun = new THREE.DirectionalLight(0xfff6ea, NIGHT ? 0 : 3.2); sun.position.copy(sunDir).multiplyScalar(.2); scene.add(sun, sun.target);
  sun.castShadow = !NIGHT; const SM = phone() ? 2048 : 4096; sun.shadow.mapSize.set(SM, SM);
  Object.assign(sun.shadow.camera, {left: -.043, right: .043, top: .043, bottom: -.043, near: .1, far: .32}); sun.shadow.bias = -.00012; sun.shadow.normalBias = .00002;
  // light reflected up from Earth: blue by day, faint orange from the cities at night
  const shine = new THREE.DirectionalLight(NIGHT ? 0xffb070 : 0x86aee0, NIGHT ? .05 : .18 + .55 * Math.max(0, GROUND)); shine.position.copy(Sd).multiplyScalar(-.2); scene.add(shine);
  scene.add(new THREE.AmbientLight(NIGHT ? 0x9fb4d8 : 0xffffff, NIGHT ? .07 : .06));
  if (NIGHT) renderer.toneMappingExposure = 1.2;
}

// ===== 7. The station, in metres like real flight hardware. Every part is a way into the site. =====
const st = new THREE.Group(); st.quaternion.copy(qSt); st.scale.setScalar(.001); scene.add(st);
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || st).add(m); return m; };
// Surface textures for the station, made in code: each one is a small height map that becomes a colour map, a normal map
// (so stitches, seams and creases catch the sunlight) and a roughness map (how shiny each spot is).
const TX = (() => { let s = 11; return () => (s = s * 16807 % 2147483647) / 2147483647; })(); // own random numbers, so the station layout stays the same
const TXS = phone() ? 512 : 1024;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function pnoise(S, L, seed) { // tileable value noise: an L x L grid of random values, smoothly blended, repeating every S pixels
  const g = new Float32Array(L * L); for (let i = 0; i < L * L; i++) g[i] = Math.sin((i + 1) * 12.9898 * seed) * 43758.5453 % 1;
  const v = (i, j) => Math.abs(g[((j % L + L) % L) * L + ((i % L + L) % L)]), out = new Float32Array(S * S), k = L / S;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i * k, y = j * k, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
    out[j * S + i] = (v(xi, yi) * (1 - u) + v(xi + 1, yi) * u) * (1 - w) + (v(xi, yi + 1) * (1 - u) + v(xi + 1, yi + 1) * u) * w; }
  return out; }
function texFrom(W, H, px, rep, srgb) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), img = x.createImageData(W, H); img.data.set(px); x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = maxAniso; if (srgb) t.encoding = THREE.sRGBEncoding; return t; }
function normalFrom(W, H, hgt, k, rep) { const px = new Uint8ClampedArray(W * H * 4), at = (i, j) => hgt[((j + H) % H) * W + ((i + W) % W)];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const dx = (at(i + 1, j) - at(i - 1, j)) * k, dy = (at(i, j + 1) - at(i, j - 1)) * k, l = Math.hypot(dx, dy, 1), o = (j * W + i) * 4;
    px[o] = (-dx / l * .5 + .5) * 255; px[o + 1] = (dy / l * .5 + .5) * 255; px[o + 2] = (1 / l * .5 + .5) * 255; px[o + 3] = 255; }
  return texFrom(W, H, px, rep); }
function grayTex(W, H, a, rep) { const px = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const v = a[i] * 255; px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; } return texFrom(W, H, px, rep); }
// MLI blankets: the white quilted insulation on real station modules. Panels of different sizes, each a little puffed up, stitched in a grid, with seams between them.
function mliSet(rep) {
  const S = TXS, hgt = new Float32Array(S * S), col = new Uint8ClampedArray(S * S * 4), rg = new Float32Array(S * S), sc = S / 1024;
  const cuts = (min, max) => { const a = [0]; while (S - a[a.length - 1] > max * sc) a.push(a[a.length - 1] + Math.round((min + TX() * (max - min)) * sc)); a.push(S); return a; };
  const cols = cuts(210, 420), lo = pnoise(S, 6, 1.7), mid = pnoise(S, 24, 2.9), fine = pnoise(S, 160, 3.1), E = 9 * sc, in2 = 13 * sc, sp = 11 * sc;
  for (let c = 0; c < cols.length - 1; c++) { const x0 = cols[c], x1 = cols[c + 1], rows = cuts(200, 420);
    for (let r = 0; r < rows.length - 1; r++) { const y0 = rows[r], y1 = rows[r + 1], tint = .8 + TX() * .13, warm = TX(), rough = .74 + TX() * .16, puff = .5 + TX() * .6, w = x1 - x0, h = y1 - y0;
      const ties = [[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 2 / 3]].map(([a, b]) => [x0 + a * w, y0 + b * h]);
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
        const dx = Math.min(i - x0, x1 - 1 - i), dy = Math.min(j - y0, y1 - 1 - j), pil = sstep(0, E, dx) * sstep(0, E, dy), n = j * S + i;
        const u = (i - x0) / w, v = (j - y0) / h, bul = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * puff;
        // a line of stitches just inside the edge, and four tie points that pull the quilt in
        const dl = Math.min(Math.abs(dx - in2), Math.abs(dy - in2)), onLine = (dx >= in2 - 1 && dy >= in2 - 1) ? 1 : 0, along = (dx - in2 < dy - in2 ? j : i) % sp < sp * .55 ? 1 : 0;
        let dim = onLine * along * Math.exp(-dl * dl / (2 * (1.1 * sc) ** 2)) * .6;
        ties.forEach(([tx, ty]) => { const d2 = (i - tx) ** 2 + (j - ty) ** 2; dim += Math.exp(-d2 / (2 * (5 * sc) ** 2)); });
        const f = fine[n] - .5, wr = mid[n] - .5;
        hgt[n] = .5 * pil + .22 * bul - .26 * dim + .03 * f + .07 * wr * pil + .06 * (lo[n] - .5);
        const sh = (.84 + .16 * pil) * (1 - .06 * dim) * (1 - .06 * lo[n]) * tint * (1 + .025 * f + .03 * wr), o = n * 4;
        col[o] = (233 + warm * 7) * sh; col[o + 1] = (231 + warm * 3) * sh; col[o + 2] = (230 - warm * 8) * sh; col[o + 3] = 255;
        rg[n] = clamp(rough + .08 * (1 - pil) + .05 * f, 0, 1); } } }
  return {map: texFrom(S, S, col, rep, true), normalMap: normalFrom(S, S, hgt, 4.5 / sc, rep), roughnessMap: grayTex(S, S, rg, rep)};
}
// Gold foil (Kapton): fine crumples that glint in the sun
function foilSet(rep) {
  const S = TXS / 2, a = pnoise(S, 16, 2.3), b = pnoise(S, 40, 5.9), c2 = pnoise(S, 96, 7.7), hgt = new Float32Array(S * S), rg = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) { const r1 = 1 - Math.abs(2 * a[i] - 1), r2 = 1 - Math.abs(2 * b[i] - 1); hgt[i] = .6 * r1 * r1 + .35 * r2 * r2 + .12 * c2[i]; rg[i] = clamp(.18 + .35 * (1 - r2) * c2[i] + .1 * a[i], 0, 1); }
  return {normalMap: normalFrom(S, S, hgt, 7, rep), roughnessMap: grayTex(S, S, rg, rep)};
}
// Brushed metal: fine streaks in one direction, so highlights stretch like on real machined aluminium
function brushedSet(rep) {
  const S = 256, rg = new Float32Array(S * S), hgt = new Float32Array(S * S), n = pnoise(S, 8, 4.4);
  const row = Array.from({length: S}, () => TX()); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, s = row[j] * .7 + row[(j + 1) % S] * .3; rg[k] = clamp(.4 + .06 * s + .08 * n[k], 0, 1); hgt[k] = s * .5; }
  return {roughnessMap: grayTex(S, S, rg, rep), normalMap: normalFrom(S, S, hgt, 1.2, rep)};
}
// Solar array blankets: dark cells under glass with silver contacts; each cell sits at a slightly different angle, so the array sparkles. The back is gold Kapton.
function cellSet() {
  const W = phone() ? 256 : 512, H = W * 4, cw = W / 64, col = new Uint8ClampedArray(W * H * 4), nrm = new Uint8ClampedArray(W * H * 4), back = new Uint8ClampedArray(W * H * 4), bord = Math.round(W * .02);
  const tilt = new Float32Array(64 * (H / cw) * 2).map(() => (TX() - .5) * .14), tone = new Float32Array(64 * (H / cw)).map(() => TX());
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 4, ci = Math.floor(i / cw), cj = Math.floor(j / cw), id = cj * 64 + ci, gx = i % cw, gy = j % cw;
    const panel = j % (cw * 6) < 1, gap = gx < 1 || gy < 1, edge = i < bord || i >= W - bord; let r, g, b, nx = 0, ny = 0;
    if (edge) { r = 168; g = 116; b = 54; } else if (panel) { r = 150; g = 156; b = 166; } else if (gap) { r = 72; g = 80; b = 94; }
    else { const t = tone[id]; r = 9 + t * 7; g = 13 + t * 8; b = 26 + t * 12; nx = tilt[id * 2]; ny = tilt[id * 2 + 1]; if (gy === Math.floor(cw / 2)) { r += 30; g += 32; b += 36; } }
    col[o] = r; col[o + 1] = g; col[o + 2] = b; col[o + 3] = 255; const l = Math.hypot(nx, ny, 1); nrm[o] = (nx / l * .5 + .5) * 255; nrm[o + 1] = (ny / l * .5 + .5) * 255; nrm[o + 2] = (1 / l * .5 + .5) * 255; nrm[o + 3] = 255;
    const bl = panel || gap ? .82 : 1; back[o] = 176 * bl; back[o + 1] = 124 * bl; back[o + 2] = 60 * bl; back[o + 3] = 255; }
  return {map: texFrom(W, H, col, null, true), normalMap: texFrom(W, H, nrm), back: texFrom(W, H, back, null, true)};
}
// Radiators: white panels with coolant tubes running along them
function radSet() {
  const W = 64, H = 768, P6 = H / 6, col = new Uint8ClampedArray(W * H * 4), hgt = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 4, jj = j % P6, seam = jj < 3, tube = Math.pow(Math.abs(Math.sin(jj / P6 * Math.PI * 9)), 8), v = seam ? 120 : 214 - tube * 12 + (i % 32 < 1 ? -18 : 0);
    col[o] = v; col[o + 1] = v - 1; col[o + 2] = v - 4; col[o + 3] = 255; hgt[j * W + i] = seam ? 0 : .35 + tube * .5; }
  return {map: texFrom(W, H, col, null, true), normalMap: normalFrom(W, H, hgt, 3)};
}
const M = {};
{
  M.mli = new THREE.MeshStandardMaterial({roughness: 1, metalness: 0, ...mliSet([2, 2])});
  const fs = foilSet([3, 3]), bs = brushedSet([1, 3]);
  M.foil = new THREE.MeshStandardMaterial({color: 0xdba650, metalness: 1, roughness: .8, normalScale: new THREE.Vector2(.55, .55), ...fs});
  M.metal = new THREE.MeshStandardMaterial({color: 0xb9bdc3, metalness: 1, roughness: 1, normalScale: new THREE.Vector2(.08, .08), ...bs});
  M.dark = new THREE.MeshStandardMaterial({color: 0x2b2e34, metalness: .55, roughness: .55});
  M.white = new THREE.MeshStandardMaterial({color: 0xe6e5e0, roughness: .42, metalness: 0, side: THREE.DoubleSide});
  const cs = cellSet(); P.cellBack = cs.back;
  M.cells = new THREE.MeshStandardMaterial({metalness: .15, roughness: .2, map: cs.map, normalMap: cs.normalMap, side: THREE.DoubleSide});
  M.cellBack = new THREE.MeshStandardMaterial({metalness: .35, roughness: .5, map: cs.back, normalMap: cs.normalMap, normalScale: new THREE.Vector2(.3, .3)});
  M.edge = new THREE.MeshStandardMaterial({color: 0x8a8e95, metalness: .8, roughness: .4});
  M.truss = new THREE.MeshStandardMaterial({color: 0xa4a8ae, metalness: .7, roughness: .45});
  const rs = radSet(); M.rad = new THREE.MeshStandardMaterial({roughness: .55, metalness: 0, ...rs, side: THREE.DoubleSide});
  M.glass = new THREE.MeshStandardMaterial({color: 0x9fb4c8, metalness: 1, roughness: .04, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide});
  M.warmGlass = new THREE.MeshStandardMaterial({color: 0x0a1018, metalness: 1, roughness: .06, emissive: 0xffa860, emissiveIntensity: NIGHT ? .9 : .25});
  M.rail = new THREE.MeshStandardMaterial({color: 0xd8b24a, metalness: .3, roughness: .5});
}
const PORTS = {front: [0, 0, 7], aft: [0, 0, -7], truss: [13, 5.35, 0], starboard: [2.1, 0, -2.5]};
const PICK = {}; // name -> group, for hover glow and clicks
{
  const core = add(new THREE.CylinderGeometry(2.1, 2.1, 14, 72), M.mli, 0, 0, 0); core.rotation.x = Math.PI / 2;
  [-7, -3.5, 0, 3.5, 7].forEach(z => add(new THREE.TorusGeometry(2.13, .09, 10, 72), M.metal, 0, 0, z));
  [-.7, .7, 2.4].forEach(a => add(new THREE.BoxGeometry(.06, .06, 12.6), M.rail, Math.sin(a) * 2.24, Math.cos(a) * 2.24, 0));
  // Egypt's flag, painted on the main module like the flags on real station modules
  const flagTex = canvasTex(360, 540, (x, w, h) => { x.translate(w, 0); x.rotate(Math.PI / 2); const W = h, H = w; // drawn sideways: the flag runs along the module
    [['#ce1126', 0], ['#ffffff', 1], ['#111111', 2]].forEach(([c, i]) => { x.fillStyle = c; x.fillRect(0, i * H / 3, W, H / 3 + 1); });
    x.save(); x.translate(W / 2, H / 2); const s = H / 3 / 100, gold = '#c09300'; x.scale(s, s); x.fillStyle = gold; x.strokeStyle = gold; x.lineJoin = 'round';
    // a simple Eagle of Saladin: spread wings, a shield on the chest, the head turned to one side, and the base plaque
    [-1, 1].forEach(k => { x.beginPath(); x.moveTo(k * 8, -22); x.quadraticCurveTo(k * 34, -34, k * 44, -12); x.lineTo(k * 40, 10); x.quadraticCurveTo(k * 26, 4, k * 10, 18); x.closePath(); x.fill(); });
    x.beginPath(); x.moveTo(-11, -24); x.lineTo(11, -24); x.lineTo(11, 16); x.quadraticCurveTo(0, 28, -11, 16); x.closePath(); x.fill();
    [['#ffffff', -7], ['#ffffff', 0], ['#ffffff', 7]].forEach(([c, dx], i) => { x.fillStyle = i === 1 ? '#ffffff' : '#ce1126'; x.fillRect(dx - 3, -18, 6, 28); });
    x.fillStyle = gold; x.beginPath(); x.arc(-2, -32, 8, 0, 7); x.fill(); x.beginPath(); x.moveTo(-9, -33); x.lineTo(-17, -29); x.lineTo(-9, -28); x.fill();
    x.fillRect(-12, 26, 24, 4); x.fillRect(-26, 33, 52, 6); x.restore(); }, null);
  const flag = add(new THREE.CylinderGeometry(2.114, 2.114, 1.6, 16, 1, true, 1.805, .507), new THREE.MeshStandardMaterial({map: flagTex, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2}), 0, 0, 5.25);
  flag.rotation.x = Math.PI / 2; flag.castShadow = false;
  add(new THREE.BoxGeometry(1.4, 2.6, 1.4), M.truss, 0, 3.3, 0);
  // the truss: a real lattice of struts, square frames every 1.5 m with diagonals (one instanced mesh, so the graphics card draws it in one go)
  { const L = 60, B = 1.5, n = 40, hw = .7, cy = 4.6, sts = [], c = [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]];
    for (let k = 0; k <= n; k++) { const x = -L / 2 + k * B; for (let q = 0; q < 4; q++) { const a = c[q], b = c[(q + 1) % 4]; sts.push([[x, a[0], a[1]], [x, b[0], b[1]], .04]); } }
    for (let k = 0; k < n; k++) { const x0 = -L / 2 + k * B, x1 = x0 + B; for (let q = 0; q < 4; q++) { const a = c[q], b = c[(q + 1) % 4]; sts.push(k % 2 ? [[x0, a[0], a[1]], [x1, b[0], b[1]], .03] : [[x0, b[0], b[1]], [x1, a[0], a[1]], .03]); } }
    c.forEach(a => sts.push([[-L / 2, a[0], a[1]], [L / 2, a[0], a[1]], .06]));
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), M.truss, sts.length), o = new THREE.Object3D();
    sts.forEach(([a, b, r], i) => { const A = V3(a[0], a[1] + cy, a[2]), Bv = V3(b[0], b[1] + cy, b[2]), d = Bv.clone().sub(A); o.position.copy(A).add(Bv).multiplyScalar(.5); o.quaternion.setFromUnitVectors(Y, d.clone().normalize()); o.scale.set(r, d.length(), r); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = im.receiveShadow = true; st.add(im);
    add(new THREE.BoxGeometry(L, .1, .5), M.dark, 0, cy - .2, 0); // utility tray with cables and pipes
    [-1, 1].forEach(s2 => add(new THREE.CylinderGeometry(.05, .05, L, 8), M.foil, 0, cy - .05, s2 * .16).rotation.z = Math.PI / 2);
    // equipment boxes mounted inside the truss bays, wrapped in insulation
    [[-25.5, 1], [-21, 0], [-9.75, 1], [-3.75, 0], [5.25, 1], [8.25, 0], [20.25, 1], [24.75, 0]].forEach(([x, f]) => { add(new THREE.BoxGeometry(1.3, .8, 1.1), f ? M.mli : M.foil, x, cy + .1, 0); add(new THREE.BoxGeometry(1.32, .06, 1.12), M.dark, x, cy + .52, 0); });
  }
  // solar wings turn to face the real Sun. Each blanket pair is one field of skills.
  const sunL = sunDir.clone().applyQuaternion(qInv);
  P.wingMats = []; const wings = new THREE.Group(); st.add(wings);
  [-1, 1].forEach((sx, wi) => { const w = new THREE.Group(); w.position.set(sx * 31.5, 4.6, 0); w.rotation.x = Math.atan2(sunL.z, sunL.y); wings.add(w);
    const mast = add(new THREE.CylinderGeometry(.2, .2, 36, 10), M.metal, 0, 0, 0, w); mast.rotation.x = Math.PI / 2; add(new THREE.BoxGeometry(1.3, 1.3, 1.3), M.dark, 0, 0, 0, w);
    [-1, 1].forEach((sz, si) => { const mat = M.cells.clone(); mat.userData.keep = true; P.wingMats[wi * 2 + si] = mat;
      [-1, 1].forEach(k => add(new THREE.BoxGeometry(5.4, .03, 16), [M.edge, M.edge, mat, M.cellBack, M.edge, M.edge], k * 2.95, 0, sz * 10, w));
      add(new THREE.BoxGeometry(11.4, .22, .5), M.edge, 0, 0, sz * 18.2, w); add(new THREE.BoxGeometry(11.4, .3, .6), M.dark, 0, 0, sz * 1.75, w); // blanket boxes at both ends
      [-1, 1].forEach(k => add(new THREE.CylinderGeometry(.012, .012, 16, 4), M.metal, k * 5.65, 0, sz * 10, w).rotation.x = Math.PI / 2); }); });
  [-1, 1].forEach(sx => { add(new THREE.BoxGeometry(8, 6, .08), M.rad, sx * 20, .8, 0); add(new THREE.BoxGeometry(8.2, .18, .3), M.truss, sx * 20, 3.85, 0); add(new THREE.CylinderGeometry(.12, .12, 1.2, 10), M.dark, sx * 20, 4.1, 0); });
  PICK.skills = wings;

  // --- Campus Radar: a radar module whose status light shows what the app shares
  const cr = new THREE.Group(); st.add(cr);
  const pod = add(new THREE.CylinderGeometry(2, 2, 8, 72), M.mli, 0, 0, 11, cr); pod.rotation.x = Math.PI / 2;
  [7.1, 15].forEach(z => add(new THREE.TorusGeometry(2.04, .1, 10, 72), M.metal, 0, 0, z, cr));
  const cap = add(new THREE.CylinderGeometry(1.1, 2, 1.2, 64), M.metal, 0, 0, 15.6, cr); cap.rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(.06, .06, 7.4), M.rail, 1.5, 1.4, 11, cr);
  add(new THREE.CylinderGeometry(.14, .2, 1.4, 14), M.metal, 0, 2.6, 12.4, cr);
  const radar = new THREE.Group(); radar.position.set(0, 3.42, 12.4); cr.add(radar);
  add(new THREE.CylinderGeometry(.36, .36, .3, 24), M.dark, 0, 0, 0, radar);
  const arrayMat = new THREE.MeshStandardMaterial({metalness: .35, roughness: .42, map: canvasTex(512, 96, (x, w, h) => { x.fillStyle = '#1b2433'; x.fillRect(0, 0, w, h); for (let i = 4; i < w - 8; i += 12) for (let j = 6; j < h - 8; j += 12) { x.fillStyle = '#3b4a63'; x.fillRect(i, j, 8, 8); x.fillStyle = 'rgba(160,190,230,.25)'; x.fillRect(i, j, 8, 2); } x.strokeStyle = '#8a93a0'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4); })});
  add(new THREE.BoxGeometry(3.6, .72, .12), arrayMat, 0, .58, 0, radar); add(new THREE.BoxGeometry(3.7, .09, .32), M.metal, 0, .17, 0, radar);
  add(new THREE.CylinderGeometry(.05, .05, .9, 8), M.metal, 0, 1.55, 15.4, cr);
  P.lampMat = new THREE.MeshStandardMaterial({color: 0x111111, emissive: 0x3ddc97, emissiveIntensity: 3, roughness: .3}); P.lampMat.userData.keep = true;
  P.lamp = add(new THREE.SphereGeometry(.2, 20, 14), P.lampMat, 0, 2.1, 15.4, cr); P.lamp.castShadow = false;
  P.radar = radar; PICK['campus-radar'] = cr;

  // --- Campus Radar beta: a backlit display on a short arm, with a QR code to the beta page (made with the segno library, error level Q)
  const QR = ["111111100101010111100110001111111","100000101110011110111000101000001","101110100001001000001100001011101","101110101011101100111100101011101","101110101010010111000000001011101","100000100011100000010111101000001","111111101010101010101010101111111","000000001001100110000011100000000","010111101011101001000010111011010","001110001010000011111001000011110","101011101101101100000111010011111","011100011110101100101011011100100","000110110001011011010001001100010","011000000111111101111001000001100","011100100001100111011010001001100","101001000011010000101010010101101","011001100000111100100000111111000","101100010001100010110000001010101","010111110100001011011111001101101","110100011110011101011010001011111","010100110011101011110001100101000","111111000011111001000101100110100","100000101010010011011101001001011","101000011000011111011011110001100","111110100110001101100010111111010","000000001101011000001010100010100","111111100010100001010011101010100","100000101110111010101011100011111","101110101011111110001101111110000","101110101101011010000011110100001","101110100011111100111011010111011","100000101000010010011000000111111","111111100010101000111011111110000"];
  const qrN = V3(Math.cos(.22) * Math.sin(1.22), Math.sin(.22), Math.cos(.22) * Math.cos(1.22)), qrX = Y.clone().cross(qrN).normalize(), qrP = V3(2, .6, 20.2);
  const qrG = new THREE.Group(); qrG.position.copy(qrP); qrG.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(qrX, qrN.clone().cross(qrX), qrN)); qrG.scale.setScalar(2); st.add(qrG); // a big backlit display, about 4 x 5.5 m
  add(new THREE.BoxGeometry(2.12, 2.72, .16), M.metal, 0, 0, -.09, qrG); add(new THREE.BoxGeometry(1.5, 1.2, .3), M.dark, 0, 0, -.3, qrG);
  const qrTex = canvasTex(1024, 1344, (x, w, h) => { x.fillStyle = '#0b1220'; x.fillRect(0, 0, w, h); x.scale(2, 2); w /= 2;
    const n = QR.length + 8, c = 11, x0 = (w - n * c) / 2, y0 = x0; x.fillStyle = '#eef4ff'; x.fillRect(x0, y0, n * c, n * c); x.fillStyle = '#05080f';
    QR.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '1') x.fillRect(x0 + (i + 4) * c, y0 + (j + 4) * c, c, c); });
    x.textAlign = 'center'; x.fillStyle = '#8fd0ff'; x.font = '600 33px "IBM Plex Mono", ui-monospace, monospace'; x.fillText('SCAN TO TRY THE BETA', w / 2, 556);
    x.fillStyle = '#c9d3e0'; x.font = '400 25px Inter, sans-serif'; x.fillText('Campus Radar · Android and iPhone', w / 2, 604); }, null);
  qrTex.wrapS = qrTex.wrapT = THREE.ClampToEdgeWrapping;
  // a soft glow around the display, like a bright screen photographed in the dark
  const qrGlow = add(new THREE.PlaneGeometry(3.2, 3.8), new THREE.MeshBasicMaterial({transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: .5, map: canvasTex(320, 380, (x, w, h) => {
    x.shadowColor = 'rgba(120,205,255,1)'; x.shadowBlur = 46; x.fillStyle = 'rgba(120,205,255,1)'; x.fillRect((w - 212) / 2, (h - 272) / 2, 212, 272); x.shadowBlur = 0; x.clearRect((w - 212) / 2, (h - 272) / 2, 212, 272); }, null)}), 0, 0, .004, qrG);
  qrGlow.castShadow = qrGlow.receiveShadow = false; qrGlow.renderOrder = 7;
  const qrScreen = add(new THREE.PlaneGeometry(1.94, 1.94 * 672 / 512), new THREE.MeshBasicMaterial({map: qrTex, toneMapped: false}), 0, 0, .002, qrG); qrScreen.castShadow = false;
  { const a = V3(.5, -.2, 16.3), b = qrP.clone().addScaledVector(qrN, -.8), arm = add(new THREE.CylinderGeometry(.11, .11, a.distanceTo(b), 10), M.metal, 0, 0, 0); arm.position.copy(a).add(b).multiplyScalar(.5); arm.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize()); }
  PICK.beta = qrG; P.qrG = qrG;

  // --- TwinFloor: a robotics test floor on the truss, 16 x 9 cells, three robots
  const tf = new THREE.Group(); tf.position.set(...PORTS.truss); st.add(tf);
  add(new THREE.BoxGeometry(5.3, .3, 3.2), M.dark, 0, .15, 0, tf);
  [[-2.55, -1.5], [2.55, -1.5], [-2.55, 1.5], [2.55, 1.5]].forEach(([x, z]) => add(new THREE.CylinderGeometry(.03, .03, .5, 8), M.rail, x, .55, z, tf));
  [[-1.5], [1.5]].forEach(([z]) => add(new THREE.BoxGeometry(5.1, .03, .03), M.rail, 0, .8, z, tf));
  [-2.55, 2.55].forEach(x => add(new THREE.BoxGeometry(.03, .03, 3), M.rail, x, .8, 0, tf));
  const floorMat = new THREE.MeshStandardMaterial({roughness: .75, metalness: .05, map: canvasTex(1024, 576, (x, w, h) => { x.fillStyle = '#9fa5ad'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { const v = 150 + rnd() * 30 | 0; x.fillStyle = `rgba(${v},${v + 3},${v + 8},.35)`; x.fillRect(rnd() * w, rnd() * h, 3, 3); }
    x.strokeStyle = 'rgba(60,66,76,.35)'; x.lineWidth = 2; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); } for (let j = 0; j <= 9; j++) { x.beginPath(); x.moveTo(0, j * 64); x.lineTo(w, j * 64); x.stroke(); }
    x.fillStyle = '#e6b52e'; x.fillRect(0, 0, w, 6); x.fillRect(0, h - 6, w, 6); x.fillRect(0, 0, 6, h); x.fillRect(w - 6, 0, 6, h);
    x.fillStyle = 'rgba(40,46,56,.55)'; x.font = '600 15px Inter, sans-serif'; ['A', 'B', 'C'].forEach((l, k) => x.fillText('DOCK ' + l, 10, [32, 288, 544][k])); }, null)});
  P.tfFloor = add(new THREE.PlaneGeometry(4.8, 2.7), floorMat, 0, .305, 0, tf); P.tfFloor.rotation.x = -Math.PI / 2; P.tfFloor.castShadow = false;
  const shelfMat = new THREE.MeshStandardMaterial({roughness: .7, metalness: .2, map: canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#4a5260'; x.fillRect(0, 0, w, h);
    const cols = ['#b98a5a', '#c99a66', '#a97c4f', '#d4b07c', '#5f86b8'];
    for (let r = 0; r < 3; r++) { x.fillStyle = '#e1a43a'; x.fillRect(0, r * 42 + 38, w, 4); for (let i = 0; i < 4; i++) { const bw = 46 + rnd() * 10, bh = 22 + rnd() * 10; x.fillStyle = cols[(r * 4 + i * 3) % 5]; x.fillRect(10 + i * 62, r * 42 + 38 - bh, bw, bh); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(10 + i * 62, r * 42 + 38 - bh, bw, 3); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(16 + i * 62, r * 42 + 44 - bh, 12, 7); } }
    x.fillStyle = '#e1a43a'; x.fillRect(0, 0, 5, h); x.fillRect(w - 5, 0, 5, h); x.fillRect(w / 2 - 2, 0, 4, h); })});
  const cx = i => (i - 7.5) * .3, cz = j => (j - 4) * .3;
  [[3, 4], [7, 8], [11, 12]].forEach(([i0, i1]) => [[1, 3], [5, 7]].forEach(([j0, j1]) => add(new THREE.BoxGeometry((i1 - i0 + 1) * .3 - .05, .48, (j1 - j0 + 1) * .3 - .05), shelfMat, (cx(i0) + cx(i1)) / 2, .31 + .24, (cz(j0) + cz(j1)) / 2, tf)));
  const robotMat = new THREE.MeshStandardMaterial({color: 0xff9a1f, roughness: .4, metalness: .1, emissive: 0x5a2a00, emissiveIntensity: .6});
  const ledMat = new THREE.MeshStandardMaterial({color: 0x111111, emissive: 0x7dfcc0, emissiveIntensity: 2});
  P.robots = [[0, 0], [0, 8], [15, 4]].map(([i, j]) => { const g = new THREE.Group(); tf.add(g);
    add(new THREE.CylinderGeometry(.125, .13, .1, 32), robotMat, 0, .05, 0, g); add(new THREE.CylinderGeometry(.1, .1, .02, 32), robotMat, 0, .11, 0, g); add(new THREE.CylinderGeometry(.025, .025, .03, 12), M.dark, 0, .13, .05, g);
    const l = add(new THREE.BoxGeometry(.06, .016, .016), ledMat, 0, .07, .128, g); l.castShadow = false;
    g.position.set(cx(i), .31, cz(j)); return {g, i, j, path: [], k: 0, f: 0, yaw: 0}; });
  P.tfPathMat = new THREE.MeshBasicMaterial({color: 0xffc061, transparent: true, opacity: .9, depthWrite: false});
  P.tfHover = new THREE.Mesh(new THREE.PlaneGeometry(.27, .27), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .22, depthWrite: false})); P.tfHover.rotation.x = -Math.PI / 2; P.tfHover.visible = false; tf.add(P.tfHover);
  P.tfMark = new THREE.Mesh(new THREE.RingGeometry(.08, .12, 40), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, depthWrite: false})); P.tfMark.rotation.x = -Math.PI / 2; P.tfMark.visible = false; tf.add(P.tfMark);
  const flood = new THREE.PointLight(0xfff1dd, NIGHT ? .95 : .55, .009, 1); flood.position.set(0, 3.2, 0); tf.add(flood);
  P.tf = tf; P.cx = cx; P.cz = cz; PICK.twinfloor = tf;

  // --- TwinSpace: a habitat module with a glass roof and a furnished room you can rearrange
  const hb = new THREE.Group(); hb.position.set(...PORTS.aft); st.add(hb);
  const W0 = .95, inner = new THREE.MeshStandardMaterial({color: 0xd9dde3, roughness: .7, side: THREE.BackSide, map: canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#e4e7ec'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b9bec7'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); } x.beginPath(); x.moveTo(0, 128); x.lineTo(w, 128); x.stroke(); }, [6, 2])});
  const shell = add(new THREE.CylinderGeometry(2.8, 2.8, 7.4, 96, 1, true, Math.PI + W0, 2 * Math.PI - 2 * W0), M.mli, 0, 0, -3.7, hb); shell.rotation.x = Math.PI / 2;
  const shellIn = add(new THREE.CylinderGeometry(2.74, 2.74, 7.4, 96, 1, true, Math.PI + W0, 2 * Math.PI - 2 * W0), inner, 0, 0, -3.7, hb); shellIn.rotation.x = Math.PI / 2;
  [-1, 1].forEach(s => add(new THREE.BoxGeometry(.16, .16, 7.4), M.metal, s * 2.77 * Math.sin(W0), 2.77 * Math.cos(W0), -3.7, hb));
  [0, -7.4].forEach(z => { add(new THREE.TorusGeometry(2.83, .11, 10, 96), M.metal, 0, 0, z, hb); const d = add(new THREE.CircleGeometry(2.8, 72), z ? M.mli : M.dark, 0, 0, z - (z ? .01 : -.01), hb); if (z) d.rotation.y = Math.PI; });
  const endIn = add(new THREE.CircleGeometry(2.74, 72), new THREE.MeshStandardMaterial({color: 0xdfe3e8, roughness: .7}), 0, 0, -7.36, hb); endIn.receiveShadow = true;
  const endIn0 = add(new THREE.CircleGeometry(2.74, 72), endIn.material, 0, 0, -.05, hb); endIn0.rotation.y = Math.PI;
  const glass = add(new THREE.CylinderGeometry(2.8, 2.8, 7.4, 48, 1, true, Math.PI - W0, 2 * W0), M.glass, 0, 0, -3.7, hb); glass.rotation.x = Math.PI / 2; glass.castShadow = glass.receiveShadow = false; glass.renderOrder = 6;
  [-.4, -7].forEach(z => { const r = add(new THREE.TorusGeometry(2.82, .06, 8, 32, 2 * W0), M.metal, 0, 0, z, hb); r.rotation.z = Math.PI / 2 - W0; });
  add(new THREE.BoxGeometry(5.0, .08, 7.3), new THREE.MeshStandardMaterial({color: 0x8d939c, roughness: .8}), 0, -1.26, -3.7, hb);
  const wood = new THREE.MeshStandardMaterial({roughness: .62, map: canvasTex(512, 512, (x, w, h) => { for (let r = 0; r < 16; r++) { let off = rnd() * 200; for (let s = 0; s < 3; s++) { const v = 150 + rnd() * 40 | 0; x.fillStyle = `rgb(${v + 30},${v},${v - 45})`; x.fillRect(off + s * 200 - 200, r * 32, 200, 31); x.fillStyle = 'rgba(80,50,20,.25)'; x.fillRect(off + s * 200 - 200, r * 32, 2, 31); } x.fillStyle = 'rgba(70,45,20,.35)'; x.fillRect(0, r * 32 + 31, w, 1); }
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(90,60,30,${rnd() * .12})`; x.fillRect(rnd() * w, rnd() * h, 30 + rnd() * 60, 1); } }, [2, 2])});
  const rf = add(new THREE.PlaneGeometry(4.2, 3.4), wood, 0, -1.214, -3.7, hb); rf.rotation.x = -Math.PI / 2; rf.castShadow = false;
  const wallM = new THREE.MeshStandardMaterial({color: 0xf3f0ea, roughness: .8}), winM = new THREE.MeshStandardMaterial({color: 0x7fb3e6, roughness: .1, metalness: .3, emissive: 0x2a5d8f, emissiveIntensity: NIGHT ? .6 : .25});
  const H0 = -1.22, WH = .5, z0 = -2.0, z1 = -5.4;
  const wall = (x0, x1, za, zb, m) => add(new THREE.BoxGeometry(Math.max(.06, x1 - x0), WH, Math.max(.06, zb - za)), m || wallM, (x0 + x1) / 2, H0 + WH / 2, (za + zb) / 2, hb);
  wall(-2.13, -1.7, z0 - .03, z0 + .03); wall(-1.7, -.1, z0 - .03, z0 + .03, winM); wall(-.1, 2.13, z0 - .03, z0 + .03);
  wall(-2.13, -.7, z1 - .03, z1 + .03); wall(.1, 2.13, z1 - .03, z1 + .03);
  wall(-2.13, -2.07, z1, z0); wall(2.07, 2.13, z1, z0);
  const fab = c => new THREE.MeshStandardMaterial({color: c, roughness: .92}), oak = new THREE.MeshStandardMaterial({color: 0xb9976b, roughness: .55}), blk = new THREE.MeshStandardMaterial({color: 0x24272c, roughness: .5});
  const lacq = new THREE.MeshStandardMaterial({color: 0x080809, roughness: .22, metalness: 0, envMapIntensity: .45}), brass = new THREE.MeshStandardMaterial({color: 0xc9a24a, metalness: .9, roughness: .3});
  const walnut = new THREE.MeshStandardMaterial({color: 0x5b3b25, roughness: .45}), seat = fab(0x2b2d33);
  const box = (g, w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, g);
  // chess pieces: turned on a lathe like real wooden ones (profile = radius and height in metres)
  const lathe = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, .0001), y)), 28);
  const arc = (cy, r, a0, a1, n) => Array.from({length: n + 1}, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * r, cy + Math.sin(a) * r]; });
  const base = [[0, 0], [.0165, 0], [.0165, .004], [.0145, .0056], [.0145, .007], [.0115, .0095]];
  const PG = {
    p: lathe([...base, [.0075, .018], [.0058, .026], [.0095, .028], [.0095, .03], [.006, .0315], ...arc(.0385, .0082, -1.15, Math.PI / 2, 8)]),
    r: lathe([...base, [.0105, .012], [.0094, .035], [.0125, .039], [.0125, .052], [.0088, .052], [.0088, .0475], [0, .0475]]),
    b: lathe([...base, [.008, .02], [.006, .036], [.0095, .039], [.0095, .041], [.006, .043], [.0086, .047], [.0091, .052], [.0074, .057], [.0038, .0605], [.0026, .0622], [.0031, .0638], [.0026, .0655], [.0012, .0668], [0, .067]]),
    q: lathe([...base, [.0088, .02], [.0066, .046], [.0112, .049], [.0112, .051], [.0072, .053], [.0086, .061], [.0118, .068], [.0092, .0692], [.0055, .0702], ...arc(.0735, .0036, -1.2, Math.PI / 2, 5)]),
    k: lathe([...base, [.0092, .02], [.0071, .051], [.0118, .054], [.0118, .056], [.0076, .058], [.0092, .067], [.0118, .073], [.0108, .0752], [0, .0758]]),
    n: lathe([...base, [.0108, .012], [.0114, .016], [0, .016]])
  };
  PG.head = (() => { const sh = new THREE.Shape(); [[-.0105, 0], [.0085, 0], [.0068, .010], [.0118, .019], [.0158, .0245], [.0148, .0292], [.0088, .0312], [.0058, .0352], [.0022, .0425], [-.0018, .0385], [-.0082, .0342], [-.0122, .0252], [-.0121, .012]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
    const g = new THREE.ExtrudeGeometry(sh, {depth: .0085, bevelEnabled: true, bevelThickness: .0016, bevelSize: .0014, bevelSegments: 2}); g.translate(0, .0155, -.00425); return g; })();
  const ivory = new THREE.MeshStandardMaterial({color: 0xede4d2, roughness: .36}), ebony = new THREE.MeshStandardMaterial({color: 0x1e1b19, roughness: .26, metalness: .05});
  function piece(t, white) { const g = new THREE.Group(), m = white ? ivory : ebony; add(PG[t], m, 0, 0, 0, g);
    if (t === 'n') { const h = add(PG.head, m, 0, 0, 0, g); h.rotation.y = white ? -Math.PI / 2 : Math.PI / 2; }
    if (t === 'k') { add(new THREE.BoxGeometry(.0042, .014, .0042), m, 0, .082, 0, g); add(new THREE.BoxGeometry(.011, .0042, .0042), m, 0, .0835, 0, g); }
    g.userData.piece = {t, white}; return g; }
  const FUR = [
    {n: 'Sofa', w: 200, h: 90, x: 60, y: 240, make(g) { const m = fab(0x51608c); add(new THREE.BoxGeometry(2, .42, .9), m, 0, .21, 0, g); add(new THREE.BoxGeometry(2, .42, .2), m, 0, .58, .35, g); [-1, 1].forEach(s => add(new THREE.BoxGeometry(.18, .26, .9), m, s * .91, .55, 0, g)); [-.5, .5].forEach(x => add(new THREE.BoxGeometry(.92, .1, .66), fab(0x5d6c98), x, .47, -.08, g)); }},
    {n: 'Table', w: 100, h: 55, x: 110, y: 145, make(g) { add(new THREE.BoxGeometry(1, .05, .55), oak, 0, .43, 0, g); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(new THREE.BoxGeometry(.05, .41, .05), oak, a * .45, .205, b * .22, g)); }},
    {n: 'Desk', w: 120, h: 60, x: 290, y: 15, make(g) { add(new THREE.BoxGeometry(1.2, .04, .6), new THREE.MeshStandardMaterial({color: 0xe9e6df, roughness: .5}), 0, .74, 0, g); [[-1], [1]].forEach(([a]) => add(new THREE.BoxGeometry(.04, .72, .56), blk, a * .56, .36, 0, g));
      add(new THREE.BoxGeometry(.56, .34, .03), blk, 0, 1.0, .2, g); add(new THREE.BoxGeometry(.53, .3, .005), new THREE.MeshStandardMaterial({color: 0x0d1626, emissive: 0x3b6fb0, emissiveIntensity: .5}), 0, 1.0, .184, g); add(new THREE.BoxGeometry(.06, .14, .06), blk, 0, .82, .2, g); }},
    {n: 'Shelf', w: 40, h: 150, x: 370, y: 150, note: 'Books below, finswimming medals on top.', make(g) {
      [0xd4af37, 0xc9ccd1, 0xd4af37, 0xcd7f32, 0xd4af37, 0xc9ccd1, 0xcd7f32].forEach((c, i) => { const z = -.62 + i * .2, m = new THREE.MeshStandardMaterial({color: c, metalness: 1, roughness: .28});
        add(new THREE.CylinderGeometry(.036, .036, .006, 24), m, -.04, 1.103, z, g); box(g, .14, .003, .028, fab([0x1d4fa3, 0xc8102e, 0x1d4fa3][i % 3]), .07, 1.101, z); }); add(new THREE.BoxGeometry(.4, 1.1, 1.5), oak, 0, .55, 0, g); add(new THREE.BoxGeometry(.3, .92, 1.42), new THREE.MeshStandardMaterial({color: 0x6e5338, roughness: .7}), -.06, .56, 0, g);
      [.3, .62, .92].forEach(y => { for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(.2, .2 + rnd() * .06, .08 + rnd() * .1), fab([0xc46a5a, 0x6f93c8, 0xd6c08a, 0x8bb59a][i % 4]), -.02, y + .12, -.6 + i * .24, g); }); }},
    // an upright piano against the window wall: 88 keys you can play, and a bench
    {n: 'Piano', w: 150, h: 112, x: 20, y: 0, make(g) {
      box(g, 1.5, 1.24, .3, lacq, 0, .62, .41); box(g, 1.5, .48, .27, lacq, 0, .98, .14); box(g, 1.4, .6, .05, lacq, 0, .32, .2); box(g, 1.54, .03, .58, lacq, 0, 1.255, .27);
      [-1, 1].forEach(s => { box(g, .05, 1.24, .56, lacq, s * .75, .62, .28); box(g, .06, .13, .34, lacq, s * .725, .665, -.06); box(g, .05, .6, .05, lacq, s * .725, .3, -.2); box(g, .07, .05, .3, lacq, s * .725, .025, -.08); });
      box(g, 1.4, .05, .26, lacq, 0, .645, -.08); box(g, 1.4, .1, .03, lacq, 0, .73, .03); box(g, 1.4, .02, .05, lacq, 0, .86, -.02);
      [-.07, 0, .07].forEach(x => box(g, .025, .012, .07, brass, x, .055, .14));
      const sheet = add(new THREE.PlaneGeometry(.44, .3), new THREE.MeshStandardMaterial({roughness: .9, map: canvasTex(512, 350, (x, w, h) => { x.fillStyle = '#f4efe2'; x.fillRect(0, 0, w, h); x.fillStyle = '#222'; x.font = 'italic 600 26px Georgia, serif'; x.textAlign = 'center'; x.fillText('Für Elise', w / 2, 40); x.font = '13px Georgia, serif'; x.fillText('L. van Beethoven', w / 2, 60);
        x.strokeStyle = '#555'; x.lineWidth = 1.2; for (let st2 = 0; st2 < 4; st2++) for (let l = 0; l < 5; l++) { const y = 92 + st2 * 64 + l * 7; x.beginPath(); x.moveTo(24, y); x.lineTo(w - 24, y); x.stroke(); }
        for (let st2 = 0; st2 < 4; st2++) for (let k = 0; k < 22; k++) { const y = 92 + st2 * 64 + ((k * 7) % 5) * 3.5, xx = 52 + k * 19; x.beginPath(); x.ellipse(xx, y + 4, 4.2, 3, -.4, 0, 7); x.fill(); x.fillRect(xx + 3.4, y - 18, 1.2, 22); } }, null)}), 0, 1.02, -.045, g);
      sheet.rotation.set(.22, Math.PI, 0); sheet.castShadow = false;
      add(new THREE.ConeGeometry(.04, .16, 4), walnut, .5, 1.35, .3, g).rotation.y = Math.PI / 4;
      // the keys: two instanced meshes (52 white, 36 black) so each key can move on its own
      const KW = 1.22 / 52, WK = [], BK = [], KX = {}; let wi = 0;
      for (let m = 21; m <= 108; m++) { if ([1, 3, 6, 8, 10].includes(m % 12)) { KX[m] = {x: .61 - wi * KW, b: 1, i: BK.length}; BK.push(m); } else { KX[m] = {x: .61 - (wi + .5) * KW, b: 0, i: WK.length}; WK.push(m); wi++; } }
      const wGeo = new THREE.BoxGeometry(KW - .0013, .022, .15); wGeo.translate(0, 0, -.075); const bGeo = new THREE.BoxGeometry(.0125, .02, .095); bGeo.translate(0, 0, -.0475);
      const wk = new THREE.InstancedMesh(wGeo, new THREE.MeshStandardMaterial({color: 0xf3f0e8, roughness: .32}), WK.length), bk = new THREE.InstancedMesh(bGeo, new THREE.MeshStandardMaterial({color: 0x121214, roughness: .28}), BK.length);
      [wk, bk].forEach(k => { k.castShadow = k.receiveShadow = true; k.frustumCulled = false; g.add(k); });
      const o = new THREE.Object3D();
      const setKey = (m, p) => { const k = KX[m]; o.position.set(k.x, k.b ? .70 : .681, -.05); o.rotation.set(-p * .075, 0, 0); o.updateMatrix(); (k.b ? bk : wk).setMatrixAt(k.i, o.matrix); (k.b ? bk : wk).instanceMatrix.needsUpdate = true; };
      for (let m = 21; m <= 108; m++) setKey(m, 0);
      // bench
      box(g, .72, .06, .3, lacq, 0, .48, -.41); box(g, .68, .035, .27, seat, 0, .525, -.41); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(g, .04, .45, .04, lacq, a * .31, .225, -.41 + b * .11));
      P.piano = {g, wk, bk, WK, BK, KX, setKey};
    }},
    // a chess table with a game in progress (the puzzle in the close-up view)
    {n: 'Chess', w: 60, h: 118, x: 240, y: 112, make(g) {
      box(g, .6, .04, .6, walnut, 0, .7, 0); add(new THREE.CylinderGeometry(.04, .05, .66, 16), walnut, 0, .35, 0, g); add(new THREE.CylinderGeometry(.22, .25, .03, 32), walnut, 0, .015, 0, g);
      box(g, .46, .02, .46, new THREE.MeshStandardMaterial({color: 0x3b2618, roughness: .4}), 0, .729, 0);
      const bt = add(new THREE.PlaneGeometry(.46, .46), new THREE.MeshStandardMaterial({roughness: .32, map: canvasTex(1024, 1024, (x, w) => { const b = w * .03 / .46, q = (w - 2 * b) / 8;
        x.fillStyle = '#3b2618'; x.fillRect(0, 0, w, w); x.translate(w, w); x.rotate(Math.PI);
        for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) { x.fillStyle = (f + r) % 2 ? '#e8d2ab' : '#8a5a37'; x.fillRect(b + f * q, b + (7 - r) * q, q, q); }
        x.fillStyle = '#d9c39a'; x.font = `600 ${b * .5}px Inter, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
        for (let i = 0; i < 8; i++) { x.fillText('abcdefgh'[i], b + (i + .5) * q, w - b / 2); x.fillText(String(i + 1), b / 2, b + (7 - i + .5) * q); } }, null)}), 0, .7395, 0, g);
      bt.rotation.x = -Math.PI / 2; bt.castShadow = false;
      [-1, 1].forEach(s => { add(new THREE.CylinderGeometry(.17, .17, .05, 32), seat, 0, .455, s * .42, g); add(new THREE.CylinderGeometry(.025, .03, .44, 12), M.metal, 0, .22, s * .42, g); add(new THREE.CylinderGeometry(.15, .16, .02, 24), M.metal, 0, .01, s * .42, g); });
      P.chess = {g, board: bt, piece};
    }},
    // calisthenics corner: a pull-up and dip station with gymnastic rings
    {n: 'Pull-up bar', w: 100, h: 60, x: 265, y: 272, note: 'Calisthenics is my workout. Up here a pull-up weighs nothing, so the real reps happen back on Earth.', make(g) {
      const steel = new THREE.MeshStandardMaterial({color: 0x1c1e22, roughness: .45, metalness: .6}), pad = fab(0x15161a), ringW = new THREE.MeshStandardMaterial({color: 0xc8955c, roughness: .5});
      [-1, 1].forEach(s => { box(g, .06, .05, .6, steel, s * .47, .025, 0); box(g, .05, 2.1, .05, steel, s * .47, 1.05, -.15); box(g, .05, .05, .42, steel, s * .47, .9, .06);
        box(g, .17, .04, .04, steel, s * .385, 1.15, -.15); const dip = add(new THREE.CylinderGeometry(.02, .02, .45, 12), steel, s * .3, 1.15, .07, g); dip.rotation.x = Math.PI / 2;
        box(g, .035, .5, .004, fab(0x2b2f36), s * .22, 1.82, -.15); add(new THREE.TorusGeometry(.095, .014, 10, 32), ringW, s * .22, 1.47, -.15, g); });
      const bar = add(new THREE.CylinderGeometry(.016, .016, 1.0, 16), M.metal, 0, 2.08, -.15, g); bar.rotation.z = Math.PI / 2;
      box(g, .34, .3, .06, pad, 0, 1.12, -.12);
    }},
    // the sunny spot under the glass roof: a beach towel, sunglasses and sunscreen
    {n: 'Towel', w: 50, h: 110, x: 310, y: 85, note: 'I love the sun and the beach, so the towel goes where the glass roof lets the most sunlight in. Sunscreen included.', make(g) {
      box(g, .5, .006, 1.1, new THREE.MeshStandardMaterial({roughness: .95, map: canvasTex(128, 512, (x, w, h) => { const cs = ['#1fb5c9', '#ffffff', '#ffc93c', '#ffffff']; for (let i = 0; i < 16; i++) { x.fillStyle = cs[i % 4]; x.fillRect(0, i * h / 16, w, h / 16 + 1); }
        x.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 2000; i++) x.fillRect(rnd() * w, rnd() * h, 1, 1); }, null)}), 0, .003, 0);
      const shades = new THREE.MeshStandardMaterial({color: 0x08080c, roughness: .08, metalness: .7});
      [-1, 1].forEach(s => add(new THREE.CylinderGeometry(.026, .026, .005, 20), shades, s * .034, .012, -.38, g)); box(g, .02, .004, .006, shades, 0, .013, -.38);
      [-1, 1].forEach(s => box(g, .004, .004, .12, shades, s * .06, .012, -.32));
      const tube = add(new THREE.CylinderGeometry(.022, .022, .13, 16), new THREE.MeshStandardMaterial({color: 0xff8a1f, roughness: .5}), .11, .024, .28, g); tube.rotation.z = Math.PI / 2;
      add(new THREE.CylinderGeometry(.012, .012, .03, 12), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .4}), .19, .024, .28, g).rotation.z = Math.PI / 2;
    }},
    // finswimming: a mono-fin and a pair of bi-fins leaning on the window wall (the medals are on the shelf)
    {n: 'Fins', w: 100, h: 20, x: 182, y: 0, note: 'I used to compete in finswimming, with bi-fins and a mono-fin, and won a lot of medals. Some of them are on top of the shelf.', make(g) {
      const blade = new THREE.MeshStandardMaterial({color: 0x1c3f78, roughness: .25, metalness: .3}), rubber = new THREE.MeshStandardMaterial({color: 0x15171b, roughness: .7});
      const mono = new THREE.Shape(); mono.moveTo(-.11, 0); mono.lineTo(.11, 0); mono.lineTo(.13, .22); mono.quadraticCurveTo(.3, .36, .35, .74); mono.quadraticCurveTo(0, .66, -.35, .74); mono.quadraticCurveTo(-.3, .36, -.13, .22); mono.closePath();
      const mg = new THREE.Group(); mg.position.set(-.13, .01, -.02); mg.rotation.x = .2; g.add(mg);
      add(new THREE.ExtrudeGeometry(mono, {depth: .008, bevelEnabled: false}), blade, 0, 0, 0, mg); box(mg, .24, .24, .07, rubber, 0, .12, .004);
      [.29, .41].forEach((x0, i) => { const bg = new THREE.Group(); bg.position.set(x0, .01, -.02); bg.rotation.set(.18, 0, i ? -.05 : .05); g.add(bg);
        const bs = new THREE.Shape(); bs.moveTo(-.045, 0); bs.lineTo(.045, 0); bs.lineTo(.06, .2); bs.lineTo(.09, .72); bs.quadraticCurveTo(0, .69, -.09, .72); bs.lineTo(-.06, .2); bs.closePath();
        add(new THREE.ExtrudeGeometry(bs, {depth: .006, bevelEnabled: false}), blade, 0, 0, 0, bg); box(bg, .1, .22, .06, rubber, 0, .11, .003); });
    }}
,
    // a fan rug for the Sidemen (lettering only, not their official logo artwork)
    {n: 'Sidemen', w: 110, h: 100, x: 0, y: 125, note: 'I love the Sidemen, so they get the rug in the middle of my room.', make(g) {
      const rug = new THREE.MeshStandardMaterial({roughness: .97, map: canvasTex(512, 466, (x, w, h) => { x.translate(w, h); x.rotate(Math.PI); // drawn turned round, so it reads the right way from the room view
        x.fillStyle = '#121214'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f2f2f2'; x.lineWidth = 7; x.strokeRect(22, 22, w - 44, h - 44); x.lineWidth = 2; x.strokeRect(36, 36, w - 72, h - 72);
        x.fillStyle = '#f2f2f2'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 72px Inter, "Arial Black", sans-serif'; x.fillText('SIDEMEN', w / 2, h / 2, w - 110);
        for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${TX() < .5 ? '255,255,255' : '0,0,0'},${TX() * .07})`; x.fillRect(TX() * w, TX() * h, 2, 2); } }, null)});
      box(g, 1.1, .008, 1.0, rug, 0, .004, 0); }}
  ];
  FUR.forEach(f => { f.g = new THREE.Group(); hb.add(f.g); f.make(f.g); f.g.userData.fur = f; });
  const il = new THREE.PointLight(0xffe2c0, NIGHT ? 1.1 : .6, .011, 1.2); il.position.set(0, 1.4, -3.7); hb.add(il);
  P.hb = hb; P.fur = FUR; P.room = {x0: -2.1, z0, H0}; PICK.twinspace = hb;

  // --- Free port: where the next project docks
  const fp = new THREE.Group(); fp.position.set(...PORTS.starboard); st.add(fp);
  const ad = add(new THREE.CylinderGeometry(1.2, 1.2, 2.4, 56), M.metal, 1.2, 0, 0, fp); ad.rotation.z = -Math.PI / 2;
  const rg = add(new THREE.TorusGeometry(1.24, .12, 10, 56), M.metal, 2.4, 0, 0, fp); rg.rotation.y = Math.PI / 2;
  const face = add(new THREE.CircleGeometry(1.16, 56), new THREE.MeshStandardMaterial({roughness: .6, map: canvasTex(256, 256, (x, w) => { x.fillStyle = '#2c3138'; x.fillRect(0, 0, w, w); x.strokeStyle = '#e8e8e8'; x.lineWidth = 10; x.beginPath(); x.moveTo(w / 2, 40); x.lineTo(w / 2, w - 40); x.moveTo(40, w / 2); x.lineTo(w - 40, w / 2); x.stroke(); x.beginPath(); x.arc(w / 2, w / 2, 70, 0, 7); x.stroke(); })}), 2.42, 0, 0, fp); face.rotation.y = Math.PI / 2;
  P.beacon = add(new THREE.SphereGeometry(.16, 16, 12), new THREE.MeshStandardMaterial({color: 0x0a2a18, emissive: 0x5fd49a, emissiveIntensity: 2}), 2.3, 1.3, 0, fp); P.beacon.material.userData.keep = true; P.beacon.castShadow = false;
  PICK.next = fp;

  // --- Cupola: the crew window that looks down towards Hamburg
  const cu = new THREE.Group(); cu.position.set(0, -2.05, 2.6); st.add(cu);
  add(new THREE.CylinderGeometry(1.5, 1.5, .5, 48), M.metal, 0, -.25, 0, cu);
  add(new THREE.CylinderGeometry(1.05, 1.5, .9, 6), M.dark, 0, -.95, 0, cu);
  const cg = add(new THREE.CylinderGeometry(.98, 1.42, .78, 6, 1, true), M.warmGlass, 0, -.95, 0, cu); cg.scale.setScalar(1.04);
  const bot = add(new THREE.CircleGeometry(.98, 6), M.warmGlass, 0, -1.41, 0, cu); bot.rotation.x = Math.PI / 2;
  PICK.about = cu;

  // --- Comms dish: the contact point
  const cd = new THREE.Group(); cd.position.set(-13, 5.35, 0); st.add(cd);
  add(new THREE.BoxGeometry(1.3, .3, 1.3), M.dark, 0, .15, 0, cd); add(new THREE.CylinderGeometry(.13, .17, 2.6, 14), M.metal, 0, 1.6, 0, cd);
  const piv = new THREE.Group(); piv.position.set(0, 3.1, 0); cd.add(piv); add(new THREE.SphereGeometry(.3, 16, 12), M.metal, 0, 0, 0, piv);
  const dish = new THREE.Group(); dish.rotation.x = Math.PI / 2; dish.position.z = .25; piv.add(dish);
  const prof = []; for (let i = 0; i <= 20; i++) { const r = i / 20 * 1.8; prof.push(new THREE.Vector2(r, r * r / 6.4)); }
  add(new THREE.LatheGeometry(prof, 72), M.white, 0, 0, 0, dish).receiveShadow = false; // a thin two-sided dish shadows itself in stripes, so it only casts shadows
  for (let a = 0; a < 3; a++) { const p0 = V3(1.75 * Math.cos(a * 2.094), .48, 1.75 * Math.sin(a * 2.094)), p1 = V3(0, 1.3, 0), len = p0.distanceTo(p1);
    const s1 = add(new THREE.CylinderGeometry(.03, .03, len, 6), M.metal, 0, 0, 0, dish); s1.position.copy(p0).add(p1).multiplyScalar(.5); s1.quaternion.setFromUnitVectors(Y, p1.clone().sub(p0).normalize()); }
  add(new THREE.CylinderGeometry(.11, .16, .32, 14), M.foil, 0, 1.38, 0, dish);
  P.dish = piv; PICK.contact = cd;

  // --- Cargo capsule: it brought up my CV
  const cv = new THREE.Group(); cv.position.set(2.1, 0, 3.3); st.add(cv);
  const cyl = (r1, r2, len, m, x0, open) => { const c = add(new THREE.CylinderGeometry(r2, r1, len, 64, 1, !!open), m, x0 + len / 2, 0, 0, cv); c.rotation.z = -Math.PI / 2; return c; };
  cyl(.85, .85, .5, M.metal, 0); cyl(1.3, 1.3, 3.4, M.mli, .5); cyl(1.3, 1.08, .45, M.metal, 3.9); cyl(1.08, 1.08, 1.35, M.foil, 4.35); cyl(.2, .4, .45, M.dark, 5.7);
  [.5, 3.9].forEach(x => { const t = add(new THREE.TorusGeometry(1.32, .07, 8, 64), M.metal, x, 0, 0, cv); t.rotation.y = Math.PI / 2; });
  const decal = add(new THREE.CylinderGeometry(1.312, 1.312, 1.7, 32, 1, true, -1.05, 1.3), new THREE.MeshStandardMaterial({roughness: .8, transparent: true, map: canvasTex(512, 512, (x, w, h) => { x.clearRect(0, 0, w, h);
    x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 2); x.fillStyle = '#1d2a44'; x.font = '700 250px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CV', 0, -10);
    x.font = '600 44px Inter, sans-serif'; x.fillText('A. KHAMIS', 0, 150); x.restore(); }, null)}), 2.2, 0, 0, cv);
  decal.rotation.z = -Math.PI / 2; decal.castShadow = false;
  [-1, 1].forEach(s => { add(new THREE.CylinderGeometry(.05, .05, 1.1, 8), M.metal, 5.0, 0, s * 1.55, cv).rotation.x = Math.PI / 2;
    const wing = M.cells.clone(); add(new THREE.BoxGeometry(1.05, .04, 3.1), wing, 5.0, 0, s * 3.6, cv); });
  P.cvCap = cv; PICK.cv = cv;

  // --- Night: floodlights on the modules and navigation lights, as on real spacecraft
  if (NIGHT) {
    [[3.5, 3.6, 11, 1.1, .016], [3.4, 3.4, -1.5, .9, .014], [2.8, 2.6, -10, .8, .012], [-11.5, 7.6, 1.6, .7, .009], [6.5, 2.6, 4.5, .7, .01]].forEach(([x, y, z, i, d]) => { const l = new THREE.PointLight(0xfff0dc, i, d, 1.2); l.position.set(x, y, z); st.add(l); });
    const glowTex = canvasTex(64, 64, (x, w) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.2, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
    P.navLights = [[-30.2, 4.6, 0, 0xff3a2a], [30.2, 4.6, 0, 0x3aff7a], [0, 0, 16.35, 0xffffff]].map(([x, y, z, c]) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false}));
      sp.position.set(x, y, z); sp.scale.setScalar(1.6); st.add(sp); add(new THREE.SphereGeometry(.12, 12, 8), new THREE.MeshBasicMaterial({color: c}), x, y, z).castShadow = false; return sp; });
  }

  // every clickable part gets its own materials, so it can glow when you point at it
  Object.entries(PICK).forEach(([name, g]) => { g.userData.go = name; const mats = new Set();
    g.traverse(o => { if (!o.isMesh) return; const one = !Array.isArray(o.material), ms = (one ? [o.material] : o.material).map(m => m.userData.keep ? m : m.clone()); o.material = one ? ms[0] : ms; ms.forEach(m => mats.add(m)); });
    g.userData.mats = [...mats].filter(m => m.emissive); g.userData.mats.forEach(m => { m.userData.e0 = m.emissive.clone(); m.userData.ei0 = m.emissiveIntensity; }); });
  P.crMats = PICK['campus-radar'].userData.mats.filter(m => m !== P.lampMat);
}
const HL = new THREE.Color(0x2a4a70);
let hovered = null;
function glow(name, on) { const g = PICK[name]; if (!g) return; g.userData.glow = on; g.userData.mats.forEach(m => { if (m.userData.keep) return; m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.ei0; if (on) { m.emissive.add(HL); m.emissiveIntensity = Math.max(1, m.userData.ei0); } }); }

// Reflections: once Earth's maps have loaded, a camera at the station takes a 360-degree picture of Earth and sky (with the station hidden).
// Metal, foil and solar cells then reflect the real blue Earth below them instead of a guess.
function captureEnv() {
  const rt = new THREE.WebGLCubeRenderTarget(phone() ? 128 : 256, {type: THREE.HalfFloatType}), cc = new THREE.CubeCamera(1, 4e5, rt);
  const sunP = P.sun.position.clone(), vis = rocks.map(r => r.m.visible); st.visible = false; rocks.forEach(r => { r.m.visible = false; });
  P.stars.position.set(0, 0, 0); P.mw.position.set(0, 0, 0); P.sun.position.copy(sunDir).multiplyScalar(8e4);
  cc.update(renderer, scene);
  st.visible = true; rocks.forEach((r, i) => { r.m.visible = vis[i]; }); P.sun.position.copy(sunP);
  const pm = new THREE.PMREMGenerator(renderer), old = scene.environment; scene.environment = pm.fromCubemap(rt.texture).texture; pm.dispose(); rt.dispose(); if (old) old.dispose();
}

// ===== 8. Meteors burning up in the atmosphere below, and a few meteoroids drifting past at the start =====
const meteors = [];
{
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('aE', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 1]), 1)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array([-1, 1, -1, 1]), 1)); g.setIndex([0, 1, 2, 2, 1, 3]);
  for (let i = 0; i < 3; i++) { const mat = new THREE.ShaderMaterial({uniforms: {A: {value: V3()}, B: {value: V3()}, life: {value: 0}, w: {value: 2 * DPR}, res: {value: new THREE.Vector2(1, 1)}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute float aE, aS; uniform vec3 A, B; uniform float w; uniform vec2 res; varying vec2 vQ;
        void main(){ vec4 ca = projectionMatrix * viewMatrix * vec4(A, 1.), cb = projectionMatrix * viewMatrix * vec4(B, 1.);
          vec2 sa = ca.xy / ca.w * res, sb = cb.xy / cb.w * res; vec2 d = normalize(sb - sa + vec2(1e-4)); vec2 n = vec2(-d.y, d.x);
          vec4 c = mix(ca, cb, aE); c.xy += n * aS * 2. * w / res * c.w; vQ = vec2(aE, aS); gl_Position = c;\n#include <logdepthbuf_vertex>\n}`,
      fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform float life; varying vec2 vQ;
        void main(){\n#include <logdepthbuf_fragment>\n float a = pow(vQ.x, 2.4) * pow(1. - abs(vQ.y), 1.6) * life;
          vec3 c = mix(vec3(.45, 1., .62), vec3(1., .97, .9), smoothstep(.55, 1., vQ.x)); gl_FragColor = vec4(c * a * 2.6, 1.);${TONE}}`});
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); meteors.push({m, t: 0, dur: 1, p0: V3(), p1: V3()}); }
}
let metWait = 2.5;
const raySphere = (o, d, c, r) => { const oc = o.clone().sub(c), b = oc.dot(d), h = b * b - (oc.lengthSq() - r * r); if (h < 0) return null; const t = -b - Math.sqrt(h); return t > 0 ? o.clone().addScaledVector(d, t) : null; };
function spawnMeteor() {
  const free = meteors.find(x => !x.m.visible); if (!free) return;
  const ry = new THREE.Raycaster(); ry.setFromCamera(new THREE.Vector2(Math.random() * 1.6 - .8, Math.random() * 1.1 - .95), camera);
  const p = raySphere(ry.ray.origin, ry.ray.direction, EC, R + 95); if (!p) return;
  const up = p.clone().sub(EC).normalize(), t = V3().crossVectors(up, V3(Math.random() - .5, Math.random() - .5, Math.random() - .5)).normalize();
  const L = 50 + Math.random() * 110; free.p0.copy(p); free.p1.copy(p).addScaledVector(t, L).sub(EC).setLength(R + 72).add(EC);
  free.t = 0; free.dur = .5 + Math.random() * .6; free.m.visible = true;
}
function updateMeteors(dt) {
  const w = renderer.domElement.width, h = renderer.domElement.height;
  meteors.forEach(x => { if (!x.m.visible) return; x.t += dt; const k = x.t / x.dur; if (k >= 1) { x.m.visible = false; return; }
    const u = x.m.material.uniforms; u.res.value.set(w, h); u.B.value.lerpVectors(x.p0, x.p1, k); u.A.value.lerpVectors(x.p0, x.p1, Math.max(0, k - .4)); u.life.value = Math.min(1, k * 6) * (1 - k * k); });
  if (calm || cam.view === 'intro' || cam.intro) return;
  metWait -= dt; if (metWait < 0) { spawnMeteor(); metWait = 1.8 + Math.random() * 3.5; }
}
const rocks = [];
// value noise in JS for the rock shapes
const hsh = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
function vnoise(x, y, z) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t, c = (i, j, k) => hsh(xi + i, yi + j, zi + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w); }
function rockGeo(s0) { const g = new THREE.SphereGeometry(1, 96, 64), p = g.attributes.position, v = V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = v.clone().multiplyScalar(1.4).addScalar(s0 * 3.1);
    let n = 0, a = .5, f = 1; for (let o = 0; o < 5; o++) { n += a * (vnoise(q.x * f, q.y * f, q.z * f) - .5); a *= .5; f *= 2.1; }
    const cr = Math.max(0, .5 - vnoise(q.x * 2.3 + 9, q.y * 2.3, q.z * 2.3)) * .5; // shallow craters
    v.multiplyScalar(1 + n * .75 - cr); v.y *= .78; v.x *= 1.1; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g; }

// ===== 9. Camera: smooth flights between views, drag to look around =====
// views: where the camera looks (station metres), its angle around and above that point, and its distance (laptop, phone)
const VIEWS = {
  station: {t: [0, 1.5, 0], yaw: .78, pitch: .34, d: 84, dP: 150},
  'campus-radar': {t: [0, 1.6, 12.6], tP: [1, 1.4, 16.6], yaw: 1.22, pitch: .34, d: 28, dP: 44},
  twinfloor: {t: [13, 5.6, .1], yaw: .28, pitch: .98, d: 8.4, dP: 12.5},
  twinspace: {t: [0, -1.2, -10.7], yaw: Math.PI, pitch: 1.2, d: 9.2, dP: 13.5},
  next: {t: [3.8, 0, -2.5], yaw: 1.4, pitch: .3, d: 12, dP: 19},
  contact: {t: [-13, 7.2, 0], yaw: -.85, pitch: .22, d: 11.5, dP: 23},
  skills: {t: [5, 3.5, 0], yaw: .62, pitch: .62, d: 96, dP: 165},
  about: {hamburg: true, d: 8200, dP: 14000},
  cv: {t: [4.8, .2, 3.3], yaw: .62, pitch: .3, d: 17, dP: 29},
  beta: {t: [2, .6, 20.2], tP: [2, 1.5, 20.2], yaw: 1.22, pitch: .22, d: 10.6, dP: 19},
  piano: {fur: 4, off: [0, .78, -.15], yaw: Math.PI, pitch: .42, d: 2.6, dP: 3.8},
  chess: {fur: 5, off: [0, .74, 0], yaw: Math.PI, pitch: .98, d: 1.3, dP: 2.05}
};
const CLOSE = {piano: 1, chess: 1}; // close-ups inside the habitat
const furW = (i, off) => { const p = P.fur[i].g.position; return toW([PORTS.aft[0] + p.x + off[0], PORTS.aft[1] + p.y + off[1], PORTS.aft[2] + p.z + off[2]]); };
const cam = {view: 'intro', t: 1, dur: 1, from: null, plan: null, aim: null, base: null, dy: 0, dp: 0, tdy: 0, tdp: 0, ox: 0, oy: 0, intro: false};
let introPose = null;
function viewPose(name, dy, dp) {
  if (name === 'intro') return introPose;
  const v = VIEWS[name], d = phone() ? v.dP : v.d;
  if (v.hamburg) { const h = hhDir().add(EGH).normalize(), north = Y.clone().addScaledVector(h, -h.dot(Y)).normalize(), ea = V3().crossVectors(north, h);
    const a = .38 + clamp(dp, -.25, .4), b = dy, look = h.clone().multiplyScalar(R).add(EC);
    const off = h.clone().multiplyScalar(Math.cos(a)).addScaledVector(north, -Math.sin(a) * Math.cos(b)).addScaledVector(ea, Math.sin(a) * Math.sin(b));
    return {pos: look.clone().addScaledVector(off, d), look, up: north.clone().multiplyScalar(Math.cos(a)).addScaledVector(h, Math.sin(a)).normalize()}; }
  const yaw = v.yaw + dy, pitch = clamp(v.pitch + dp, -.1, 1.32), look = v.fur != null ? furW(v.fur, v.off) : toW(phone() && v.tP ? v.tP : v.t); // tP: a different centre for narrow screens
  const off = V3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)).applyQuaternion(qSt).multiplyScalar(d * .001);
  return {pos: look.clone().add(off), look, up: Sd.clone()};
}
function slerpV(u, v, t) { const d = clamp(u.dot(v), -1, 1), A = Math.acos(d); if (A < 1e-5) return u.clone().lerp(v, t).normalize();
  const s = Math.sin(A); return u.clone().multiplyScalar(Math.sin((1 - t) * A) / s).addScaledVector(v, Math.sin(t * A) / s); }
function blend(A, B, t) { // fallback only: turn around the new target while the distance changes on a log scale, like a zoom
  const ra = A.pos.clone().sub(B.look), rb = B.pos.clone().sub(B.look), da = ra.length(), db = rb.length();
  const pos = B.look.clone().add(slerpV(ra.normalize(), rb.normalize(), t).multiplyScalar(Math.exp(Math.log(da) * (1 - t) + Math.log(db) * t)));
  // the view turns from the old target to the new one as seen from where the camera is now, so the destination is never lost
  const la = A.look.clone().sub(pos).normalize(), lb = B.look.clone().sub(pos).normalize();
  return {pos, look: pos.clone().add(slerpV(la, lb, t)), up: A.up.clone().lerp(B.up, t).normalize()};
}
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
// the last pose applyPose was given (before the mouse parallax), so a new flight starts from the true target, without a jump
function curPose() { if (cam.base) return {pos: cam.base.pos.clone(), look: cam.base.look.clone(), up: cam.base.up.clone()};
  const f = V3(); camera.getWorldDirection(f); return {pos: camera.position.clone(), look: camera.position.clone().add(f), up: camera.up.clone()}; }
// Every flight: the camera always looks at a point that glides from the old target to the new one, and backs off
// just enough on the way to keep both in view (van Wijk and Nuij, "Smooth and efficient zooming and panning", 2003).
// The same rule covers a hop between modules and the trip to Hamburg: distances change on a log scale, so it feels like one zoom.
const RHO = 2.0;
function flightPlan(A, B) {
  const ra = A.pos.clone().sub(A.look), rb = B.pos.clone().sub(B.look), dA = ra.length(), dB = rb.length(), span = A.look.distanceTo(B.look);
  const local = dA > 1e-6 && dB > 1e-6;
  if (!local) return {local, dur: 1.5};
  const k = 2 * Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect), w0 = dA * k, w1 = dB * k, r2 = RHO * RHO, r4 = r2 * r2;
  let S, U, W;
  if (span < 1e-7) { S = Math.log(w1 / w0) / RHO; U = () => 0; W = s => w0 * Math.exp(RHO * s); }
  else { const b0 = (w1 * w1 - w0 * w0 + r4 * span * span) / (2 * w0 * r2 * span), b1 = (w1 * w1 - w0 * w0 - r4 * span * span) / (2 * w1 * r2 * span);
    const q0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), q1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), c0 = Math.cosh(q0);
    S = (q1 - q0) / RHO; U = s => w0 / (r2 * span) * (c0 * Math.tanh(RHO * s + q0) - Math.sinh(q0)); W = s => w0 * c0 / Math.cosh(RHO * s + q0); }
  const dirA = ra.normalize(), dirB = rb.normalize(), turn = dirA.angleTo(dirB);
  if (!isFinite(S) || !isFinite(U(S / 2)) || !isFinite(W(S / 2))) return {local: false, dur: 1.5};
  return {local, from: A.look.clone(), dirA, dirB, k, S, U, W, dur: clamp(.8 + .55 * Math.abs(S) + .3 * turn, 1.1, 3)};
}
function flyPose(F, A, B, t) {
  if (!F.local) return blend(A, B, t);
  const s = t * F.S, u = t >= 1 ? 1 : F.U(s), d = t >= 1 ? B.pos.distanceTo(B.look) : F.W(s) / F.k;
  const look = F.from.clone().lerp(B.look, u), pos = look.clone().addScaledVector(slerpV(F.dirA, F.dirB, t), d);
  const r = pos.clone().sub(EC), lo = R + 30; if (r.length() < lo) pos.copy(EC).addScaledVector(r.normalize(), lo); // never dip into the Earth
  return {pos, look, up: A.up.clone().lerp(B.up, t).normalize()};
}
function applyPose(p) { cam.base = p; camera.position.copy(p.pos); camera.up.copy(p.up);
  if (PAR.a > .001) { // window parallax: move the camera a little with the mouse and turn it slightly less, like leaning at a window
    const f = p.look.clone().sub(p.pos), d = f.length(), rt = f.clone().cross(p.up).normalize(), up = rt.clone().cross(f).normalize(), o = rt.multiplyScalar(PAR.x * d * .05 * PAR.a).addScaledVector(up, -PAR.y * d * .035 * PAR.a);
    const aim = p.look.clone().addScaledVector(o, .4); camera.position.add(o); camera.lookAt(aim); cam.aim = aim; return; }
  camera.lookAt(p.look); cam.aim = p.look.clone(); }
function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 6);
  cam.dy += (cam.tdy - cam.dy) * k; cam.dp += (cam.tdp - cam.dp) * k;
  if (cam.t < 1) { cam.t = Math.min(1, cam.t + dt / cam.dur); applyPose(flyPose(cam.plan, cam.from, viewPose(cam.view, 0, 0), ease(cam.t))); if (cam.t >= 1) arrived(); }
  else applyPose(viewPose(cam.view, cam.dy, cam.dp));
  // picture offset: leave room for the text on the left (laptop) or at the bottom (phone)
  const focus = cam.view !== 'intro' && !cam.intro, w = stage.clientWidth, h = stage.clientHeight;
  const tox = focus && !phone() ? (cam.view === 'station' ? -.14 : -.17) : 0, toy = focus && phone() ? (cam.view === 'station' ? .1 : .19) : 0;
  const k2 = 1 - Math.exp(-dt * 3.2); cam.ox += (tox - cam.ox) * k2; cam.oy += (toy - cam.oy) * k2;
  camera.setViewOffset(w, h, w * cam.ox, h * cam.oy, w, h);
}

// ===== 10. Labels on the station (real buttons) and small pins =====
const LABELS = [
  {go: 'campus-radar', a: [0, 2.2, 12.6], off: [-34, -86], offP: [-14, -60]},
  {go: 'twinfloor', a: [13, 6.1, 0], off: [28, -78], offP: [10, -52]},
  {go: 'twinspace', a: [0, 2.6, -11.5], off: [30, -70], offP: [12, -48]},
  {go: 'next', t: 'Next project', s: 'Free port', site: 1, free: 1, a: [4.4, .2, -2.5], off: [70, 46], offP: [30, 44]},
  {go: 'skills', t: 'Skills', s: 'Solar arrays', site: 1, a: [31.5, 4.6, -12], off: [10, -48], offP: [-10, -40]},
  {go: 'contact', t: 'Contact', s: 'Comms dish', site: 1, a: [-13, 8.1, 0], off: [-36, -56], offP: [-16, -44]},
  {go: 'about', t: 'About me', s: 'Cupola', site: 1, a: [0, -3.5, 2.6], off: [36, 66], offP: [-30, 46]},
  {go: 'cv', t: 'CV', s: 'Cargo capsule', site: 1, a: [7.6, .6, 3.3], off: [40, 30], offP: [16, 30]}
].filter(L => CV_READY || L.go !== 'cv');
LABELS.forEach(L => { const p = proj(L.go); if (p) { L.t = p.title; L.s = p.short; L.c = p.hue; } else L.c = L.free ? '#5fd49a' : '#dfe6f0';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'hs off' + (L.site ? ' site' : '') + (L.free ? ' free' : ''); b.style.setProperty('--c', L.c);
  b.innerHTML = `<i></i><span>${esc(L.t)}</span><small>${esc(L.s)}</small>`; b.setAttribute('aria-label', `${L.t}: ${L.s}`);
  b.addEventListener('click', () => { hideHint(); nav(L.go); }); b.addEventListener('mouseenter', () => setHover(L.go)); b.addEventListener('mouseleave', () => setHover(null));
  b.addEventListener('focus', () => setHover(L.go)); b.addEventListener('blur', () => setHover(null));
  labelsEl.appendChild(b); L.el = b; L.w = toW(L.a);
  const ns = 'http://www.w3.org/2000/svg'; L.line = document.createElementNS(ns, 'line'); L.dot = document.createElementNS(ns, 'circle'); L.dot.setAttribute('r', 3.5); L.core = document.createElementNS(ns, 'circle'); L.core.setAttribute('r', 1.5); L.core.setAttribute('class', 'core'); svg.append(L.line, L.dot, L.core); });
const pins = [];
function pin(html, anchor, show, cls, off) { const el = document.createElement('div'); el.className = 'pin' + (cls ? ' ' + cls : ''); el.innerHTML = html; el.setAttribute('aria-hidden', 'true'); el.style.opacity = 0; labelsEl.appendChild(el); const P2 = {el, anchor, show, off: off || [0, 0]}; pins.push(P2); return P2; }
const tmp = V3();
function screenOf(w) { tmp.copy(w).project(camera); return {x: (tmp.x + 1) / 2 * stage.clientWidth, y: (1 - tmp.y) / 2 * stage.clientHeight, ok: tmp.z < 1 && Math.abs(tmp.x) < 1.15 && Math.abs(tmp.y) < 1.15}; }
let skillLit = null;
function placeLabels() {
  const W = stage.clientWidth, H = stage.clientHeight, ph = phone(), settled = cam.t >= .92 && !cam.intro;
  LABELS.forEach(L => {
    const want = settled && (cam.view === 'station' || (cam.view === 'skills' && proj(L.go)));
    const s = screenOf(L.w), on = want && s.ok;
    L.el.classList.toggle('off', !on); L.el.tabIndex = on ? 0 : -1; L.line.style.opacity = L.dot.style.opacity = L.core.style.opacity = on ? (cam.view === 'skills' && skillLit && !skillLit.includes(L.go) ? .3 : 1) : 0;
    L.el.classList.toggle('lit', !!(skillLit && skillLit.includes(L.go))); L.el.classList.toggle('dim', !!(skillLit && !skillLit.includes(L.go)));
    L.vis = false; if (!on) return;
    const o = ph ? L.offP : L.off; if (!L.bw || L.bw < 2) { L.bw = L.el.offsetWidth; L.bh = L.el.offsetHeight; }
    let lx = o[0] < 0 ? s.x + o[0] - L.bw : s.x + o[0], ly = s.y + o[1] - L.bh / 2;
    const minX = !ph && cam.view === 'station' ? Math.min(W * .4, 520) : 8;
    lx = clamp(lx, minX, W - L.bw - 8); ly = clamp(ly, 64, H - L.bh - (ph ? H * .5 : 80));
    L.lx = lx; L.ly = ly; L.sx = s.x; L.sy = s.y; L.vis = true;
  });
  const vis = LABELS.filter(L => L.vis && !L.el.classList.contains('off'));
  for (let it = 0; it < 4; it++) for (let a = 0; a < vis.length; a++) for (let b = a + 1; b < vis.length; b++) { const A = vis[a], B = vis[b];
    const ox = Math.min(A.lx + A.bw, B.lx + B.bw) - Math.max(A.lx, B.lx) + 6, oy = Math.min(A.ly + A.bh, B.ly + B.bh) - Math.max(A.ly, B.ly) + 6;
    if (ox > 0 && oy > 0) { const d = oy / 2 + .5; if (A.ly <= B.ly) { A.ly -= d; B.ly += d; } else { A.ly += d; B.ly -= d; } } }
  vis.forEach(L => { const lx = L.lx, ly = clamp(L.ly, 64, H - L.bh - 8); L.vis = false;
    L.el.style.transform = `translate(${lx | 0}px,${ly | 0}px)`;
    const left = L.sx > lx + L.bw / 2, ex = left ? lx + L.bw : lx, ey = ly + L.bh / 2;
    L.line.setAttribute('x1', L.sx); L.line.setAttribute('y1', L.sy); L.line.setAttribute('x2', ex); L.line.setAttribute('y2', ey);
    [L.dot, L.core].forEach(c => { c.setAttribute('cx', L.sx); c.setAttribute('cy', L.sy); });
  });
  LABELS.forEach(L => { L.vis = false; });
  const pr = panel.getBoundingClientRect(), sr = stage.getBoundingClientRect(); // pins never sit on top of the text
  pins.forEach(p => { const on = p.show(); if (!on) { p.el.style.opacity = 0; return; } const s = screenOf(p.anchor()); if (!s.ok) { p.el.style.opacity = 0; return; }
    const px = s.x + sr.left, py = s.y + sr.top; if (py < (phone() ? 118 : 62) || pr.width && px > pr.left - 8 && px < pr.right + 8 && py > pr.top - 8 && py < pr.bottom + 8) { p.el.style.opacity = 0; return; }
    p.el.style.opacity = 1; p.el.style.transform = `translate(${(s.x + p.off[0]) | 0}px,${(s.y + p.off[1]) | 0}px) translate(-50%,-50%)`; });
}
window.addEventListener('resize', () => LABELS.forEach(L => { L.bw = 0; }));

// ===== 11. The three demos, played on the station itself =====
// Campus Radar: your phone decides; the server keeps one row that is overwritten
const CR = {loc: 'uni', ghost: false, writes: 1, op: 1, spin: 1.6, lamp: new THREE.Color(0x3ddc97)};
const CR_LBL = {uni: ['at uni', 'st-uni'], off: ['not at uni', 'st-off'], hid: ['hidden', 'st-hid']};
const pulses = [];
{ const tex = canvasTex(128, 128, (x, w) => { x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.stroke(); });
  for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); s.position.set(0, 2.1, 15.4); s.visible = false; PICK['campus-radar'].add(s); pulses.push({s, t: 0}); } }
function crPulse(col) { const p = pulses.find(x => !x.s.visible) || pulses[0]; p.s.visible = true; p.t = 0; p.s.material.color.set(col); }
function crSet(b) { if (b.dataset.loc) { CR.loc = b.dataset.loc; CR.ghost = false; } else CR.ghost = !CR.ghost; CR.writes++;
  const me = FLEET.list[0]; me.state = CR.ghost ? 'hid' : CR.loc; if (!CR.ghost) crPulse(CR.loc === 'uni' ? 0x3ddc97 : 0xffb020); fleetPins(); crDraw(); }
function crDraw() { const el = panel.querySelector('[data-cr]'); if (!el) return; const s = CR.ghost ? 'hid' : CR.loc, time = new Date().toLocaleTimeString('en-GB');
  el.querySelectorAll('[data-loc]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.loc === CR.loc && !CR.ghost)));
  el.querySelector('[data-ghost]').setAttribute('aria-pressed', String(CR.ghost));
  el.querySelector('[data-row]').innerHTML = `Your server row → status <b class="${CR_LBL[s][1]}">"${CR_LBL[s][0]}"</b> · ${time}<br>Rows kept: <b>1</b> (overwritten ${CR.writes}×)`;
  el.querySelector('[data-fr]').innerHTML = 'Friends see → ' + FLEET.list.map(f => `${f.name} <span class="${CR_LBL[f.state][1]}">${CR_LBL[f.state][0]}</span>`).join(' · '); }

// ===== Campus Radar's friend fleet: every friend is a small satellite. On campus it docks at the radar module, off campus it drifts on a wide orbit, hidden it cloaks. =====
const FLEET = {list: [], wait: 4, glow: null};
{
  FLEET.glow = canvasTex(64, 64, (x, w) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  const people = [['You', 'uni'], ['Lena', 'uni'], ['Omar', 'uni'], ['Jonas', 'off'], ['Mia', 'hid'], ['Yusuf', 'uni'], ['Sara', 'off']]; // made-up demo people
  const slots = [[0, 12.2], [.62, 8.6], [-.62, 8.6], [.62, 10.4], [-.62, 10.4], [.62, 14.2], [-.62, 14.2]]; // [angle around the module, position along it]
  people.forEach(([name, state], i) => {
    const you = i === 0, g = new THREE.Group(), mats = [];
    const m = (mat) => { const c = mat.clone(); c.userData.keep = true; mats.push(c); return c; };
    const body = m(you ? M.mli : M.foil), cells = m(M.cells), dark = m(M.dark);
    add(new THREE.BoxGeometry(.7, .5, .55), body, 0, 0, 0, g);
    [-1, 1].forEach(s => { add(new THREE.BoxGeometry(.8, .02, .44), cells, s * .78, 0, 0, g); add(new THREE.BoxGeometry(.12, .03, .03), dark, s * .38, 0, 0, g); });
    add(new THREE.CylinderGeometry(.14, .18, .16, 16), dark, 0, -.32, 0, g); add(new THREE.CylinderGeometry(.008, .008, .35, 6), dark, .22, .42, -.15, g);
    if (you) add(new THREE.BoxGeometry(.712, .1, .562), m(new THREE.MeshStandardMaterial({color: 0x3d7bff, roughness: .4, emissive: 0x1a3d99, emissiveIntensity: .8})), 0, .08, 0, g);
    const lampMat = new THREE.MeshStandardMaterial({color: 0x111111, emissive: 0x3ddc97, emissiveIntensity: 3}); mats.push(lampMat);
    const lamp = add(new THREE.SphereGeometry(.075, 14, 10), lampMat, 0, .3, .18, g); lamp.castShadow = false;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({map: FLEET.glow, color: 0x3ddc97, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true})); halo.position.copy(lamp.position); halo.scale.setScalar(.42); g.add(halo);
    if (you) g.scale.setScalar(1.25);
    st.add(g);
    const [a, z] = slots[i], r = 2 + (you ? .42 : .34), dock = V3(r * Math.cos(a), r * Math.sin(a), z), dq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 0, 1).cross(V3(Math.cos(a), Math.sin(a), 0)).normalize(), V3(Math.cos(a), Math.sin(a), 0), V3(0, 0, 1)));
    const f = {name, state, you, g, mats, lampMat, halo, dock, dq, phase: i * 1.7, orbitR: 9 + (i % 3) * 1.6, tilt: (i % 2 ? 1 : -1) * (.25 + i * .05), p: V3(), v: V3(), k: state === 'hid' ? 1 : 0, col: new THREE.Color(0x3ddc97)};
    f.p.copy(state === 'uni' ? dock : fleetOrbit(f, 0)); g.position.copy(f.p); if (state === 'uni') g.quaternion.copy(dq);
    FLEET.list.push(f);
  });
}
function fleetOrbit(f, t) { const a = f.phase + t * (f.you ? .16 : .11); // a wide, tilted loop around the module
  return V3(Math.cos(a) * f.orbitR, Math.sin(a) * f.orbitR * Math.cos(f.tilt) + 1.5, 11 + Math.sin(a) * f.orbitR * Math.sin(f.tilt) * 1.6); }
const fleetPinEls = FLEET.list.map(f => pin('', () => toW([f.p.x, f.p.y + (f.you ? .85 : .7), f.p.z]), () => cam.view === 'campus-radar' && cam.t >= 1 && f.k < .5, 'fleet', [0, -6]));
function fleetPins() { FLEET.list.forEach((f, i) => { fleetPinEls[i].el.innerHTML = `<i class="${CR_LBL[f.state][1]}"></i>${esc(f.name)}`; }); }
fleetPins();
const STATE_COL = {uni: 0x3ddc97, off: 0xffb020, hid: 0x000000};
// the main module and the radar module form one long cylinder (radius about 2 m, z from -7.5 to 16.3); craft slide around it, never through it
function keepOut(f, T, dt) { if (f.p.z < -7.6 || f.p.z > 16.4) return; const rr = Math.hypot(f.p.x, f.p.y) || 1e-3, far = clamp(f.p.distanceTo(T) / 2.5, 0, 1), safe = 2.35;
  if (rr < 4 && far > 0) { const push = (4 - rr) * 9 * far * dt; f.v.x += f.p.x / rr * push; f.v.y += f.p.y / rr * push; }
  if (rr < safe && far > .2) { f.p.x *= safe / rr; f.p.y *= safe / rr; } }
function updateFleet(dt, t) {
  const q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  FLEET.list.forEach(f => {
    const T = f.state === 'uni' ? f.dock : f.state === 'off' ? fleetOrbit(f, t) : f.p;
    if (calm) { f.p.copy(T); f.v.set(0, 0, 0); }
    else { const acc = T.clone().sub(f.p).multiplyScalar(1.5).addScaledVector(f.v, -2.1); f.v.addScaledVector(acc, dt); if (f.state === 'hid') f.v.multiplyScalar(Math.exp(-dt * 2)); if (f.v.length() > 7) f.v.setLength(7); f.p.addScaledVector(f.v, dt);
      keepOut(f, T, dt); }
    f.g.position.copy(f.p);
    // docked: sit on the hull; flying: nose along the direction of travel
    const near = f.state === 'uni' && f.p.distanceTo(f.dock) < 1.2;
    if (near || calm && f.state === 'uni') q.copy(f.dq); else if (f.v.lengthSq() > .04) { const fw = f.v.clone().normalize(), up = Math.abs(fw.y) > .95 ? V3(1, 0, 0) : Y; m4.lookAt(V3(), fw, up); q.setFromRotationMatrix(m4); } else q.copy(f.g.quaternion);
    f.g.quaternion.slerp(q, calm ? 1 : Math.min(1, dt * 3));
    f.col.lerp(new THREE.Color(STATE_COL[f.state]), Math.min(1, dt * 5)); f.lampMat.emissive.copy(f.col); f.halo.material.color.copy(f.col);
    // cloaking: fade out (the shimmer is drawn by the cloak pass below)
    const kTo = f.state === 'hid' ? 1 : 0; f.k = calm ? kTo : clamp(f.k + Math.sign(kTo - f.k) * dt / 1.6, 0, 1);
    const op = 1 - clamp((f.k - .15) / .6, 0, 1); f.g.visible = op > .005;
    f.mats.forEach(mm => { const tr = op < 1; if (mm.transparent !== tr) { mm.transparent = tr; mm.depthWrite = !tr; mm.needsUpdate = true; } mm.opacity = op; }); f.halo.material.opacity = op * .75;
  });
  // now and then a made-up friend changes status; arrivals come in as a signal from Hamburg
  if (calm || !(cam.view === 'campus-radar' || cam.view === 'station')) return;
  FLEET.wait -= dt; if (FLEET.wait > 0 || SIG.f) return; FLEET.wait = cam.view === 'station' ? 14 + Math.random() * 8 : 5 + Math.random() * 4; // calmer on the overview
  const fr = FLEET.list.slice(1), f = fr[Math.random() * fr.length | 0], r = Math.random();
  const next = f.state === 'uni' ? (r < .7 ? 'off' : 'hid') : f.state === 'off' ? (r < .75 ? 'uni' : 'hid') : (r < .55 ? 'uni' : 'off');
  if (next === 'uni') sigStart(f); else { f.state = next; fleetPins(); crDraw(); }
}

// Pings from Hamburg: when a friend reaches campus, a wave of light spreads over Earth from Hamburg, and a beam rises over the horizon to the radar module
const SIG = {f: null, t: 0, dur: 3.4, msg: 0, who: '', side: 1, lat: 450, pw: 2};
{
  const N = 220, side = [], uu = [], idx = [], HHn = hhDir(), radar = toW([0, 3.5, 12.4]), Sn = radar.clone().sub(EC).normalize();
  SIG.TH = Math.acos(clamp(HHn.dot(Sn), -1, 1)); // angle between Hamburg and the point under the station
  // the beam hugs the curve of the Earth: it leaves Hamburg low, climbs slowly and comes over the horizon toward the station
  // it also swings out sideways (450 km, less on a narrow phone screen), so from the station it is seen arcing across the sky instead of pointing straight at you
  const LAT = HHn.clone().cross(Sn).normalize();
  const pt = s => { const d = slerpV(HHn, Sn, s).addScaledVector(LAT, SIG.side * SIG.lat / R * Math.sin(Math.PI * s)).normalize(), h = 6 + (ALT - 6) * Math.pow(s, SIG.pw) + 70 * Math.sin(Math.PI * s); return EC.clone().addScaledVector(d, R + h).lerp(radar, clamp((s - .97) / .03, 0, 1)); };
  SIG.pt = pt;
  // the path is rebuilt for each ping, swinging out to whichever side is in free sky for the current view
  SIG.pos = new Float32Array((N + 1) * 6); SIG.prv = new Float32Array((N + 1) * 6); SIG.nxt = new Float32Array((N + 1) * 6);
  SIG.build = (side, lat, pw) => { SIG.side = side; SIG.lat = lat || 450; SIG.pw = pw || 2; const P0 = []; for (let i = 0; i <= N; i++) P0.push(pt(Math.pow(i / N, .55))); // more points near the station end, where the curve is seen up close
    SIG.P0 = P0; P0.forEach((p, i) => { const a = P0[Math.max(0, i - 1)], b = P0[Math.min(N, i + 1)]; for (let k = 0; k < 2; k++) { const o = (i * 2 + k) * 3; SIG.pos.set([p.x, p.y, p.z], o); SIG.prv.set([a.x, a.y, a.z], o); SIG.nxt.set([b.x, b.y, b.z], o); } });
    if (SIG.mesh) ['position', 'aPrev', 'aNext'].forEach(n => { SIG.mesh.geometry.attributes[n].needsUpdate = true; }); };
  SIG.build(1);
  for (let i = 0; i <= N; i++) { for (const s of [-1, 1]) { side.push(s); uu.push(i / N); } if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(SIG.pos, 3)); g.setAttribute('aPrev', new THREE.BufferAttribute(SIG.prv, 3)); g.setAttribute('aNext', new THREE.BufferAttribute(SIG.nxt, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1)); g.setAttribute('aU', new THREE.Float32BufferAttribute(uu, 1)); g.setIndex(idx);
  SIG.mat = new THREE.ShaderMaterial({uniforms: {head: {value: -1}, res: {value: new THREE.Vector2(1, 1)}, w: {value: 3 * DPR}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute vec3 aPrev, aNext; attribute float aSide, aU; uniform vec2 res; uniform float w; varying float vU, vS;
      void main(){ mat4 pv = projectionMatrix * viewMatrix; vec4 c = pv * vec4(position, 1.), a = pv * vec4(aPrev, 1.), b = pv * vec4(aNext, 1.);
        vec2 sa = a.xy / a.w * res, sb = b.xy / b.w * res; vec2 d = normalize(sb - sa + vec2(1e-5)); c.xy += vec2(-d.y, d.x) * aSide * w / res * c.w; vU = aU; vS = aSide; gl_Position = c;\n#include <logdepthbuf_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform float head; varying float vU, vS;
      void main(){\n#include <logdepthbuf_fragment>\n float d = head - vU; if (d < 0. || head < 0.) discard; float a = exp(-d / .16) * (1. - vS * vS * .7);
        gl_FragColor = vec4(mix(vec3(.3, 1., .62), vec3(1.), exp(-d / .02)) * a * 1.8, 1.);${TONE}}`});
  SIG.mesh = new THREE.Mesh(g, SIG.mat); SIG.mesh.frustumCulled = false; SIG.mesh.renderOrder = 5; SIG.mesh.visible = false; scene.add(SIG.mesh);
  // the bright head of the beam keeps the same size on screen, near or far
  SIG.head = new THREE.Sprite(new THREE.SpriteMaterial({map: FLEET.glow, color: 0xb8ffe0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, sizeAttenuation: false}));
  SIG.head.scale.setScalar(.05); SIG.head.renderOrder = 6; SIG.head.visible = false; scene.add(SIG.head);
  // the wave: two rings of light on a thin shell just above the clouds, centred on Hamburg; the first one passes under the station as the beam arrives
  SIG.wave = new THREE.Mesh(new THREE.SphereGeometry(R + 8, 192, 128), new THREE.ShaderMaterial({uniforms: {hh: {value: HHn.clone()}, a1: {value: -1}, amp: {value: 0}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);\n#include <logdepthbuf_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform vec3 hh; uniform float a1, amp; varying vec3 vD;
      float band(float a, float r){ if (r <= 0.) return 0.; float d = a - r; return exp(-d * d / 1.6e-5) + (d < 0. ? exp(d / .012) * .07 : 0.); }
      void main(){\n#include <logdepthbuf_fragment>\n float a = acos(clamp(dot(normalize(vD), hh), -1., 1.)); float v = (band(a, a1) + .55 * band(a, a1 - .09)) * amp; if (v < .004) discard;
        gl_FragColor = vec4(vec3(.3, 1., .62) * v, 1.);${TONE}}`}));
  SIG.wave.position.copy(EC); SIG.wave.renderOrder = 4; SIG.wave.visible = false; scene.add(SIG.wave);
  SIG.dock = toW([0, 4.6, 12.4]);
}
const sigPins = [pin('Ping from Hamburg', () => SIG.head.position, () => !!SIG.f && SIG.t / SIG.dur > .4 && SIG.t / SIG.dur < .9 && (cam.view === 'campus-radar' || cam.view === 'station') && cam.t >= 1, 'sig', [0, -18]),
  pin('', () => SIG.dock, () => SIG.msg > 0 && cam.view === 'campus-radar' && cam.t >= 1, 'sig arr', [0, -14])];
// on a phone the arc is smaller and lower, so it stays clear of the buttons at the top
function sigStart(f) { const st0 = cam.view === 'station'; const narrow = phone() && !st0; SIG.build(st0 ? 1 : -1, narrow ? 170 : 450, narrow ? 3 : 2); SIG.f = f; SIG.t = 0; SIG.who = f.name; SIG.mesh.visible = SIG.wave.visible = SIG.head.visible = true; }
function sonar() { if (!FLEET.heard || cam.view !== 'campus-radar') return; const ctx = audio(); if (!ctx) return; const t0 = ctx.currentTime + .01;
  [[1320, .09, 0], [1320, .035, .32]].forEach(([fq, v, dl]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(fq, t0 + dl); o.frequency.exponentialRampToValueAtTime(fq * .9, t0 + dl + 1.2);
    g.gain.setValueAtTime(0, t0 + dl); g.gain.linearRampToValueAtTime(v, t0 + dl + .012); g.gain.exponentialRampToValueAtTime(.0004, t0 + dl + 1.5); o.connect(g); g.connect(AU.dry); o.start(t0 + dl); o.stop(t0 + dl + 1.6); }); }
function updateSignal(dt) {
  if (SIG.msg > 0) SIG.msg -= dt;
  if (!SIG.f) return; SIG.t += dt; const k = SIG.t / SIG.dur;
  SIG.mat.uniforms.res.value.set(renderer.domElement.width, renderer.domElement.height); SIG.mat.uniforms.head.value = Math.min(1.25, k);
  // head of the beam: interpolate along the stored points
  const N = SIG.P0.length - 1, x = clamp(k, 0, 1) * N, i = Math.min(N - 1, x | 0); SIG.head.position.copy(SIG.P0[i]).lerp(SIG.P0[i + 1], x - i);
  SIG.head.material.opacity = k < 1 ? 1 : clamp(1 - (k - 1) / .15, 0, 1);
  // the wave runs at the same pace, so it sweeps under the station just as the beam arrives, then fades
  const wu = SIG.wave.material.uniforms; wu.a1.value = k * SIG.TH; wu.amp.value = (k < 1 ? .7 - .25 * k : .45 * clamp(1 - (k - 1) / .35, 0, 1)) * clamp(k * 8, 0, 1);
  if (k >= 1 && SIG.f.state !== 'uni') { SIG.f.state = 'uni'; crPulse(0x3ddc97); sonar(); fleetPins(); crDraw(); SIG.msg = 3.5; sigPins[1].el.innerHTML = `<i class="st-uni"></i>${esc(SIG.who)} is on campus`; }
  if (k >= 1.35) { SIG.f = null; SIG.mesh.visible = SIG.wave.visible = SIG.head.visible = false; }
}

// Cloaking: hidden satellites bend the light behind them. The frame is copied to a texture, then a bubble around each cloaked craft redraws it slightly displaced.
const CLOAK = {scene: new THREE.Scene(), tex: null, size: new THREE.Vector2(), bubbles: []};
{
  const geo = new THREE.SphereGeometry(1, 48, 32);
  FLEET.list.forEach(f => { const mat = new THREE.ShaderMaterial({uniforms: {tex: {value: null}, res: {value: new THREE.Vector2(1, 1)}, amt: {value: 0}, rp: {value: .02}, time: {value: 0}}, transparent: true, depthWrite: false,
      vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform sampler2D tex; uniform vec2 res; uniform float amt, rp, time; varying vec3 vN, vV;
        void main(){\n#include <logdepthbuf_fragment>\n vec3 n = normalize(vN); float f = 1. - abs(dot(n, normalize(vV))); vec2 uv = gl_FragCoord.xy / res;
          vec2 wob = vec2(sin(time * 2.7 + gl_FragCoord.y * .045), cos(time * 2.1 + gl_FragCoord.x * .038));
          vec2 off = (n.xy * (.35 + .9 * f) + wob * .25) * rp * amt;
          vec3 c = vec3(texture2D(tex, uv + off * 1.12).r, texture2D(tex, uv + off).g, texture2D(tex, uv + off * .88).b);
          c += vec3(.55, .85, 1.) * pow(f, 4.) * .35 * amt;
          gl_FragColor = vec4(c, clamp(amt * 3., 0., 1.) * (.55 + .45 * f));}`});
    const b = new THREE.Mesh(geo, mat); b.frustumCulled = false; b.visible = false; CLOAK.scene.add(b); CLOAK.bubbles.push({f, b, mat}); });
}
function grabFrame() { // copy what is on screen into a texture, so a pass can redraw it bent
  renderer.getDrawingBufferSize(CLOAK.size);
  if (!CLOAK.tex || CLOAK.tex.image.width !== CLOAK.size.x || CLOAK.tex.image.height !== CLOAK.size.y) { if (CLOAK.tex) CLOAK.tex.dispose();
    CLOAK.tex = new THREE.DataTexture(new Uint8Array(CLOAK.size.x * CLOAK.size.y * 3), CLOAK.size.x, CLOAK.size.y, THREE.RGBFormat); CLOAK.tex.minFilter = CLOAK.tex.magFilter = THREE.LinearFilter; CLOAK.tex.needsUpdate = true; }
  renderer.copyFramebufferToTexture(new THREE.Vector2(0, 0), CLOAK.tex); return CLOAK.tex;
}
function renderFrame(t) {
  renderer.render(scene, camera);
  const close = cam.view === 'campus-radar' || cam.view === 'station';
  const act = CLOAK.bubbles.filter(o => { const f = o.f, amt = Math.sin(Math.PI * clamp(f.k, 0, 1)) + (f.k >= 1 && cam.view === 'campus-radar' ? .24 : 0); o.amt = calm ? 0 : amt; return close && o.amt > .01; });
  CLOAK.bubbles.forEach(o => { o.b.visible = act.includes(o); });
  renderer.autoClear = false;
  if (act.length) { const tex = grabFrame(), fov = Math.tan(camera.fov * Math.PI / 360);
    act.forEach(o => { const w = o.f.g.getWorldPosition(V3()), rad = (o.f.you ? 1.25 : 1) * 1.05 * .001, dist = Math.max(.001, w.distanceTo(camera.position));
      o.b.position.copy(w); o.b.scale.setScalar(rad * (1 + .25 * Math.sin(Math.PI * o.f.k))); const u = o.mat.uniforms;
      u.tex.value = tex; u.res.value.copy(CLOAK.size); u.amt.value = o.amt; u.rp.value = rad / (dist * fov) * .5; u.time.value = t; });
    renderer.render(CLOAK.scene, camera); }
  if (DUST.alive) renderer.render(DUST.scene, PTR.cam);
  renderer.autoClear = true;
}

// The pointer: where the mouse (or a finger, while it is down) is on the 3D view. Stardust follows it.
const PTR = {x: 0, y: 0, tx: 0, ty: 0, want: 0, seen: false, touch: false, mouse: false, cam: new THREE.Camera()};
function lensMove(e) { const r = renderer.domElement.getBoundingClientRect(); PTR.tx = e.clientX - r.left; PTR.ty = e.clientY - r.top;
  if (!PTR.seen) { PTR.x = PTR.tx; PTR.y = PTR.ty; PTR.seen = true; } }
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') PTR.mouse = true; if (e.pointerType === 'mouse' || PTR.touch) { lensMove(e); PTR.want = 1; } }, {passive: true});
stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { PTR.mouse = false; PTR.touch = true; PTR.seen = false; lensMove(e); PTR.want = 1; } });
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') { PTR.touch = false; PTR.want = 0; } });
document.addEventListener('mouseleave', () => { PTR.want = 0; });
// Window parallax: the view shifts a little with the mouse, as if you were looking out of a real window (mouse only, off in Stable orbit)
const PAR = {x: 0, y: 0, a: 0};
function parallaxPose(dt) { const r = renderer.domElement, on = PTR.mouse && PTR.want > 0 && !calm && cam.view !== 'intro' && !cam.intro, k = 1 - Math.exp(-dt * 3);
  PAR.a += ((on ? 1 : 0) - PAR.a) * k;
  PAR.x += (clamp(PTR.tx / Math.max(1, r.clientWidth) * 2 - 1, -1, 1) - PAR.x) * k; PAR.y += (clamp(PTR.ty / Math.max(1, r.clientHeight) * 2 - 1, -1, 1) - PAR.y) * k; }
// Stardust: fine glowing dust shed by the cursor; it drifts, twinkles and fades
const DUST = {N: 360, i: 0, lx: null, ly: null, alive: 0, scene: new THREE.Scene()};
{ const N = DUST.N; DUST.pos = new Float32Array(N * 2); DUST.vel = new Float32Array(N * 2); DUST.life = new Float32Array(N); DUST.max = new Float32Array(N).fill(1); DUST.a = new Float32Array(N); DUST.size = new Float32Array(N); DUST.hue = new Float32Array(N); DUST.ph = new Float32Array(N);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aPos', new THREE.BufferAttribute(DUST.pos, 2)); g.setAttribute('aA', new THREE.BufferAttribute(DUST.a, 1)); g.setAttribute('aSize', new THREE.BufferAttribute(DUST.size, 1)); g.setAttribute('aHue', new THREE.BufferAttribute(DUST.hue, 1));
  DUST.geo = g; DUST.mat = new THREE.ShaderMaterial({uniforms: {res: {value: new THREE.Vector2(1, 1)}}, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec2 aPos; attribute float aA, aSize, aHue; uniform vec2 res; varying float vA, vH; void main(){ vA = aA; vH = aHue; gl_PointSize = aSize; gl_Position = vec4(aPos / res * 2. - 1., 0., 1.); }',
    fragmentShader: 'varying float vA, vH; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d); a *= a; gl_FragColor = vec4(mix(vec3(1., .86, .62), vec3(.72, .86, 1.), vH) * a * vA * 2.2, 1.); }'});
  const pts = new THREE.Points(g, DUST.mat); pts.frustumCulled = false; DUST.scene.add(pts); }
function updateDust(dt) {
  const k = renderer.domElement.width / Math.max(1, renderer.domElement.clientWidth), H = renderer.domElement.height, on = PTR.want > 0 && !calm && cam.view !== 'intro' && !cam.intro;
  if (on && DUST.lx !== null) { const dx = PTR.tx - DUST.lx, dy = PTR.ty - DUST.ly, dist = Math.hypot(dx, dy), n = Math.min(8, Math.floor(dist / 4));
    for (let j = 0; j < n; j++) { const i = DUST.i = (DUST.i + 1) % DUST.N, f = (j + Math.random()) / Math.max(1, n), x = DUST.lx + dx * f, y = DUST.ly + dy * f, a = Math.random() * 6.283, sp = 6 + Math.random() * 22;
      DUST.pos[i * 2] = x * k; DUST.pos[i * 2 + 1] = H - y * k; DUST.vel[i * 2] = (Math.cos(a) * sp + dx / Math.max(dt, .016) * .04) * k; DUST.vel[i * 2 + 1] = (Math.sin(a) * sp - dy / Math.max(dt, .016) * .04) * k;
      DUST.max[i] = DUST.life[i] = .8 + Math.random() * 1.2; DUST.size[i] = (1.6 + Math.random() * Math.random() * 4.4) * k; DUST.hue[i] = Math.random() < .25 ? 0 : 1; DUST.ph[i] = Math.random() * 6.283; } }
  DUST.lx = PTR.tx; DUST.ly = PTR.ty; let alive = 0; const drag = Math.exp(-dt * 1.4);
  for (let i = 0; i < DUST.N; i++) { if (DUST.life[i] <= 0) { DUST.a[i] = 0; continue; } alive++; DUST.life[i] -= dt; DUST.vel[i * 2] *= drag; DUST.vel[i * 2 + 1] *= drag; DUST.pos[i * 2] += DUST.vel[i * 2] * dt; DUST.pos[i * 2 + 1] += DUST.vel[i * 2 + 1] * dt;
    const l = Math.max(0, DUST.life[i] / DUST.max[i]); DUST.ph[i] += dt * 9; DUST.a[i] = Math.pow(l, 1.4) * (.65 + .35 * Math.sin(DUST.ph[i])); }
  DUST.alive = alive; if (alive) { ['aPos', 'aA', 'aSize', 'aHue'].forEach(n => { DUST.geo.attributes[n].needsUpdate = true; }); DUST.mat.uniforms.res.value.set(renderer.domElement.width, H); }
}

// TwinFloor: the simple "closest free robot" rule with A* paths on the station's test floor
const TF = {C: 16, R: 9, wall: new Set(), order: null, msg: 'Click a free floor cell to place an order.', idle: 0, path: null};
[[3, 4], [7, 8], [11, 12]].forEach(xs2 => xs2.forEach(x => [1, 2, 3, 5, 6, 7].forEach(y => TF.wall.add(x + ',' + y))));
const tfFree = (x, y) => x >= 0 && y >= 0 && x < TF.C && y < TF.R && !TF.wall.has(x + ',' + y) && !P.robots.some(r => r.i === x && r.j === y && r.k >= r.path.length);
function astar(a, b) { const key = p => p.x + ',' + p.y, open = [{...a, f: Math.abs(a.x - b.x) + Math.abs(a.y - b.y)}], came = {}, gs = {[key(a)]: 0};
  while (open.length) { open.sort((p, q) => p.f - q.f); const c = open.shift(); if (c.x === b.x && c.y === b.y) { const path = [{x: c.x, y: c.y}]; let k = key(c); while (came[k]) { path.unshift(came[k]); k = key(came[k]); } return path; }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const n = {x: c.x + dx, y: c.y + dy}; if (n.x < 0 || n.y < 0 || n.x >= TF.C || n.y >= TF.R || TF.wall.has(n.x + ',' + n.y)) return; const ng = gs[key(c)] + 1;
      if (gs[key(n)] === undefined || ng < gs[key(n)]) { gs[key(n)] = ng; came[key(n)] = {x: c.x, y: c.y}; open.push({...n, f: ng + Math.abs(n.x - b.x) + Math.abs(n.y - b.y)}); } }); } return null; }
function tfOrder(x, y, user) {
  TF.idle = 0; if (user) TF.user = true;
  if (!tfFree(x, y)) { TF.msg = TF.wall.has(x + ',' + y) ? 'That cell is a shelf. Pick a floor cell.' : 'A robot is parked there. Pick another cell.'; tfDraw(); return; }
  const idle = P.robots.map((r, i) => [r, i]).filter(([r]) => r.k >= r.path.length); if (!idle.length) { TF.msg = 'All robots are busy. Try again in a moment.'; tfDraw(); return; }
  let best = null; idle.forEach(([r, i]) => { const p = astar({x: r.i, y: r.j}, {x, y}); if (p && (!best || p.length < best.p.length)) best = {r, i, p}; });
  if (!best) return;
  TF.order = {x, y}; best.r.path = best.p; best.r.k = 1; best.r.f = 0; TF.msg = `Robot ${best.i + 1} is closest: ${best.p.length - 1} steps on an A* path.`;
  if (calm) { best.r.i = x; best.r.j = y; best.r.k = best.p.length; best.r.g.position.set(P.cx(x), .31, P.cz(y)); TF.msg = `Robot ${best.i + 1} took it: ${best.p.length - 1} steps on an A* path.`; }
  P.tfMark.position.set(P.cx(x), .315, P.cz(y)); P.tfMark.visible = true; tfPathMesh(best.p); tfDraw();
}
function tfPathMesh(path) { if (TF.path) { P.tf.remove(TF.path); TF.path.geometry.dispose(); TF.path = null; } if (!path || path.length < 2 || calm) return;
  const pos = [], w = .035; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], ax = P.cx(a.x), az = P.cz(a.y), bx = P.cx(b.x), bz = P.cz(b.y), dx = bz - az ? w : 0, dz = bx - ax ? w : 0;
    const x0 = Math.min(ax, bx) - (bx - ax ? 0 : w), x1 = Math.max(ax, bx) + (bx - ax ? 0 : w), z0 = Math.min(az, bz) - (bz - az ? 0 : w), z1 = Math.max(az, bz) + (bz - az ? 0 : w), y = .312;
    pos.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1); void dx; void dz; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); TF.path = new THREE.Mesh(g, P.tfPathMat); TF.path.material.side = THREE.DoubleSide; TF.path.renderOrder = 4; P.tf.add(TF.path); }
function tfDraw() { const el = panel.querySelector('[data-tfmsg]'); if (el) el.textContent = TF.msg; }
function tfRandom() { let x, y, n = 0; do { x = Math.random() * TF.C | 0; y = Math.random() * TF.R | 0; } while (!tfFree(x, y) && ++n < 200); tfOrder(x, y); }
function updateRobots(dt) {
  if (calm) return; let busy = false;
  P.robots.forEach((r, idx) => { if (r.k >= r.path.length) return; busy = true; r.f += dt / .17;
    while (r.f >= 1 && r.k < r.path.length) { r.f -= 1; r.i = r.path[r.k].x; r.j = r.path[r.k].y; r.k++; }
    const a = {x: r.i, y: r.j}, b = r.k < r.path.length ? r.path[r.k] : a, f = r.k < r.path.length ? r.f : 0;
    r.g.position.set(P.cx(a.x) + (P.cx(b.x) - P.cx(a.x)) * f, .31, P.cz(a.y) + (P.cz(b.y) - P.cz(a.y)) * f);
    if (b !== a) { const ty = Math.atan2(P.cx(b.x) - P.cx(a.x), P.cz(b.y) - P.cz(a.y)); let d = ty - r.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); r.yaw += d * Math.min(1, dt * 14); r.g.rotation.y = r.yaw; }
    if (r.k >= r.path.length) { TF.msg = `Robot ${idx + 1} reached the order. Click another cell.`; P.tfMark.visible = false; tfPathMesh(null); tfDraw(); } });
  if (!busy) { TF.idle += dt; if (TF.idle > (cam.view === 'twinfloor' ? 6 : 3.5)) tfRandom(); }
}

// TwinSpace: drag furniture in the habitat; distances to the walls update live
const TS = {sel: 2, drag: null, lines: []};
const RW = 420, RH = 340;
function tsPlace(f) { f.x = clamp(Math.round(f.x / 5) * 5, 0, RW - f.w); f.y = clamp(Math.round(f.y / 5) * 5, 0, RH - f.h);
  f.g.position.set(P.room.x0 + (f.x + f.w / 2) / 100, P.room.H0 + .004, P.room.z0 - (f.y + f.h / 2) / 100); }
P.fur.forEach(tsPlace);
{ const m = new THREE.MeshBasicMaterial({color: 0x7cc4ff, depthWrite: false, transparent: true, opacity: .95});
  for (let i = 0; i < 2; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(1, .012, .025), m); l.renderOrder = 4; P.hb.add(l); TS.lines.push(l); } }
const tsPins = [0, 1].map(i => pin('', () => TS.lines[i].getWorldPosition(V3()), () => cam.view === 'twinspace' && cam.t >= 1, 'dist'));
function tsUpdate() { const f = P.fur[TS.sel], cxm = P.room.x0 + f.x / 200, cz = P.room.z0 - (f.y + f.h / 2) / 100, y = P.room.H0 + .02;
  const l0 = TS.lines[0], l1 = TS.lines[1], on = cam.view === 'twinspace';
  l0.visible = on && f.x > 0; l0.scale.x = Math.max(.001, f.x / 100); l0.position.set(cxm, y, cz); l0.rotation.y = 0;
  l1.visible = on && f.y > 0; l1.scale.x = Math.max(.001, f.y / 100); l1.position.set(P.room.x0 + (f.x + f.w / 2) / 100, y, P.room.z0 - f.y / 200); l1.rotation.y = Math.PI / 2;
  tsPins[0].el.textContent = f.x ? (f.x / 100).toFixed(2) + ' m' : ''; tsPins[1].el.textContent = f.y ? (f.y / 100).toFixed(2) + ' m' : '';
  P.fur.forEach((g, i) => g.g.traverse(o => { if (o.isMesh && o.material.emissive) { if (!o.material.userData.fe0) { o.material = o.material.clone(); o.material.userData.fe0 = o.material.emissive.clone(); } o.material.emissive.copy(o.material.userData.fe0); if (on && i === TS.sel) o.material.emissive.add(new THREE.Color(0x10213a)); } }));
  const el = panel.querySelector('[data-tsmsg]'); if (el) el.textContent = (f.note ? f.note + '\n' : '') + `${f.n}: ${(f.x / 100).toFixed(2)} m from the left wall, ${(f.y / 100).toFixed(2)} m from the window wall.`;
  panel.querySelectorAll('[data-fur]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.fur === TS.sel))); }

// Piano: the sound is made in the browser with Web Audio (no sound files), and the keys move as they play
const PIANO = {down: {}, seq: null, last: '', ptr: null}, AU = {};
function audio() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return AU.ctx; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  const ctx = new C(), comp = ctx.createDynamicsCompressor(), master = ctx.createGain(), dry = ctx.createGain(); master.gain.value = .6; master.connect(comp); comp.connect(ctx.destination);
  const len = ctx.sampleRate * 1.8 | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate); // a small room's echo, made from fading noise
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  const rev = ctx.createConvolver(), wet = ctx.createGain(); rev.buffer = ir; wet.gain.value = .22; rev.connect(wet); wet.connect(master); dry.connect(master); dry.connect(rev);
  const nb = ctx.createBuffer(1, ctx.sampleRate * .04 | 0, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
  Object.assign(AU, {ctx, dry, noise: nb}); return ctx;
}
const NOTE_N = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], noteName = m => NOTE_N[m % 12] + (Math.floor(m / 12) - 1);
function playNote(m, when, vel, bus) { // a piano-like tone: a few harmonics that fade, a felt "thump", and a filter that closes as the string rings out
  const ctx = audio(); if (!ctx) return; const t0 = Math.max(when || 0, ctx.currentTime), f = 440 * Math.pow(2, (m - 69) / 12), v = vel || .7, dec = clamp(4.4 - (m - 21) * .045, .6, 4.4);
  const out = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .4;
  lp.frequency.setValueAtTime(Math.min(15000, f * (5 + 7 * v)), t0); lp.frequency.exponentialRampToValueAtTime(Math.max(240, f * 1.7), t0 + dec * .5);
  out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(v * .28, t0 + .005); out.gain.exponentialRampToValueAtTime(v * .1, t0 + .32); out.gain.exponentialRampToValueAtTime(.0004, t0 + dec);
  lp.connect(out); out.connect(bus || AU.dry);
  [[1, 1, 0], [1, .5, 1.8], [2, .4, 0], [3, .2, 0], [4, .1, 0], [5, .055, 0], [6, .03, 0]].forEach(([n, a, cents]) => { const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = f * n * Math.sqrt(1 + .0003 * n * n) * Math.pow(2, cents / 1200); g.gain.setValueAtTime(a, t0); g.gain.exponentialRampToValueAtTime(a * .015 + 1e-4, t0 + dec / (1 + .8 * (n - 1)));
    o.connect(g); g.connect(lp); o.start(t0); o.stop(t0 + dec + .05); });
  const hn = ctx.createBufferSource(), hf = ctx.createBiquadFilter(), hg = ctx.createGain(); hn.buffer = AU.noise; hf.type = 'bandpass'; hf.frequency.value = Math.min(5000, f * 3); hf.Q.value = 1.2; hg.gain.value = v * .1;
  hn.connect(hf); hf.connect(hg); hg.connect(out); hn.start(t0);
}
// Für Elise, the opening (Beethoven, 1810, public domain): [time, MIDI note]; 16th notes, right and left hand
const ELISE = (() => { const S = .155, seq = []; let t = 0; const bar = (...steps) => steps.forEach(s => { [].concat(s).forEach(m => seq.push([t, m])); t += S; });
  bar(76, 75); bar(76, 75, 76, 71, 74, 72); bar([69, 45], 52, 57, 60, 64, 69); bar([71, 40], 52, 56, 64, 68, 71); bar([72, 45], 52, 57, 64, 76, 75);
  bar(76, 75, 76, 71, 74, 72); bar([69, 45], 52, 57, 60, 64, 69); bar([71, 40], 52, 56, 64, 72, 71); bar([69, 45], 52, 57); return seq; })();
function pianoKey(m, user) { if (!P.piano.KX[m]) return; PIANO.down[m] = 0; PIANO.last = noteName(m); if (user) { playNote(m, 0, .75); PIANO.user = true; } pianoDraw(); }
function eliseToggle() { if (PIANO.seq) { eliseStop(); return; } const ctx = audio(); if (!ctx) return; const bus = ctx.createGain(); bus.connect(AU.dry); const t0 = ctx.currentTime + .08;
  ELISE.forEach(([t, m]) => playNote(m, t0 + t, m < 60 ? .42 : .68, bus)); PIANO.seq = {bus, t0, i: 0, end: t0 + ELISE[ELISE.length - 1][0] + .9}; PIANO.user = true; pianoDraw(); }
function eliseStop() { if (!PIANO.seq) return; const b = PIANO.seq.bus; b.gain.setTargetAtTime(0, AU.ctx.currentTime, .04); setTimeout(() => b.disconnect(), 500); PIANO.seq = null; pianoDraw(); }
function pianoDraw() { const el = panel.querySelector('[data-pmsg]'), b = panel.querySelector('[data-elise]'); if (b) b.textContent = PIANO.seq ? '■ Stop' : '▶ Play Für Elise';
  if (el) el.textContent = PIANO.seq ? 'Playing the opening of Für Elise…' : PIANO.last ? `Last note: ${PIANO.last}` : 'Click a key to play it.'; }
function updatePiano(dt) {
  if (PIANO.seq) { const now = AU.ctx.currentTime, s = PIANO.seq; while (s.i < ELISE.length && s.t0 + ELISE[s.i][0] <= now) pianoKey(ELISE[s.i++][1]); if (now > s.end) { PIANO.seq = null; pianoDraw(); } }
  Object.keys(PIANO.down).forEach(k => { const m = +k, t = PIANO.down[m] += dt, p = t < .12 ? 1 : Math.max(0, 1 - (t - .12) / .14); P.piano.setKey(m, calm ? 0 : p); if (p <= 0) delete PIANO.down[m]; });
}
const KEYMAP = {a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71, k: 72, o: 73, l: 74, p: 75, ';': 76};

// Chess: a real game one move from the end (the Scholar's Mate). The visitor plays White.
const CH = {s: .05, y: .74, at: {}, list: [], anim: [], queue: null, sel: null, ply: 6, tries: 0, hint: false, solved: false, msg: ''};
const GAME = [['e2', 'e4', 'e4'], ['e7', 'e5', 'e5'], ['f1', 'c4', 'Bc4'], ['b8', 'c6', 'Nc6'], ['d1', 'h5', 'Qh5'], ['g8', 'f6', 'Nf6??'], ['h5', 'f7', 'Qxf7#']];
const PN = {p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King'};
const sqXZ = (f, r) => V3((3.5 - f) * CH.s, CH.y, (r - 3.5) * CH.s), SQ = n => ['abcdefgh'.indexOf(n[0]), +n[1] - 1], sqName = (f, r) => 'abcdefgh'[f] + (r + 1);
{ const back = 'rnbqkbnr';
  for (let f = 0; f < 8; f++) [[0, back[f], true], [1, 'p', true], [6, 'p', false], [7, back[f], false]].forEach(([r, t, w]) => { const g = P.chess.piece(t, w); P.chess.g.add(g); CH.list.push({g, t, w, home: [f, r]}); });
  const mk = c => { const m = new THREE.Mesh(new THREE.PlaneGeometry(CH.s * .96, CH.s * .96), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: .5, depthWrite: false})); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 4; P.chess.g.add(m); return m; };
  CH.selM = mk(0x8fd0ff); CH.hintM = [mk(0x5fd49a), mk(0x5fd49a)]; }
setTimeout(() => chessReset(6));
function chessReset(plies) {
  CH.at = {}; CH.anim = []; CH.queue = null; CH.sel = null; CH.solved = false; CH.capW = CH.capB = 0; CH.tries = 0; CH.hint = false;
  CH.list.forEach(p => { p.f = p.home[0]; p.r = p.home[1]; p.off = false; p.g.rotation.set(0, 0, 0); p.g.position.copy(sqXZ(p.f, p.r)); CH.at[p.f + ',' + p.r] = p; });
  GAME.slice(0, plies).forEach(m => chessMove(m, true)); CH.ply = plies; CH.msg = 'White to move. Click a white piece, then a square.'; chessMarks(); chessDraw();
}
function chessMove([a, b], instant) {
  const [f0, r0] = SQ(a), [f1, r1] = SQ(b), p = CH.at[f0 + ',' + r0], cap = CH.at[f1 + ',' + r1]; if (!p) return;
  delete CH.at[f0 + ',' + r0]; CH.at[f1 + ',' + r1] = p; p.f = f1; p.r = r1;
  const go2 = (q, to, delay, hop) => { if (instant || calm) q.g.position.copy(to); else CH.anim.push({q, from: q.g.position.clone(), to, t: -delay, dur: .55, hop}); };
  go2(p, sqXZ(f1, r1), 0, p.t === 'n' ? .06 : .022);
  if (cap) { cap.off = true; const k = cap.w ? CH.capW++ : CH.capB++; go2(cap, V3(cap.w ? .262 : -.262, .72, (cap.w ? 1 : -1) * (.18 - k * .045)), .35, .05); }
}
function chessMarks() { const sel = CH.sel; CH.selM.visible = !!sel; if (sel) CH.selM.position.copy(sqXZ(sel[0], sel[1])).setY(CH.y + .0012);
  ['h5', 'f7'].forEach((n, i) => { const m = CH.hintM[i]; m.visible = CH.hint && !CH.solved; m.position.copy(sqXZ(...SQ(n))).setY(CH.y + .0011); }); }
function chessDraw() {
  const mv = panel.querySelector('[data-chmoves]'), el = panel.querySelector('[data-chmsg]');
  if (mv) { let h = ''; for (let i = 0; i < 8; i++) { if (i % 2 === 0) h += `${i / 2 + 1}. `; h += i < CH.ply ? GAME[i][2] + ' ' : i === CH.ply && !CH.queue && i < GAME.length ? '<b>?</b>' : ''; if (i >= CH.ply) break; } mv.innerHTML = h; }
  if (el) el.textContent = CH.msg;
}
function chessClick([f, r]) {
  if (CH.anim.length || CH.queue) return;
  const p = CH.at[f + ',' + r];
  if (CH.solved) CH.msg = 'That was checkmate. Press Reset to try it yourself, or Replay game to watch all four moves.';
  else if (p && p.w) { CH.sel = [f, r]; CH.msg = `${PN[p.t]} on ${sqName(f, r)}. Now click the square it should go to.`; }
  else if (!CH.sel) CH.msg = p ? 'You play White. Pick one of the white pieces first.' : 'Pick a white piece first.';
  else if (sqName(...CH.sel) === 'h5' && sqName(f, r) === 'f7') { CH.sel = null; chessPlay(6); }
  else { CH.tries++; CH.sel = null; CH.hint = CH.tries > 1; CH.msg = CH.hint ? 'Not quite. Look at the green squares: the pawn on f7 is guarded only by the king.' : 'Not checkmate. Hint: one black pawn is guarded only by its king.'; }
  chessMarks(); chessDraw();
}
function chessPlay(from) { CH.queue = GAME.slice(from).map((m, i) => ({m, at: i * .9})); CH.qt = 0; CH.ply = from; CH.sel = null; CH.msg = from ? 'Queen takes f7…' : 'Replaying the game from move 1…'; chessMarks(); chessDraw(); }
function updateChess(dt) {
  if (CH.queue) { CH.qt += dt; while (CH.queue.length && CH.queue[0].at <= CH.qt) { chessMove(CH.queue.shift().m); CH.ply++; chessDraw(); }
    if (!CH.queue.length && !CH.anim.length) { CH.queue = null; if (CH.ply === GAME.length) { CH.solved = true; CH.hint = false;
      const k = CH.list.find(p => p.t === 'k' && !p.w); CH.anim.push({q: k, tip: true, t: -.2, dur: .7}); CH.msg = 'Qxf7#. Checkmate: the queen takes f7 and the king has nowhere to go. That is the Scholar’s Mate.'; chessMarks(); chessDraw(); } } }
  CH.anim = CH.anim.filter(a => { a.t += dt; const k = clamp(a.t / a.dur, 0, 1), e = k * k * (3 - 2 * k);
    if (a.tip) { a.q.g.rotation.z = (calm ? 1 : e) * 1.42; a.q.g.position.y = CH.y + .011 * Math.sin(e * 1.42); return k < 1; }
    a.q.g.position.lerpVectors(a.from, a.to, e); a.q.g.position.y += Math.sin(Math.PI * e) * a.hop; return k < 1; });
}

// Contact: the dish swings round to point at you. About: a pin on Hamburg.
const dishQ = new THREE.Quaternion(), dummy = new THREE.Object3D();
pin('Hamburg · now', () => hhWorld(0), () => cam.view === 'about' && cam.t > .9, 'cta');
pin('Egypt · home', () => EGH.clone().multiplyScalar(R).add(EC), () => cam.view === 'about' && cam.t > .9, 'cta');
pin('Pointing at you', () => toW([-13, 5.6, 0]), () => cam.view === 'contact' && cam.t >= 1, 'cta', [0, 30]);
pin('Port 4 · free', () => toW([4.6, 1.5, -2.5]), () => cam.view === 'next' && cam.t >= 1, 'cta', [64, 0]);
pin('Click the floor to send a robot', () => toW([13, 5.7, 1.5]), () => cam.view === 'twinfloor' && cam.t >= 1 && !TF.user, 'cta', [0, 40]);
pin('Drag the furniture', () => toW([0, -.6, -10.2]), () => cam.view === 'twinspace' && cam.t >= 1 && !TS.moved, 'cta', [0, -24]);
pin('♪ Play me', () => furW(4, [0, 1.45, .2]), () => cam.view === 'twinspace' && cam.t >= 1, '', [0, -8]);
pin('Scan me', () => toW([2, 3.75, 20.2]), () => cam.view === 'campus-radar' && cam.t >= 1 && !phone(), '', [0, -8]);
pin('Mate in one?', () => furW(5, [0, .74, .36]), () => cam.view === 'twinspace' && cam.t >= 1, '', [0, -6]);
pin('Status light', () => toW([0, 2.1, 15.4]), () => cam.view === 'campus-radar' && cam.t >= 1, '', [0, -26]);
P.robots.forEach((r, i) => pin(String(i + 1), () => r.g.getWorldPosition(V3()), () => cam.view === 'twinfloor' && cam.t >= 1, '', [0, -18]));

// ===== 12. Text for each view: written straight onto space, no cards =====
const hhTime = () => new Intl.DateTimeFormat('en-GB', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin'}).format(new Date());
function projHTML(id) {
  const p = proj(id), n = order.indexOf(id);
  const demo = {
    'campus-radar': `<div class="try" data-cr><h3>Try it on the station</h3><p class="note" style="margin-top:6px">Every satellite is a friend. On campus they dock at the radar module, off campus they drift on a wide orbit, and in ghost mode they cloak. The blue one is you: tell it where your phone is.</p>
      <div class="seg" role="group" aria-label="Where your phone is"><button type="button" data-loc="uni">On campus</button><button type="button" data-loc="off">Off campus</button><button type="button" data-ghost>Ghost mode</button></div>
      <p class="readout" data-row aria-live="polite"></p><p class="readout" data-fr></p><p class="note">Made-up demo people. When a friend arrives on campus, a signal comes in from Hamburg.</p></div>`,
    twinfloor: `<div class="try"><h3>Try it on the station</h3><p class="note" style="margin-top:6px">Click any free cell on the test floor. The closest free robot takes the order on an A* path, the simple rule the Claude agent beat.</p>
      <p class="readout" data-tfmsg aria-live="polite"></p><div class="seg"><button type="button" data-rand>Random order</button></div></div>`,
    twinspace: `<div class="try"><h3>Try it on the station</h3><p class="note" style="margin-top:6px">Drag the furniture inside the habitat, or pick a piece and use the arrow keys. Click the piano or the chessboard to try them. The room is a made-up sample: 4.20 × 3.40 m.</p>
      <div class="seg" role="group" aria-label="Furniture">${P.fur.map((f, i) => `<button type="button" data-fur="${i}" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown">${f.n}</button>`).join('')}</div><p class="readout" data-tsmsg aria-live="polite"></p></div>`
  }[id];
  return `<div class="kick" style="--c:${p.hue}">Module ${n + 1} of ${order.length} · <b>${esc(p.status)}</b></div><h2>${esc(p.title)}</h2><p class="lede">${esc(p.tagline)}</p>
    <ul class="facts" style="--c:${p.hue}">${p.points.map(t => `<li>${esc(t)}</li>`).join('')}</ul><p class="tech">${p.skills.map(esc).join(' · ')}</p>
    ${p.crew.length ? `<p class="crew">Built with <b>${esc(p.crew[0].split(' (')[0])}</b> (${esc(p.crew[0].split(' (')[1] || '')}</p>` : ''}
    <div class="acts" style="--c:${p.hue}">${p.links.map(([t, u], i) => `<a class="lnk${i ? '' : ' go'}" href="${esc(u)}">${esc(t)} ↗</a>`).join('')}${id === 'campus-radar' ? '<button type="button" class="lnk hide-s" data-go="beta">Scan the QR code →</button>' : ''}</div>${demo}`;
}
function panelHTML(v) {
  if (proj(v)) return projHTML(v);
  if (v === 'station') return `<div class="kick">Student developer · TUHH Hamburg</div><h1>Ahmed Khamis</h1>
    <p class="lede">I build software that mirrors real places. This station is my portfolio, parked 420 km above Egypt, where I'm from. Each module is a project, and each one works. Pick a label to fly there and try it.</p>
    <div class="acts"><button type="button" class="lnk go" data-go="campus-radar">Start with Campus Radar →</button><a class="lnk" href="#text">Text version</a></div>`;
  if (v === 'skills') return `<div class="kick">Solar arrays · what powers the projects</div><h2>Skills</h2><p class="lede">Each blanket of the solar array is one field. Point at a skill to see which modules use it.</p>
    <div class="skillcats">${CATS.map(([n, list, k]) => `<div style="--k:${k}"><h3><i></i>${esc(n)}</h3><ul>${list.map(s => `<li><button type="button" data-skill="${esc(s)}">${esc(s)}</button></li>`).join('')}</ul></div>`).join('')}</div>`;
  if (v === 'contact') return `<div class="kick">Comms dish</div><h2>Open a channel.</h2><p class="lede">The dish is pointing at you now. The quickest way to see my work is GitHub: every project there has a README that explains how it works.</p>
    <div class="acts"><a class="lnk go" href="https://github.com/ahmedk282005">github.com/ahmedk282005 ↗</a><a class="lnk" href="cv.pdf" download="Ahmed-Khamis-CV.pdf" data-cv>Download my CV (PDF) ↓</a><a class="lnk" href="https://ahmedk282005.github.io/uni-radar">Try the Campus Radar beta ↗</a></div><p class="note" data-cvnote></p>`;
  if (v === 'beta') return `<div class="kick">Campus Radar · beta</div><h2>Scan to try it.</h2><p class="lede">Point your phone's camera at the code on the module. It opens the beta page: Android testers download the app there, iPhone testers join through TestFlight.</p>
    <div class="acts"><a class="lnk go" href="https://ahmedk282005.github.io/uni-radar">Open the beta page ↗</a><button type="button" class="lnk" data-go="campus-radar">‹ Back to the module</button></div><p class="note">Campus Radar is a beta, not in the App Store yet.</p>`;
  if (v === 'cv') return `<div class="kick">Cargo capsule · berthed at port 5</div><h2>My CV, packed for delivery.</h2><p class="lede">Everything a recruiter usually asks for, as one PDF to keep or forward.</p>
    <div class="acts"><a class="lnk go" href="cv.pdf" download="Ahmed-Khamis-CV.pdf" data-cv>Download my CV (PDF) ↓</a><button type="button" class="lnk" data-go="contact">Open a channel →</button></div><p class="note" data-cvnote></p>`;
  if (v === 'piano') return `<div class="kick">TwinSpace habitat · off duty</div><h2>The piano</h2><p class="lede">Off duty, I play the piano. Click the keys or drag across them, or let it play the opening of Für Elise.</p>
    <div class="seg"><button type="button" data-elise>▶ Play Für Elise</button></div><p class="readout" data-pmsg aria-live="polite"></p>
    <p class="note hide-s">On a computer keyboard: A S D F G H J K play the white keys from middle C, W E T Y U the black ones.</p><div class="acts"><button type="button" class="lnk" data-go="chess">Try the chess puzzle →</button></div>`;
  if (v === 'chess') return `<div class="kick">TwinSpace habitat · off duty</div><h2>Mate in one</h2><p class="lede">Off duty, I play chess. This game is one move from the end: you are White, and one move wins. Click a white piece, then the square it should go to.</p>
    <p class="readout" data-chmoves></p><p class="readout" data-chmsg aria-live="polite"></p>
    <div class="seg"><button type="button" data-ch="hint">Hint</button><button type="button" data-ch="show">Show me</button><button type="button" data-ch="replay">Replay game</button><button type="button" data-ch="reset">Reset</button></div>
    <div class="acts"><button type="button" class="lnk" data-go="piano">Play the piano →</button></div>`;
  if (v === 'about') { const day = Math.max(0, sunDir.dot(hhDir())) > .05 ? 'daytime' : sunDir.dot(hhDir()) > -.2 ? 'twilight' : 'night';
    return `<div class="kick">Egypt → Hamburg · <b>${hhTime()}</b> in Hamburg, ${day} there</div><h2>About me</h2><p class="lede">I'm from Egypt and study at TUHH in Hamburg. I like building things that mirror real places: who is on campus right now, how a robot fleet moves through a warehouse, what a room looks like in 3D. I also love space, which is why this site looks the way it does.</p>
    <ul class="facts"><li>Home is Egypt (that's its flag on the main module); studying at TUHH in Hamburg</li><li>Builds with React Native, Python and Three.js</li><li>Works with Claude Code and AI agents</li><li>Off duty: calisthenics, piano, chess, and the sun and the beach</li><li>Used to compete in finswimming, with bi-fins and a mono-fin, and won a lot of medals</li></ul><p class="note">All of these are hidden in the TwinSpace habitat. Find them.</p>
    <div class="acts"><button type="button" class="lnk go" data-go="piano">Play my piano →</button><button type="button" class="lnk" data-go="chess">Solve my chess puzzle →</button><button type="button" class="lnk" data-go="twinspace">See the room →</button></div>
    <p class="note">Earth below is lit for this exact moment. A real station circles Earth every 93 minutes; this one stays parked above Egypt so the view holds still.</p>`; }
  if (v === 'next') return `<div class="kick">Port 4 · free</div><h2>The next project docks here.</h2><p class="lede">Every project on this station is one Markdown file: the text you read comes from it, and two lines in it pick the module and the port. These are the lines that docked TwinFloor:</p>
    <p class="code"><span class="k">---</span>\ntitle: TwinFloor\nmodule: test-floor\nport: truss\n<span class="k">---</span></p>` +
    (WAITING.length ? `<p class="note">Waiting to dock: ${WAITING.map(p => `<a href="${esc((p.links[0] || [])[1] || '#text')}">${esc(p.title)}</a>`).join(', ')}. Read about ${WAITING.length > 1 ? 'them' : 'it'} in the text version below.</p>` : `<p class="note">A new project file shows up here and in the text version straight away; its own module comes after.</p>`);
  return '';
}
let panelView = null;
function showPanel(v) {
  panel.classList.add('out'); panelView = v;
  clearTimeout(showPanel.t); showPanel.t = setTimeout(() => { if (panelView !== v) return; panel.innerHTML = panelHTML(v); panel.scrollTop = 0; wirePanel(v); }, calm ? 0 : 220);
}
function revealPanel() { if (panel.innerHTML) panel.classList.remove('out'); else setTimeout(revealPanel, 60); }
function wirePanel(v) {
  panel.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => nav(b.dataset.go)));
  if (v === 'campus-radar') { panel.querySelectorAll('[data-cr] button').forEach(b => b.addEventListener('click', () => crSet(b))); crDraw(); }
  if (v === 'twinfloor') { panel.querySelector('[data-rand]').addEventListener('click', tfRandom); tfDraw(); }
  if (v === 'twinspace') { panel.querySelectorAll('[data-fur]').forEach(b => { b.addEventListener('click', () => { TS.sel = +b.dataset.fur; tsUpdate(); });
      b.addEventListener('keydown', e => { const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); TS.sel = +b.dataset.fur; const f = P.fur[TS.sel], k = e.shiftKey ? 25 : 5; f.x += d[0] * k; f.y += d[1] * k; tsPlace(f); TS.moved = true; tsUpdate(); }); });
    tsUpdate(); }
  if (v === 'skills') panel.querySelectorAll('[data-skill]').forEach(b => { const on = () => skillHi(b.dataset.skill), off = () => skillHi(null);
    b.addEventListener('mouseenter', on); b.addEventListener('focus', on); b.addEventListener('mouseleave', off); b.addEventListener('blur', off); b.addEventListener('click', on); });
  if (v === 'piano') { panel.querySelector('[data-elise]').addEventListener('click', eliseToggle); pianoDraw(); }
  if (v === 'chess') { panel.querySelectorAll('[data-ch]').forEach(b => b.addEventListener('click', () => { const a = b.dataset.ch; if (CH.anim.length || CH.queue) return;
      if (a === 'hint') { if (CH.solved) return; CH.hint = true; CH.msg = 'The queen on h5 and the pawn on f7 are glowing. Only the king guards f7.'; chessMarks(); chessDraw(); }
      if (a === 'show') { if (CH.solved) return; if (CH.ply !== 6) chessReset(6); chessPlay(6); }
      if (a === 'replay') { chessReset(0); chessPlay(0); }
      if (a === 'reset') chessReset(6); })); chessDraw(); }
  if (v === 'about') { clearInterval(wirePanel.clock); wirePanel.clock = setInterval(() => { const b = panel.querySelector('.kick b'); if (panelView === 'about' && b) b.textContent = hhTime(); }, 15000); }
}
function skillHi(s) {
  const c = s ? CATS.findIndex(x => x[1].includes(s)) : -1;
  P.wingMats.forEach((m, i) => { m.emissive.set(i === c ? CATS[i][2] : 0x000000); m.emissiveIntensity = i === c ? .55 : 1; });
  skillLit = s ? PROJECTS.filter(p => p.skills.includes(s)).map(p => p.id) : null;
  order.forEach(id => glow(id, !!(skillLit && skillLit.includes(id))));
}
const pager = $('#pager');
function pagerHTML(v) {
  if (v === 'station' || v === 'intro') return '';
  const n = order.indexOf(v); let h = '<button type="button" class="home" data-go="station">← Station</button>';
  if (v === 'beta') return h + '<button type="button" data-go="campus-radar">‹ Campus Radar</button>';
  if (CLOSE[v]) return h + `<button type="button" data-go="twinspace">‹ The room</button><button type="button" data-go="${v === 'piano' ? 'chess' : 'piano'}">${v === 'piano' ? 'Chess' : 'Piano'} ›</button>`;
  if (n >= 0) { const pv = order[(n + order.length - 1) % order.length], nx = order[(n + 1) % order.length]; h += `<button type="button" data-go="${pv}" aria-label="Previous project: ${esc(proj(pv).title)}">‹ ${esc(proj(pv).title)}</button><button type="button" data-go="${nx}" aria-label="Next project: ${esc(proj(nx).title)}">${esc(proj(nx).title)} ›</button>`; }
  return h;
}

// ===== 13. Navigation: every view has its own address (#twinfloor, #skills, ...), so the back button works =====
const navLinks = [...document.querySelectorAll('[data-nav]')];
function go(name, opts) {
  opts = opts || {}; if (name === 'cv' && !CV_READY) name = 'contact'; if (!VIEWS[name]) name = 'station';
  const from = curPose(); cam.from = from; cam.view = name; cam.t = 0; cam.intro = !!opts.intro;
  cam.dy = cam.dp = cam.tdy = cam.tdp = 0;
  cam.plan = flightPlan(from, viewPose(name, 0, 0)); cam.dur = opts.dur != null ? opts.dur : cam.plan.dur;
  if (calm || cam.dur <= 0) cam.t = 1;
  space.classList.toggle('hub', name === 'station'); space.classList.toggle('focus', name !== 'station');
  showPanel(name); pager.innerHTML = pagerHTML(name); pager.hidden = !pager.innerHTML;
  pager.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => nav(b.dataset.go)));
  const navKey = proj(name) || name === 'next' || name === 'beta' ? 'station' : CLOSE[name] ? 'about' : name === 'cv' ? 'contact' : name; navLinks.forEach(a => a.setAttribute('aria-current', String(a.dataset.nav === navKey)));
  stage.style.touchAction = name === 'twinspace' || name === 'twinfloor' || CLOSE[name] ? 'none' : 'pan-y';
  if (name !== 'piano') eliseStop();
  tsUpdate();
  if (name !== 'chess' && CH.sel) { CH.sel = null; chessMarks(); }
  if (name !== 'skills') skillHi(null);
  if (name !== 'station') $('#hint').classList.add('gone'); else if (!cam.intro) showHint();
  P.tfHover.visible = false; setHover(null);
  if (cam.t >= 1) arrived();
}
function arrived() {
  space.classList.remove('intro-on');
  if (cam.intro) { cam.intro = false; $('#skipintro').hidden = true; $('#intro').classList.add('gone'); showHint(); }
  if (cam.view !== 'intro') revealPanel();
}
function nav(name) { if (location.hash === '#' + name) go(name); else location.hash = name; }
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (!VIEWS[h]) return;
  if (space.getBoundingClientRect().top < -40) space.scrollIntoView({behavior: calm ? 'auto' : 'smooth'});
  if (cam.view === 'intro' || cam.intro) $('#intro').classList.add('gone'), $('#skipintro').hidden = true;
  go(h); });
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea,[data-fur]')) return;
  if (space.getBoundingClientRect().bottom < 100) return;
  if (cam.view === 'piano' && cam.t >= 1 && !e.metaKey && !e.ctrlKey && !e.altKey && KEYMAP[e.key.toLowerCase()]) { e.preventDefault(); if (!e.repeat) pianoKey(KEYMAP[e.key.toLowerCase()], true); return; }
  if (e.key === 'Escape' && cam.view !== 'station' && cam.view !== 'intro') nav(CLOSE[cam.view] ? 'twinspace' : 'station');
  const n = order.indexOf(cam.view); if (n >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) nav(order[(n + (e.key === 'ArrowRight' ? 1 : order.length - 1)) % order.length]);
});

// ===== 14. Pointer: drag to look around, click parts, play the demos =====
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function aim(e) { const r = stage.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
const mat0 = o => Array.isArray(o.material) ? o.material[2] : o.material; // parts with one material per face: use the front face
function pickAt() { const hit = ray.intersectObject(st, true).find(h => h.object.visible && mat0(h.object) && mat0(h.object).opacity > .5); if (!hit) return null; let o = hit.object; while (o && !o.userData.go) o = o.parent; return o ? o.userData.go : null; }
function cellAt() { const h = ray.intersectObject(P.tfFloor)[0]; if (!h) return null; const l = P.tf.worldToLocal(h.point.clone()); const i = Math.floor(l.x / .3 + 8), j = Math.floor(l.z / .3 + 4.5); return i >= 0 && j >= 0 && i < TF.C && j < TF.R ? {i, j} : null; }
function keyAt() { const h = ray.intersectObjects([P.piano.bk, P.piano.wk])[0]; return h ? (h.object === P.piano.bk ? P.piano.BK : P.piano.WK)[h.instanceId] : 0; }
function chessAt() {
  const hits = ray.intersectObjects([P.chess.board, ...CH.list.filter(p => !p.off).map(p => p.g)], true); if (!hits.length) return null;
  let o = hits[0].object; while (o && !o.userData.piece && o !== P.chess.board) o = o.parent;
  if (o && o.userData.piece) { const p = CH.list.find(q => q.g === o); return [p.f, p.r]; }
  const l = P.chess.g.worldToLocal(hits[0].point.clone()), f = Math.round(3.5 - l.x / CH.s), r = Math.round(l.z / CH.s + 3.5); return f >= 0 && f < 8 && r >= 0 && r < 8 ? [f, r] : null; }
function furAt() { const hits = ray.intersectObjects(P.fur.map(f => f.g), true); if (!hits.length) return -1; let o = hits[0].object; while (o && !o.userData.fur) o = o.parent; return o ? P.fur.indexOf(o.userData.fur) : -1; }
const floorPlane = new THREE.Plane();
function floorPoint() { const n = Sd.clone(), p0 = P.hb.localToWorld(V3(0, P.room.H0, 0)); floorPlane.setFromNormalAndCoplanarPoint(n, p0); const out = V3(); return ray.ray.intersectPlane(floorPlane, out) ? P.hb.worldToLocal(out) : null; }
function setHover(name) { if (hovered === name) return; if (hovered && !(skillLit && skillLit.includes(hovered))) glow(hovered, false); hovered = name; if (name) glow(name, true);
  LABELS.forEach(L => L.el.classList.toggle('on', L.go === name)); }
let drag = null, hoverQ = null;
addEventListener('pointerdown', () => { FLEET.heard = true; }, {once: true}); addEventListener('keydown', () => { FLEET.heard = true; }, {once: true});
stage.addEventListener('pointerdown', e => {
  if (cam.view === 'intro' || cam.intro) { skipIntro(); return; }
  hideHint(); aim(e);
  if (cam.t >= 1 && cam.view === 'twinfloor') { const c = cellAt(); if (c) { tfOrder(c.i, c.j, true); return; } }
  if (cam.t >= 1 && cam.view === 'twinspace') { const k = furAt(); if (k >= 0) { const f = P.fur[k], p = floorPoint(); TS.sel = k; TS.drag = {id: e.pointerId, k, x0: e.clientX, y0: e.clientY, t: performance.now(), dx: p ? (p.x - P.room.x0) * 100 - f.x : 0, dy: p ? (P.room.z0 - p.z) * 100 - f.y : 0}; stage.setPointerCapture(e.pointerId); tsUpdate(); return; } }
  if (cam.t >= 1 && cam.view === 'piano') { const m = keyAt(); if (m) { pianoKey(m, true); PIANO.ptr = e.pointerId; PIANO.lastKey = m; try { stage.setPointerCapture(e.pointerId); } catch (er) {} return; } }
  if (cam.t >= 1 && cam.view === 'chess') { const q = chessAt(); if (q) { chessClick(q); return; } }
  drag = {x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now()}; try { stage.setPointerCapture(e.pointerId); } catch (er) {} space.classList.add('grabbing');
});
stage.addEventListener('pointermove', e => {
  if (PIANO.ptr !== null) { aim(e); const m = keyAt(); if (m && m !== PIANO.lastKey) { pianoKey(m, true); PIANO.lastKey = m; } return; }
  if (TS.drag) { if (Math.hypot(e.clientX - TS.drag.x0, e.clientY - TS.drag.y0) < 6) return; aim(e); const p = floorPoint(); if (!p) return; const f = P.fur[TS.sel]; f.x = (p.x - P.room.x0) * 100 - TS.drag.dx; f.y = (P.room.z0 - p.z) * 100 - TS.drag.dy; tsPlace(f); TS.moved = true; tsUpdate(); return; }
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    const hub = cam.view === 'station' || cam.view === 'skills';
    const lim = CLOSE[cam.view] ? .45 : .75;
    cam.tdy = hub ? cam.tdy - dx * .005 : clamp(cam.tdy - dx * .004, -lim, lim);
    cam.tdp = clamp(cam.tdp + dy * .004, hub ? -.4 : -.28, hub ? .9 : CLOSE[cam.view] ? .25 : .32); return; }
  hoverQ = e;
});
function endDrag(e, cancel) {
  if (PIANO.ptr !== null) { PIANO.ptr = null; return; }
  if (TS.drag) { const d = TS.drag; TS.drag = null; if (!cancel && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6 && performance.now() - d.t < 500) { const n = P.fur[d.k].n; if (n === 'Piano') nav('piano'); if (n === 'Chess') nav('chess'); } return; }
  if (!drag) return; const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0), quick = performance.now() - drag.t < 500; drag = null; space.classList.remove('grabbing');
  if (!cancel && moved < 6 && quick) { aim(e); const g = pickAt(); if (g && g !== cam.view) nav(g); }
}
stage.addEventListener('pointerup', e => endDrag(e)); stage.addEventListener('pointercancel', e => endDrag(e, true));
stage.addEventListener('pointerleave', () => { hoverQ = null; if (!drag) { setHover(null); P.tfHover.visible = false; space.classList.remove('point', 'grab'); } });
function doHover() {
  if (!hoverQ || drag || TS.drag || cam.t < 1 || cam.view === 'intro') return; const e = hoverQ; hoverQ = null; aim(e);
  let point = false;
  if (cam.view === 'twinfloor') { const c = cellAt(); P.tfHover.visible = !!c; if (c) { P.tfHover.position.set(P.cx(c.i), .314, P.cz(c.j)); point = true; } }
  if (cam.view === 'twinspace' && furAt() >= 0) point = true;
  if (cam.view === 'piano' && keyAt()) point = true;
  if (cam.view === 'chess' && chessAt()) point = true;
  const g = point ? null : pickAt(); setHover(g && g !== cam.view ? g : null); if (g && g !== cam.view) point = true;
  space.classList.toggle('point', point); space.classList.toggle('grab', !point);
}

// ===== 15. Intro: from deep space down to the station =====
let hintSeen = false; try { hintSeen = sessionStorage.getItem('dl-hint') === '1'; } catch (e) {}
function showHint() { if (!hintSeen && cam.view === 'station') $('#hint').classList.remove('gone'); }
function hideHint() { if (hintSeen) return; hintSeen = true; $('#hint').classList.add('gone'); try { sessionStorage.setItem('dl-hint', '1'); } catch (e) {} }
function skipIntro() { $('#intro').classList.add('gone'); $('#skipintro').hidden = true; if (cam.view === 'intro' || cam.intro) { cam.intro = false; go('station', {dur: calm ? 0 : .9}); showHint(); } }
$('#skipintro').addEventListener('click', skipIntro);
{
  const far = innerWidth / innerHeight < .8 ? 1.7 : 1;
  const c0 = Sd.clone().multiplyScalar(.8).add(sunDir.clone().multiplyScalar(.55)).add(V3(0, .35, 0)).normalize();
  const pos = EC.clone().addScaledVector(c0, 52000 * far);
  introPose = {pos, look: EC.clone(), up: Y.clone()};
  const f = EC.clone().sub(pos).normalize(), r = V3().crossVectors(f, Y).normalize(), u = V3().crossVectors(r, f);
  const rockMat = new THREE.MeshStandardMaterial({color: 0x24211e, roughness: 1, metalness: 0, map: canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#8a847c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 90 + rnd() * 110 | 0; x.fillStyle = `rgba(${v},${v - 4},${v - 9},.35)`; const r = rnd() * 2.2 + .4; x.fillRect(rnd() * w, rnd() * h, r, r); }
    for (let i = 0; i < 60; i++) { const r = 3 + rnd() * 12, cx = rnd() * w, cy = rnd() * h; x.strokeStyle = 'rgba(40,36,32,.35)'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); } }, [2, 1])});
  [[.07, -.03, .012, .0032], [.16, .062, -.03, .0045], [.45, -.12, -.09, .006], [.9, .26, .14, .009]].forEach(([d, x, y, s], i) => {
    const m = new THREE.Mesh(rockGeo(i * 1.7 + .5), rockMat); m.scale.setScalar(s); m.position.copy(pos).addScaledVector(f, d).addScaledVector(r, x * far).addScaledVector(u, y);
    m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); scene.add(m); rocks.push({m, v: r.clone().multiplyScalar((rnd() - .5) * .004).addScaledVector(u, (rnd() - .5) * .002), w: V3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(.5)}); });
}
function startIntro() {
  const h = location.hash.slice(1);
  if (VIEWS[h] || calm) { $('#intro').classList.add('gone'); applyPose(introPose); cam.view = 'intro'; go(VIEWS[h] ? h : 'station', {dur: 0}); showHint(); return; }
  applyPose(introPose); cam.view = 'intro'; cam.t = 1; $('#skipintro').hidden = false; space.classList.add('intro-on');
  setTimeout(() => { if (cam.view === 'intro') { go('station', {dur: 7.5, intro: true}); setTimeout(() => $('#intro').classList.add('gone'), 1400); } }, 2200);
}

// ===== 16. Render loop =====
let last = performance.now(), visible = true, raf = 0, waited = 0, started = false;
function frame(now) {
  raf = 0; const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (!started) { waited += dt; if (P.earthReady() || waited > 7) { started = true; startIntro(); } else applyPose(introPose); }
  if (started) updateCamera(dt); else { const w = stage.clientWidth, h = stage.clientHeight; camera.setViewOffset(w, h, 0, 0, w, h); }
  // station life
  const t = now / 1000;
  if (P.beacon) P.beacon.material.emissiveIntensity = calm ? 2 : (Math.sin(t * 2.5) > .6 ? 3.2 : .15);
  const want = CR.ghost ? 0 : CR.loc === 'uni' ? 1.6 : .45; CR.spin += (want - CR.spin) * Math.min(1, dt * 2); if (!calm) P.radar.rotation.y += CR.spin * dt;
  const lampTo = new THREE.Color(CR.ghost ? 0x000000 : CR.loc === 'uni' ? 0x3ddc97 : 0xffb020); CR.lamp.lerp(lampTo, Math.min(1, dt * 6)); P.lampMat.emissive.copy(CR.lamp);
  const opTo = 1; if (Math.abs(CR.op - opTo) > .002 || (CR.op < 1 && !CR.ghost)) { CR.op += (opTo - CR.op) * Math.min(1, dt * (calm ? 60 : 4)); if (!CR.ghost && CR.op > .995) CR.op = 1;
    P.crMats.forEach(m => { const tr = CR.op < 1; if (m.transparent !== tr) { m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; } m.opacity = CR.op; }); }
  pulses.forEach(p => { if (!p.s.visible) return; p.t += dt; const k = p.t / 1.3; if (k >= 1 || calm) { p.s.visible = false; return; } p.s.scale.setScalar(.6 + k * 7); p.s.material.opacity = (1 - k) * .9; });
  if (P.tfMark.visible) P.tfMark.scale.setScalar(1 + (calm ? 0 : .15 * Math.sin(t * 6)));
  updateRobots(dt); updatePiano(dt); updateChess(dt); updateFleet(dt, t); updateSignal(dt); updateDust(Math.min(dt, .05)); parallaxPose(Math.min(dt, .05));
  if (P.navLights) P.navLights[2].material.opacity = calm ? 1 : (t % 2.2 < .09 ? 1 : 0);
  // the contact dish follows you while you are in the contact view, otherwise it points at Hamburg
  dummy.position.copy(P.dish.getWorldPosition(V3())); dummy.lookAt(cam.view === 'contact' ? camera.position : hhWorld(0)); P.dish.parent.updateMatrixWorld();
  const pq = new THREE.Quaternion(); P.dish.parent.getWorldQuaternion(pq); dishQ.copy(pq.invert().multiply(dummy.quaternion));
  if (calm) P.dish.quaternion.copy(dishQ); else P.dish.quaternion.slerp(dishQ, Math.min(1, dt * 1.6));
  rocks.forEach(r => { if (!r.m.visible) return; r.m.position.addScaledVector(r.v, dt * (calm ? 0 : 1)); if (!calm) { r.m.rotation.x += r.w.x * dt; r.m.rotation.y += r.w.y * dt; } if (camera.position.distanceTo(EC) < 25000) r.m.visible = false; });
  if (P.earthReady() && (P.envStage | 0) < (P.regFade && P.earthU.regOn.value >= 1 ? 2 : 1)) { P.envStage = P.regFade && P.earthU.regOn.value >= 1 ? 2 : 1; captureEnv(); }
  if (P.regFade && P.earthU.regOn.value < 1) P.earthU.regOn.value = Math.min(1, P.earthU.regOn.value + dt * (calm ? 99 : 1.2));
  updateMeteors(dt); doHover();
  const alt = camera.position.distanceTo(EC) - R;
  P.starMat.uniforms.gain.value = clamp(.5 + alt / 26000, NIGHT ? .95 : .5, 1); P.mwMat.uniforms.gain.value = clamp(.35 + alt / 36000, NIGHT ? .8 : .35, 1);
  P.stars.position.copy(camera.position); P.mw.position.copy(camera.position); P.sun.position.copy(camera.position).addScaledVector(sunDir, 8e4);
  renderFrame(t); placeLabels(); perfCheck(dt);
  if (visible) raf = requestAnimationFrame(frame);
}
// Smoothness guard: if this computer cannot keep about 45 frames per second, draw slightly fewer pixels (sharpness drops a little, motion stays smooth)
const PERF = {n: 0, t: 0, slow: 0, ratio: DPR};
function perfCheck(dt) {
  if (PERF.ratio <= 1 || !started || cam.intro || cam.view === 'intro' || (P.envStage | 0) < 2) return;
  PERF.n++; PERF.t += dt; if (PERF.n < 120) return;
  const avg = PERF.t / PERF.n; PERF.n = PERF.t = 0; PERF.slow = avg > 1 / 45 ? PERF.slow + 1 : 0;
  if (PERF.slow >= 2) { PERF.slow = 0; PERF.ratio = Math.max(1, PERF.ratio - .25); renderer.setPixelRatio(PERF.ratio); resize(); P.starMat.uniforms.px.value = PERF.ratio; }
}
function kick() { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
new IntersectionObserver(es => { visible = es[0].isIntersecting && !document.hidden; kick(); }, {threshold: 0}).observe(space);
document.addEventListener('visibilitychange', () => { visible = !document.hidden && space.getBoundingClientRect().bottom > 0; kick(); });
applyPose(introPose); kick();
})();
