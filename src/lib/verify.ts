// Verification runs in the browser before any AI output is shown.
// Nothing here trusts the model: quotes are checked against the pasted text,
// vague wording is flagged by rule, and decision statuses are computed in code.

export const MAX_CHARS = 4000;

export const CATEGORIES = [
  "goal",
  "deliverable",
  "pages",
  "features",
  "content_owner",
  "deadline",
  "responsibilities",
  "definition_of_done",
  "constraint",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const DECISIONS = [
  "goal",
  "pages",
  "features",
  "content_owner",
  "deadline",
  "responsibilities",
  "definition_of_done",
] as const satisfies readonly Category[];
export type Decision = (typeof DECISIONS)[number];

export type Status = "confirmed" | "unclear";
export type DecisionStatus = Status | "missing";

export const LABELS: Record<Category, string> = {
  goal: "Goal (what to build)",
  deliverable: "Deliverables",
  pages: "Pages",
  features: "Features",
  content_owner: "Content owner",
  deadline: "Deadline",
  responsibilities: "Responsibilities",
  definition_of_done: "Definition of done",
  constraint: "Constraints",
};

export interface AiItem {
  category: Category;
  status: Status;
  quote: string;
}

export interface Item {
  id: string;
  category: Category;
  status: Status;
  /** The client's exact words (or the user's own text for user items). */
  text: string;
  /** Where the quote sits in the reviewed text; absent for user items. */
  range?: [number, number];
  source: "ai" | "rule" | "user";
  vague?: boolean;
  edited?: boolean;
  done?: boolean;
}

const DEADLINE_WORDS = ["quickly", "quick", "asap", "soon"];
const OTHER_VAGUE_WORDS = [
  "modern",
  "simple",
  "nice",
  "clean",
  "professional",
  "user-friendly",
  "some",
  "few",
  "etc",
  "easy",
  "intuitive",
  "basic",
  "several",
  "various",
];
const EDGE = "[\\p{L}\\p{N}-]";
const VAGUE_RE = new RegExp(
  `(?<!${EDGE})(${[...DEADLINE_WORDS, ...OTHER_VAGUE_WORDS]
    .sort((a, b) => b.length - a.length)
    .join("|")})(?!${EDGE})`,
  "giu",
);

export interface VagueHit {
  word: string;
  start: number;
  end: number;
}

/** Whole-word matches of vague wording, with their positions. */
export function findVague(text: string): VagueHit[] {
  return [...text.matchAll(VAGUE_RE)].map((m) => ({
    word: m[0].toLowerCase(),
    start: m.index,
    end: m.index + m[0].length,
  }));
}

/** Lower-cases, straightens quotes and collapses whitespace, keeping a map back to the original. */
function normalize(source: string): { text: string; map: number[] } {
  let text = "";
  const map: number[] = [];
  let inSpace = false;
  for (let i = 0; i < source.length; i++) {
    let ch = source.charAt(i);
    if (/\s/.test(ch)) {
      if (!inSpace) {
        text += " ";
        map.push(i);
      }
      inSpace = true;
      continue;
    }
    inSpace = false;
    if (/[\u2018\u2019\u201A\u201B]/.test(ch)) ch = "'";
    else if (/[\u201C\u201D\u201E\u201F]/.test(ch)) ch = '"';
    for (const c of ch.toLowerCase()) {
      text += c;
      map.push(i);
    }
  }
  return { text, map };
}

/** Finds a quote in the pasted text; returns its range in the original text, or null. */
export function findQuote(source: string, quote: string): [number, number] | null {
  const needle = normalize(quote).text.trim();
  if (!needle) return null;
  const hay = normalize(source);
  const at = hay.text.indexOf(needle);
  if (at < 0) return null;
  const start = hay.map[at];
  const last = hay.map[at + needle.length - 1];
  if (start === undefined || last === undefined) return null;
  return [start, last + 1];
}

const EDGE_RE = new RegExp(EDGE, "u");

/** Every whole-word place a quote appears in the text, using the same matching as findQuote. */
export function findAllQuotes(source: string, quote: string): [number, number][] {
  const needle = normalize(quote).text.trim();
  if (!needle) return [];
  const hay = normalize(source);
  const ranges: [number, number][] = [];
  for (let at = hay.text.indexOf(needle); at >= 0; at = hay.text.indexOf(needle, at + 1)) {
    const end = at + needle.length;
    // "page" must not light up inside "pages", nor "some" inside "awesome".
    const joinedBefore = EDGE_RE.test(hay.text.charAt(at - 1)) && EDGE_RE.test(needle.charAt(0));
    const joinedAfter = EDGE_RE.test(hay.text.charAt(end)) && EDGE_RE.test(needle.charAt(needle.length - 1));
    const start = hay.map[at];
    const last = hay.map[end - 1];
    if (joinedBefore || joinedAfter || start === undefined || last === undefined) continue;
    ranges.push([start, last + 1]);
  }
  return ranges;
}

export function verify(text: string, aiItems: AiItem[]): { items: Item[]; removed: number } {
  const items: Item[] = [];
  const seen = new Set<string>();
  let removed = 0;

  // 1. Keep only items whose quote really is in the text.
  for (const ai of aiItems) {
    const range = findQuote(text, ai.quote);
    if (!range) {
      removed++;
      continue;
    }
    const key = `${ai.category}:${range[0]}:${range[1]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const quote = text.slice(range[0], range[1]);
    // 2a. A quote containing vague wording can never be confirmed.
    const vague = findVague(quote).length > 0;
    items.push({
      id: `ai-${items.length}`,
      category: ai.category,
      status: vague ? "unclear" : ai.status,
      text: quote,
      range,
      source: "ai",
      ...(vague ? { vague: true } : {}),
    });
  }

  // 2b. Every vague word that no unclear item covers gets its own unclear item.
  const added = new Set<string>();
  for (const hit of findVague(text)) {
    const covered = items.some(
      (i) => i.status === "unclear" && i.range && i.range[0] <= hit.start && hit.end <= i.range[1],
    );
    if (covered || added.has(hit.word)) continue;
    added.add(hit.word);
    items.push({
      id: `rule-${items.length}`,
      category: DEADLINE_WORDS.includes(hit.word) ? "deadline" : "constraint",
      status: "unclear",
      text: text.slice(hit.start, hit.end),
      range: [hit.start, hit.end],
      source: "rule",
      vague: true,
    });
  }

  return { items, removed };
}

/** 3. Fixed decision list. Only items of the same category count, so a deliverable never confirms the goal. */
export function decisionStatuses(items: Item[]): Record<Decision, DecisionStatus> {
  const statusOf = (category: Decision): DecisionStatus => {
    const own = items.filter((i) => i.category === category);
    if (own.some((i) => i.status === "confirmed")) return "confirmed";
    if (own.some((i) => i.status === "unclear")) return "unclear";
    return "missing";
  };
  return {
    goal: statusOf("goal"),
    pages: statusOf("pages"),
    features: statusOf("features"),
    content_owner: statusOf("content_owner"),
    deadline: statusOf("deadline"),
    responsibilities: statusOf("responsibilities"),
    definition_of_done: statusOf("definition_of_done"),
  };
}

export interface Segment {
  text: string;
  status: Status | null;
}

/** Splits the reviewed text into plain and highlighted runs, marking every occurrence of each quote. Unclear wins where quotes overlap. */
export function highlight(text: string, items: Item[]): Segment[] {
  const marks: (Status | null)[] = new Array<Status | null>(text.length).fill(null);
  for (const status of ["confirmed", "unclear"] as const) {
    for (const item of items) {
      if (item.status !== status || !item.range) continue;
      // The verified range always counts; repeats of the same words are found by search.
      const quote = text.slice(item.range[0], item.range[1]);
      for (const [from, to] of [item.range, ...findAllQuotes(text, quote)]) {
        for (let i = from; i < Math.min(to, text.length); i++) marks[i] = status;
      }
    }
  }
  const segments: Segment[] = [];
  let start = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || marks[i] !== marks[start]) {
      segments.push({ text: text.slice(start, i), status: marks[start] ?? null });
      start = i;
    }
  }
  return segments;
}
