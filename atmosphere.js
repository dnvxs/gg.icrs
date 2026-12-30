"use strict";
// The sky, garment, title and nearby feathers move independently. Work stops off screen.
(() => {
  const canvas = $("#dust"),
    ctx = canvas.getContext("2d");
  const title = $("h1 span"),
    header = $("header");
  const particles = [],
    trail = [];
  let showing = true,
    pageDirty = true,
    frame = 0,
    last = 0,
    hideTimer,
    prevY = 0,
    drift = 0;
  let w = 0,
    h = 0,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0;
  const lookbook = $("#lookbook");
  function size() {
    w = hero.offsetWidth;
    h = hero.offsetHeight;
    const factor = Math.min(devicePixelRatio, 1.5);
    canvas.width = w * factor;
    canvas.height = h * factor;
    ctx.setTransform(factor, 0, 0, factor, 0, 0);
    particles.length = 0;
    const count = Math.min(88, Math.round(w * 0.066));
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        phase: Math.random() * 6.28,
        amplitude: 0.35 + Math.random() * 0.8,
      });
    }
  }
  function sparkle(cx, cy, r, opacity) {
    ctx.globalAlpha = opacity;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + 0.16 * r, cy - 0.13 * r, cx + r * 0.7, cy);
    ctx.quadraticCurveTo(cx + 0.16 * r, cy + 0.13 * r, cx, cy + r);
    ctx.quadraticCurveTo(cx - 0.16 * r, cy + 0.13 * r, cx - r * 0.7, cy);
    ctx.quadraticCurveTo(cx - 0.16 * r, cy - 0.13 * r, cx, cy - r);
    ctx.fill();
  }
  function draw(time) {
    ctx.clearRect(0, 0, w, h);
    const t = time * 0.001;
    particles.forEach((p, i) => {
      const a = p.phase + t * 0.65;
      const cx = p.x + Math.sin(a) * 9 + x * 12,
        cy = p.y + Math.cos(a) * 12 + y * 10;
      const alpha = 0.31 + 0.29 * Math.sin(a * 2);
      if (i % 14 === 0) sparkle(cx, cy, 5 + p.amplitude * 4, alpha + 0.1);
      else {
        ctx.fillStyle = "#fff";
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(cx, cy, p.amplitude, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    for (let i = trail.length - 1; i >= 0; i--) {
      const p = trail[i],
        life = (time - p.start) / 700;
      if (life >= 1) {
        trail.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, 1 - life);
      ctx.fillStyle = "#fff";
      ctx.fillRect(
        p.x + p.vx * life,
        p.y + p.vy * life - 48 * life * life,
        p.r,
        p.r,
      );
    }
  }
  function update() {
    const sy = Math.max(0, scrollY),
      dy = sy - prevY;
    if (dy * drift < 0) drift = 0;
    drift += dy;
    header.classList.toggle("solid", sy > 68);
    if (
      sy < 110 ||
      drift < -12 ||
      Math.abs(dy) > innerHeight * 0.65 ||
      sy + innerHeight >= document.documentElement.scrollHeight - 3
    )
      header.classList.remove("away");
    else if (drift > 68 && dy > 0) header.classList.add("away");
    prevY = sy;
    hero.style.setProperty(
      "--scroll",
      reduced.matches ? 0 : Math.min(1, sy / h).toFixed(4),
    );
    const rect = lookbook.getBoundingClientRect();
    if (rect.top < innerHeight && rect.bottom > 0) {
      looks.style.setProperty(
        "--parallax",
        reduced.matches
          ? "0%"
          : ((rect.top + rect.height / 2 - innerHeight / 2) /
              (innerHeight + rect.height)) *
              6 +
              "%",
      );
    }
  }
  function tick(time) {
    frame = 0;
    if (pageDirty) {
      pageDirty = false;
      update();
    }
    if (!showing || reduced.matches || document.hidden) return;
    const moving = Math.abs(tx - x) + Math.abs(ty - y) > 0.001;
    if (moving) {
      x += (tx - x) * 0.095;
      y += (ty - y) * 0.095;
      hero.style.setProperty("--x", x.toFixed(4));
      hero.style.setProperty("--y", y.toFixed(4));
    }
    if (time - last > 40 || trail.length) {
      draw(time);
      last = time;
    }
    schedule();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function scroll() {
    pageDirty = true;
    schedule();
  }
  function resize() {
    size();
    scroll();
    if (reduced.matches) draw(0);
  }
  new IntersectionObserver(([entry]) => {
    showing = entry.isIntersecting;
    hero.classList.toggle("rest", !showing);
    schedule();
  }).observe(hero);
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") {
      tx = (e.clientX / w) * 2 - 1;
      ty = ((e.clientY + scrollY) / h) * 2 - 1;
    }
  });
  hero.onpointerleave = () => (tx = ty = 0);
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("scroll", scroll, { passive: true });
  window.addEventListener("resize", resize);
  reduced.addEventListener("change", resize);
  resize();

  // Reuse one grain mask across the live wordmark.
  const noise = document.createElement("canvas");
  noise.width = noise.height = 384;
  const brush = noise.getContext("2d");
  const pixels = brush.createImageData(384, 384);
  for (let i = 0; i < 384 * 384; i++) {
    const distance = Math.hypot((i % 384) - 192, ((i / 384) | 0) - 192) / 192;
    pixels.data[4 * i + 3] = Math.random() < (1 - distance) * 1.48 ? 255 : 0;
  }
  brush.putImageData(pixels, 0, 0);
  title.style.setProperty("--dust", "url(" + noise.toDataURL() + ")");
  function clear() {
    title.classList.remove("dissolve");
  }
  function dissolve(e) {
    if (reduced.matches) return;
    const r = title.getBoundingClientRect();
    title.style.setProperty(
      "--mx",
      ((e.clientX - r.left) * title.offsetWidth) / r.width + "px",
    );
    title.style.setProperty(
      "--my",
      ((e.clientY - r.top) * title.offsetHeight) / r.height + "px",
    );
    title.classList.add("dissolve");
    clearTimeout(hideTimer);
    if (e.pointerType !== "mouse") hideTimer = setTimeout(clear, 620);
    const cx = e.clientX,
      cy = e.clientY + scrollY;
    for (let i = 0; i < 8 && trail.length < 180; i++)
      trail.push({
        x: cx + Math.random() * 40 - 20,
        y: cy + Math.random() * 35 - 18,
        vx: Math.random() * 140 - 70,
        vy: Math.random() * 140 - 100,
        r: Math.random() * 2 + 0.4,
        start: performance.now(),
      });
  }
  title.onpointermove = title.onpointerdown = dissolve;
  title.onpointerleave = (e) => {
    if (e.pointerType === "mouse") clear();
  };

  // One-shot reveals, with the static layout as the fallback.
  const reveal = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        reveal.unobserve(entry.target);
        entry.target.classList.add("revealed");
      }),
    { threshold: 0.05 },
  );
  $$(".enter,.card").forEach((el) => reveal.observe(el));
})();
