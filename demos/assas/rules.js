/* The child's side of Assas in the browser: the same rules as android/core, kept small. Arithmetic follows
   MathGenerator.kt, the written questions are the app's own (questions.json), the quiz is Quiz.kt. */

export const GRADES = ["P1", "P2", "P3", "P4", "P5", "P6", "C1", "C2", "C3"];

const MINUS = "−";
const SUPERSCRIPT = { 2: "²", 3: "³", 4: "⁴", 5: "⁵" };

/** A small seeded generator (mulberry32), so that a test can ask for the same questions twice. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Whole numbers from [from] up to, but not including, [to]. */
const between = (random, from, to) => from + Math.floor(random() * (to - from));
const coin = (random) => random() < 0.5;
const show = (n) => (n < 0 ? MINUS + -n : String(n));

export function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = between(random, 0, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Three wrong answers near the right one, topped up with neighbours when too few are left. */
function near(random, right, candidates, negative = false) {
  const picked = new Set();
  for (const c of shuffled(candidates, random)) {
    if (picked.size === 3) break;
    if (c !== right && Number.isInteger(c) && (negative || c >= 0)) picked.add(c);
  }
  for (let step = 1; picked.size < 3; step++) picked.add(right + step);
  return [...picked].map(show);
}

const makers = {
  addSub(random, most, least) {
    const a = between(random, least, most - least);
    const b = Math.max(1, between(random, least, most - a + 1));
    const sum = a + b;
    return coin(random)
      ? [`${a} + ${b} = ?`, sum, [sum + 1, sum - 1, sum + 10, sum - 10, sum + 2]]
      : [`${sum} ${MINUS} ${b} = ?`, a, [a + 1, a - 1, a + 10, a - 10, a + 2]];
  },
  times(random, from, to) {
    const a = between(random, from, to + 1);
    const b = between(random, 2, 10);
    return [`${a} × ${b} = ?`, a * b, [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a * b + 2]];
  },
  divide(random, from, to) {
    const d = between(random, from, to + 1);
    const q = between(random, 2, 13);
    return [`${d * q} ÷ ${d} = ?`, q, [q + 1, q - 1, q + 2, d, q * 2]];
  },
  timesTwoDigits(random) {
    const a = between(random, 11, 60);
    const b = between(random, 3, 10);
    const r = a * b;
    return [`${a} × ${b} = ?`, r, [r + b, r - b, r + 10, r - 10, a * (b + 1)]];
  },
  percent(random, rates) {
    const p = rates[between(random, 0, rates.length)];
    // Quarters need a multiple of four to come out whole.
    const n = p === 25 || p === 75 ? 4 * between(random, 5, 51) : 10 * between(random, 2, 31);
    const r = (p * n) / 100;
    return [`${p}% × ${n} = ?`, r, [r * 2, r + p, r + 5, r - 5, n - r, r + 10]];
  },
  relativeSum(random) {
    const a = between(random, 2, 15);
    const b = between(random, 2, 15);
    const r = b - a;
    return [`(${MINUS}${a}) + ${b} = ?`, r, [-r, a + b, -(a + b), r + 1, r - 1], true];
  },
  equationPlus(random) {
    const a = between(random, 2, 12);
    const x = between(random, -3, 12) - a;
    return [`x + ${a} = ${show(x + a)}`, x, [-x, x + 2 * a, x + 1, x - 1, x - 2], true, "x = "];
  },
  equationTimes(random) {
    const a = between(random, 2, 10);
    const x = between(random, -9, 10) || 4;
    return [`${a}x = ${show(a * x)}`, x, [-x, x + 1, x - 1, a * x, x + a], true, "x = "];
  },
  power(random) {
    const base = between(random, 2, 6);
    const exp = between(random, 2, base <= 3 ? 6 : 4);
    const r = base ** exp;
    return [`${base}${SUPERSCRIPT[exp]} = ?`, r, [base * exp, r - base, r + base, r * base, r / base]];
  },
  equationLinear(random) {
    const a = between(random, 2, 8);
    const x = between(random, -6, 9) || 3;
    const b = between(random, 1, 12);
    const c = a * x + b;
    return [`${a}x + ${b} = ${show(c)}`, x, [-x, x + 1, x - 1, x + 2, c - b], true, "x = "];
  },
  squareRoot(random) {
    const r = between(random, 2, 16);
    return [`√${r * r} = ?`, r, [r + 1, r - 1, r * 2, r + 2, Math.floor((r * r) / 2)]];
  },
};

const PROGRAMME = {
  P1: [(r) => makers.addSub(r, 20, 1)],
  P2: [(r) => makers.addSub(r, 100, 5)],
  P3: [(r) => makers.times(r, 2, 5), (r) => makers.addSub(r, 1000, 50)],
  P4: [(r) => makers.times(r, 3, 9), (r) => makers.divide(r, 2, 9)],
  P5: [makers.timesTwoDigits, (r) => makers.divide(r, 3, 12), (r) => makers.percent(r, [10, 50])],
  P6: [(r) => makers.percent(r, [10, 20, 25, 50, 75])],
  C1: [makers.relativeSum, makers.equationPlus],
  C2: [makers.equationTimes, makers.power],
  C3: [makers.equationLinear, makers.squareRoot],
};

export function arithmetic(grade, random) {
  const kinds = PROGRAMME[grade];
  const [prompt, right, candidates, negative, before = ""] = kinds[between(random, 0, kinds.length)](random);
  const answer = before + show(right);
  const choices = shuffled([answer, ...near(random, right, candidates, negative).map((w) => before + w)], random);
  return { id: `math:${prompt}`, subject: "MATH", prompt, choices, answer, why: null };
}

/** Half arithmetic, half the app's written questions, without what was asked a moment ago. */
export function nextQuestion(grade, bank, recent, random) {
  const fresh = (bank[grade] ?? []).filter((item) => !recent.includes(item.id));
  if (fresh.length && coin(random)) {
    const item = fresh[between(random, 0, fresh.length)];
    return { id: item.id, subject: item.subject, prompt: item.q, choices: shuffled(item.choices, random), answer: item.choices[0], why: item.why ?? null };
  }
  let question = arithmetic(grade, random);
  for (let i = 0; i < 5 && recent.includes(question.id); i++) question = arithmetic(grade, random);
  return question;
}

/* ---------- the quiz: a miss does not count, and the question comes back after the next one ---------- */

export const startQuiz = (needed, first) => ({ needed, correct: 0, current: first, picked: null, retry: [] });

export const isRight = (quiz) => quiz.picked === quiz.current.answer;
export const isDone = (quiz) => quiz.correct >= quiz.needed;

export function answerQuiz(quiz, choice) {
  if (quiz.picked !== null || isDone(quiz)) return quiz;
  return choice === quiz.current.answer
    ? { ...quiz, picked: choice, correct: quiz.correct + 1 }
    : { ...quiz, picked: choice, retry: [...quiz.retry, quiz.current] };
}

export function advanceQuiz(quiz, fresh) {
  if (quiz.picked === null || isDone(quiz)) return quiz;
  const due = isRight(quiz) ? quiz.retry[0] : undefined;
  return due ? { ...quiz, current: due, picked: null, retry: quiz.retry.slice(1) } : { ...quiz, current: fresh(), picked: null };
}
