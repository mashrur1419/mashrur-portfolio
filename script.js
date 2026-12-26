(() => {
  const C = window.CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.style.setProperty("--accent", C.accent);

  /* ---------- fill content ---------- */
  document.querySelectorAll("[data-cfg]").forEach((el) => {
    const v = C[el.dataset.cfg];
    if (typeof v === "string") el.textContent = v;
  });

  $("#hero-name").innerHTML = C.name
    .split(" ")
    .map((w) => `<span class="line"><span>${w}</span></span>`)
    .join("");

  const half = Array(3).fill(C.skills).flat();
  $("#marquee").innerHTML = [...half, ...half].map((s) => `<span>${s}</span>`).join("");

  $("#strengths").innerHTML = C.strengths.map((s) => `<li>${s}</li>`).join("");
  $("#tools").innerHTML = C.tools.map((t) => `<span>${t}</span>`).join("");

  $("#img-normal").src = C.reveal.normal;
  $("#img-hero").src = C.reveal.hero;
  $("#reveal-caption").textContent = C.reveal.caption;

  $("#work-list").innerHTML = C.work
    .map((w, i) => {
      const ext = w.href && w.href !== "#";
      return `<li><a href="${w.href}" ${ext ? 'target="_blank" rel="noopener"' : ""}>
        <span class="num">${String(i + 1).padStart(2, "0")}</span>
        <span class="title">${w.title}</span>
        <span class="arrow">↗</span></a></li>`;
    })
    .join("");

  const goo = $("#goo-btn");
  $("#goo-label").textContent = C.button.text;
  goo.href = C.button.href;

  $("#email-text").textContent = C.contact.email;
  $("#wa-link").href = "https://wa.me/" + C.contact.whatsapp.replace(/\D/g, "");

  $("#socials").innerHTML = (C.social || [])
    .map((s) => `<a href="${s.href}" target="_blank" rel="noopener">${s.label} ↗</a>`)
    .join("");

  $("#year").textContent = "© " + new Date().getFullYear();

  /* ---------- copy email ---------- */
  const copyBtn = $("#copy-email");
  const copyState = $("#copy-state");
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(C.contact.email);
    } catch (e) {
      const t = document.createElement("textarea");
      t.value = C.contact.email;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    copyState.textContent = "Copied!";
    setTimeout(() => (copyState.textContent = "Copy"), 1600);
  });

  /* ---------- cursor ring + mask reveal (shared loop) ---------- */
  const ring = $("#ring");
  const rg = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2 };

  addEventListener("pointermove", (e) => {
    rg.tx = e.clientX;
    rg.ty = e.clientY;
    const t = e.target;
    ring.classList.toggle("hover", !!t.closest("a, button, canvas"));
    ring.classList.toggle("hide", !!t.closest("#reveal"));
  });
  document.addEventListener("pointerleave", () => ring.classList.add("hide"));

  const frame = $("#reveal");
  const lens = $("#lens");
  const heroImg = $("#img-hero");
  const rv = { w: 0, h: 0, mx: 0, my: 0, tx: 0, ty: 0, r: 0, inside: false, down: false };

  const sizeFrame = () => {
    const b = frame.getBoundingClientRect();
    rv.w = b.width;
    rv.h = b.height;
  };
  sizeFrame();
  rv.mx = rv.tx = rv.w / 2;
  rv.my = rv.ty = rv.h / 2;
  addEventListener("resize", sizeFrame);

  const framePos = (e) => {
    const b = frame.getBoundingClientRect();
    rv.tx = e.clientX - b.left;
    rv.ty = e.clientY - b.top;
  };
  frame.style.touchAction = "pan-y";
  frame.addEventListener("pointerenter", (e) => {
    rv.inside = true;
    framePos(e);
    rv.mx = rv.tx;
    rv.my = rv.ty;
  });
  frame.addEventListener("pointermove", framePos);
  frame.addEventListener("pointerdown", (e) => {
    rv.inside = true;
    rv.down = true;
    framePos(e);
    rv.mx = rv.tx;
    rv.my = rv.ty;
  });
  addEventListener("pointerup", () => (rv.down = false));
  frame.addEventListener("pointerleave", () => {
    rv.inside = false;
    rv.down = false;
  });
  frame.addEventListener("pointercancel", () => {
    rv.inside = false;
    rv.down = false;
  });

  function tick() {
    rg.x += (rg.tx - rg.x) * 0.22;
    rg.y += (rg.ty - rg.y) * 0.22;
    ring.style.transform = `translate(${rg.x}px, ${rg.y}px)`;

    const tr = rv.inside ? (rv.down ? 0.32 : 0.2) * rv.w : 0;
    rv.mx += (rv.tx - rv.mx) * 0.18;
    rv.my += (rv.ty - rv.my) * 0.18;
    rv.r += (tr - rv.r) * 0.18;
    const r = Math.max(rv.r, 0.5);
    frame.style.setProperty("--mx", rv.mx + "px");
    frame.style.setProperty("--my", rv.my + "px");
    frame.style.setProperty("--r", r + "px");
    heroImg.style.visibility = rv.r < 1 ? "hidden" : "visible";
    lens.style.width = lens.style.height = 2 * rv.r + "px";
    lens.style.transform = `translate(${rv.mx - rv.r}px, ${rv.my - rv.r}px)`;
    frame.classList.toggle("active", rv.r > 2);
    requestAnimationFrame(tick);
  }
  tick();

  /* ---------- hanging stretchy ID card ---------- */
  function initCard() {
    const canvas = $("#idcard-canvas");
    const ctx = canvas.getContext("2d");
    const N = 12, GRAV = 0.55, DAMP = 0.982, VMAX = 16, ITER = 10;
    let W, H, dpr, seg, s, cw, ch, pts;
    let dragging = false, running = false, rest = 0, intro = true;
    let ay = 0, avy = 0;
    let target = { x: 0, y: 0 };

    const photo = new Image();
    photo.src = C.idCard.photo;
    photo.onload = () => draw();

    function setup(first) {
      const r = canvas.getBoundingClientRect();
      W = r.width;
      H = r.height;
      dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      s = Math.min(1, (W * 0.72) / 250, (H * 0.62) / 360);
      cw = 250 * s;
      ch = 360 * s;
      seg = Math.max(8, Math.min(30, (H - ch - 34) / N));
      pts = [];
      if (first) {
        intro = true;
        const top = -(N * seg + ch + 60);
        ay = top;
        avy = 0;
        for (let i = 0; i <= N; i++) {
          const y = top + i * seg;
          pts.push({ x: W / 2, y, ox: W / 2, oy: y });
        }
      } else {
        intro = false;
        ay = 0;
        for (let i = 0; i <= N; i++) {
          const y = i * seg;
          pts.push({ x: W / 2, y, ox: W / 2, oy: y });
        }
      }
    }

    function step() {
      if (intro) {
        avy += 0.9;
        ay += avy;
        if (ay >= 0) {
          ay = 0;
          avy = -avy * 0.3;
          if (Math.abs(avy) < 1.5) intro = false;
        }
      }
      const a0 = pts[0];
      a0.x = W / 2;
      a0.y = ay;
      a0.ox = a0.x;
      a0.oy = a0.y;

      for (let i = 1; i <= N; i++) {
        if (dragging && i === N) continue;
        const p = pts[i];
        let vx = (p.x - p.ox) * DAMP;
        let vy = (p.y - p.oy) * DAMP + GRAV;
        const v = Math.hypot(vx, vy);
        if (v > VMAX) {
          vx *= VMAX / v;
          vy *= VMAX / v;
        }
        p.ox = p.x;
        p.oy = p.y;
        p.x += vx;
        p.y += vy;
      }
      if (dragging) {
        const p = pts[N];
        p.ox = p.x;
        p.oy = p.y;
        p.x = target.x;
        p.y = target.y;
      }

      for (let k = 0; k < ITER; k++) {
        for (let i = 0; i < N; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.0001;
          if (d <= seg) continue;
          const diff = (d - seg) / d;
          const aPin = i === 0;
          const bPin = dragging && i + 1 === N;
          if (aPin && bPin) continue;
          if (aPin) {
            b.x -= dx * diff;
            b.y -= dy * diff;
          } else if (bPin) {
            a.x += dx * diff;
            a.y += dy * diff;
          } else {
            a.x += (dx * diff) / 2;
            a.y += (dy * diff) / 2;
            b.x -= (dx * diff) / 2;
            b.y -= (dy * diff) / 2;
          }
        }
      }

      for (let i = 1; i <= N; i++) {
        const p = pts[i];
        p.x = Math.max(0, Math.min(W, p.x));
      }
      const l = pts[N];
      l.x = Math.max(cw * 0.45, Math.min(W - cw * 0.45, l.x));
      l.y = Math.min(l.y, H - ch + 10);
    }

    const rr = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    function drawStrap() {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < N; i++) {
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
      }
      ctx.lineTo(pts[N].x, pts[N].y);
      ctx.strokeStyle = "#1aa6c6";
      ctx.lineWidth = 25;
      ctx.stroke();
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 21;
      ctx.stroke();

      // strap text along the rope
      const cum = [0];
      for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      const total = cum[N];
      const str = C.idCard.strapText.repeat(12);
      ctx.font = '700 9px "DM Mono", monospace';
      ctx.fillStyle = "#0f1c24";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let d = 16, seg_i = 0;
      for (let c = 0; c < str.length; c++) {
        const ch1 = str[c];
        const wch = ctx.measureText(ch1).width + 1.2;
        const mid = d + wch / 2;
        if (mid > total - 14) break;
        while (seg_i < N - 1 && cum[seg_i + 1] < mid) seg_i++;
        const t = (mid - cum[seg_i]) / (cum[seg_i + 1] - cum[seg_i] || 1);
        const x = pts[seg_i].x + (pts[seg_i + 1].x - pts[seg_i].x) * t;
        const y = pts[seg_i].y + (pts[seg_i + 1].y - pts[seg_i].y) * t;
        const ang = Math.atan2(pts[seg_i + 1].y - pts[seg_i].y, pts[seg_i + 1].x - pts[seg_i].x);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillText(ch1, 0, 0);
        ctx.restore();
        d += wch;
      }

      // anchor plate
      ctx.fillStyle = "#0f1c24";
      rr(W / 2 - 22, ay - 7, 44, 11, 5);
      ctx.fill();
    }

    function drawPhoto(x, y, w, h) {
      ctx.save();
      rr(x, y, w, h, 8);
      ctx.clip();
      if (photo.complete && photo.naturalWidth) {
        const nw = photo.naturalWidth, nh = photo.naturalHeight;
        const sw = nw * 0.52, sh = (sw * h) / w;
        const sx = Math.max(0, Math.min(nw - sw, nw * 0.55 - sw / 2));
        const sy = Math.max(0, Math.min(nh - sh, nh * 0.4 - sh / 2));
        ctx.drawImage(photo, sx, sy, sw, sh, x, y, w, h);
      } else {
        ctx.fillStyle = "#cfd8dc";
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
      // viewfinder corners
      ctx.strokeStyle = "rgba(255,255,255,.9)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      const m = 9, L = 14;
      [[x + m, y + m, 1, 1], [x + w - m, y + m, -1, 1], [x + m, y + h - m, 1, -1], [x + w - m, y + h - m, -1, -1]].forEach(([cx, cy, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy * L);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * L, cy);
        ctx.stroke();
      });
    }

    function drawCard() {
      const last = pts[N], prev = pts[N - 1];
      const ang = Math.atan2(-(last.x - prev.x), last.y - prev.y);
      ctx.save();
      ctx.translate(last.x, last.y);
      ctx.rotate(ang);
      ctx.scale(s, s);

      const cwd = 250, ty = 6, left = -cwd / 2;
      // body + shadow
      ctx.save();
      ctx.shadowColor = "rgba(15,28,36,.28)";
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = "#f7f5f1";
      rr(left, ty, cwd, 360, 18);
      ctx.fill();
      ctx.restore();

      // perforated edge
      ctx.save();
      ctx.setLineDash([1.5, 4.5]);
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(0,0,0,.3)";
      ctx.lineWidth = 1.5;
      rr(left + 7, ty + 7, cwd - 14, 346, 12);
      ctx.stroke();
      ctx.restore();

      // slot
      ctx.fillStyle = "#d9d5cc";
      rr(-22, ty + 12, 44, 8, 4);
      ctx.fill();

      // top row
      ctx.textBaseline = "alphabetic";
      ctx.font = '500 9px "DM Mono", monospace';
      ctx.fillStyle = "#6b6b6b";
      ctx.textAlign = "left";
      ctx.fillText("CREW PASS", left + 18, ty + 40);
      ctx.fillStyle = "#e5372b";
      ctx.textAlign = "right";
      ctx.fillText("● REC", left + cwd - 18, ty + 40);

      // photo
      const px = left + 18, py = ty + 50, pw = cwd - 36, ph = pw * 1.0;
      drawPhoto(px, py, pw, ph);

      // role
      let y = py + ph + 24;
      ctx.textAlign = "left";
      ctx.fillStyle = "#0f8aa8";
      ctx.font = '700 10px "DM Mono", monospace';
      ctx.fillText(C.role.toUpperCase(), px, y);

      // name (shrink to fit)
      y += 28;
      let fs = 30;
      ctx.fillStyle = "#0f1c24";
      do {
        ctx.font = `800 ${fs}px "Bricolage Grotesque", sans-serif`;
        fs -= 1;
      } while (ctx.measureText(C.name).width > pw && fs > 14);
      ctx.fillText(C.name, px, y);

      // id + barcode
      const by = ty + 360 - 34;
      ctx.font = '500 8px "DM Mono", monospace';
      ctx.fillStyle = "#6b6b6b";
      ctx.fillText(C.idCard.idLabel, px, by + 14);
      let bx = left + cwd - 18 - 64;
      ctx.fillStyle = "#0f1c24";
      for (let i = 0; i < 30; i++) {
        const code = C.name.charCodeAt(i % C.name.length);
        const bw = 1 + ((code * (i + 3)) % 3);
        ctx.fillRect(bx, by, bw, 16);
        bx += bw + 1.2;
        if (bx > left + cwd - 18) break;
      }

      // metal clip
      const g = ctx.createLinearGradient(-12, 0, 12, 0);
      g.addColorStop(0, "#c9ced3");
      g.addColorStop(0.5, "#f1f3f5");
      g.addColorStop(1, "#8b9298");
      ctx.fillStyle = g;
      rr(-12, -20, 24, 34, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.25)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#6e757b";
      rr(-5, 2, 10, 5, 2.5);
      ctx.fill();

      ctx.restore();
    }

    function draw() {
      if (!pts) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawStrap();
      drawCard();
    }

    function loop() {
      step();
      draw();
      let e = 0;
      for (let i = 1; i <= N; i++) e += Math.hypot(pts[i].x - pts[i].ox, pts[i].y - pts[i].oy);
      rest = e < 0.04 * N ? rest + 1 : 0;
      if (rest > 90 && !dragging && !intro) {
        running = false;
        return;
      }
      requestAnimationFrame(loop);
    }
    function wake() {
      if (running) return;
      running = true;
      rest = 0;
      requestAnimationFrame(loop);
    }

    const pos = (e) => {
      const b = canvas.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    function hit(p) {
      const l = pts[N], prev = pts[N - 1];
      const a = Math.atan2(-(l.x - prev.x), l.y - prev.y);
      const dx = p.x - l.x, dy = p.y - l.y;
      const lx = dx * Math.cos(a) + dy * Math.sin(a);
      const ly = -dx * Math.sin(a) + dy * Math.cos(a);
      return Math.abs(lx) <= cw / 2 && ly >= -30 && ly <= ch + 10;
    }
    function clampTarget(p) {
      let dx = p.x - W / 2, dy = p.y - 0;
      const max = N * seg * 1.15;
      const len = Math.hypot(dx, dy);
      if (len > max) {
        dx *= max / len;
        dy *= max / len;
      }
      return {
        x: Math.max(cw * 0.45, Math.min(W - cw * 0.45, W / 2 + dx)),
        y: Math.max(seg, Math.min(H - ch + 10, dy)),
      };
    }

    canvas.addEventListener("pointerdown", (e) => {
      if (!pts) return;
      const p = pos(e);
      if (!hit(p)) return;
      dragging = true;
      intro = false;
      canvas.setPointerCapture(e.pointerId);
      target = clampTarget(p);
      canvas.style.cursor = "grabbing";
      wake();
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!pts) return;
      const p = pos(e);
      if (dragging) target = clampTarget(p);
      else canvas.style.cursor = hit(p) ? "grab" : "default";
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      const l = pts[N];
      l.ox = l.x - (l.x - l.ox) * 0.5;
      l.oy = l.y - (l.y - l.oy) * 0.5;
      canvas.style.cursor = "grab";
      wake();
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);

    new ResizeObserver(() => {
      if (pts) {
        setup(false);
        draw();
        wake();
      }
    }).observe(canvas);

    Promise.all([
      document.fonts.load('700 10px "DM Mono"'),
      document.fonts.load('800 30px "Bricolage Grotesque"'),
    ])
      .catch(() => {})
      .then(() => {
        setup(true);
        if (reduce) {
          setup(false);
          for (let i = 0; i < 600; i++) step();
          draw();
        } else {
          setTimeout(wake, 350);
        }
      });
  }
  initCard();
})();