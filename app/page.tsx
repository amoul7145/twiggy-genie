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
  const box = { padding: 8, margin: 4, font: "inherit" };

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
      <main style={{ fontFamily: "system-ui", maxWidth: 420, margin: "40px auto", display: "grid" }}>
        <h1>Twiggy Genie</h1>
        <input style={box} type="email" placeholder="Email" value={account.email}
          onChange={(e) => setAccount({ ...account, email: e.target.value })} />
        <input style={box} type="password" placeholder="Password (8+ characters)" value={account.password}
          onChange={(e) => setAccount({ ...account, password: e.target.value })} />
        {signup && (
          <div style={{ display: "grid" }}>
            <input style={box} placeholder="Delivery address" value={account.address}
              onChange={(e) => setAccount({ ...account, address: e.target.value })} />
        <select style={box} value={profile.diet} onChange={(e) => setProfile({ ...profile, diet: e.target.value })}>
          {["veg", "jain", "eggetarian", "nonveg"].map((d) => <option key={d}>{d}</option>)}
        </select>
        <select style={box} value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })}>
          {["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input style={box} placeholder="Allergens, e.g. peanut, dairy" value={profile.allergens}
          onChange={(e) => setProfile({ ...profile, allergens: e.target.value })} />
        <input style={box} type="number" aria-label="Budget in rupees" value={profile.budget}
          onChange={(e) => setProfile({ ...profile, budget: Number(e.target.value) })} />
          </div>
        )}
        <button style={box} onClick={start}>{signup ? "Sign up" : "Log in"}</button>
        <button style={box} onClick={() => setSignup(!signup)}>
          {signup ? "I already have an account" : "Create a new account"}
        </button>
      </main>
    );

  return (
    <main style={{ fontFamily: "system-ui", display: "flex", flexWrap: "wrap", gap: 24, maxWidth: 900, margin: "20px auto", padding: 12 }}>
      <section style={{ flex: "2 1 320px" }}>
        {log.map((m, i) => (
          <p key={i} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", opacity: m.who === "Tool" ? 0.6 : 1 }}>
            <b>{m.who}:</b> {m.text.replaceAll("**", "")}
          </p>
        ))}
        {busy && <p>Thinking…</p>}
        <input style={{ ...box, width: "70%" }} value={input} placeholder="Something spicy under 300"
          onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
        <button style={box} onClick={send} disabled={busy}>Send</button>
      </section>
      <aside style={{ flex: "1 1 200px" }}>
        <h3>Cart</h3>
        {cart.items.map((i) => <p key={i.id}>{i.quantity} × {i.name}: ₹{i.price * i.quantity}</p>)}
        <b>Total: ₹{cart.total}</b>
      </aside>
    </main>
  );
}
