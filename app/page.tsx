"use client";
import { useRef, useState } from "react";

export default function Home() {
  const [token, setToken] = useState("");
  const [profile, setProfile] = useState({ diet: "veg", allergens: "", city: "Bengaluru", budget: 500 });
  const [account, setAccount] = useState({ email: "", password: "", address: "" });
  const [signup, setSignup] = useState(true);
  const [log, setLog] = useState<{ who: string; text: string }[]>([]);
  const [cart, setCart] = useState<{ items: any[]; total: number }>({ items: [], total: 0 });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const memory = useRef<{ history: any[]; pending: any }>({ history: [], pending: null });
  const add = (who: string, text: string) => setLog((l) => [...l, { who, text }]);

  async function start() {
    const body = signup
      ? { ...account, ...profile, allergens: profile.allergens.split(",").map((a) => a.trim()).filter(Boolean) }
      : account;
    const res = await fetch(`/api/auth/${signup ? "signup" : "login"}`, { method: "POST", body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (data.token) setToken(data.token);
    else alert(data.error ?? "Something went wrong");
  }

  async function send() {
    const message = input.trim();
    if (!message || busy) return;
    setInput(""); setBusy(true); add("You", message);
    const headers = { authorization: `Bearer ${token}` };
    try {
      const res = await fetch("/api/chat", { method: "POST", headers, body: JSON.stringify({ message, ...memory.current }) });
      if (!res.ok || !res.body) throw new Error();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const e = JSON.parse(line);
          if (e.type === "tool") add("Tool", `${e.ok ? "✓" : "✗"} ${e.name} ${JSON.stringify(e.args)}`);
          if (e.type === "text") add("Genie", e.text);
          if (e.type === "done") memory.current = { history: e.history, pending: e.pending };
        }
      }
      setCart(await (await fetch("/api/cart", { headers })).json());
    } catch {
      add("Genie", "Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  if (!token)
    return (
      <main className="auth">
        <style>{css}</style>
        <div className="card">
          <h1>🍲 Twiggy Genie</h1>
          <p className="sub">Tell me what you are craving. I keep it safe for you.</p>
          <input type="email" placeholder="Email" value={account.email}
            onChange={(e) => setAccount({ ...account, email: e.target.value })} />
          <input type="password" placeholder="Password (8+ characters)" value={account.password}
            onChange={(e) => setAccount({ ...account, password: e.target.value })} />
          {signup && (
            <>
              <input placeholder="Delivery address" value={account.address}
                onChange={(e) => setAccount({ ...account, address: e.target.value })} />
              <div className="row">
                <select aria-label="Diet" value={profile.diet} onChange={(e) => setProfile({ ...profile, diet: e.target.value })}>
                  {["veg", "jain", "eggetarian", "nonveg"].map((d) => <option key={d}>{d}</option>)}
                </select>
                <select aria-label="City" value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })}>
                  {["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"].map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <input placeholder="Allergens, e.g. peanut, dairy" value={profile.allergens}
                onChange={(e) => setProfile({ ...profile, allergens: e.target.value })} />
              <input type="number" aria-label="Budget in rupees" value={profile.budget}
                onChange={(e) => setProfile({ ...profile, budget: Number(e.target.value) })} />
            </>
          )}
          <button onClick={start}>{signup ? "Sign up" : "Log in"}</button>
          <button className="link" onClick={() => setSignup(!signup)}>
            {signup ? "I already have an account" : "Create a new account"}
          </button>
        </div>
      </main>
    );

  return (
    <main className="app">
      <style>{css}</style>
      <section className="card chat">
        <h2>🍲 Twiggy Genie</h2>
        <div className="messages">
          {!log.length && (
            <div className="chips">
              {["Something spicy under 300", "A light dinner", "A dessert under 150"].map((t) => (
                <button key={t} className="chip" onClick={() => setInput(t)}>{t}</button>
              ))}
            </div>
          )}
          {log.map((m, i) => (
            <p key={i} className={m.who === "You" ? "me" : m.who === "Tool" ? "tool" : "genie"}>
              {m.text.replaceAll("**", "")}
            </p>
          ))}
          {busy && <p className="genie">Cooking up an answer…</p>}
        </div>
        <div className="row">
          <input value={input} placeholder="What are you craving?"
            onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
          <button onClick={send} disabled={busy}>Send</button>
        </div>
      </section>
      <aside className="card cart">
        <h3>🛒 Your cart</h3>
        {!cart.items.length && <p className="sub">Nothing here yet.</p>}
        {cart.items.map((i) => (
          <p key={i.id} className="item"><span>{i.quantity} × {i.name}</span><span>₹{i.price * i.quantity}</span></p>
        ))}
        <p className="item total"><span>Total</span><span>₹{cart.total}</span></p>
      </aside>
    </main>
  );
}

const css = `
:root { --bg:#fff6ee; --card:#fff; --text:#2b1d16; --soft:#806d62; --line:#eee0d5; --accent:#e8590c; --bubble:#fbeee3; color-scheme:light; }
@media (prefers-color-scheme: dark) { :root { --bg:#17110e; --card:#221a16; --text:#f6ece5; --soft:#b5a298; --line:#3a2d26; --bubble:#2f241e; color-scheme:dark; } }
* { box-sizing:border-box; }
body { margin:0; background:var(--bg); color:var(--text); font-family:system-ui, sans-serif; }
.card { background:var(--card); border:1px solid var(--line); border-radius:20px; padding:20px; box-shadow:0 10px 30px rgba(120,60,20,.08); }
.auth { min-height:100vh; display:grid; place-items:center; padding:16px; }
.auth .card { width:100%; max-width:420px; display:grid; gap:10px; }
h1, h2, h3 { margin:0 0 4px; }
.sub { color:var(--soft); margin:0; }
input, select { width:100%; padding:12px 14px; border:1px solid var(--line); border-radius:12px; background:var(--bg); color:var(--text); font:inherit; }
button { padding:12px 18px; border:0; border-radius:12px; background:var(--accent); color:#fff; font:inherit; font-weight:600; cursor:pointer; }
button:disabled { opacity:.5; }
button.link, button.chip { background:transparent; color:var(--accent); }
button.chip { border:1px solid var(--line); border-radius:999px; }
.row { display:flex; gap:8px; }
.app { max-width:960px; margin:0 auto; padding:16px; display:flex; flex-wrap:wrap; gap:16px; align-items:flex-start; }
.chat { flex:2 1 340px; display:flex; flex-direction:column; gap:12px; height:calc(100vh - 32px); }
.messages { flex:1; overflow-y:auto; display:flex; flex-direction:column; gap:10px; }
.messages p { margin:0; padding:10px 14px; border-radius:16px; max-width:85%; white-space:pre-wrap; overflow-wrap:anywhere; }
.messages p.me { align-self:flex-end; background:var(--accent); color:#fff; border-bottom-right-radius:4px; }
.messages p.genie { align-self:flex-start; background:var(--bubble); border-bottom-left-radius:4px; }
.messages p.tool { align-self:flex-start; padding:4px 10px; border:1px dashed var(--line); color:var(--soft); font-size:12px; }
.chips { display:flex; flex-wrap:wrap; gap:8px; margin:auto; justify-content:center; }
.cart { flex:1 1 220px; }
.item { display:flex; justify-content:space-between; gap:12px; margin:10px 0; }
.total { border-top:1px solid var(--line); padding-top:12px; font-weight:700; }
`;
