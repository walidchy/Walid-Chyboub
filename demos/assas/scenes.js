/* What opens when the door does: three small apps that are worth answering for. Each function fills an
   element and gives back a way to stop it. */

const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.4 3 12 3 8.7a4.7 4.7 0 0 1 9-1.9 4.7 4.7 0 0 1 9 1.9c0 3.3-2 6.700-9 11.8Z"/></svg>';

const CLIPS = [
  ["#0e6a56", 348, `<svg viewBox="0 0 200 240" aria-hidden="true"><g fill="none" stroke="#f9ebcf" stroke-width="5" stroke-linecap="round"><path class="steam" d="M84 88q10-12 0-24t0-24"/><path class="steam" d="M114 88q10-12 0-24t0-24"/></g><path d="M62 110h76l-11 108H73Z" fill="#e8f3d0" opacity=".4"/><path d="M66 142h68l-8 72H74Z" fill="#c98a1b"/><path d="M64 128h72l-2 18H66Z" fill="#f2b632"/><path d="M62 110h76l-11 108H73Z" fill="none" stroke="#f9ebcf" stroke-width="3"/><path d="M104 112c4-20 18-28 30-24-2 14-14 24-28 26Z" fill="#7fbf5a"/></svg>`],
  ["#8a3a26", 1207, `<svg viewBox="0 0 200 240" aria-hidden="true"><ellipse cx="100" cy="226" rx="58" ry="7" fill="#0b0618" opacity=".35"/><path d="M48 214c0-16 18-22 46-20 26 2 52 4 62 14 4 5 0 12-10 12H58c-7 0-10-2-10-6Z" fill="#f2d23a" stroke="#32101b" stroke-width="4"/><g class="ball" style="transform-origin:100px 170px"><circle cx="100" cy="170" r="25" fill="#f9ebcf" stroke="#32101b" stroke-width="4"/><path d="m100 157 11 8-4 13H93l-4-13Z" fill="#32101b"/><path d="M100 157v-10M111 165l11-4M107 178l7 10M93 178l-7 10M89 165l-11-4" stroke="#32101b" stroke-width="4"/></g></svg>`],
  ["#1b1036", 9999, `<svg viewBox="0 0 200 240" aria-hidden="true"><path d="M150 22a26 26 0 1 0 24 37 21 21 0 0 1-24-37Z" fill="#f9ebcf"/><path d="M0 196h200v44H0Z" fill="#8a3a26"/><path class="tail" style="transform-origin:132px 190px" d="M130 190c44 6 62-32 40-66" fill="none" stroke="#3d2b6b" stroke-width="15" stroke-linecap="round"/><path d="M48 198c-10-56 4-96 38-104l-6-34 24 18c8-3 20-3 28 0l22-18-4 36c22 18 26 62 16 102Z" fill="#3d2b6b"/><path d="M96 104h.1M132 104h.1" stroke="#d9ff5c" stroke-width="13" stroke-linecap="round"/></svg>`],
];

export function clips(el, t) {
  el.innerHTML = `<div class="clips" tabindex="0">${CLIPS.map(([color, likes, art], i) =>
    `<article style="background:${color}">${art}<p>${t.clip[i]}</p><button type="button" class="like" aria-pressed="false" aria-label="${t.like}" data-likes="${likes}">${HEART}<span>${likes}</span></button></article>`).join("")}</div>`;
  el.onclick = (event) => {
    const button = event.target.closest(".like");
    if (!button) return;
    const liked = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", liked);
    button.lastElementChild.textContent = Number(button.dataset.likes) + (liked ? 1 : 0);
  };
  return () => { el.onclick = null; };
}

export function chat(el, t) {
  el.innerHTML = `<div class="chat"><div class="lines" role="log"></div><div class="replies"></div></div>`;
  const [lines, replies] = el.firstElementChild.children;
  const waiting = new Set();
  const later = (ms, act) => { const id = setTimeout(() => { waiting.delete(id); act(); }, ms); waiting.add(id); };
  const say = (who, text) => {
    const p = document.createElement("p");
    if (who) p.append(Object.assign(document.createElement("b"), { textContent: who })); else p.className = "mine";
    p.append(text);
    lines.append(p);
    lines.scrollTop = lines.scrollHeight;
  };
  t.chat_lines.forEach(([who, text], i) => later(250 + i * 1100, () => say(who, text)));
  t.chat_replies.forEach((text, i) => {
    const button = Object.assign(document.createElement("button"), { type: "button", textContent: text });
    button.onclick = () => { button.remove(); say(null, text); later(1000, () => say(...t.chat_answers[i])); };
    replies.append(button);
  });
  return () => waiting.forEach(clearTimeout);
}

/* ---------- the cat on the roofs: one button, and dishes to jump over ---------- */

const NIGHT = "#1b1036", INK = "#0b0618", WALL = "#8a3a26", LED = "#d9ff5c", CREAM = "#f9ebcf", GOLD = "#f2b632";
let best = 0;

export function rooftop(el, t) {
  el.innerHTML = `<canvas class="cat-game" tabindex="0" role="button" aria-label="${t.cat_start}"></canvas>`;
  const canvas = el.firstElementChild;
  const pen = canvas.getContext("2d");
  const box = el.getBoundingClientRect();
  const scale = Math.min(2, devicePixelRatio || 1);
  const w = el.clientWidth || box.width, h = el.clientHeight || box.height;
  canvas.width = w * scale;
  canvas.height = h * scale;
  pen.scale(scale, scale);

  const floor = Math.round(h * 0.7), cat = { x: w * 0.2, y: 0, speed: 0, jumps: 0 };
  let mode = "ready", way = 0, pace = 250, next = 420, things = [], last = 0, frame = 0;

  function jump(event) {
    event?.preventDefault();
    if (mode === "over" && performance.now() - last < 350) return;
    if (mode !== "run") { mode = "run"; way = 0; pace = 250; next = 420; things = []; cat.y = 0; cat.speed = 0; cat.jumps = 0; }
    if (cat.jumps < 2) { cat.speed = cat.jumps ? 560 : 690; cat.jumps++; }
  }
  const key = (event) => { if (["Space", "ArrowUp", "Enter"].includes(event.code) && !event.repeat) jump(event); };
  canvas.addEventListener("pointerdown", jump);
  canvas.addEventListener("keydown", key);

  function step(dt) {
    way += pace * dt;
    pace = Math.min(560, pace + 7 * dt);
    cat.speed -= 2050 * dt;
    cat.y += cat.speed * dt;
    if (cat.y <= 0) { cat.y = 0; cat.speed = 0; cat.jumps = 0; }
    if (way > next) {
      const kind = ["dish", "pot", "tank"][Math.floor(Math.random() * 3)];
      things.push({ kind, at: way + w, ...{ dish: { w: 34, h: 46 }, pot: { w: 24, h: 34 }, tank: { w: 52, h: 38 } }[kind] });
      next = way + pace * (0.95 + Math.random() * 0.9);
    }
    things = things.filter((thing) => thing.at - way > -80);
    for (const thing of things) {
      const x = thing.at - way;
      if (x < cat.x + 20 && x + thing.w > cat.x - 18 && cat.y < thing.h - 8) {
        mode = "over";
        best = Math.max(best, Math.floor(way / 30));
        last = performance.now();
      }
    }
  }

  function roofs(speed, top, color, seed) {
    pen.fillStyle = color;
    const size = 74, first = Math.floor((way * speed) / size);
    for (let i = first - 1; i < first + w / size + 2; i++) {
      const n = Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5453) % 1, x = i * size - way * speed;
      pen.fillRect(x, top - n * 58, size - 6, h);
      if (n > 0.78) { pen.fillRect(x + 22, top - 128, 22, 200); pen.beginPath(); pen.arc(x + 33, top - 128, 11, Math.PI, 0); pen.fill(); }
    }
  }

  function drawThing({ kind, at }) {
    const x = at - way;
    pen.save();
    pen.translate(x, floor);
    pen.fillStyle = pen.strokeStyle = INK;
    if (kind === "dish") {
      pen.fillRect(15, -18, 4, 18);
      pen.fillStyle = CREAM;
      pen.beginPath(); pen.ellipse(17, -29, 20, 15, -0.7, 0, 7); pen.fill();
      pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(17, -29); pen.lineTo(3, -44); pen.stroke();
    } else if (kind === "pot") {
      pen.fillStyle = GOLD; pen.beginPath(); pen.moveTo(1, -17); pen.lineTo(23, -17); pen.lineTo(19, 0); pen.lineTo(5, 0); pen.fill();
      pen.fillStyle = "#0e8a6c"; for (const a of [-0.6, 0, 0.6]) { pen.beginPath(); pen.ellipse(12 + a * 13, -27, 4.5, 12, a, 0, 7); pen.fill(); }
    } else {
      pen.fillStyle = "#4b7fa8"; pen.beginPath(); pen.roundRect(0, -34, 52, 26, 11); pen.fill();
      pen.fillStyle = INK; pen.fillRect(8, -9, 5, 9); pen.fillRect(39, -9, 5, 9);
    }
    pen.restore();
  }

  function drawCat(time) {
    const run = mode === "run" && cat.y === 0 ? Math.sin(time / 55) : 0.9, lift = mode === "ready" ? 0 : Math.abs(run) * 2;
    pen.save();
    pen.translate(cat.x, floor - cat.y - lift);
    pen.rotate(Math.max(-0.3, Math.min(0.3, -cat.speed / 2600)));
    pen.strokeStyle = pen.fillStyle = INK;
    pen.lineCap = "round";
    pen.lineWidth = 6;
    pen.beginPath(); pen.moveTo(-22, -21); pen.quadraticCurveTo(-42, -24, -38 - run * 4, -42); pen.stroke();
    pen.lineWidth = 5.5;
    for (const [x, s] of [[-15, run], [-9, -run], [11, -run], [16, run]]) { pen.beginPath(); pen.moveTo(x, -13); pen.lineTo(x + s * 9, lift - 1); pen.stroke(); }
    pen.beginPath(); pen.ellipse(0, -19, 25, 11, 0, 0, 7); pen.fill();
    pen.beginPath(); pen.arc(25, -29, 11.5, 0, 7); pen.fill();
    pen.beginPath(); pen.moveTo(15, -34); pen.lineTo(17, -47); pen.lineTo(25, -38); pen.lineTo(33, -47); pen.lineTo(35, -34); pen.fill();
    pen.strokeStyle = LED; pen.lineWidth = 3.4;
    pen.beginPath(); pen.moveTo(29, -30); pen.lineTo(29, mode === "over" ? -30 : -28.9); pen.stroke();
    pen.restore();
  }

  function draw(time) {
    const sky = pen.createLinearGradient(0, 0, 0, floor);
    sky.addColorStop(0, NIGHT); sky.addColorStop(0.62, "#5b2f5e"); sky.addColorStop(1, "#d9713f");
    pen.fillStyle = sky; pen.fillRect(0, 0, w, h);
    pen.fillStyle = CREAM; pen.beginPath(); pen.arc(w - 66, 74, 22, 0, 7); pen.fill();
    pen.fillStyle = "#2a184a"; pen.beginPath(); pen.arc(w - 57, 68, 20, 0, 7); pen.fill();
    roofs(0.18, floor - 52, "#6b3454", 1);
    roofs(0.42, floor - 8, "#4a2140", 5);
    pen.fillStyle = WALL; pen.fillRect(0, floor, w, h - floor);
    pen.fillStyle = "#6f2b1d"; pen.fillRect(0, floor, w, 7);
    for (let x = -((way * 1) % 46); x < w; x += 46) { pen.fillRect(x, floor + 34, 20, 26); pen.fillRect(x + 23, floor + 78, 20, 26); }
    things.forEach(drawThing);
    drawCat(time);
    pen.fillStyle = CREAM; pen.textAlign = "center"; pen.direction = document.documentElement.dir;
    pen.font = '800 21px "Baloo Bhaijaan 2",sans-serif';
    pen.fillText(`${Math.floor(way / 30)} ${t.metres}${best ? ` · ${t.best} ${best}` : ""}`, w / 2, 40);
    if (mode !== "run") { pen.font = '800 19px "Baloo Bhaijaan 2",sans-serif'; pen.fillText(mode === "over" ? t.cat_over : t.cat_start, w / 2, h * 0.34); }
  }

  let before = performance.now();
  (function loop(time) {
    const dt = Math.min(0.034, Math.max(0, (time - before) / 1000));
    before = time;
    if (mode === "run") step(dt);
    draw(time);
    frame = requestAnimationFrame(loop);
  })(before);
  canvas.focus({ preventScroll: true });
  return () => cancelAnimationFrame(frame);
}
