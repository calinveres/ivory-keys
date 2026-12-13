// Hero motion layer: a subtle mouse-parallax tilt and gentle idle float on the
// keyboard. Purely decorative and fully skipped for people who prefer reduced
// motion. Depends on #kb built by keyboard.js.
(function () {
  const kb = document.getElementById('kb');
  const stage = document.querySelector('.stage');
  const band = document.querySelector('.topband');
  if (!kb || !stage) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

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
