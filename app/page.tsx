"use client";
import { useEffect, useState } from "react";
import { readDraft } from "../lib/draft";
import {
  Point,
  Label,
  Topic,
  brief,
  questions,
  confirm,
  canConfirm,
  applyAnswer,
  editText,
  isOpen,
  restore,
  scopeChecks,
  TITLES
} from "../lib/core";

const NAMES: Record<Label, string> = {
  Confirmed: "Confirmed",
  Answered: "Confirmed by client answer",
  Unclear: "Unclear",
  Missing: "Missing"
};

const SAMPLE =
  "Need a simple website for my bakery with a menu page and contact form. I'll send photos. No online payment. Need it ASAP.";

// Fictional sample answers for the bakery demonstration.
const SAMPLE_ANSWERS: Partial<Record<Topic, string>> = {
  pages:
    "The website should have a Home page, Menu page, About Us page and Contact page.",

  features:
    "Visitors should be able to view the menu, browse bakery photos and send an enquiry through the contact form.",

  constraint:
    "Yes, this is a firm limit. Do not include online payments, checkout or online ordering.",

  deadline:
    "Please have the website live by 20 January 2027.",

  purpose:
    "Help local customers explore our bakery menu, discover our products and contact us.",

  content:
    "I'll provide all the menu descriptions, prices, business information and contact details by 10 January 2027. I'll also send the photographs separately.",

  acceptance:
    "All pages should work properly on mobile and desktop, and the contact form should successfully deliver enquiries.",

  approval:
    "I will personally review and approve the website before it goes live.",

  hosting:
    "Please recommend a suitable hosting provider and help me connect my domain.",

  budget:
    "My approximate budget is ₹15,000.",

  other:
    "Please keep the website simple, easy to navigate and suitable for local bakery customers."
};

export default function Home() {
  const [text, setText] = useState("");
  const [source, setSource] = useState("");
  const [points, setPoints] = useState<Point[]>([]);
  const [mode, setMode] = useState("");
  const [why, setWhy] = useState("");
  const [hl, setHl] = useState<Point | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  // Restore saved draft.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("br3");
      if (!saved) return;

      const d = readDraft(saved);

      if (d) {
        setText(d.source);
        setSource(d.source);
        setPoints(d.points);
        setMode(d.mode);
      } else {
        localStorage.removeItem("br3");
        setMsg("A saved draft was damaged or outdated, so it was discarded.");
      }
    } catch {
      setMsg("Could not restore the saved draft.");
    }
  }, []);

  // Scroll to highlighted evidence.
  useEffect(() => {
    document.querySelector("mark")?.scrollIntoView({
      block: "nearest"
    });
  }, [hl]);

  // Save draft.
  useEffect(() => {
    try {
      if (source) {
        localStorage.setItem(
          "br3",
          JSON.stringify({ source, points, mode })
        );
      }
    } catch {
      // Ignore storage errors.
    }
  }, [source, points, mode]);

  // Analyse request.
  async function analyze() {
    setBusy(true);
    setMsg("");

    try {
      const r = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ text })
      });

      const d = await r.json();

      if (!r.ok) {
        throw new Error(d.error || "Analysis failed.");
      }

      setPoints(d.points);
      setMode(d.mode);
      setWhy(d.why || "");
      setSource(text.trim());
      setAnswers({});
      setHl(null);

    } catch (e) {
      setMsg(
        e instanceof Error
          ? e.message
          : "Something went wrong. Try again."
      );
    } finally {
      setBusy(false);
    }
  }

  // Update a requirement.
  const update = (
    id: string,
    change: (p: Point) => Point
  ) => {
    setPoints(ps =>
      ps.map(p => p.id === id ? change(p) : p)
    );
  };

  // Copy text.
  const copy = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      setMsg("Copied.");
    } catch {
      setMsg("Copy failed. Select the text and copy it.");
    }
  };

  // Clear project.
  const clear = () => {
    if (
      source &&
      !window.confirm("Clear this draft and all answers?")
    ) return;

    setAnswers({});
    setHl(null);
    setMsg("");
    setText("");
    setSource("");
    setPoints([]);
    setMode("");

    try {
      localStorage.removeItem("br3");
    } catch {
      // Ignore storage errors.
    }
  };

  // Completion statistics.
  const done = points.filter(p => !isOpen(p)).length;
  const qs = questions(points);

  // Only show sample answers for the original bakery demo.
  const isSampleRequest = source.trim() === SAMPLE.trim();

  // Fill a sample answer without confirming it.
  function showSampleAnswer(id: string, answer: string) {
    setAnswers(prev => ({
      ...prev,
      [id]: answer
    }));
  }

  // Apply an answer to its corresponding requirement.
  function applyClientAnswer(id: string) {
    const answer = answers[id]?.trim();

    if (!answer) return;

    update(id, p => applyAnswer(p, answer));

    setAnswers(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  return (
    <main>
      <h1>BriefReady</h1>

      <p>
        No quote, no confirmation. Turn a vague request into a clear brief.
      </p>

      {/* INPUT */}
      <textarea
        aria-label="Project request"
        rows={5}
        maxLength={4000}
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="Paste the client's request (remove private details; it is sent to an AI provider)"
      />

      <button
        onClick={analyze}
        disabled={busy || text.trim().length < 10}
      >
        {busy ? "Analysing…" : "Analyse"}
      </button>

      <button
        className="alt"
        onClick={() => setText(SAMPLE)}
      >
        Try a sample
      </button>

      <button
        className="alt"
        onClick={clear}
      >
        Clear
      </button>

      <small>
        {text.length}/4000 (minimum 10)
      </small>

      <p role="status">
        {busy
          ? "Reading the request and checking every quote…"
          : msg}
      </p>

      {points.length > 0 && (
        <>
          {/* ANALYSIS MODE */}
          {mode === "rules" && (
            <p className="warn">
              Limited review: {why} Only keyword rules ran,
              so nothing is auto-confirmed.
            </p>
          )}

          {mode === "ai" && (
            <p>
              <small>
                AI analysis. Quotes checked against your text.
              </small>
            </p>
          )}

          {/* STATISTICS */}
          <div className="stats">
            {(Object.keys(NAMES) as Label[]).map(l => (
              <div key={l} className={l}>
                <b>
                  {points.filter(p => p.label === l).length}
                </b>{" "}
                {NAMES[l]}
              </div>
            ))}
          </div>

          <progress
            value={done}
            max={points.length}
            aria-label="Points resolved"
          />

          <small>
            {done} of {points.length} resolved,{" "}
            {points.length - done} unresolved
          </small>

          <div className="cols">

            {/* ORIGINAL REQUEST */}
            <section className="stick">
              <h2>Original request</h2>

              <p className="box">
                {!hl ? (
                  source
                ) : (
                  <>
                    {source.slice(0, hl.start)}
                    <mark>
                      {source.slice(hl.start, hl.end)}
                    </mark>
                    {source.slice(hl.end)}
                  </>
                )}
              </p>

              <p>
                <small>
                  Select "Show source" on a point to highlight it.
                </small>
              </p>
            </section>

            {/* REVIEW */}
            <section>
              <h2>Review</h2>

              {(Object.keys(NAMES) as Label[]).map(l => (
                <div key={l}>
                  <h3>{NAMES[l]}</h3>

                  {points
                    .filter(p => p.label === l)
                    .map(p => (
                      <article key={p.id} className={l}>

                        <b>{TITLES[p.topic]}</b>{" "}

                        {p.edited && (
                          <small>(edited by you)</small>
                        )}

                        <p className={p.edited ? "note" : ""}>
                          {p.edited && !p.answer
                            ? "Editor note: "
                            : ""}
                          {p.answer ?? p.text}
                        </p>

                        <details>
                          <summary>Evidence and editing</summary>

                          <p>
                            <small>
                              {p.quote
                                ? `Request: “${p.quote}”. `
                                : ""}
                              {p.answer
                                ? `Client answer: “${p.answer}”. `
                                : p.reason}
                            </small>
                          </p>

                          <input
                            aria-label={`${p.topic} wording`}
                            value={p.text}
                            onChange={e =>
                              update(
                                p.id,
                                x => editText(x, e.target.value)
                              )
                            }
                          />

                          {p.edited && (
                            <button
                              className="alt"
                              onClick={() =>
                                update(p.id, restore)
                              }
                            >
                              Restore original evidence
                            </button>
                          )}

                          {p.label === "Unclear" && (
                            <button
                              disabled={!canConfirm(p)}
                              title="Needs an exact, unedited quote with no vagueness or conflict"
                              onClick={() =>
                                update(p.id, confirm)
                              }
                            >
                              Confirm from quote
                            </button>
                          )}

                          {!isOpen(p) && (
                            <button
                              className="alt"
                              onClick={() =>
                                update(p.id, x => ({
                                  ...x,
                                  answer: undefined,
                                  label: x.quote
                                    ? "Unclear"
                                    : "Missing"
                                }))
                              }
                            >
                              Reopen
                            </button>
                          )}

                          <button
                            className="alt"
                            onClick={() => {
                              setPoints(ps =>
                                ps.filter(x => x.id !== p.id)
                              );

                              if (hl?.id === p.id) {
                                setHl(null);
                              }
                            }}
                          >
                            Delete
                          </button>
                        </details>

                        {p.quote && (
                          <button
                            className="alt"
                            onClick={() => setHl(p)}
                          >
                            Show source
                          </button>
                        )}

                        {qs.some(q => q.id === p.id) && (
                          <small>
                            {" "}Answer under "Top questions" below.
                          </small>
                        )}

                        {/* ANSWER FOR NON-TOP REQUIREMENTS */}
                        {isOpen(p) &&
                          !qs.some(q => q.id === p.id) && (
                            <div>
                              <input
                                aria-label={`Client answer for ${p.topic}`}
                                placeholder="Client's answer"
                                value={answers[p.id] || ""}
                                onChange={e =>
                                  setAnswers(prev => ({
                                    ...prev,
                                    [p.id]: e.target.value
                                  }))
                                }
                              />

                              <button
                                disabled={!answers[p.id]?.trim()}
                                onClick={() =>
                                  applyClientAnswer(p.id)
                                }
                              >
                                Apply answer
                              </button>
                            </div>
                          )}
                      </article>
                    ))}
                </div>
              ))}
            </section>
          </div>

          {/* TOP QUESTIONS */}
          <h2>Top questions for the client</h2>

          {isSampleRequest && (
            <p className="note">
              <small>
                Demo mode: Sample answers are fictional examples,
                not actual client responses. Click Apply to
                demonstrate how client answers update the brief.
              </small>
            </p>
          )}

          <ol>
            {qs.map(q => {
              const point = points.find(p => p.id === q.id);

              // Each question receives a sample answer based on
              // its actual requirement topic.
              const sampleAnswer = point
                ? SAMPLE_ANSWERS[point.topic]
                : undefined;

              return (
                <li key={q.id}>

                  <b className={q.priority}>
                    {q.priority}
                  </b>{" "}

                  {q.q}{" "}

                  <small>({q.why})</small>

                  {/* ANSWER INPUT */}
                  <div className="ans">
                    <input
                      aria-label={`Answer: ${q.q}`}
                      placeholder="Client's answer"
                      value={answers[q.id] || ""}
                      onChange={e =>
                        setAnswers(prev => ({
                          ...prev,
                          [q.id]: e.target.value
                        }))
                      }
                    />

                    <button
                      disabled={!answers[q.id]?.trim()}
                      onClick={() =>
                        applyClientAnswer(q.id)
                      }
                    >
                      Apply
                    </button>
                  </div>

                  {/* SAMPLE ANSWER BUTTON */}
                  {isSampleRequest && sampleAnswer && (
                    <button
                      className="alt"
                      type="button"
                      onClick={() =>
                        showSampleAnswer(q.id, sampleAnswer)
                      }
                    >
                      Show sample answer
                    </button>
                  )}

                </li>
              );
            })}
          </ol>

          {qs.length === 0 && (
            <p>No open questions.</p>
          )}

          <button
            onClick={() =>
              copy(
                qs.map((q, i) => `${i + 1}. ${q.q}`).join("\n")
              )
            }
          >
            Copy questions
          </button>

          {/* SCOPE CHECKS */}
          {scopeChecks(points).length > 0 && (
            <>
              <h2>Scope to double-check</h2>

              <ul>
                {scopeChecks(points).map(q => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </>
          )}

          {/* FINAL BRIEF */}
          <h2>Brief and checklist</h2>

          <pre className="box">
            {brief(points)}
          </pre>

          <button onClick={() => copy(brief(points))}>
            Copy brief
          </button>

        </>
      )}
    </main>
  );
}
