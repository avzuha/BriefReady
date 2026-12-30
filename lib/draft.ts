import { z } from "zod";
import { TOPICS, canConfirm } from "./core";
const Draft = z.object({ source: z.string().max(4000), mode: z.enum(["ai","rules"]), points: z.array(z.object({
  id: z.string(), topic: z.enum(TOPICS), text: z.string(), quote: z.string(), start: z.number().int(), end: z.number().int(),
  label: z.enum(["Confirmed","Answered","Unclear","Missing"]), reason: z.string(), answer: z.string().optional(), edited: z.boolean().optional(), conflict: z.boolean().optional(), demo: z.boolean().optional(), history: z.array(z.string()).optional() })) });
/** Returns null for malformed drafts or evidence that no longer matches the saved request. */
export function readDraft(saved: string) {
  try {
    const d = Draft.parse(JSON.parse(saved));
    const ok = d.points.every(p => (p.quote ? p.start >= 0 && p.end > p.start && p.end <= d.source.length && d.source.slice(p.start, p.end) === p.quote : p.start === -1 && p.end === -1)
      && (p.label !== "Confirmed" || canConfirm(p)) && (p.label !== "Answered" || !!p.answer?.trim()));
    return ok ? d : null;
  } catch { return null; }
}
