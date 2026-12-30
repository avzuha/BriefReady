"use client";
import { useEffect, useState } from "react";
import { readDraft } from "../lib/draft";
import { Point, Label, brief, questions, confirm, canConfirm, applyAnswer, editText, isOpen, restore, reopen, scopeChecks, TITLES } from "../lib/core";
const NAMES: Record<Label, string> = { Confirmed: "Confirmed", Answered: "Confirmed by client answer", Unclear: "Unclear", Missing: "Missing" };
const SAMPLE = "Need a simple website for my bakery with a menu page and contact form. I'll send photos. No online payment. Need it ASAP.";

// Fictional answers, offered only for the built-in sample request.
const EXAMPLES: Partial<Record<Point["topic"], string>> = {
  features: "Visitors can view the menu and send an enquiry.", deadline: "Live by 20 January 2027.",
  purpose: "Help local customers explore our menu and contact us.", content: "I'll send the photos by 8 January.",
  copy: "I'll provide the menu text, prices and contact details by 8 January.", acceptance: "Pages work on phones and the contact form delivers messages.",
  approval: "The bakery owner approves the final site.", hosting: "The developer sets up hosting; the bakery pays for the domain.", budget: "A fixed budget of ₹15,000.",
};

export default function Home() {
  const [text, setText] = useState(""), [source, setSource] = useState("");
  const [points, setPoints] = useState<Point[]>([]), [mode, setMode] = useState(""), [why, setWhy] = useState("");
  const [hl, setHl] = useState<Point | null>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState<Record<string,string>>({});
  useEffect(() => { try { const saved = localStorage.getItem("br3"); if (!saved) return; const d = readDraft(saved);
    if (d) { setText(d.source); setSource(d.source); setPoints(d.points); setMode(d.mode); } else { localStorage.removeItem("br3"); setMsg("A saved draft was damaged or outdated, so it was discarded."); } } catch {} }, []);
  useEffect(() => { document.querySelector("mark")?.scrollIntoView({ block: "nearest" }); }, [hl]);
  useEffect(() => { try { if (source) localStorage.setItem("br3", JSON.stringify({ source, points, mode })); } catch {} }, [source, points, mode]);

  async function analyze() {
    if (points.some(p => p.answer || p.edited || p.history) && !window.confirm("Analysing again replaces your reviewed draft. Continue?")) return;
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/analyze", { method: "POST", body: JSON.stringify({ text }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setPoints(d.points); setMode(d.mode); setWhy(d.why || ""); setSource(text.trim()); setAnswers({}); setHl(null);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Something went wrong. Try again."); }
    finally { setBusy(false); }
  }
  const update = (id: string, change: (p: Point) => Point) => setPoints(ps => ps.map(p => p.id === id ? change(p) : p));
  const copy = async (s: string) => { try { await navigator.clipboard.writeText(s); setMsg("Copied."); } catch { setMsg("Copy failed. Select the text and copy it."); } };
  const clear = () => { if (source && !window.confirm("Clear this draft and all answers?")) return; setAnswers({}); setHl(null); setMsg(""); setText(""); setSource(""); setPoints([]); setMode(""); try { localStorage.removeItem("br3"); } catch {} };
  const sample = source === SAMPLE;
  const submit = (id: string) => update(id, x => applyAnswer(x, answers[id] || "", sample && answers[id]?.trim() === EXAMPLES[x.topic]));
  const done = points.filter(p => !isOpen(p)).length;
  const qs = questions(points);

  return <main>
    <h1>BriefReady</h1><p>No quote, no confirmation. Turn a vague request into a clear brief.</p>
    <textarea aria-label="Project request" rows={5} maxLength={4000} value={text} onChange={e => setText(e.target.value)} placeholder="Paste the client's request (remove private details; it is sent to an AI provider)" />
    <button onClick={analyze} disabled={busy || text.trim().length < 10}>{busy ? "Analysing…" : "Analyse"}</button>
    <button className="alt" onClick={() => setText(SAMPLE)}>Try a sample</button>
    <button className="alt" onClick={clear}>Clear</button>
    <small> {text.length}/4000 (minimum 10)</small>
    <p><small>Remove passwords, personal contact details and confidential information first. An external AI provider processes your request.</small></p>
    <p role="status">{busy ? "Reading the request and checking every quote…" : msg}</p>
    {points.length > 0 && <>
      {mode === "rules" && <p className="warn">Limited review: {why} Only keyword rules ran, so nothing is auto-confirmed.</p>}
      {mode === "ai" && <p><small>AI analysis. Quotes checked against your text.</small></p>}
      <div className="stats">{(Object.keys(NAMES) as Label[]).map(l => <div key={l} className={l}><b>{points.filter(p => p.label === l).length}</b> {NAMES[l]}</div>)}</div>
      <progress value={done} max={points.length} aria-label="Points resolved" /> <small>{done} of {points.length} resolved, {points.length - done} unresolved</small>
      <div className="cols">
        <section className="stick"><h2>Original request</h2>
          <p className="box">{!hl ? source : <>{source.slice(0, hl.start)}<mark>{source.slice(hl.start, hl.end)}</mark>{source.slice(hl.end)}</>}</p>
          <p><small>Select “Show source” on a point to highlight it.</small></p></section>
        <section><h2>Review</h2>
          {(Object.keys(NAMES) as Label[]).map(l => <div key={l}>
            <h3>{NAMES[l]}</h3>
            {points.filter(p => p.label === l).map(p => <article key={p.id} className={l}>
              <b>{TITLES[p.topic]}</b> {p.demo && <b className="Medium">Sample answer, not a real client response</b>} {p.edited && <small>(edited by you)</small>}
              <p className={p.edited ? "note" : ""}>{p.edited && !p.answer ? "Editor note: " : ""}{p.answer ?? p.text}</p>
              <details><summary>Evidence and editing</summary>
                <p><small>{p.quote ? `Request: “${p.quote}”. ` : ""}{p.answer ? `Client answer: “${p.answer}”. ` : p.reason}</small></p>
                {p.history && <p><small>Previous answers: {p.history.join("; ")}</small></p>}
                <input aria-label={`${p.topic} wording`} value={p.text} onChange={e => update(p.id, x => editText(x, e.target.value))} />
                {p.edited && <button className="alt" onClick={() => update(p.id, restore)}>Restore original evidence</button>}
                {p.label === "Unclear" && <button disabled={!canConfirm(p)} title="Needs an exact, unedited quote with no vagueness or conflict" onClick={() => update(p.id, confirm)}>Confirm from quote</button>}
                {!isOpen(p) && <button className="alt" onClick={() => update(p.id, reopen)}>Reopen</button>}
                <button className="alt" onClick={() => { setPoints(ps => ps.filter(x => x.id !== p.id)); if (hl?.id === p.id) setHl(null); }}>Delete</button>
              </details>
              {p.quote && <button className="alt" onClick={() => setHl(p)}>Show source</button>}
              {qs.some(q => q.id === p.id) && <small> Answer under “Top questions” below.</small>}
              {isOpen(p) && !qs.some(q => q.id === p.id) && <div><input aria-label={`Client answer for ${p.topic}`} placeholder="Client's answer" value={answers[p.id] || ""} onChange={e => setAnswers({ ...answers, [p.id]: e.target.value })} />
                <button onClick={() => submit(p.id)}>Apply answer</button></div>}
            </article>)}
          </div>)}
        </section>
      </div>
      <h2>Top questions for the client</h2>
      <ol>{qs.map(q => <li key={q.id}><b className={q.priority}>{q.priority}</b> {q.q} <small>({q.why})</small>
        <div className="ans"><input aria-label={`Answer: ${q.q}`} placeholder="Client's answer" value={answers[q.id] || ""} onChange={e => setAnswers({ ...answers, [q.id]: e.target.value })} />
          <button disabled={!answers[q.id]?.trim()} onClick={() => submit(q.id)}>Apply</button></div>
          {sample && (() => { const topic = points.find(p => p.id === q.id)?.topic; const ex = topic && EXAMPLES[topic];
            return ex ? <button className="alt" onClick={() => setAnswers({ ...answers, [q.id]: ex })}>Show sample answer</button> : null; })()}</li>)}</ol>
      {qs.length === 0 && <p>No open questions.</p>}
      <button onClick={() => copy(qs.map((q, i) => `${i + 1}. ${q.q}`).join("\n"))}>Copy questions</button>
      {scopeChecks(points).length > 0 && <><h2>Extra scope checks (not in the top five)</h2><ul>{scopeChecks(points).map(q => <li key={q}>{q}</li>)}</ul></>}
      <h2>Brief and checklist</h2>
      <pre className="box">{brief(points)}</pre>
      <button onClick={() => copy(brief(points))}>Copy brief</button>
    </>}
  </main>;
}
