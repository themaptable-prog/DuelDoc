(() => {
  const button = document.getElementById('btnToggleMenus');
  const checkbox = document.getElementById('showFloat');
  const dialog = document.getElementById('appOptions');
  const bottom = document.getElementById('bottomBar');
  const top = document.getElementById('topBar');
  const viewport = window.visualViewport;
  const key = 'dual_doc_floating_button';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  let anchor = Number.isFinite(saved.x) && Number.isFinite(saved.y) ? saved : null;
  let x = 0, y = 0, drag = null, frame = 0, suppressClick = false;
  checkbox.checked = saved.visible !== false;
  button.hidden = !checkbox.checked;

  function bounds() {
    const left = (viewport?.offsetLeft || 0) + 4;
    const top = (viewport?.offsetTop || 0) + 4;
    return {
      left, top,
      width: Math.max(0, (viewport?.width || innerWidth) - button.offsetWidth - 8),
      height: Math.max(0, (viewport?.height || innerHeight) - button.offsetHeight - 8)
    };
  }
  function paint(left, top, b) {
    x = clamp(left, b.left, b.left + b.width);
    y = clamp(top, b.top, b.top + b.height);
    button.style.left = x + 'px';
    button.style.top = y + 'px';
  }
  function layout() {
    if (button.hidden) return;
    const b = bounds();
    if (drag || frame) return paint(x, y, b);
    const right = b.left + b.width - 12;
    const defaultY = b.top + b.height - (bottom.inert ? 12 : bottom.offsetHeight + 8);
    paint(anchor ? b.left + b.width * anchor.x : right,
          anchor ? b.top + b.height * anchor.y : defaultY, b);
  }
  function storePosition(moved) {
    const b = bounds();
    if (moved) anchor = { x: (x - b.left) / (b.width || 1), y: (y - b.top) / (b.height || 1) };
    try { localStorage.setItem(key, JSON.stringify({ ...anchor, visible: checkbox.checked })); } catch {}
  }
  function stop() { cancelAnimationFrame(frame); frame = 0; }
  function toolbars(hidden) {
    top.inert = bottom.inert = hidden;
    document.body.classList.toggle('top-hidden', hidden);
    document.body.classList.toggle('bottom-hidden', hidden);
    button.setAttribute('aria-pressed', String(hidden));
    const label = hidden ? 'Show toolbars' : 'Hide toolbars';
    button.setAttribute('aria-label', label);
    button.title = label + ' · Drag to move';
    layout();
  }
  function glide(vx, vy) {
    let last = performance.now();
    function tick(now) {
      const dt = Math.min(32, now - last);
      last = now;
      const b = bounds(), nextX = x + vx * dt, nextY = y + vy * dt;
      paint(nextX, nextY, b);
      if (x !== nextX) vx *= -.42;
      if (y !== nextY) vy *= -.42;
      const decay = Math.exp(-dt / 230);
      vx *= decay; vy *= decay;
      if (Math.hypot(vx, vy) > .025) frame = requestAnimationFrame(tick);
      else { frame = 0; storePosition(true); }
    }
    frame = requestAnimationFrame(tick);
  }
  button.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    if (frame) { stop(); storePosition(true); }
    suppressClick = false;
    drag = { id: event.pointerId, sx: event.clientX, sy: event.clientY,
      ox: x, oy: y, moved: false, samples: [[event.timeStamp, event.clientX, event.clientY]] };
    button.setPointerCapture(event.pointerId);
  });
  function track(event) {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.sx, dy = event.clientY - drag.sy;
    drag.moved ||= Math.hypot(dx, dy) >= 6;
    if (!drag.moved) return;
    paint(drag.ox + dx, drag.oy + dy, bounds());
    drag.samples = drag.samples.filter(([t]) => event.timeStamp - t <= 100);
    drag.samples.push([event.timeStamp, event.clientX, event.clientY]);
  }
  button.addEventListener('pointermove', track);
  function finish(event) {
    if (drag?.id !== event.pointerId) return;
    const released = event.type === 'pointerup';
    if (released) track(event);
    const { moved, samples } = drag;
    drag = null;
    suppressClick = moved || !released;
    if (!moved) return;
    storePosition(true);
    if (!released || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const [t, px, py] = samples[0], dt = Math.max(8, event.timeStamp - t);
    const vx = clamp((event.clientX - px) / dt, -3, 3);
    const vy = clamp((event.clientY - py) / dt, -3, 3);
    if (Math.hypot(vx, vy) > .12) glide(vx, vy);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, finish);
  button.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) toolbars(!top.inert);
    suppressClick = false;
  });
  document.getElementById('btnOptions').onclick = () => dialog.showModal();
  checkbox.onchange = () => {
    if (frame) { stop(); storePosition(true); }
    toolbars(false);
    button.hidden = !checkbox.checked;
    layout();
    storePosition(false);
  };
  window.addEventListener('pagehide', () => { if (frame || drag?.moved) storePosition(true); });
  window.addEventListener('resize', layout);
  viewport?.addEventListener('resize', layout);
  viewport?.addEventListener('scroll', layout);
  new ResizeObserver(layout).observe(bottom);
  layout();
})();
