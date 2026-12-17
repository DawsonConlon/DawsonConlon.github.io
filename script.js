(() => {
  const C = window.CONTENT;
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* The page text itself is written into index.html from content.js by build.mjs (node build.mjs),
     so it reads fine without JavaScript. This file only adds motion and interaction on top. */
  $("#year").textContent = new Date().getFullYear();

  /* ---------- Typing roles ---------- */
  const roleEl = $("#roleText");
  if (reduced) {
    roleEl.textContent = C.roles.join(" · ");
  } else {
    // Types each role once, then settles on the first one and the caret fades out
    const order = [...C.roles, C.roles[0]];
    let r = 0, i = 0, deleting = false;
    const tick = () => {
      const word = order[r];
      i += deleting ? -1 : 1;
      roleEl.textContent = word.slice(0, i);
      let delay = deleting ? 45 : 85;
      if (!deleting && i === word.length) {
        if (r === order.length - 1) { setTimeout(() => $(".caret").classList.add("done"), 1200); return; }
        deleting = true; delay = 1600;
      }
      else if (deleting && i === 0) { deleting = false; r++; delay = 300; }
      setTimeout(tick, delay);
    };
    tick();
  }

  /* ---------- Metrics ---------- */
  const fmt = (v, d = 0) => v.toLocaleString("en-CA", { minimumFractionDigits: d, maximumFractionDigits: d });
  const countUp = (node) => {
    const t = +node.dataset.target, d = +node.dataset.dec, pre = node.dataset.pre, suf = node.dataset.suf;
    if (reduced) return;
    const start = performance.now(), dur = 1600;
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      node.textContent = pre + fmt(t * e, d) + suf;
      if (p < 1) requestAnimationFrame(step);
      else node.textContent = pre + fmt(t, d) + suf; // always land on the exact locked value
    };
    requestAnimationFrame(step);
  };

  /* ---------- Experience: show / hide details ---------- */
  const tl = $("#timeline");
  tl.addEventListener("click", (e) => {
    const btn = e.target.closest(".job-toggle");
    if (!btn) return;
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", open);
    btn.querySelector(".lbl").textContent = open ? "Hide details" : "Show details";
    document.getElementById(btn.getAttribute("aria-controls")).classList.toggle("open", open);
  });

  /* ---------- Projects ---------- */
  const filters = $("#filters");
  filters.addEventListener("click", (e) => {
    const b = e.target.closest(".filter");
    if (!b) return;
    filters.querySelectorAll(".filter").forEach((f) => f.setAttribute("aria-pressed", f === b));
    const k = b.dataset.key;
    let shown = 0;
    document.querySelectorAll(".project").forEach((c) => {
      const hit = k === "all" || c.dataset.cats.split(" ").includes(k);
      c.classList.toggle("is-hidden", !hit);
      if (hit) { c.classList.add("in"); shown++; }
    });
    $("#emptyMsg").hidden = shown > 0;
  });

  /* ---------- Hackathon spotlight ---------- */
  const HK = C.hackathon;
  if (HK) {
    // Skeleton: shimmer in each frame until its photo has loaded (or failed), then fade the photo in
    document.querySelectorAll("#hkGallery .hk-zoom").forEach((frame) => {
      const img = frame.querySelector("img");
      if (img.complete && img.naturalWidth) return;
      const done = () => frame.classList.remove("is-loading");
      frame.classList.add("is-loading");
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
    });
    // Lightbox: click a photo to see it full size
    const lb = $("#lightbox"), lbImg = $("#lbImg"), lbCap = $("#lbCap");
    $("#hackathon").addEventListener("click", (e) => {
      const btn = e.target.closest(".hk-zoom");
      if (!btn || !lb.showModal) return;
      const p = HK.photos[+btn.dataset.i];
      lbImg.src = p.full || p.src; lbImg.alt = p.alt; lbCap.textContent = p.caption;
      lb.showModal();
    });
    $("#lbClose").addEventListener("click", () => lb.close());
    lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });
  }

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      const v = en.target.querySelector(".metric-value");
      if (v) countUp(v);
      io.unobserve(en.target);
    });
  }, { threshold: 0.15 });
  if (!reduced) document.documentElement.classList.add("anim");
  document.querySelectorAll(".reveal").forEach((n, i) => {
    n.style.transitionDelay = (i % 3) * 50 + "ms";
    io.observe(n);
  });

  /* ---------- Weighted scrolling ----------
     Gives mouse-wheel and trackpad scrolling some momentum. Touch scrolling on phones stays native,
     and it's skipped entirely for visitors who prefer reduced motion.
     SCROLL_WEIGHT: lower = heavier and smoother (0.1 is the library default; 0.06 feels weighty). */
  const SCROLL_WEIGHT = 0.06;
  const WHEEL_SPEED = 0.8; // how far one wheel notch travels (1 = normal)
  if (window.Lenis && !reduced) {
    const lenis = new Lenis({ lerp: SCROLL_WEIGHT, wheelMultiplier: WHEEL_SPEED, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    // In-page links (nav, "View projects") glide to their section under the fixed nav
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute("href");
      const target = id === "#top" ? 0 : document.querySelector(id);
      if (target === null) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: id === "#top" ? 0 : -80, duration: 1.4 });
      history.replaceState(null, "", id);
    });
  }

  /* ---------- Nav: scrolled state + active link ---------- */
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 20);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const links = [...document.querySelectorAll(".nav-links a")];
  const secIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  links.forEach((a) => secIO.observe(document.querySelector(a.getAttribute("href"))));

  /* ---------- Theme toggle ---------- */
  // The label names what a press will do, so screen readers also learn which theme is on now
  const toggle = $("#themeToggle");
  const labelToggle = () => {
    const label = (document.documentElement.dataset.theme || "dark") === "light" ? "Switch to dark theme" : "Switch to light theme";
    toggle.setAttribute("aria-label", label); toggle.title = label;
  };
  labelToggle();
  toggle.addEventListener("click", () => {
    const cur = document.documentElement.dataset.theme || "dark";
    const next = cur === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
    labelToggle();
  });

  /* ---------- No orphans ----------
     text-wrap: pretty handles most single-word last lines; this guarantees the rest by keeping the last two
     words together, unless the pair is wider than its column (long words on a narrow phone). */
  const tails = [];
  document.querySelectorAll("main :is(h2, h3, p, li, dd, span, b, figcaption, .project-meta)").forEach((n) => {
    const last = n.lastChild;
    if (!last || last.nodeType !== 3 || n.closest("button:not(.hk-zoom), #status, .hero-role, .hero-name, .metric-value")) return;
    const cut = last.data.match(/\S*\w\S*\s+(?:[^\w\s]+\s+)?\S*\w\S*\s*$/); // a lone "&" or "–" is not a word
    if (!cut || getComputedStyle(n).display.includes("flex")) return;
    const tail = el("text-tail", "tail"); // own tag, so rules written for span never touch it
    tail.append(last.splitText(cut.index));
    n.append(tail);
    tails.push(tail);
  });
  const keepTails = () => {
    tails.forEach((t) => t.classList.add("keep"));
    const fits = tails.map((t) => {
      let box = t.parentElement;
      while (getComputedStyle(box).display === "inline") box = box.parentElement;
      const cs = getComputedStyle(box);
      return t.offsetWidth <= box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 1;
    });
    tails.forEach((t, i) => t.classList.toggle("keep", fits[i]));
  };
  keepTails();
  addEventListener("resize", keepTails);
  document.fonts && document.fonts.ready.then(keepTails);

  /* ---------- Hero canvas: a live scatter plot fitting its own regression line ----------
     Fills the whole hero. Points steer around the text block, and connecting lines and the
     regression line are never drawn over it, so nothing crosses the words. */
  const cv = $("#heroCanvas");
  const ctx = cv.getContext("2d");
  const hero = $(".hero");
  let W, H, pts = [], zone = null, yMin = 0.03, dpr = Math.min(devicePixelRatio || 1, 2);
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const PAD = 22;
  const measureZone = () => {
    const base = cv.getBoundingClientRect();
    // Measure the words and buttons themselves, not the full-width blocks that hold them.
    const parts = [...document.querySelectorAll(".hero-inner > *")].map((n) => {
      const r = document.createRange(); r.selectNodeContents(n);
      const t = r.getBoundingClientRect();
      return t.width ? t : n.getBoundingClientRect();
    });
    const pitch = $("#pitch");
    if (pitch) parts.push(pitch.getBoundingClientRect()); // full measure, so it holds while text types
    if (!parts.length) return null;
    return {
      x0: Math.min(...parts.map((r) => r.left)) - base.left - PAD,
      y0: Math.min(...parts.map((r) => r.top)) - base.top - PAD,
      x1: Math.max(...parts.map((r) => r.right)) - base.left + PAD,
      y1: Math.max(...parts.map((r) => r.bottom)) - base.top + PAD,
    };
  };
  const inZone = (x, y) => (zone && x > zone.x0 && x < zone.x1 && y > zone.y0 && y < zone.y1) || y < yMin * H;
  const crossesZone = (ax, ay, bx, by) => {
    for (let t = 0; t <= 1; t += 0.125) if (inZone(ax + (bx - ax) * t, ay + (by - ay) * t)) return true;
    return false;
  };
  const resize = () => {
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    zone = measureZone();
    // keep points below the fixed nav bar so nothing sits behind the menu links
    const navEl = $("#nav");
    yMin = Math.max(0.03, ((navEl ? navEl.getBoundingClientRect().height : 0) + 10) / H);
    const n = Math.round(Math.min(150, (W * H) / 9000));
    pts = [];
    let guard = 0;
    while (pts.length < n && guard++ < 5000) {
      // one point in six goes to the open lower right, which the trend alone leaves thin
      const fill = W > 720 && pts.length % 6 === 0;
      const x = fill ? 0.6 + Math.random() * 0.4 : Math.random();
      const y = fill ? 0.55 + Math.random() * 0.36 : 0.72 - 0.4 * x + (Math.random() - 0.5) * 0.95;
      if (y < yMin || y > 0.97 || inZone(x * W, y * H)) continue;
      pts.push({ x, y, vx: (Math.random() - 0.5) * 0.0006, vy: (Math.random() - 0.5) * 0.0006, r: 1.5 + Math.random() * 2.2, ox: 0, oy: 0, ovx: 0, ovy: 0 });
    }
  };
  /* Cursor interaction: each point keeps drifting on its own path (x, y) and carries a separate
     pixel offset (ox, oy). The cursor pushes the offset away and drags it along like a current;
     a soft spring then eases it back, so the links and regression line flow with it. */
  const FLOW = { radius: 190, push: 3400, drag: 5, spring: 13, damping: 4 };
  const mouse = { cx: 0, cy: 0, x: 0, y: 0, vx: 0, vy: 0, on: false, fresh: true };
  const posX = (p) => p.x * W + p.ox, posY = (p) => p.y * H + p.oy;
  // Opening reveal: points are held scattered, then released to spring into their places
  let settling = false, held = false;
  const flow = (dt) => {
    if (held) return;
    if (mouse.on) {
      const base = cv.getBoundingClientRect();
      const x = mouse.cx - base.left, y = mouse.cy - base.top;
      const ease = 1 - Math.exp(-12 * dt), cap = (v) => Math.max(-1200, Math.min(1200, v));
      if (mouse.fresh) { mouse.vx = mouse.vy = 0; mouse.fresh = false; }
      else {
        mouse.vx += (cap((x - mouse.x) / dt) - mouse.vx) * ease;
        mouse.vy += (cap((y - mouse.y) / dt) - mouse.vy) * ease;
      }
      mouse.x = x; mouse.y = y;
    }
    const damp = Math.exp(-FLOW.damping * dt);
    pts.forEach((p) => {
      let ax = -FLOW.spring * p.ox, ay = -FLOW.spring * p.oy;
      if (mouse.on) {
        const dx = posX(p) - mouse.x, dy = posY(p) - mouse.y, d = Math.hypot(dx, dy) || 1;
        if (d < FLOW.radius) {
          const f = (1 - d / FLOW.radius) ** 2;
          ax += (dx / d) * FLOW.push * f + mouse.vx * FLOW.drag * f;
          ay += (dy / d) * FLOW.push * f + mouse.vy * FLOW.drag * f;
        }
      }
      p.ovx = (p.ovx + ax * dt) * damp; p.ovy = (p.ovy + ay * dt) * damp;
      const ox = p.ox + p.ovx * dt, oy = p.oy + p.ovy * dt, bx = p.x * W, by = p.y * H;
      // slide along the text block instead of being pushed behind the words
      if (settling || !inZone(bx + ox, by + oy) || inZone(posX(p), posY(p))) { p.ox = ox; p.oy = oy; }
      else if (!inZone(bx + ox, by + p.oy)) { p.ox = ox; p.ovy = 0; }
      else if (!inZone(bx + p.ox, by + oy)) { p.oy = oy; p.ovx = 0; }
      else { p.ovx = p.ovy = 0; }
    });
  };
  const draw = () => {
    const a1 = css("--spark"), a2 = css("--mark"), line = css("--grid");
    ctx.clearRect(0, 0, W, H);
    // grid across the whole hero (faint background texture)
    ctx.strokeStyle = line; ctx.globalAlpha = 1; ctx.lineWidth = 1;
    const g = 56;
    for (let x = (W % g) / 2; x < W; x += g) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = (H % g) / 2; y < H; y += g) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // links between near points, skipped where they would cross the text
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const ax = posX(pts[i]), ay = posY(pts[i]), bx = posX(pts[j]), by = posY(pts[j]);
      const d = Math.hypot(ax - bx, ay - by);
      if (d < 120 && !crossesZone(ax, ay, bx, by)) {
        ctx.strokeStyle = a2; ctx.globalAlpha = (1 - d / 120) * 0.35;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // least-squares fit, drawn everywhere except over the text block
    let sx = 0, sy = 0, sxy = 0, sxx = 0;
    pts.forEach((p) => { const x = settling ? p.x : posX(p) / W, y = settling ? p.y : posY(p) / H; sx += x; sy += y; sxy += x * y; sxx += x * x; });
    const n = pts.length, m = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1), b = (sy - m * sx) / n;
    ctx.save();
    if (zone) {
      ctx.beginPath(); ctx.rect(0, 0, W, H);
      ctx.rect(zone.x0, zone.y0, zone.x1 - zone.x0, zone.y1 - zone.y0);
      ctx.clip("evenodd");
    }
    {
      ctx.beginPath(); ctx.rect(0, yMin * H, W, H); ctx.clip();
    }
    const grd = ctx.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, a1); grd.addColorStop(1, a2);
    ctx.strokeStyle = grd; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.85;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(0, b * H); ctx.lineTo(W, (m + b) * H); ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    // points
    pts.forEach((p) => {
      ctx.fillStyle = posY(p) / H > m * (posX(p) / W) + b ? a1 : a2;
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(posX(p), posY(p), p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  };
  let last = 0;
  const step = (now) => {
    const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000)); last = now;
    pts.forEach((p) => {
      const nx = p.x + p.vx, ny = p.y + p.vy;
      if (nx < 0 || nx > 1) p.vx *= -1;
      if (ny < yMin || ny > 0.97) p.vy *= -1;
      if (inZone(nx * W, ny * H)) {
        // bounce off whichever edge of the text block it hit
        if (!inZone(p.x * W, ny * H)) p.vy *= -1; else p.vx *= -1;
      }
      p.x += p.vx; p.y += p.vy;
    });
    flow(dt);
    draw();
    if (heroVisible) requestAnimationFrame(step);
  };
  let heroVisible = true;
  resize();
  addEventListener("resize", () => { resize(); if (reduced) draw(); });
  document.fonts && document.fonts.ready.then(() => { zone = measureZone(); });
  if (reduced) draw();
  else {
    new IntersectionObserver(([en]) => {
      const was = heroVisible; heroVisible = en.isIntersecting;
      if (heroVisible && !was) requestAnimationFrame(step);
    }).observe(cv);
    requestAnimationFrame(step);
    // mouse and pen only: touch drags are scrolling
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      if (!mouse.on) mouse.fresh = true;
      mouse.cx = e.clientX; mouse.cy = e.clientY; mouse.on = true;
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { mouse.on = false; });
  }
  /* ---------- Opening reveal: chaos, a line through it, then order ----------
     Noise fills the screen, a thin line is drawn where the hero's regression line sits, and the mask opens
     from that line. The hero's own points start scattered and spring into place as it opens.
     Scrolling, clicking, tapping or pressing a key skips ahead to the opening. */
  const mask = $("#introMask");
  if (document.documentElement.classList.contains("intro")) {
    const ic = $("#introCanvas"), ix = ic.getContext("2d");
    const T = { chaos: 0.6, line: 0.5, open: 1.0 }; // seconds: about 2 in all
    const iw = mask.clientWidth, ih = mask.clientHeight;
    ic.width = iw * dpr; ic.height = ih * dpr; ix.scale(dpr, dpr);
    const hot = css("--spark"), cool = css("--mark");
    let sx = 0, sy = 0, sxy = 0, sxx = 0;
    pts.forEach((p) => { sx += p.x; sy += p.y; sxy += p.x * p.y; sxx += p.x * p.x; });
    const n = pts.length || 1, m = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1), b = (sy - m * sx) / n;
    const yl = b * H, yr = (m + b) * H;
    const full = Math.max(yl, yr, ih - yl, ih - yr) + 20;
    const noise = Array.from({ length: Math.round(Math.min(320, Math.max(110, (iw * ih) / 4200))) }, () => ({
      x: Math.random() * iw, y: Math.random() * ih, a: Math.random() * 6.28, v: 90 + Math.random() * 240,
      r: 1.5 + Math.random() * 2.6, c: Math.random() < 0.4 ? hot : cool,
    }));
    let t = 0, prev = 0, opened = false;
    const skip = () => { t = Math.max(t, T.chaos + T.line); };
    const skips = ["wheel", "pointerdown", "touchstart", "keydown"]; // not "scroll": a refresh restores scroll position
    skips.forEach((e) => addEventListener(e, skip, { passive: true }));
    const finish = () => {
      document.documentElement.classList.remove("intro"); mask.remove();
      skips.forEach((e) => removeEventListener(e, skip));
      setTimeout(() => { settling = false; }, 1600);
    };
    const frame = (now) => {
      const dt = prev ? Math.min(0.033, (now - prev) / 1000) : 0; prev = now; t += dt;
      const drawn = Math.min(1, Math.max(0, (t - T.chaos) / T.line)), lineX = iw * (1 - (1 - drawn) ** 3);
      const k = Math.min(1, Math.max(0, (t - T.chaos - T.line) / T.open));
      const gap = full * (k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
      if (k > 0 && !opened) {
        opened = true;
        // scatter the hero's points only if the hero is on screen to be seen settling
        if (heroVisible) settling = held = true;
        if (heroVisible) pts.forEach((p) => { p.ox = (Math.random() - 0.5) * W * 0.5; p.oy = (Math.random() - 0.5) * H * 0.7; p.ovx = p.ovy = 0; });
      }
      if (k > 0.5) held = false;
      if (k >= 1) return finish();
      ix.clearRect(0, 0, iw, ih);
      noise.forEach((q) => {
        q.a += (Math.random() - 0.5) * 14 * dt; // erratic heading
        q.x = (q.x + Math.cos(q.a) * q.v * dt + iw) % iw;
        q.y = (q.y + Math.sin(q.a) * q.v * dt + ih) % ih;
        // swept outward by the edge of the opening
        const mid = yl + (yr - yl) * (q.x / iw), off = q.y - mid;
        if (k > 0 && Math.abs(off) < gap + 8) q.y = mid + (off < 0 ? -1 : 1) * (gap + 8);
      });
      ix.strokeStyle = cool; ix.lineWidth = 1;
      for (let i = 0; i < noise.length; i++) for (let j = i + 1; j < noise.length; j++) {
        const p = noise[i], q = noise[j], d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < 80) { ix.globalAlpha = (1 - d / 80) * 0.4; ix.beginPath(); ix.moveTo(p.x, p.y); ix.lineTo(q.x, q.y); ix.stroke(); }
      }
      ix.globalAlpha = 0.95;
      noise.forEach((q) => { ix.fillStyle = q.c; ix.beginPath(); ix.arc(q.x, q.y, q.r, 0, Math.PI * 2); ix.fill(); });
      // the line, which splits into the two edges of the opening
      ix.globalAlpha = 1; ix.strokeStyle = hot; ix.lineWidth = 3;
      if (drawn > 0) [-1, 1].forEach((s) => {
        ix.beginPath(); ix.moveTo(0, yl + s * gap); ix.lineTo(lineX, yl + (yr - yl) * (lineX / iw) + s * gap); ix.stroke();
      });
      if (k > 0) {
        const far = full * 3, px = (x, y) => `${x}px ${y.toFixed(1)}px`;
        mask.style.clipPath = `polygon(${[
          px(0, -far), px(iw, -far), px(iw, yr - gap), px(0, yl - gap),
          px(0, yl + gap), px(iw, yr + gap), px(iw, far), px(0, far)].join(",")})`;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } else mask.remove();
  // redraw once on theme change for reduced-motion users
  $("#themeToggle").addEventListener("click", () => reduced && draw());
})();
