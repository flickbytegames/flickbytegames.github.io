/* Flickbyte Games site: interactive hero + scroll animations. Plain JS, no libraries. */
(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ------------------------------------------------------------------
     1. Hero: drag & release the ball to flick it into the floating "bytes"
     ------------------------------------------------------------------ */
  const hero = document.querySelector(".hero");
  const canvas = hero && hero.querySelector("canvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    const handle = hero.querySelector(".ball-handle");
    const scoreEl = hero.querySelector(".score");
    const COLORS = ["#14121a", "#ff5b23", "#ffc93c", "#4cc9f0", "#3ddc97"];
    let W = 0, H = 0, DPR = 1;
    let bytes = [], sparks = [], trail = [];
    const ball = { x: 0, y: 0, vx: 0, vy: 0, r: 17 };
    let aim = null;            // { sx, sy, x, y } while dragging
    let score = 0;
    let lastInput = performance.now();
    let running = true;

    function layout() {
      const rect = canvas.getBoundingClientRect();
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = rect.width; H = rect.height;
      canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ball.r = W < 640 ? 14 : 17;
      // Bytes float in the upper part of the hero (the headline sits at the bottom).
      const count = clamp(Math.round((W * H) / 26000), 16, 54);
      bytes = [];
      for (let i = 0; i < count; i++) {
        const s = 10 + Math.random() * (W < 640 ? 18 : 26);
        const hx = 30 + Math.random() * (W - 60);
        const hy = 100 + Math.random() * (H * 0.55 - 60);
        bytes.push({ hx, hy, x: hx, y: hy, s, c: COLORS[i % COLORS.length], rot: Math.random() * 6.28,
          vr: 0, vx: 0, vy: 0, state: "idle", t: 0, phase: Math.random() * 6.28, pop: 1 });
      }
      if (!ball.x) { ball.x = W * (W < 640 ? 0.75 : 0.82); ball.y = H * 0.24; }
      ball.x = clamp(ball.x, ball.r, W - ball.r); ball.y = clamp(ball.y, ball.r, H - ball.r);
    }

    const speed = () => Math.hypot(ball.vx, ball.vy);
    const resting = () => speed() < 60;

    function launch(vx, vy) {
      const max = W < 640 ? 1900 : 2600;
      const s = Math.hypot(vx, vy);
      if (s > max) { vx *= max / s; vy *= max / s; }
      ball.vx = vx; ball.vy = vy;
    }

    // --- input ---
    function startAim(e) {
      if (!resting()) return;
      aim = { sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY };
      canvas.classList.add("aiming");
      lastInput = performance.now();
      (e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId));
      e.preventDefault();
    }
    function moveAim(e) { if (aim) { aim.x = e.clientX; aim.y = e.clientY; } }
    function endAim() {
      if (!aim) return;
      const dx = aim.sx - aim.x, dy = aim.sy - aim.y;
      if (Math.hypot(dx, dy) > 12) launch(dx * 8, dy * 8);
      aim = null;
      canvas.classList.remove("aiming");
      lastInput = performance.now();
    }
    // Mouse: drag anywhere in the hero. Touch: only from the ball, so the page still scrolls.
    canvas.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") startAim(e); });
    handle.addEventListener("pointerdown", startAim);
    window.addEventListener("pointermove", moveAim);
    window.addEventListener("pointerup", endAim);
    window.addEventListener("pointercancel", endAim);

    // --- simulation ---
    function burst(x, y, c) {
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * 6.28, v = 120 + Math.random() * 320;
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.3, c });
      }
    }

    function step(dt, now) {
      // Ball: top-down slide with damping and bouncy walls (like the games).
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      const damp = Math.exp(-1.1 * dt);
      ball.vx *= damp; ball.vy *= damp;
      if (speed() < 25) { ball.vx = 0; ball.vy = 0; }
      if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx) * 0.85; }
      if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx) * 0.85; }
      if (ball.y < ball.r + 70) { ball.y = ball.r + 70; ball.vy = Math.abs(ball.vy) * 0.85; }
      if (ball.y > H - ball.r) { ball.y = H - ball.r; ball.vy = -Math.abs(ball.vy) * 0.85; }

      if (speed() > 40) trail.push({ x: ball.x, y: ball.y });
      if (trail.length > 16 || (speed() <= 40 && trail.length)) trail.shift();

      for (const b of bytes) {
        if (b.state === "idle") {
          b.x = b.hx + Math.sin(now / 1400 + b.phase) * 6;
          b.y = b.hy + Math.cos(now / 1700 + b.phase) * 8;
          b.rot += dt * 0.3;
          b.pop = Math.min(1, b.pop + dt * 3);
          if (speed() > 150 && Math.hypot(b.x - ball.x, b.y - ball.y) < ball.r + b.s * 0.6) {
            b.state = "hit"; b.t = 0;
            b.vx = ball.vx * 0.45 + (Math.random() - 0.5) * 200;
            b.vy = ball.vy * 0.45 - 260;
            b.vr = (Math.random() - 0.5) * 16;
            ball.vx *= 0.93; ball.vy *= 0.93;
            burst(b.x, b.y, b.c);
            score++;
            if (scoreEl) scoreEl.textContent = String(score).padStart(2, "0");
          }
        } else if (b.state === "hit") {
          b.vy += 1900 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
          b.t += dt;
          if (b.y > H + 60 || b.t > 4) { b.state = "gone"; b.t = 0; }
        } else if ((b.t += dt) > 2.5) {   // respawn with a little pop
          b.state = "idle"; b.pop = 0;
        }
      }

      for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.9; s.vy *= 0.9; s.life -= dt; }
      sparks = sparks.filter(s => s.life > 0);

      // Demo mode: if nobody plays for a while, the ball flicks itself at a byte.
      if (!reduced && !aim && resting() && now - lastInput > 4500) {
        const targets = bytes.filter(b => b.state === "idle");
        const t = targets[Math.floor(Math.random() * targets.length)];
        if (t) {
          const dx = t.x - ball.x, dy = t.y - ball.y, d = Math.hypot(dx, dy) || 1;
          launch(dx / d * 1700, dy / d * 1700);
        }
        lastInput = now;
      }
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);

      for (const b of bytes) {
        if (b.state === "gone") continue;
        const k = b.state === "idle" ? (1 - Math.pow(1 - b.pop, 3)) : 1;
        ctx.save();
        ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.scale(k, k);
        ctx.fillStyle = b.c;
        roundRect(-b.s / 2, -b.s / 2, b.s, b.s, b.s * 0.28); ctx.fill();
        if (b.c === "#ffc93c") {   // the "byte" face from the studio logo
          ctx.fillStyle = "#14121a";
          ctx.fillRect(-b.s * 0.22, -b.s * 0.1, b.s * 0.14, b.s * 0.2);
          ctx.fillRect(b.s * 0.08, -b.s * 0.1, b.s * 0.14, b.s * 0.2);
        }
        ctx.restore();
      }

      for (const s of sparks) {
        ctx.globalAlpha = clamp(s.life * 2, 0, 1);
        ctx.fillStyle = s.c;
        ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
      }
      ctx.globalAlpha = 1;

      // Aim: rubber band + dotted path preview
      if (aim) {
        const dx = aim.sx - aim.x, dy = aim.sy - aim.y;
        const len = Math.hypot(dx, dy);
        ctx.strokeStyle = "rgba(20,18,26,.35)"; ctx.lineWidth = 3; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x - dx * 0.5, ball.y - dy * 0.5); ctx.stroke();
        if (len > 12) {
          let px = ball.x, py = ball.y, vx = dx / len, vy = dy / len;
          const power = clamp(len / 220, 0.2, 1);
          for (let i = 1; i <= 16; i++) {
            px += vx * 26 * power * 1.6; py += vy * 26 * power * 1.6;
            if (px < 0 || px > W) vx = -vx;
            if (py < 70 || py > H) vy = -vy;
            ctx.fillStyle = `rgba(255,91,35,${1 - i / 18})`;
            ctx.beginPath(); ctx.arc(px, py, 4.5 - i * 0.18, 0, 6.28); ctx.fill();
          }
        }
      }

      // Ball trail + ball
      trail.forEach((p, i) => {
        ctx.globalAlpha = (i / trail.length) * 0.25;
        ctx.fillStyle = "#ff5b23";
        ctx.beginPath(); ctx.arc(p.x, p.y, ball.r * (i / trail.length), 0, 6.28); ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#14121a";
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, 6.28); ctx.fill();
      ctx.fillStyle = "#ff5b23";
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r * 0.45, 0, 6.28); ctx.fill();
      if (resting() && !aim) {   // soft ring = "grab me"
        const t = (performance.now() % 1600) / 1600;
        ctx.strokeStyle = `rgba(255,91,35,${0.6 * (1 - t)})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r + 6 + t * 22, 0, 6.28); ctx.stroke();
      }

      handle.style.transform = `translate(${ball.x - 48}px, ${ball.y - 48}px)`;
      canvas.classList.toggle("can-aim", resting());
    }

    let last = performance.now(), acc = 0;
    function frame(now) {
      if (!running) return;
      acc += Math.min(0.05, (now - last) / 1000); last = now;
      while (acc >= 1 / 120) { step(1 / 120, now); acc -= 1 / 120; }
      draw();
      requestAnimationFrame(frame);
    }

    layout();
    let resizeTimer;
    window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 150); });
    // Pause the simulation while the hero is off screen.
    new IntersectionObserver(([e]) => {
      const vis = e.isIntersecting;
      if (vis && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
      running = vis;
    }).observe(hero);
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------
     2. Header: solid after scrolling, hides on the way down, back on the way up
     ------------------------------------------------------------------ */
  const header = document.querySelector(".site-header");
  let lastY = scrollY;
  function onScrollHeader() {
    const y = scrollY;
    header.classList.toggle("solid", y > 40);
    header.classList.toggle("hidden", y > innerHeight * 0.9 && y > lastY + 2);
    lastY = y;
  }

  /* ------------------------------------------------------------------
     3. Reveal on scroll
     ------------------------------------------------------------------ */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.15 });
  document.querySelectorAll("[data-reveal]").forEach(el => io.observe(el));

  /* ------------------------------------------------------------------
     4. Marquee: speeds up and flips with your scrolling
     ------------------------------------------------------------------ */
  const track = document.querySelector(".marquee .track");
  let mx = 0, dir = -1, boost = 0, prevScroll = scrollY;
  function marquee() {
    if (track) {
      const d = scrollY - prevScroll; prevScroll = scrollY;
      if (Math.abs(d) > 1) dir = d > 0 ? -1 : 1;
      boost = boost * 0.92 + Math.min(40, Math.abs(d)) * 0.08;
      mx += dir * (reduced ? 0 : 0.9 + boost * 0.9);
      const half = track.scrollWidth / 2;
      if (mx <= -half) mx += half;
      if (mx > 0) mx -= half;
      track.style.transform = `translate3d(${mx}px,0,0)`;
    }
    requestAnimationFrame(marquee);
  }
  requestAnimationFrame(marquee);

  /* ------------------------------------------------------------------
     5. Game panels: each sticky card shrinks and dims as the next one slides over it
     ------------------------------------------------------------------ */
  const panels = [...document.querySelectorAll(".stack .panel")];
  // A card taller than the window sticks by its bottom edge, so its buttons stay reachable.
  function layoutPanels() {
    panels.forEach(p => {
      p.style.top = innerWidth <= 960 ? "" : Math.min(90, innerHeight - p.offsetHeight - 24) + "px";
    });
  }
  function stackPanels() {
    if (innerWidth <= 960) { panels.forEach(p => { p.style.transform = ""; }); return; }
    panels.forEach((p, i) => {
      const next = panels[i + 1];
      const shade = p.querySelector(".shade");
      if (!next) return;
      const top = next.getBoundingClientRect().top;
      const stick = parseFloat(next.style.top) || 90;
      const t = clamp(1 - (top - stick) / (innerHeight * 0.85), 0, 1);
      p.style.transform = `scale(${1 - t * 0.06}) translateY(${-t * 20}px)`;
      if (shade) shade.style.opacity = (t * 0.45).toFixed(3);
    });
  }

  /* ------------------------------------------------------------------
     6. Manifesto: words light up as you scroll through
     ------------------------------------------------------------------ */
  const mani = document.querySelector(".manifesto .statement");
  let words = [];
  if (mani) {
    const out = [];
    mani.childNodes.forEach(n => {
      const hl = n.nodeType === 1;
      (n.textContent || "").split(/(\s+)/).forEach(w => {
        if (!w) return;
        if (/^\s+$/.test(w)) out.push(" ");
        else out.push(`<span class="w${hl ? " hl" : ""}">${w}</span>`);
      });
    });
    mani.innerHTML = out.join("");
    words = [...mani.querySelectorAll(".w")];
  }
  function lightWords() {
    if (!words.length) return;
    const r = mani.getBoundingClientRect();
    const p = clamp((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35), 0, 1);
    const n = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle("lit", i < n));
  }

  /* ------------------------------------------------------------------
     7. Count-up numbers
     ------------------------------------------------------------------ */
  const countIO = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    countIO.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, t0 = performance.now(), dur = reduced ? 0 : 1400;
    (function tick(now) {
      const k = dur ? clamp((now - t0) / dur, 0, 1) : 1;
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + (el.dataset.suffix || "");
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }), { threshold: 0.6 });
  document.querySelectorAll("[data-count]").forEach(el => countIO.observe(el));

  /* ------------------------------------------------------------------
     8. Magnetic buttons + 3D tilt on game visuals (mouse only)
     ------------------------------------------------------------------ */
  if (!reduced && matchMedia("(pointer: fine)").matches) {
    document.querySelectorAll(".magnetic").forEach(el => {
      el.addEventListener("mousemove", e => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${x * 0.22}px, ${y * 0.32}px)`;
      });
      el.addEventListener("mouseleave", () => {
        el.style.transition = "transform .5s cubic-bezier(.2,.8,.2,1)";
        el.style.transform = "";
        setTimeout(() => { el.style.transition = ""; }, 500);
      });
    });
    document.querySelectorAll(".visual").forEach(v => {
      const target = v.querySelector("[data-tilt]");
      if (!target) return;
      v.addEventListener("mousemove", e => {
        const r = v.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        target.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 12}deg)`;
      });
      v.addEventListener("mouseleave", () => { target.style.transform = ""; });
    });
  }

  /* ------------------------------------------------------------------
     9. Phone mockup: cycle through the screenshots
     ------------------------------------------------------------------ */
  document.querySelectorAll(".phone .screen").forEach(screen => {
    const imgs = [...screen.querySelectorAll("img")];
    let i = 0;
    if (imgs.length < 2 || reduced) return;
    setInterval(() => { imgs[i].classList.remove("on"); i = (i + 1) % imgs.length; imgs[i].classList.add("on"); }, 2600);
  });

  /* ------------------------------------------------------------------
     Scroll loop
     ------------------------------------------------------------------ */
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { onScrollHeader(); stackPanels(); lightWords(); ticking = false; });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => { layoutPanels(); onScroll(); });
  window.addEventListener("load", () => { layoutPanels(); onScroll(); });
  layoutPanels();
  onScroll();

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
