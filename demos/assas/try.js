/* Try the guard: a phone with three locked apps on the left, and what a parent sees on the right. The rules are
   in rules.js, the words in words.js, and the apps behind the doors in scenes.js. Nothing leaves the page. */
import { GRADES, advanceQuiz, answerQuiz, isDone, isRight, nextQuestion, seeded, startQuiz } from "./rules.js";
import { LANGS, WORDS, fill } from "./words.js";
import { chat, clips, rooftop } from "./scenes.js";

const $ = (s) => document.querySelector(s);
const MINUTES = 15, LIMIT = 60, MINUTE_MS = 2000, MAX_QUESTIONS = 5;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const bank = fetch(new URL("./questions.json", import.meta.url)).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
const random = seeded(crypto.getRandomValues(new Uint32Array(1))[0]);

/* ---------- icons ---------- */
const glyph = (body) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
const APPS = {
  clips: { locked: true, color: "#d9483b", open: clips, icon: glyph('<path d="M17 11.5v25l21-12.5Z" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>') },
  cat: { locked: true, color: "#0e8a6c", open: rooftop, icon: glyph('<path d="M9 40C5 26 9 18 14 15L12 5l10 7h6l9-7-2 10c6 4 9 12 5 25Z" fill="#0b0618"/><path d="M18 24h.1M31 24h.1" stroke="#d9ff5c" stroke-width="6" stroke-linecap="round"/>') },
  chat: { locked: true, color: "#6a55d0", open: chat, icon: glyph('<path d="M7 11h34v22H23l-9 8v-8H7Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M16 22h.1M24 22h.1M32 22h.1" stroke="#6a55d0" stroke-width="5" stroke-linecap="round"/>') },
  school: { color: "#f2b632", icon: glyph('<path d="M24 14c-5-4-11-5-18-4v26c7-1 13 0 18 4 5-4 11-5 18-4V10c-7-1-13 0-18 4Z" fill="#fff8e9" stroke="#32101b" stroke-width="3" stroke-linejoin="round"/><path d="M24 14v26" stroke="#32101b" stroke-width="3"/>') },
  photos: { color: "#2f8f9d", icon: glyph('<rect x="6" y="9" width="36" height="30" rx="5" fill="#fff8e9"/><circle cx="16" cy="19" r="4" fill="#f2b632"/><path d="m8 36 11-12 7 7 6-8 9 13Z" fill="#0e6a56"/>') },
  clock: { color: "#fdeccb", icon: glyph('<circle cx="24" cy="24" r="17" fill="none" stroke="#32101b" stroke-width="3.5"/><path d="M24 14v10l7 5" fill="none" stroke="#a32536" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>') },
};
const LOCK = '<span class="lock"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="shackle" d="M8 11V8a4 4 0 0 1 8 0v3"/><path d="M6 11h12v9H6Z"/></svg></span>';

/* ---------- state ---------- */
const fresh = () => ({ earned: 0, until: 0, tally: {}, mistakes: [], recent: [] });
let day = fresh();
let lang = "ar", grade = "P4", needed = 3, night = false;
let front = null;      // the app in front, also while the guard stands before it
let door = null;       // what the guard is doing: { kind, quiz, timeUp, stop }
let stopScene = null, questions = {};

const t = () => WORDS[lang];
const now = () => performance.now();
const isOpen = () => now() < day.until;

/** The app's Gate, in short. */
function decide(id) {
  if (!APPS[id].locked) return "allow";
  if (night) return "night";
  if (isOpen()) return "allow";
  return day.earned + MINUTES <= LIMIT ? "ask" : "cap";
}

/* ---------- the phone ---------- */
function drawApps() {
  $("#apps").innerHTML = Object.entries(APPS).map(([id, app]) =>
    `<button type="button" data-app="${id}" aria-label="${t()[id]}${app.locked ? `, ${t().locked}` : ""}"><span class="icon" style="background:${app.color}">${app.icon}${app.locked ? LOCK : ""}</span>${t()[id]}</button>`).join("");
}

function goHome() {
  closeScene();
  $(".screen").classList.remove("light");
  front = null;
  door = null;
  $("#app").hidden = true;
  $("#guard").hidden = true;
  $("#home").inert = false;
}

function closeScene() {
  stopScene?.();
  stopScene = null;
  $("#app-body").textContent = "";
}

function openApp(id) {
  front = id;
  const decision = decide(id);
  if (decision !== "allow") return callGuard(decision);
  const app = APPS[id];
  closeScene();
  $("#guard").hidden = true;
  $("#home").inert = true;
  $("#app").hidden = false;
  $("#app-name").textContent = t()[id];
  $("#left").hidden = !app.locked;
  $(".screen").classList.toggle("light", id === "chat" || !app.open);
  if (app.open) stopScene = app.open($("#app-body"), t());
  else $("#app-body").innerHTML = `<div class="note"><span class="icon" style="background:${app.color}">${app.icon}</span><p>${t().free}</p></div>`;
}

/* ---------- the guard ---------- */
function alley(bolts) {
  const step = Math.min(32, 132 / bolts), thick = Math.min(15, step * .5);
  const stars = Array.from({ length: 46 }, (_, i) => `<circle cx="${((i + 1) * .7548777 % 1) * 560 - 280}" cy="${6 + ((i + 1) * .5698403 % 1) * 108}" r="${.9 + (i + 1) % 3 * .5}" opacity="${.25 + (i + 1) % 4 * .18}"/>`).join("");
  const merlons = Array.from({ length: 12 }, (_, i) => `<path d="M${i * 56 - 330} 119v-15h8v-10h8v-10h12v10h8v10h8v15Z"/>`).join("");
  const studs = (x) => [0, 1, 2].map((r) => [15, 30, 46].map((c) => `<circle cx="${x + c}" cy="${72 + r * 12}" r="2.2"/>`).join("")).join("");
  const eyes = { stern: "M-32-6-12 3M32-6 12 3", asking: "M-22-6V5M22-6V5", happy: "M-32 2q10-16 20 0M12 2q10-16 20 0", no: "M-32 0h20M12 0h20", laugh: "M-31-8-14 0-31 8M31-8 14 0 31 8", sleepy: "M-32-2q10 12 20 0M12-2q10 12 20 0" };
  return `<svg viewBox="-260 0 520 420" preserveAspectRatio="xMidYMax slice">
    <rect x="-400" width="800" height="420" fill="#1b1036"/><g fill="#f9ebcf">${stars}<path transform="translate(-24 112)" d="M104-84A24 24 0 1 0 126-50 19 19 0 0 1 104-84Z"/></g>
    <g fill="#8a3a26">${merlons}<rect x="-400" y="118" width="800" height="254"/></g><rect x="-400" y="310" width="800" height="62" fill="#6f2b1d"/><rect x="-400" y="372" width="800" height="48" fill="#2b121d"/>
    <radialGradient id="glow"><stop stop-color="#f2b632" stop-opacity=".55"/><stop offset="1" stop-color="#f2b632" stop-opacity="0"/></radialGradient>
    <circle class="lamp" cx="-206" cy="176" r="92" fill="url(#glow)"/><g transform="translate(-206 158)"><path d="M0-34V-14" stroke="#32101b" stroke-width="3"/><path d="M-12 2h24L8 36H-8Z" fill="#ffd76a"/><path d="M-17 0 0-16 17 0ZM-9 35H9v5H-9Z" fill="#32101b"/></g>
    <g transform="translate(-152 128)"><path d="M0 252V110C0 40 40 10 75 0c35 10 75 40 75 110v142Z" fill="#f9ebcf"/><path d="M7 252V112C7 48 44 18 75 9c31 9 68 39 68 103v140" fill="none" stroke="#0e6a56" stroke-width="11" stroke-dasharray="9 9"/>
      <clipPath id="arch"><path d="M14 252V114C14 56 48 28 75 20c27 8 61 36 61 94v138Z"/></clipPath><linearGradient id="day" x2="0" y2="1"><stop stop-color="#d9ff5c"/><stop offset="1" stop-color="#f2b632"/></linearGradient>
      <g clip-path="url(#arch)"><rect x="14" y="14" width="122" height="240" fill="url(#day)"/><g class="leaf a"><rect x="14" y="14" width="61" height="240" fill="#0e6a56"/><g fill="#f9ebcf" opacity=".45">${studs(14)}</g></g><g class="leaf b"><rect x="75" y="14" width="61" height="240" fill="#0e6a56"/><path d="M75 14v240" stroke="#32101b" stroke-width="3" opacity=".55"/><g fill="#f9ebcf" opacity=".45">${studs(75)}</g></g></g>
      <g fill="#f2b632" stroke="#32101b" stroke-width="2">${Array.from({ length: bolts }, (_, i) => `<rect class="bolt" x="46" y="${118 + i * step}" width="58" height="${thick}" rx="${thick / 2}"/>`).join("")}</g></g>
    <g transform="translate(74 398) scale(.68)"><ellipse cy="1" rx="150" ry="13" fill="#0b0618" opacity=".45"/><g class="sway">
      <path d="M-86-2c-4-20 22-26 60-18v20c-20 12-50 10-60-2ZM86-2c4-20-22-26-60-18v20c20 12 50 10 60-2Z" fill="#f2d23a" stroke="#32101b" stroke-width="3"/>
      <clipPath id="robe"><path id="rp" d="M-125-14C-120-120-106-190-80-235-100-300-60-372 8-398 30-405 46-392 36-378 78-350 98-290 80-235 106-190 120-120 125-14 70 6-70 6-125-14Z"/></clipPath><use href="#rp" fill="#f6e6c6"/>
      <g clip-path="url(#robe)"><path fill="none" stroke="#8a4a2c" stroke-width="4" d="M-66-240-112 0M-53-236-90 0M-40-232-67 0M-27-230-44 0M27-230 44 0M40-232 67 0M53-236 90 0M66-240 112 0M20-396C-50-370-84-310-74-236M22-396C-24-374-60-330-60-290M24-394C60-370 88-310 74-236M23-396C44-376 62-330 60-290"/></g><use href="#rp" fill="none" stroke="#32101b" stroke-width="5"/>
      <path fill="#6b3320" d="M-8-214H8V-4H-8Z"/><path d="M0-200V-10" stroke="#f2b632" stroke-width="7" stroke-linecap="round" stroke-dasharray=".1 19"/><ellipse cy="-280" rx="66" ry="64" fill="#6b3320"/><rect fill="#0c1a18" x="-52" y="-326" width="104" height="92" rx="34"/>
      <g class="face" transform="translate(0 -288)" fill="none" stroke="#d9ff5c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${Object.entries(eyes).map(([mood, d]) => `<g class="${mood}-eyes"><path d="${d}"${mood === "asking" ? ' stroke-width="10"' : ""}/></g>`).join("")}</g>
      <g fill="#d9ff5c"><rect x="-21" y="-257" width="6" height="7" rx="3"/><rect x="-12" y="-259" width="6" height="11" rx="3"/><rect x="-3" y="-260" width="6" height="13" rx="3"/><rect x="6" y="-259" width="6" height="11" rx="3"/><rect x="15" y="-257" width="6" height="7" rx="3"/></g>
      <path d="M-78-214C-120-190-134-140-128-92l38 6c0-40 8-66 26-84Z" fill="#f6e6c6" stroke="#32101b" stroke-width="5" stroke-linejoin="round"/><rect x="-130" y="-98" width="42" height="34" rx="14" fill="#b8c8c4" stroke="#32101b" stroke-width="4"/>
      <g class="hand"><path d="M78-214c42 24 56 74 50 122l-38 6c0-40-8-66-26-84Z" fill="#f6e6c6" stroke="#32101b" stroke-width="5" stroke-linejoin="round"/><g fill="#b8c8c4" stroke="#32101b" stroke-width="4"><rect x="84" y="-62" width="12" height="28" rx="6"/><rect x="96" y="-60" width="12" height="32" rx="6"/><rect x="108" y="-60" width="12" height="32" rx="6"/><rect x="120" y="-62" width="12" height="28" rx="6"/><rect x="84" y="-98" width="48" height="46" rx="14"/></g></g>
    </g></g></svg>`;
}

function callGuard(kind, timeUp = false) {
  closeScene();
  $(".screen").classList.remove("light");
  door = { kind, timeUp, stop: Math.floor(random() * 3), quiz: null };
  const guard = $("#guard");
  guard.classList.remove("goes");
  $("#alley").innerHTML = alley(kind === "ask" ? needed : 3);
  $("#card").innerHTML = '<span class="chip"></span><p class="speech" aria-live="polite"></p><div class="answer"></div>';
  guard.hidden = false;
  guard.scrollTop = 0;
  guard.classList.remove("comes");
  void guard.offsetWidth; // start the entrance again when he was here a moment ago
  guard.classList.add("comes");
  $("#home").inert = true;
  drawDoor(true);
}

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** Arithmetic always reads from left to right; the other subjects follow their own letters. */
const way = (question) => (question.subject === "MATH" ? "ltr" : "auto");

/** Draws what the guard says and the buttons under it. [focus] moves the keyboard to the first button. */
function drawDoor(focus = false) {
  if (!door) return;
  const { kind, quiz, timeUp, stop } = door, words = t();
  let mood = "stern", speech, body = "";
  const primary = (act, label) => `<button type="button" class="go" data-act="${act}">${label}</button>`;
  const line = (act, label) => `<button type="button" class="line" data-act="${act}">${label}</button>`;

  if (kind === "night") { mood = "sleepy"; speech = words.night; body = primary("leave", words.ok); }
  else if (kind === "cap") { speech = fill(words.cap, { minutes: day.earned }); body = primary("leave", words.ok); }
  else if (kind === "passed") { mood = "laugh"; speech = fill(words.pass, { minutes: MINUTES }); }
  else if (!quiz) {
    const first = timeUp ? fill(words.time_up, { minutes: MINUTES }) : words.stops[stop];
    speech = `${first} ${fill(needed === 1 ? words.intro_1 : words.intro, { questions: needed, minutes: MINUTES })}`;
    body = primary("start", words.start) + line("leave", words.not_now);
  } else {
    const q = quiz.current, answered = quiz.picked !== null, right = answered && isRight(quiz);
    mood = !answered ? "asking" : right ? "happy" : "no";
    speech = !answered ? fill(words.progress, { n: Math.min(quiz.correct + 1, quiz.needed), total: quiz.needed })
      : right ? words.praise[quiz.correct % 3] : fill(words.wrong, { answer: `\u2068${q.answer}\u2069` });
    body = `<p class="ask" dir="${way(q)}">${escape(q.prompt)}</p><div class="choices">${q.choices.map((c, i) =>
      `<button type="button" data-pick="${i}" dir="${way(q)}"${answered ? " disabled" : ""} class="${answered && c === q.answer ? "right" : c === quiz.picked ? "miss" : ""}">${escape(c)}</button>`).join("")}</div>`;
    if (answered && !right) body += (q.why ? `<p class="why" dir="${way(q)}">${escape(q.why)}</p>` : "") + primary("next", words.got_it);
  }

  const card = $("#card");
  card.children[0].textContent = words.guard;
  if (card.children[1].textContent !== speech) card.children[1].textContent = speech;
  card.children[2].innerHTML = body;
  card.children[2].style.cssText = "display:grid;gap:10px";
  card.children[2].hidden = !body;
  const scene = $("#alley svg");
  scene.setAttribute("class", `${mood}${kind === "passed" ? " wide" : ""}`);
  scene.style.height = quiz && kind === "ask" ? "236px" : "290px";
  const off = kind === "passed" ? Infinity : (quiz?.correct ?? 0);
  scene.querySelectorAll(".bolt").forEach((bolt, i) => bolt.classList.toggle("off", i < off));
  if (focus) card.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
}

function pick(index) {
  const before = door?.quiz;
  if (!before || before.picked !== null) return;
  const q = before.current, quiz = answerQuiz(before, q.choices[index]), right = isRight(quiz);
  door.quiz = quiz;
  const tally = (day.tally[q.subject] ??= { asked: 0, right: 0 });
  tally.asked++;
  if (right) tally.right++; else day.mistakes = [q, ...day.mistakes.filter((m) => m.id !== q.id)].slice(0, 3);
  day.recent = [q.id, ...day.recent.filter((id) => id !== q.id)].slice(0, 40);
  drawDoor(!right);
  drawReport();
  if (!right) {
    $("#card").classList.remove("shake");
    void $("#card").offsetWidth;
    $("#card").classList.add("shake");
    return;
  }
  const here = door;
  setTimeout(() => { if (door === here) isDone(quiz) ? pass(here) : next(); }, 900);
}

function next() {
  door.quiz = advanceQuiz(door.quiz, () => nextQuestion(grade, questions, day.recent, random));
  drawDoor(true);
}

function pass(here) {
  day.earned += MINUTES;
  here.kind = "passed";
  here.quiz = null;
  drawDoor();
  drawReport();
  setTimeout(() => {
    if (door !== here) return;
    door = null;
    day.until = now() + MINUTES * MINUTE_MS;
    const guard = $("#guard"), id = front;
    openApp(id);
    guard.hidden = false;
    guard.classList.remove("comes");
    guard.classList.add("goes");
    setTimeout(() => { if (!door) guard.hidden = true; guard.classList.remove("goes"); }, calm.matches ? 0 : 520);
  }, 1700);
}

/* ---------- what the parent sees ---------- */
function drawReport() {
  const words = t(), asked = Object.values(day.tally).reduce((n, x) => n + x.asked, 0);
  $("#played").textContent = fill(words.played, { n: day.earned, total: LIMIT });
  $("#meter").style.width = `${(day.earned / LIMIT) * 100}%`;
  $("#nothing").hidden = asked > 0;
  $("#subjects").innerHTML = Object.entries(day.tally).map(([subject, x]) => `<div><dt>${words.subjects[subject]}</dt><dd>${x.right}/${x.asked}</dd></div>`).join("");
  $("#revise").hidden = !day.mistakes.length;
  $("#mistakes").innerHTML = day.mistakes.map((q) => `<li><span dir="${way(q)}">${escape(q.prompt)}</span><b dir="${way(q)}">${escape(q.answer)}</b></li>`).join("");
}

function drawRules() {
  $("#count").textContent = needed;
  $("#less").disabled = needed <= 1;
  $("#more").disabled = needed >= MAX_QUESTIONS;
}

/** A change of the rules reaches a guard who has not asked anything yet, as in the app. */
function rulesChanged() {
  drawRules();
  if (!front || !door || door.quiz || door.kind === "passed") return;
  const decision = decide(front);
  decision === "allow" ? openApp(front) : callGuard(decision);
}

/* ---------- time: one minute here is two seconds ---------- */
function tick() {
  const time = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  for (const el of [$("#clock"), $("#now")]) if (el.textContent !== time) el.textContent = time;
  document.querySelectorAll("#apps [data-app]").forEach((b) => b.firstElementChild.classList.toggle("free", isOpen() && !night));
  if (!front || door || !APPS[front].locked) return;
  const left = Math.max(0, day.until - now()), seconds = Math.ceil((left / MINUTE_MS) * 60);
  const text = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  $("#left").textContent = text;
  $("#left").classList.toggle("short", seconds < 180);
  const decision = decide(front);
  if (decision !== "allow") callGuard(decision, decision === "ask");
}

/* ---------- language ---------- */
function setLang(wanted, keep = true) {
  lang = LANGS[wanted] ? wanted : "en";
  const words = t(), root = document.documentElement;
  root.lang = LANGS[lang].html;
  root.dir = LANGS[lang].dir;
  document.title = words.title;
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = words[el.dataset.t]; });
  document.querySelectorAll("[data-label]").forEach((el) => el.setAttribute("aria-label", words[el.dataset.label]));
  document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  $("#grade").innerHTML = GRADES.map((g, i) => `<option value="${g}"${g === grade ? " selected" : ""}>${words.grades[i]}</option>`).join("");
  drawApps();
  drawDoor();
  drawReport();
  if (front && !door) openApp(front);
  if (keep) try { localStorage.setItem("assas.lang", lang); } catch { /* private window */ }
}

function firstLang() {
  const asked = new URLSearchParams(location.search).get("lang");
  if (LANGS[asked]) return asked;
  try { const saved = localStorage.getItem("assas.lang"); if (LANGS[saved]) return saved; } catch { /* private window */ }
  const own = navigator.language.slice(0, 2).toLowerCase();
  return LANGS[own] ? own : "en";
}

/* ---------- events ---------- */
$("#apps").addEventListener("click", (e) => { const b = e.target.closest("[data-app]"); if (b) openApp(b.dataset.app); });
$("#to-home").addEventListener("click", goHome);
$("#card").addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b || !door) return;
  if (b.dataset.pick) return pick(Number(b.dataset.pick));
  if (b.dataset.act === "leave") return goHome();
  if (b.dataset.act === "next") return next();
  const here = door;
  questions = await bank;
  if (door !== here || here.quiz) return;
  here.quiz = startQuiz(needed, nextQuestion(grade, questions, day.recent, random));
  drawDoor(true);
});
document.querySelector(".langs").addEventListener("click", (e) => { const b = e.target.closest("[data-lang]"); if (b) setLang(b.dataset.lang); });
$("#grade").addEventListener("change", (e) => { grade = e.target.value; });
$("#less").addEventListener("click", () => { needed = Math.max(1, needed - 1); rulesChanged(); });
$("#more").addEventListener("click", () => { needed = Math.min(MAX_QUESTIONS, needed + 1); rulesChanged(); });
$("#bedtime").addEventListener("change", (e) => { night = e.target.checked; rulesChanged(); });
$("#again").addEventListener("click", () => { day = fresh(); goHome(); drawReport(); });

setLang(firstLang(), false);
drawRules();
tick();
setInterval(tick, 200);
