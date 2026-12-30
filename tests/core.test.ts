import { test, expect } from "vitest";
import { readDraft } from "../lib/draft";
import { verify, addMissing, questions, reopen, TOPICS, rulesOnly, locate, restore, clauses, scopeChecks, confirm, applyAnswer, editText, brief, Raw } from "../lib/core";
const run = (quote: string, req: string, topic: Raw["topic"] = "features") => verify([{ topic, quote, label: "Confirmed", reason: "" }], req)[0];
const req = "Need a simple site with a contact form. No online payment.";
test("exact quote is confirmed", () => expect(run("contact form", req).label).toBe("Confirmed"));
test("invented and partial quotes are rejected", () => { for (const q of ["photo gallery", "act form"]) expect(run(q, req).label).toBe("Unclear"); });
test("vague and tentative wording is unclear", () => { for (const q of ["simple site", "maybe a blog"]) expect(run(q, q).label).toBe("Unclear"); });
test("negation stays in the evidence", () => expect(run("No online payment", req).text).toBe("No online payment"));
test("punctuation and spacing differences still locate", () => expect(locate("I'll send photos", "Ok.  I’ll  send photos.")).not.toBeNull());
test("conflicting deadlines are unclear", () => expect(verify(["5th", "9th"].map(q => ({ topic: "deadline", quote: q, label: "Confirmed", reason: "" }) as Raw), "Launch 5th. Or 9th.").every(p => p.label === "Unclear")).toBe(true));
test("a broad statement closes no decision", () => { const r = "I need a website for my business"; expect(addMissing([run(r, r, "pages")]).filter(p => p.label === "Missing")).toHaveLength(10); });
test("unsupported or edited points cannot be confirmed", () => { expect(confirm(run("gallery", req)).label).toBe("Unclear"); expect(confirm(editText(run("contact form", req), "payment page")).label).toBe("Unclear"); });
test("answers are separate evidence", () => { const p = applyAnswer(run("simple site", req), "Plain white layout"); expect([p.label, p.quote, p.answer]).toEqual(["Answered", "simple site", "Plain white layout"]); });
test("blank answer is ignored", () => expect(applyAnswer(run("simple site", req), "  ").label).toBe("Unclear"));
test("rules never confirm or list deliverables", () => { const p = rulesOnly(req); expect(p.some(x => x.label === "Confirmed")).toBe(false); expect(brief(p)).not.toContain("[ ]"); });
test("exclusion is a constraint and closes no feature decision", () => { const p = addMissing([run("No online payment", req)]); expect(p[0].topic).toBe("constraint"); expect(p.some(x => x.id === "m-features")).toBe(true); });
test("a quote cannot drop its negation", () => expect(run("online payment", req).quote).toBe("No online payment"));
test("unrelated negation is not attached", () => expect(run("menu page", "No rush, I want a menu page", "pages").quote).toBe("menu page"));
test("rules catch ASAP as unclear", () => expect(rulesOnly("I need it ASAP.").find(p => p.topic === "deadline")?.label).toBe("Unclear"));
test("vague word stays in its own clause", () => { expect(clauses("Need a simple website with a menu page and contact form.")).toEqual(["Need a simple website", "a menu page", "contact form"]); });
test("restore allows confirming again", () => { const p = restore(editText(run("contact form", req), "x")); expect(confirm(p).label).toBe("Confirmed"); });
test.each([
  "The website must have a payment page. No online payments.",
  "Deliver in two weeks. Launch next month.",
  "Client will provide images. Developer must create all images.",
])("conflict: %s", text => expect(rulesOnly(text).filter(p => p.conflict).length).toBeGreaterThanOrEqual(2));
test("stated scope gets follow-ups, not Missing", () => expect(scopeChecks(rulesOnly("A menu page and a contact form."))).toHaveLength(2));
test("a vague mention of another topic leaves pages Missing", () => expect(addMissing([run("simple website", "I need a simple website.", "pages")]).some(p => p.id === "m-pages")).toBe(true));
test.each(["No rush, need a contact form.", "I don't want delays, need a contact form.", "No, need a contact form."])("unrelated negation: %s", t => {
  expect(run("contact form", t).topic).toBe("features"); expect(rulesOnly(t).some(p => p.topic === "features" && p.quote)).toBe(true); });
test("list negation still governs", () => expect(run("chat", "No login, payment or chat.").topic).toBe("constraint"));
test("missing comma still locates, sentence break does not", () => { expect(locate("For now keep it small", "For now, keep it small.")).not.toBeNull(); expect(locate("no payment", "Say no. Payment later.")).toBeNull(); });
test.each(["No login required. Users must create accounts.", "Client supplies all content. Developer writes all content.", "No online payments. Customers must pay online."])("more conflicts: %s", t => expect(rulesOnly(t).some(p => p.conflict)).toBe(true));
test.each(["No online payment. Add a contact form.", "Client provides photos. Developer writes the text."])("compatible: %s", t => expect(rulesOnly(t).some(p => p.conflict)).toBe(false));
test("damaged or forged drafts are rejected", () => {
  const good = { source: req, mode: "ai", points: [run("contact form", req)] };
  expect(readDraft(JSON.stringify(good))).not.toBeNull();
  for (const bad of ["{", "{}", JSON.stringify({ ...good, source: "changed text" })]) expect(readDraft(bad)).toBeNull(); });
test("a vague menu page stays open and is asked about, without a duplicate Missing", () => {
  const p = addMissing([run("simple menu page", "I need a simple menu page.", "pages")]);
  expect(p.filter(x => x.topic === "pages").map(x => x.label)).toEqual(["Unclear"]);
  expect(questions(p).some(q => q.id === "p0")).toBe(true);
  expect(brief(p)).not.toContain("[ ]"); });
test("out-of-bounds evidence positions are rejected", () => { const x = run("contact form", req);
  for (const bad of [{ ...x, end: 999 }, { ...x, quote: "", label: "Missing", start: 3 }]) expect(readDraft(JSON.stringify({ source: req, mode: "ai", points: [bad] }))).toBeNull(); });
test("live bakery output: items split and Purpose listed once", () => {
  const r = "Need a simple website for my bakery with a menu page and contact form.";
  const p = addMissing(verify([{ topic: "pages", quote: "menu page and contact form", label: "Confirmed", reason: "" },
    { topic: "purpose", quote: "simple website for my bakery", label: "Unclear", reason: "" }], r));
  expect(p.filter(x => x.label === "Confirmed").map(x => [x.topic, x.quote])).toEqual([["pages", "menu page"], ["features", "contact form"]]);
  expect(p.filter(x => x.topic === "purpose")).toHaveLength(1);
  expect(p.some(x => x.id === "m-features")).toBe(false); });
test("deadline ranks ahead of details", () => expect(TOPICS.indexOf("deadline")).toBeLessThan(TOPICS.indexOf("purpose")));
test("photos do not settle written text", () => expect(addMissing([run("I'll send photos", "I'll send photos.", "content")]).some(p => p.id === "m-copy")).toBe(true));
test("same date written differently is not a conflict", () => expect(rulesOnly("Launch by 5 January. The deadline is 5th January.").some(p => p.conflict)).toBe(false));
test("sample answers are marked and history is kept", () => { const p = applyAnswer(run("simple site", req), "Demo", true);
  expect(brief([p])).toContain("SAMPLE ANSWER"); expect(reopen(p).history).toEqual(["Demo [sample]"]);
  expect(readDraft(JSON.stringify({ source: req, mode: "ai", points: [p] }))?.points[0].demo).toBe(true); });
