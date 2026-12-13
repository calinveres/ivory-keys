// The keyboard at the top of the page: real pictures of the app, one idle and one with every key lit.
// Playing a note uncovers that key on the lit picture. SKINS (shapes measured from the pictures) is in skins.js.
(function () {
  const kb = document.getElementById('kb'), base = kb.querySelector('img'), chips = document.getElementById('chips');
  const playBtn = document.getElementById('play');
  const CODES = ['KeyA','KeyW','KeyS','KeyE','KeyD','KeyF','KeyT','KeyG','KeyY','KeyH','KeyU','KeyJ','KeyK','KeyO','KeyL','KeyP','Semicolon','Quote'];
  const WHITE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17], BLACK = [1, 3, 6, 8, 10, 13, 15];
  const keys = CODES.map((_, n) => { const i = document.createElement('i'); i.dataset.n = n; kb.appendChild(i); return i; });
  let skin = SKINS[0];

  const src = (s, pic) => 'img/skins/' + s.id + '-' + pic + '.webp?v=32';
  let mode = 'off';   // which picture is behind the keys: off, arp or seq
  function show(s) {
    skin = s;
    base.width = s.w; base.height = s.h; base.src = src(s, mode);
    base.alt = 'The Ivory Keys window in the ' + s.name + ' skin';
    const tb = document.querySelector('.topband'); if (tb) { tb.style.background = s.page; tb.style.setProperty('--hot', s.hot); }
    const P = (x, y) => (x * 100).toFixed(3) + '% ' + (y * 100).toFixed(3) + '%';
    const blacks = s.black.map(b => ({ l: b[0], r: b[1] }));
    keys.forEach((el, n) => {
      el.style.backgroundImage = 'url(' + src(s, 'on') + ')';
      const b = BLACK.indexOf(n);
      let pts;
      if (b >= 0) { const k = blacks[b]; pts = [[k.l, s.top], [k.r, s.top], [k.r, s.blackEnd], [k.l, s.blackEnd]]; }
      else {
        const w = WHITE.indexOf(n), l = s.left + w * s.step, r = l + s.step;
        // Leave out the black keys that sit over this white key.
        const L = blacks.find(k => k.l < l && k.r > l), R = blacks.find(k => k.l < r && k.r > r);
        const tl = L ? L.r : l, tr = R ? R.l : r;
        pts = [[tl, s.top], [tr, s.top], [tr, s.blackEnd], [r, s.blackEnd], [r, s.bottom], [l, s.bottom], [l, s.blackEnd], [tl, s.blackEnd]];
      }
      // Grow the clip by ~1px — just enough to cover the key's own anti-aliased edge
      // without crossing the ~2-3px gap into the neighbouring key. Measured from the
      // skin pictures: at this size each edge lands on the real key boundary.
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const gx = 0.0005, gy = 0.0011;
      const grown = pts.map(([x, y]) => [x + (x < cx ? -gx : gx), y + (y < cy ? -gy : gy)]);
      el.style.clipPath = 'polygon(' + grown.map(p => P(p[0], p[1])).join(',') + ')';
    });
    chips.querySelectorAll('button').forEach(c => c.setAttribute('aria-pressed', c.dataset.id === s.id));
  }
  SKINS.forEach(s => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.id = s.id;
    b.innerHTML = '<img class="pv" src="img/skins/thumbs/' + s.id + '.webp?v=32" alt="" loading="lazy" decoding="async">' + s.name;
    b.onclick = () => show(s);
    b.onpointerenter = () => { new Image().src = src(s, mode); new Image().src = src(s, 'on'); };
    chips.appendChild(b);
  });

  // Sound: a few small instruments made in the browser. `patch` is the one the visitor plays.
  let ac, out, patch = 'epiano';
  const live = {};
  function audio() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .5;
      out.connect(comp); comp.connect(ac.destination);
      // Safari won't actually open the audio output until a sound is played inside a
      // user gesture — even when the context says "running". Play one silent sample
      // on this first gesture to unlock it, or notes stay inaudible on Safari.
      try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); } catch (e) {}
    }
    if (ac.state !== 'running') ac.resume();
  }
  // One note. `voice` picks the instrument (see SOUNDS). 'synth' also drives the arp and sequence.
  // Starts at `when`, lets go after `len` seconds if given.
  function sound(n, vel, voice, when, len) {
    const t = Math.max(when || 0, ac.currentTime), f = 261.626 * Math.pow(2, n / 12), g = ac.createGain(), osc = [];
    const add = (type, hz, amt, to) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.value = hz; a.gain.value = amt; o.connect(a); a.connect(to); osc.push(o); return o; };
    let tail;
    if (voice === 'synth') {
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 5;
      lp.frequency.setValueAtTime(700 + 3600 * vel * vel, t); lp.frequency.exponentialRampToValueAtTime(520, t + .28);
      add('sawtooth', f, .5, lp); add('square', f / 2, .4, lp); lp.connect(g); tail = 1.6;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3 * vel, t + .005); g.gain.exponentialRampToValueAtTime(.0004, t + 1.4);
    } else if (voice === 'grand') {
      // Acoustic piano: strong fundamental with a few bright partials and a quick-ish decay.
      add('sine', f, 1, g); add('sine', f * 2, .32, g); add('sine', f * 3, .14, g); add('triangle', f, .3, g); tail = 2.6;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32 * vel, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + 2.4);
    } else if (voice === 'organ') {
      // Drawbar organ: stacked sines, no decay — it holds while the key is down.
      add('sine', f, 1, g); add('sine', f * 2, .6, g); add('sine', f * 3, .4, g); add('sine', f * 4, .22, g); tail = 8;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.24 * vel, t + .012);
    } else if (voice === 'pad') {
      // Warm pad: detuned saws through a slowly opening filter, soft attack, long hold.
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1;
      lp.frequency.setValueAtTime(380, t); lp.frequency.exponentialRampToValueAtTime(1900, t + .8);
      add('sawtooth', f, .4, lp); add('sawtooth', f * 1.006, .4, lp); add('sawtooth', f * .994, .4, lp); lp.connect(g); tail = 6;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2 * vel, t + .16);
    } else {
      // 'epiano' (default): FM electric piano.
      const car = add('sine', f, 1, g), mg = ac.createGain(), mod = ac.createOscillator();
      add('triangle', f, .25, g); tail = 3.3;
      mod.frequency.value = f * 3; mg.gain.setValueAtTime(f * 1.5 * vel, t); mg.gain.exponentialRampToValueAtTime(f * .05, t + .7);
      mod.connect(mg); mg.connect(car.frequency); osc.push(mod);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.34 * vel, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + 3.2);
    }
    g.connect(out);
    osc.forEach(o => { o.start(t); o.stop(t + tail); });
    const stop = at => { const x = Math.max(at || 0, ac.currentTime); g.gain.cancelScheduledValues(x); g.gain.setTargetAtTime(.0001, x, .06); osc.forEach(o => o.stop(x + .5)); };
    if (len) stop(t + len);
    return { stop };
  }
  function down(n) {
    up(n); keys[n].classList.add('on');
    // On Safari the very first note is dropped unless the context is actually running,
    // so wait for resume() before sounding it; after that it's instant.
    if (ac && ac.state === 'running') live[n] = sound(n, .8, patch);
    else { audio(); ac.resume().then(() => { live[n] = sound(n, .8, patch); }).catch(() => {}); }
  }
  function up(n) { keys[n].classList.remove('on'); if (live[n]) { live[n].stop(); delete live[n]; } }
  const allUp = () => keys.forEach((_, n) => up(n));

  // Sound picker: switch the instrument live, even while the demo is playing.
  const SOUNDS = [
    { id: 'epiano', name: 'Electric Piano' }, { id: 'grand', name: 'Grand Piano' },
    { id: 'organ', name: 'Organ' }, { id: 'synth', name: 'Synth' }, { id: 'pad', name: 'Pad' }
  ];
  const snds = document.getElementById('snds');
  if (snds) SOUNDS.forEach(s => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.id = s.id; b.textContent = s.name;
    b.setAttribute('aria-pressed', s.id === patch);
    b.onclick = () => {
      patch = s.id;
      snds.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.id === patch));
      // A quick taste of the new sound when nothing is playing; during the demo the chords just change.
      if (run) return;
      const taste = () => { keys[0].classList.add('on'); const v = sound(0, .6, patch); setTimeout(() => { v.stop(); keys[0].classList.remove('on'); }, 440); };
      if (ac && ac.state === 'running') taste();
      else { audio(); ac.resume().then(taste).catch(() => {}); }
    };
    snds.appendChild(b);
  });

  // The demo, in three parts of four bars, 16 steps to a bar. Each note is [step, length in steps, key, loudness].
  const STEP = .14, VI = [[0, 4, 7, 12], [2, 7, 11, 14], [0, 4, 9, 12], [0, 5, 9, 16]];
  const PARTS = [
    { id: 'chords', pic: 'off', voice: 'keys', usePatch: true, notes: bar => [[0, 5.6], [6, 3.6], [10, 5.6]].flatMap(([s, l], h) => VI[bar].map(k => [s, l, k, h ? .42 : .55])) },
    { id: 'arp', pic: 'arp', voice: 'synth', notes: bar => Array.from({ length: 16 }, (_, i) => [i, .7, VI[bar][i % 4], i % 4 ? .5 : .75]) },
    { id: 'seq', pic: 'seq', voice: 'synth', notes: bar => [[0, 0, 1], [2, 0, 0], [3, 12, 1], [5, 7, 0], [6, 0, 0], [8, 10, 1], [10, 0, 0], [11, 12, 1], [13, 7, 0], [14, 10, 0]].map(([s, k, acc]) => [s, acc ? .9 : .6, k + [0, 0, 5, 3][bar], acc ? .95 : .5]) }
  ];
  const tabs = [...document.querySelectorAll('[data-part]')];
  let run = null;
  function mark(part) {
    tabs.forEach(t => t.setAttribute('aria-pressed', !!part && t.dataset.part === part.id));
    const pic = part ? part.pic : 'off';
    if (pic !== mode) { mode = pic; base.src = src(skin, mode); }
  }
  function stopDemo() {
    if (!run) return;
    const r = run; run = null;
    clearInterval(r.tick); r.timers.forEach(clearTimeout); r.sounds.forEach(x => x.stop());
    keys.forEach(k => k.classList.remove('on')); mark(null);
    playBtn.textContent = 'Play the demo'; playBtn.setAttribute('aria-pressed', 'false');
  }
  async function demo(parts, bars, silent) {
    stopDemo(); allUp();
    const r = run = { timers: [], sounds: [], parts };
    if (!silent) { audio(); playBtn.textContent = 'Stop'; playBtn.setAttribute('aria-pressed', 'true'); }
    // Have the pictures ready first, so the switch between parts is clean.
    await Promise.all([src(skin, 'on'), ...parts.map(p => src(skin, p.pic))].map(u => { const i = new Image(); i.src = u; return i.decode().catch(() => {}); }));
    if (!silent && ac.state !== 'running') await ac.resume();
    if (run !== r) return;
    const now = () => silent ? performance.now() / 1000 : ac.currentTime, t0 = now() + .08, list = [];
    parts.forEach((p, i) => { for (let b = 0; b < bars; b++) p.notes(b).forEach(([s, l, k, v]) => list.push({ at: ((i * bars + b) * 16 + s) * STEP, len: l * STEP, k, v, p })); });
    const later = (t, f) => r.timers.push(setTimeout(f, Math.max(0, (t0 + t - now()) * 1000)));
    parts.forEach((p, i) => later(i * bars * 16 * STEP, () => mark(p)));
    later(parts.length * bars * 16 * STEP + .1, stopDemo);
    let next = 0;
    // Sound is queued a moment ahead so the timing stays tight.
    const tick = () => { while (next < list.length && t0 + list[next].at < now() + .2) {
      const e = list[next++];
      if (!silent) { r.sounds.push(sound(e.k, e.v, e.p.usePatch ? patch : e.p.voice, t0 + e.at, e.len)); if (r.sounds.length > 24) r.sounds.shift(); }
      later(e.at, () => keys[e.k].classList.add('on')); later(e.at + e.len, () => keys[e.k].classList.remove('on'));
    } };
    r.tick = setInterval(tick, 40); tick();
  }
  // Keep the main demo calm: a gentle chord loop. The Chords/Arp/Sequence buttons show the busier parts.
  playBtn.onclick = () => { if (playBtn.getAttribute('aria-pressed') === 'true') stopDemo(); else demo([PARTS[0]], 4); };
  tabs.forEach(t => t.onclick = () => {
    const p = PARTS.find(x => x.id === t.dataset.part), same = run && run.parts.length === 1 && run.parts[0] === p;
    if (same) stopDemo(); else demo([p], 4);
  });

  // Mouse and touch; slide across the keys to play them.
  const held = new Map();
  const at = e => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.parentNode === kb && el.dataset.n ? +el.dataset.n : -1; };
  kb.addEventListener('pointerdown', e => {
    const n = at(e); if (n < 0) return;
    e.preventDefault(); stopDemo(); audio(); down(n); held.set(e.pointerId, n);
  });
  window.addEventListener('pointermove', e => {
    if (!held.has(e.pointerId)) return;
    const n = at(e), was = held.get(e.pointerId); if (n === was) return;
    if (was >= 0) up(was); if (n >= 0) down(n); held.set(e.pointerId, n);
  });
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, e => { const n = held.get(e.pointerId); if (n >= 0) up(n); held.delete(e.pointerId); }));

  // The visitor's own Mac keyboard, same keys as the app. Shortcuts are left alone.
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const n = CODES.indexOf(e.code); if (n < 0) return;
    e.preventDefault(); stopDemo(); audio(); down(n);
  });
  window.addEventListener('keyup', e => { const n = CODES.indexOf(e.code); if (n >= 0) up(n); });
  window.addEventListener('blur', () => { stopDemo(); allUp(); held.clear(); });

  show(SKINS[0]);
  // One short quiet run when the page opens, so people see what it does. The buttons play it with sound.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    window.addEventListener('load', () => setTimeout(() => { if (!run && !Object.keys(live).length) demo([PARTS[0]], 2, true); }, 700));
})();
