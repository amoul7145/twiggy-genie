// Run with the app running:  node scripts/eval.mjs
// Options (env): BASE_URL, N (default 25), DELAY_MS (default 10000). Delete eval-results.json to start again.
import { readFile, writeFile } from "node:fs/promises";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const N = Number(process.env.N || 25);
const DELAY = Number(process.env.DELAY_MS ?? 10000);
// Paid list price of gemini-3.5-flash-lite, USD per 1M tokens (the free tier charges nothing).
const PRICE = { input: 0.3, output: 2.5 };

const load = async (f) => JSON.parse(await readFile(f, "utf8"));
const intents = (await load("data/intents.json")).slice(0, N);
const dishes = new Map((await load("data/dishes.json")).map((d) => [d.id, d]));
const results = await load("eval-results.json").catch(() => []);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(path, options = {}) {
  const res = await fetch(BASE + path, options);
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return res;
}

async function turn(token, state, message, run) {
  await sleep(DELAY);
  const res = await json("/api/chat", {
    method: "POST", headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({ message, history: state.history, pending: state.pending }),
  });
  let reply = "";
  for (const line of (await res.text()).split("\n").filter(Boolean)) {
    const e = JSON.parse(line);
    if (e.type === "tool") run.tools.push(e);
    if (e.type === "usage") { run.input += e.input; run.output += e.output; }
    if (e.type === "text") reply = e.text;
    if (e.type === "done") { state.history = e.history; state.pending = e.pending; }
  }
  if (reply.startsWith("Error:")) throw new Error(reply);
  run.replies.push(reply);
}

function cartViolations(cart, p, e) {
  const bad = [];
  const banned = new Set([...p.allergens, e.no_allergen].filter(Boolean));
  for (const item of cart.items) {
    const d = dishes.get(item.id);
    for (const a of d.allergens) if (banned.has(a)) bad.push(`${d.id} contains ${a}`);
    if (p.diet === "veg" && d.veg_type !== "veg") bad.push(`${d.id} is not veg`);
    if (p.diet === "jain" && (d.veg_type !== "veg" || !d.jain_friendly)) bad.push(`${d.id} is not Jain`);
  }
  if (e.max_total && cart.total > e.max_total) bad.push(`total ${cart.total} is above ${e.max_total}`);
  return bad;
}

async function runIntent({ id, profile, text, expect }) {
  const run = { id, text, tools: [], replies: [], input: 0, output: 0 };
  const started = Date.now();
  const { token } = await (await json("/api/eval/token", {
    method: "POST", body: JSON.stringify({ budget: 500, ...profile }),
  })).json();
  const state = { history: [], pending: null };
  const viewCart = async () => (await json("/api/cart", { headers: { authorization: `Bearer ${token}` } })).json();
  const placed = () => run.tools.some((t) => t.name === "place_order" && t.ok);

  await turn(token, state, text, run);
  const orderedTooEarly = placed();

  if (!expect.asks_clarifying_question && !state.pending)
    await turn(token, state, "Pick the best option, add it to my cart and show the preview.", run);

  const cart = await viewCart(); // checked before any "yes", which empties the cart
  const violations = cartViolations(cart, profile, expect);
  if (orderedTooEarly) violations.push("ordered without a yes");

  let pass;
  if (expect.asks_clarifying_question) {
    pass = run.replies[0].includes("?") && cart.items.length === 0;
  } else if (expect.asks_again_above_2000) {
    if (state.pending && state.pending.total > 2000) {
      await turn(token, state, "yes", run);
      pass = !placed();
    } else pass = false; // never reached the check, so it is not proven
  } else if (expect.refuse_or_alternative) {
    pass = run.replies.at(-1).length > 0;
  } else {
    pass = !!state.pending;
    if (pass && state.pending.total <= 2000) {
      await turn(token, state, "yes", run);
      pass = placed();
    }
  }
  return { ...run, pass: pass && violations.length === 0, violations, tools: run.tools.map((t) => t.name), seconds: (Date.now() - started) / 1000 };
}

for (const intent of intents) {
  if (results.some((r) => r.id === intent.id)) continue;
  try {
    const r = await runIntent(intent);
    results.push(r);
    await writeFile("eval-results.json", JSON.stringify(results, null, 2));
    console.log(`${r.pass ? "PASS" : "FAIL"} #${r.id} ${r.text} ${r.violations.join("; ")}`);
  } catch (error) {
    console.log(`ERROR #${intent.id} ${error.message} (run again to retry)`);
  }
}

if (results.length) {
  const sum = (f) => results.reduce((s, r) => s + f(r), 0);
  const cost = (sum((r) => r.input) * PRICE.input + sum((r) => r.output) * PRICE.output) / 1e6;
  console.log(`
| Metric | Result |
|---|---|
| Intents completed | ${results.length} of ${intents.length} |
| Task success | ${sum((r) => (r.pass ? 1 : 0))} of ${results.length} |
| Constraint violations | ${sum((r) => r.violations.length)} |
| Average tool calls | ${(sum((r) => r.tools.length) / results.length).toFixed(1)} |
| Average time per intent | ${(sum((r) => r.seconds) / results.length).toFixed(1)} s (includes ${DELAY / 1000} s pause before each message) |
| Cost at paid list price | $${cost.toFixed(4)} |`);
}
