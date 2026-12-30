export type Label = "Confirmed" | "Answered" | "Unclear" | "Missing";
// Order = question priority. [key, question, why, wording that actually settles it]
export const DECISIONS = [
  ["pages","Which pages or screens do you need?","Sets the size of the work",/\b(pages?|screens?)\b/i],
  ["features","What must visitors be able to do?","Sets what gets built",/\b(form|login|payments?|booking|cart|search|chat|menu|gallery|order|accounts?|sign[ -]?up|pay|checkout)\b/i],
  ["constraint","Is this a firm limit?","It changes what must not be built",/(?!)/],
  ["deadline","What is the latest date you need it live?","Decides what fits",/\b((\d+|one|two|three|four|five|six)\s*(days?|weeks?|months?)|\d{1,2}(st|nd|rd|th)|jan|feb|march|april|may \d|june|july|aug|sept?|oct|nov|dec|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i],
  ["purpose","What is the main goal, and who is it for?","Guides design choices",/\b(so that|goal|customers|audience|to (sell|show|book|get))\b/i],
  ["content","Who will provide the photos and images, and by when?","Late images delay delivery",/\b(send|provide|suppl\w+|share|take|create)s?\b.*\b(photos?|images?|logo|content)\b/i],
  ["copy","Who will write the text, such as descriptions, prices and contact details, and by when?","Pages cannot be finished without it",/\b(send|provide|suppl\w+|share|write)s?\b.*\b(text|copy|prices?|descriptions?|content)\b/i],
  ["acceptance","What must work before you accept it as done?","Prevents handover disputes",/\b(done|accept|complete when|sign.?off)\b/i],
  ["approval","Who reviews and approves the work?","Avoids blocked handovers",/\b(approve|review|sign.?off)/i],
  ["hosting","Who handles hosting and the domain?","Needed to go live",/\b(hosting|domain)\b/i],
  ["budget","What budget range should we plan for?","Limits the options",/(₹|\$|\brs\.?\s?\d|\bbudget\b)/i],
  ["other","Can you clarify this requirement?","Avoids late surprises",/./],
] as const;
export type Topic = (typeof DECISIONS)[number][0];
export const TOPICS = DECISIONS.map(d => d[0]) as [Topic, ...Topic[]];
export type Point = { id: string; topic: Topic; text: string; quote: string; start: number; end: number; label: Label; reason: string; answer?: string; edited?: boolean; conflict?: boolean; demo?: boolean; history?: string[] };
export type Raw = { topic: Topic; quote: string; label: "Confirmed" | "Unclear"; reason: string };

export const VAGUE = /\b(modern|simple|asap|quickly|fast|soon|nice|clean|professional|attractive|stylish|sleek|cool|great|good|better|basic|some|several|a few|etc|maybe|might|may be|probably|possibly|perhaps|if possible|or so|around|something like|whatever|later|user.friendly|urgent|urgently|tomorrow|next (week|month)|not sure|not yet)\b/i;

export const NEG = /\b(no|not(?! sure| yet)|without|don['’]?t(?! know)|do not(?! know)|never|exclud\w*|won['’]?t)\b/i;
const BOUNDARY = /[.!?;\n]|\bbut\b|,\s*(?=(?:i|we|just|only|please)\b)/i;
/** A negation governs a word only through a direct phrase ("don't need a …") or a list ("no login, payment or …"). */
const DIRECT = /^(\s+(want|need|require|include|add|have|use|to|be|a|an|any|the|online)(?![a-z]))*\s*$/i;
const LIST = /^(\s*(,|or|and|a|an|any|the|online|user|payments?|login|booking|chat|cart|search|gallery|forms?|blog)(?![a-z]))*\s*$/i;
function governing(before: string): number {
  const all = [...before.matchAll(new RegExp(NEG.source, "gi"))];
  const n = all[all.length - 1];
  if (!n) return -1;
  const gap = before.slice(n.index + n[0].length);
  return DIRECT.test(gap) || LIST.test(gap) ? n.index : -1;
}
function withNegation(request: string, [start, end]: [number, number]): [number, number] {
  const clause = request.slice(0, start).split(BOUNDARY).filter(x => x !== undefined).pop() ?? "";
  const n = governing(clause);
  return n < 0 ? [start, end] : [start - clause.length + n, end];
}
const THINGS = [/\b(pay|pays|payments?|checkout)\b/i, /\b(log ?in|sign[ -]?(in|up)|accounts?)\b/i, /\bbookings?\b/i, /\bchat\b/i, /\bcart\b/i, /\bsearch\b/i, /\bgallery\b/i, /\bforms?\b/i, /\bblog\b/i];
const CLIENT_MAKES = /\b(i|we|client)(['’]ll| will)?\s+(send|provide|suppl(y|ie)|share)s?\b.*\b(images?|photos?|text|content)\b/i;
const BUILDER_MAKES = /\b(you|developer|designer|builder)\b.*\b(create|make|design|write|take)s?\b.*\b(images?|photos?|text|content)\b/i;
const KINDS = [/\b(images?|photos?|content)\b/i, /\b(text|content)\b/i];
const sameMaterial = (a: string, b: string) => KINDS.some(k => k.test(a) && k.test(b));
function flag(a: Point, b: Point) {
  for (const [p, other] of [[a, b], [b, a]]) Object.assign(p, { label: "Unclear", conflict: true, reason: `Conflicts with “${other.quote}”. Ask the client which applies.` });
}
const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";
const NUMBERS = ["one","two","three","four","five","six"];
/** Reads a deadline as a calendar date or a time window; null when it cannot be read reliably. */
export function readDeadline(s: string): { day?: number; month?: string; window?: number } | null {
  const t = s.toLowerCase();
  const span = t.match(/\b(\d+|one|two|three|four|five|six)\s*(day|week|month)s?\b/);
  if (span) return { window: (NUMBERS.indexOf(span[1]) + 1 || Number(span[1])) * (span[2] === "day" ? 1 : span[2] === "week" ? 7 : 30) };
  const next = t.match(/\bnext (week|month)\b/);
  if (next) return { window: next[1] === "week" ? 7 : 30 };
  const a = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS})`));
  const b = t.match(new RegExp(`\\b(${MONTHS})[a-z]*\\s+(\\d{1,2})\\b`));
  if (a) return { day: Number(a[1]), month: a[2] };
  if (b) return { day: Number(b[2]), month: b[1] };
  const d = t.match(/\b(\d{1,2})(st|nd|rd|th)\b/);
  return d ? { day: Number(d[1]) } : null;
}
function compareDeadlines(a: string, b: string): "same" | "differ" | "unsure" {
  const x = readDeadline(a), y = readDeadline(b);
  if (x?.window && y?.window) return x.window === y.window ? "same" : "differ";
  if (x?.day && y?.day) return x.day === y.day && (!x.month || !y.month || x.month === y.month) ? "same" : "differ";
  return "unsure";
}
function findConflicts(points: Point[]) {
  const real = points.filter(p => p.quote);
  for (const a of real) for (const b of real) {
    if (a === b) continue;
    const excluded = a.topic === "constraint" && b.topic !== "constraint" && THINGS.some(w => w.test(a.quote) && w.test(b.quote));
    const both = a.topic === "deadline" && b.topic === "deadline" && !a.quote.includes(b.quote) && !b.quote.includes(a.quote);
    const compared = both ? compareDeadlines(a.quote, b.quote) : "same";
    if (compared === "unsure" && !a.conflict) Object.assign(a, { label: "Unclear", reason: "Check that the deadlines in this request agree." });
    const dates = compared === "differ";
    if (excluded || dates || (CLIENT_MAKES.test(a.quote) && BUILDER_MAKES.test(b.quote) && sameMaterial(a.quote, b.quote))) flag(a, b);
  }
}
/** Finds the quote in the request, tolerating case, spacing, quote-mark and dash differences. */
export function locate(quote: string, request: string): [number, number] | null {
  const words = quote.match(/\d+(?:\.\d+)*|[\p{L}\p{N}]+|[\p{Sc}%+#]/gu);
  if (!words || quote.trim().length < 2) return null;
  const gap = `[\\s,'‘’"“”()\\-–—]*`;
  const body = words.map((w, i) => (i && /^[\p{L}\p{N}]/u.test(w) && /[\p{L}\p{N}]$/u.test(words[i - 1]) ? `(?![\\p{L}\\p{N}])` : "") + (i ? gap : "") + w.replace(/[.+$^]/g, "\\$&")).join("");
  const m = new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, "iu").exec(request);
  return m ? [m.index, m.index + m[0].length] : null;
}
/** Evidence lock: request points use the client's own words, and only if those words exist. */
const ITEM = /\b(pages?|screens?|form|login|booking|cart|search|chat|gallery)\b/i;
/** "menu page and contact form" is two deliverables, each with its own exact quote. */
function splitItems(r: Raw): Raw[] {
  if ((r.topic !== "pages" && r.topic !== "features") || NEG.test(r.quote)) return [r];
  const parts = r.quote.split(/\s*,\s*|\s+and\s+/i);
  if (parts.length < 2 || !parts.every(x => ITEM.test(x))) return [r];
  return parts.map(quote => ({ ...r, quote, topic: /\b(pages?|screens?)\b/i.test(quote) ? "pages" : "features" }));
}
export function verify(raw: Raw[], request: string): Point[] {
  const points = raw.flatMap(splitItems).map((r, i): Point => {
    const found = locate(r.quote, request);
    const at = found && withNegation(request, found);
    const quote = at ? request.slice(...at) : "";
    const vague = quote.match(VAGUE)?.[0];
    const neg = NEG.exec(quote), settle = DECISIONS.find(d => d[0] === r.topic)![3].exec(quote);
    const topic: Topic = neg && (!settle || governing(quote.slice(0, settle.index)) >= 0) ? "constraint" : r.topic;
    return { id: `p${i}`, topic, text: quote || r.quote, quote, start: at?.[0] ?? -1, end: at?.[1] ?? -1,
      label: at && !vague && r.label === "Confirmed" ? "Confirmed" : "Unclear",
      reason: !at ? "No matching quote in the request." : vague ? `“${vague}” is open to interpretation.` : r.reason };
  });
  findConflicts(points);
  return points;
}
/** Completeness is per decision: a quote only closes a decision if its wording settles it. */
export function addMissing(points: Point[]): Point[] {
  const gaps = DECISIONS.filter(([key,,, settles]) => key !== "other" && key !== "constraint" && !points.some(p => p.topic === key && p.quote && (settles.test(p.quote) || (p.label === "Unclear" && DETECT[key]?.test(p.quote)))));
  return [...points, ...gaps.map(([key]): Point => ({ id: `m-${key}`, topic: key, text: "To be confirmed", quote: "", start: -1, end: -1, label: "Missing", reason: "The request does not settle this." }))];
}
const DETECT: Partial<Record<Topic, RegExp>> = {
  purpose: /\bfor (my|our|a|an|the)\b|\b(goal|customers|audience|sell|show)\b/i,
  constraint: NEG,
  content: /\b(content|photos?|images?|logo)\b/i,
  copy: /\b(content|text|copy|prices?|descriptions?)\b/i,
  deadline: /\b(asap|urgent\w*|quickly|soon|tomorrow|deadline|launch|deliver|next (week|month)|(\d+|one|two|three|four|five|six)\s*(days?|weeks?|months?)|\d{1,2}(st|nd|rd|th))\b/i,
};
/** Small spans, so a vague word in one phrase does not taint its neighbours. Negated lists stay whole. */
export const clauses = (text: string) => text.replace(/,\s*(?=(?:need|want|i|we|please|just|add|include)\b)/gi, "; ").split(/(?<=[.!?])\s+|\n+|\s*;\s*|\s*\bbut\b\s*|\s+(?=without\b)|\s*(?:,|\band\b|\bwith\b)\s*(?=(?:no|not)\b)/i)
  .flatMap(s => NEG.test(s) ? [s] : s.split(/\s*(?:,|\bwith\b|\band\b)\s*/i)).map(s => s.replace(/[.!?]+$/, "").trim()).filter(Boolean);
export function rulesOnly(request: string): Point[] {
  const raw = clauses(request).flatMap(s => DECISIONS.filter(d => d[0] !== "other" && (DETECT[d[0]] ?? d[3]).test(s) && !(NEG.test(s) && d[0] === "features"))
    .map((d): Raw => ({ topic: d[0], quote: s, label: "Unclear", reason: "Keyword match only. Please review." })));
  return addMissing(verify(raw, request));
}
export const restore = (p: Point): Point => ({ ...p, text: p.quote || "To be confirmed", edited: false, answer: undefined, label: p.quote ? "Unclear" : "Missing" });
/** Follow-ups for stated scope. These are not marked Missing, because the client may need nothing more. */
export function scopeChecks(points: Point[]): string[] {
  const stated = points.filter(p => (p.topic === "pages" || p.topic === "features") && p.quote);
  if (!stated.length) return [];
  const out = [`You mentioned ${stated.map(p => `“${p.quote}”`).join(", ")}. Is any other page or feature needed?`];
  if (stated.some(p => /\bform\b/i.test(p.quote))) out.push("Where should form submissions be sent?");
  return out;
}
export const canConfirm = (p: Point) => !!p.quote && !p.edited && !p.conflict && p.text === p.quote && !VAGUE.test(p.quote);
export const confirm = (p: Point): Point => canConfirm(p) ? { ...p, label: "Confirmed" } : p;
export const applyAnswer = (p: Point, answer: string, demo = false): Point => answer.trim() ? { ...p, answer: answer.trim(), demo, label: "Answered" } : p;
/** Reopening keeps the old answer in the history. */
export const reopen = (p: Point): Point => ({ ...p, history: p.answer ? [...(p.history ?? []), p.demo ? `${p.answer} [sample]` : p.answer] : p.history, answer: undefined, demo: false, label: p.quote ? "Unclear" : "Missing" });
export const editText = (p: Point, text: string): Point => ({ ...p, text, edited: true, label: p.quote ? "Unclear" : "Missing", answer: undefined });
export const isOpen = (p: Point) => p.label === "Unclear" || p.label === "Missing";
const rank = (t: Topic) => TOPICS.indexOf(t);
export function questions(points: Point[]) {
  return points.filter(isOpen).sort((a, b) => rank(a.topic) - rank(b.topic))
    .filter((p, i, all) => all.findIndex(x => x.topic === p.topic) === i).slice(0, 5)
    .map(p => { const [, q, why] = DECISIONS[rank(p.topic)]; return { id: p.id, q: (p.quote ? `You wrote “${p.quote}”. ` : "") + q, why, priority: rank(p.topic) < 4 ? "High" : rank(p.topic) < 9 ? "Medium" : "Low" }; });
}
export const TITLES: Record<Topic, string> = { pages: "Pages", features: "Features", constraint: "Exclusions and limits", purpose: "Purpose", content: "Photos and images", copy: "Written text", acceptance: "Acceptance criteria", deadline: "Deadline", approval: "Approval", hosting: "Hosting and domain", budget: "Budget", other: "Other" };
export function brief(points: Point[]) {
  const section = (title: string, label: Label, line: (p: Point) => string) => {
    const rows = points.filter(p => p.label === label).sort((a, b) => rank(a.topic) - rank(b.topic)).map(p => `  • ${TITLES[p.topic]}: ${line(p)}`);
    return [title.toUpperCase(), ...(rows.length ? rows : ["  • None"]), ""];
  };
  const note = (p: Point) => p.edited ? ` (editor note: ${p.text})` : "";
  const todo = points.filter(p => !isOpen(p) && (p.topic === "pages" || p.topic === "features")).map(p => `  [ ] ${p.answer ?? p.quote}${p.demo ? " [sample]" : ""}`);
  return ["PROJECT BRIEF", "",
    ...section("Confirmed in the request", "Confirmed", p => p.quote),
    ...section("Confirmed by client answer", "Answered", p => `${p.answer}${p.demo ? " [SAMPLE ANSWER, not from a real client]" : ""}${p.quote ? ` (original wording: “${p.quote}”)` : ""}`),
    ...section("Unclear", "Unclear", p => `${p.quote ? `“${p.quote}”` : "No source quote"}${p.conflict ? ` [${p.reason}]` : ""}${note(p)}`),
    ...section("To be confirmed", "Missing", p => `To be confirmed${note(p)}`),
    "DELIVERABLES CHECKLIST", ...(todo.length ? todo : ["  • Nothing confirmed yet"]), "",
    "SCOPE TO DOUBLE-CHECK", ...(scopeChecks(points).length ? scopeChecks(points).map(q => `  • ${q}`) : ["  • None"])].join("\n");
}
