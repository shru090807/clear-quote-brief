import { describe, expect, it } from "vitest";
import { buildQuestions } from "@/lib/questions";
import { briefMarkdown } from "@/lib/draft";
import { decisionStatuses, findQuote, highlight, verify } from "@/lib/verify";

const SAMPLE = "Build a modern website quickly";

describe("acceptance: Build a modern website quickly", () => {
  const { items, removed } = verify(SAMPLE, [
    { category: "deliverable", status: "confirmed", quote: "website" },
    { category: "pages", status: "confirmed", quote: "Home, About and Contact pages" },
    { category: "deadline", status: "confirmed", quote: "by 1 March" },
  ]);

  it("keeps website as a confirmed deliverable and removes invented items", () => {
    expect(removed).toBe(2);
    expect(items.filter((i) => i.status === "confirmed")).toMatchObject([
      { category: "deliverable", text: "website" },
    ]);
  });

  it("marks modern and quickly as unclear", () => {
    expect(items.filter((i) => i.status === "unclear")).toMatchObject([
      { category: "constraint", text: "modern", vague: true },
      { category: "deadline", text: "quickly", vague: true },
    ]);
  });

  it("computes the decision list in code", () => {
    expect(decisionStatuses(items)).toEqual({
      goal: "missing",
      pages: "missing",
      features: "missing",
      content_owner: "missing",
      deadline: "unclear",
      responsibilities: "missing",
      definition_of_done: "missing",
    });
  });

  it("asks about the client's own phrase", () => {
    const deadline = buildQuestions(items).find((q) => q.id === "deadline");
    expect(deadline?.text).toBe('You mentioned "quickly". By what date do you need it?');
    expect(buildQuestions(items).map((q) => q.category)).toEqual([
      "goal", "pages", "features", "content_owner", "deadline", "responsibilities", "definition_of_done", "constraint",
    ]);
  });
});

describe("quote check", () => {
  it("ignores case, quote style and whitespace runs", () => {
    const text = "We need the  “Contact”\n page by Friday";
    const range = findQuote(text, 'the "contact" PAGE');
    expect(range && text.slice(range[0], range[1])).toBe("the  “Contact”\n page");
  });

  it("rejects paraphrases", () => {
    expect(findQuote("We need a contact page", "a contact form")).toBeNull();
  });
});

describe("vague wording", () => {
  it("turns a confirmed quote with a vague word into unclear", () => {
    const { items } = verify("A simple shop", [
      { category: "deliverable", status: "confirmed", quote: "A simple shop" },
    ]);
    expect(items).toMatchObject([{ status: "unclear", vague: true }]);
    expect(items).toHaveLength(1);
  });

  it("matches whole words only", () => {
    const { items } = verify("Add a quicksort demo and a newsroom", []);
    expect(items).toEqual([]);
  });
});

describe("highlighting", () => {
  it("marks every occurrence of a quote, whole words only", () => {
    const text = "A modern shop. Modern checkout, awesome photos, some text, one page, other pages, last page.";
    const { items } = verify(text, [{ category: "pages", status: "confirmed", quote: "page" }]);
    const marked = highlight(text, items).filter((s) => s.status);
    expect(marked.map((s) => [s.text, s.status])).toEqual([
      ["modern", "unclear"],
      ["Modern", "unclear"],
      ["some", "unclear"],
      ["page", "confirmed"],
      ["page", "confirmed"],
    ]);
  });
});

describe("markdown download", () => {
  it("lists only confirmed items and says To be confirmed elsewhere", () => {
    const { items } = verify("Build a modern website quickly", [
      { category: "deliverable", status: "confirmed", quote: "website" },
    ]);
    const md = briefMarkdown(items);
    expect(md).toContain("## Deliverables\n\n- website");
    expect(md).toContain("## Deadline\n\nTo be confirmed");
    expect(md).toContain("- [ ] website");
    expect(md).not.toContain("modern");
  });
});
