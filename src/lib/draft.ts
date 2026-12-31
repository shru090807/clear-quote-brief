// The working draft, auto-saved in this browser only.
import { buildQuestions } from "./questions";
import { CATEGORIES, LABELS, type Item } from "./verify";

export interface Draft {
  input: string;
  /** The text the current results were produced from; null before the first review. */
  reviewedText: string | null;
  items: Item[];
  removed: number;
  /** Question edits, kept only while the question they were based on is unchanged. */
  questionEdits: Record<string, { base: string; text: string }>;
  /** True once the user has changed anything a new review would replace. */
  dirty: boolean;
}

export const EMPTY_DRAFT: Draft = {
  input: "",
  reviewedText: null,
  items: [],
  removed: 0,
  questionEdits: {},
  dirty: false,
};

const KEY = "briefready:draft";

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<Draft>;
    if (typeof saved.input !== "string" || !Array.isArray(saved.items)) return null;
    return { ...EMPTY_DRAFT, ...saved };
  } catch {
    return null;
  }
}

export function saveDraft(draft: Draft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Storage can be full or blocked; the app still works without it.
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to do.
  }
}

export const confirmedIn = (items: Item[], ...categories: Item["category"][]) =>
  items.filter((i) => i.status === "confirmed" && categories.includes(i.category));

export function currentQuestions(draft: Draft) {
  return buildQuestions(draft.items).map((q) => {
    const edit = draft.questionEdits[q.id];
    return { ...q, base: q.text, text: edit && edit.base === q.text ? edit.text : q.text };
  });
}

export function briefText(items: Item[]): string {
  const lines = ["PROJECT BRIEF", ""];
  for (const category of CATEGORIES) {
    const own = confirmedIn(items, category);
    lines.push(`${LABELS[category]}:`);
    lines.push(...(own.length ? own.map((i) => `- ${i.text}`) : ["To be confirmed"]), "");
  }
  const checklist = confirmedIn(items, "deliverable", "features");
  lines.push("DELIVERABLES CHECKLIST");
  lines.push(
    ...(checklist.length
      ? checklist.map((i) => `[${i.done ? "x" : " "}] ${i.text}`)
      : ["To be confirmed"]),
  );
  return lines.join("\n");
}

export function questionsText(draft: Draft): string {
  const questions = currentQuestions(draft);
  if (!questions.length) return "No open questions.";
  return ["CLIENT QUESTIONS", "", ...questions.map((q, n) => `${n + 1}. ${q.text}`)].join("\n");
}

export function briefMarkdown(items: Item[]): string {
  const lines = ["# Project Brief", ""];
  for (const category of CATEGORIES) {
    const own = confirmedIn(items, category);
    lines.push(`## ${LABELS[category]}`, "");
    lines.push(...(own.length ? own.map((i) => `- ${i.text}`) : ["To be confirmed"]), "");
  }
  const checklist = confirmedIn(items, "deliverable", "features");
  lines.push("## Deliverables Checklist", "");
  lines.push(
    ...(checklist.length
      ? checklist.map((i) => `- [${i.done ? "x" : " "}] ${i.text}`)
      : ["To be confirmed"]),
    "",
  );
  return lines.join("\n");
}
