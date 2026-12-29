// Client questions come from fixed templates, never from the AI.
import { DECISIONS, decisionStatuses, type Category, type Decision, type Item } from "./verify";

export interface Question {
  id: string;
  category: Category;
  text: string;
  why: string;
}

const MISSING: Record<Decision, string> = {
  goal: "What exactly do you want us to build, and what should it achieve?",
  pages: "Which pages or screens should it include?",
  features: "Which features must it have?",
  content_owner: "Who will provide the text, images and other content?",
  deadline: "By what date do you need it?",
  responsibilities: "Who is responsible for what, on your side and on ours?",
  definition_of_done: "How will we both know the project is finished and accepted?",
};

const UNCLEAR: Record<Decision | "constraint", string> = {
  goal: "What exactly should be built, and what should it achieve?",
  pages: "Which exact pages or screens do you need?",
  features: "Which exact features do you need?",
  content_owner: "Who exactly will provide the content?",
  deadline: "By what date do you need it?",
  responsibilities: "Who exactly is responsible for each part?",
  definition_of_done: "What exactly must be true for the work to be accepted?",
  constraint: "What does that mean to you in concrete terms? An example would help.",
};

const WHY: Record<Decision | "constraint", string> = {
  goal: "Without a clear goal, the scope and the price cannot be agreed.",
  pages: "The number of pages drives the design and build effort.",
  features: "Each feature adds time and cost, so the list must be explicit.",
  content_owner: "Projects stall most often while waiting for content.",
  deadline: "A real date decides what can fit in the first release.",
  responsibilities: "Unassigned tasks become delays and disputes.",
  definition_of_done: "An agreed finish line prevents endless revisions.",
  constraint: "Vague wording means different things to different people.",
};

const phrases = (items: Item[]) =>
  [...new Set(items.map((i) => `"${i.text}"`))].join(" and ");

export function buildQuestions(items: Item[]): Question[] {
  const statuses = decisionStatuses(items);
  const questions: Question[] = [];
  for (const category of DECISIONS) {
    const status = statuses[category];
    if (status === "confirmed") continue;
    const unclear = items.filter((i) => i.category === category && i.status === "unclear");
    questions.push({
      id: category,
      category,
      text:
        status === "missing"
          ? MISSING[category]
          : `You mentioned ${phrases(unclear)}. ${UNCLEAR[category]}`,
      why: WHY[category],
    });
  }
  for (const item of items) {
    if (item.category !== "constraint" || item.status !== "unclear") continue;
    questions.push({
      id: `constraint:${item.id}`,
      category: "constraint",
      text: `You mentioned ${phrases([item])}. ${UNCLEAR.constraint}`,
      why: WHY.constraint,
    });
  }
  return questions;
}
