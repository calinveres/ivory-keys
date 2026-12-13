// Hero motion layer: musical "sparks" rise off each key as it plays, plus a subtle
// mouse-parallax tilt and gentle idle float on the keyboard. Purely decorative and
// fully skipped for people who prefer reduced motion. Depends on #kb built by keyboard.js.
(function () {
  const kb = document.getElementById('kb');
  const stage = document.querySelector('.stage');
  const band = document.querySelector('.topband');
  if (!kb || !stage) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // --- Sparks -------------------------------------------------------------
  // Each key <i> fills the whole #kb box and shows its real shape via clip-path,
  // so we read the polygon to find where the key actually is.
  const layer = document.createElement('div');
  layer.className = 'kb-sparks';
  kb.appendChild(layer);

  function keySpot(el) {
    const cp = getComputedStyle(el).clipPath || '';
    const nums = cp.match(/-?[\d.]+(?=%)/g);
    if (!nums || nums.length < 4) return null;
    let minX = Infinity, maxX = -Infinity, minY = Infinity;
    for (let i = 0; i < nums.length - 1; i += 2) {
      const x = +nums[i], y = +nums[i + 1];
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y;
    }
    return { x: (minX + maxX) / 2, y: minY };
  }

  function spark(el) {
    if (layer.childElementCount > 28) return;        // never let it pile up
    const p = keySpot(el); if (!p) return;
    const s = document.createElement('span');
    s.className = 'kb-spark';
    s.style.left = p.x + '%';
    s.style.top = p.y + '%';
    s.style.setProperty('--dx', (Math.random() * 20 - 10).toFixed(1) + 'px');
    layer.appendChild(s);
    s.addEventListener('animationend', () => s.remove());
  }

  // Fire a spark whenever a key gains the "on" class (manual play, your own
  // keyboard, or the demo all go through this).
  const mo = new MutationObserver(muts => {
    for (const m of muts) {
      const t = m.target;
      if (t.classList.contains('on') && !(m.oldValue || '').includes('on')) spark(t);
    }
  });
  kb.querySelectorAll('i').forEach(i =>
    mo.observe(i, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }));

  // --- Parallax tilt + idle float ----------------------------------------
  let tx = 0, ty = 0, rx = 0, ry = 0;   // current (eased)
  let gx = 0, gy = 0;                    // target from pointer, -1..1
  let inHero = false, raf = 0;
  const MAXT = 10, MAXR = 2;             // px of shift, degrees of tilt

  function loop(now) {
    if (!inHero) { gx *= .9; gy *= .9; }          // drift to centre when pointer leaves
    const idle = Math.sin(now / 1400) * 5;        // gentle breathing
    const nTx = gx * MAXT, nTy = gy * MAXT + idle, nRy = gx * MAXR, nRx = -gy * MAXR;
    tx += (nTx - tx) * .08; ty += (nTy - ty) * .08;
    rx += (nRx - rx) * .08; ry += (nRy - ry) * .08;
    kb.style.transform =
      `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    raf = requestAnimationFrame(loop);
  }

  band.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const r = band.getBoundingClientRect();
    gx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
    gy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
    inHero = true;
  });
  band.addEventListener('pointerleave', () => { inHero = false; });

  // Only animate while the hero is on screen.
  const io = new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !raf) raf = requestAnimationFrame(loop);
    else if (!en.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; kb.style.transform = ''; }
  }, { threshold: 0 });
  io.observe(kb);
})();
