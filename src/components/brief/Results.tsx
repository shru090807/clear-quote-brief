import { Textarea } from "@/components/ui/textarea";
import { BriefEditor } from "./BriefEditor";
import { CopyButton, Section, StatusTag, Tag } from "./parts";
import { currentQuestions, questionsText, type Draft } from "@/lib/draft";
import { DECISIONS, LABELS, decisionStatuses, highlight, type Item } from "@/lib/verify";

const MARK = {
  confirmed: "rounded-xs bg-confirmed-soft px-0.5 text-confirmed underline decoration-confirmed decoration-2 underline-offset-4",
  unclear: "rounded-xs bg-unclear-soft px-0.5 text-unclear underline decoration-unclear decoration-2 decoration-dashed underline-offset-4",
};

function ItemList({ items, empty }: { items: Item[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">{LABELS[item.category]}:</span>
          <q className="font-mono text-[0.8125rem]">{item.text}</q>
          {item.vague && <Tag>Vague wording</Tag>}
          {item.edited && <Tag>Edited by user</Tag>}
          {item.source === "user" && <Tag>Added by user</Tag>}
        </li>
      ))}
    </ul>
  );
}

export function Results({
  draft,
  change,
}: {
  draft: Draft;
  change: (fn: (d: Draft) => Draft) => void;
}) {
  const text = draft.reviewedText ?? "";
  const statuses = decisionStatuses(draft.items);
  const missing = DECISIONS.filter((d) => statuses[d] === "missing");
  const questions = currentQuestions(draft);
  const confirmedCount = draft.items.filter((i) => i.status === "confirmed").length;
  const unclearCount = draft.items.filter((i) => i.status === "unclear").length;
  const advice = missing.length
    ? "Clarify missing items before quoting"
    : unclearCount
      ? "Clarify unclear items before quoting"
      : "Nothing missing or unclear";

  return (
    <div className="space-y-5">
      <Section title="Original Request">
        <p className="whitespace-pre-wrap break-words font-mono text-sm leading-7">
          {highlight(text, draft.items).map((s, n) =>
            s.status ? (
              <mark key={n} className={MARK[s.status]}>
                {s.text}
              </mark>
            ) : (
              <span key={n}>{s.text}</span>
            ),
          )}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          Highlights: <StatusTag status="confirmed" /> stated clearly <StatusTag status="unclear" />{" "}
          vague or ambiguous
        </p>
      </Section>

      <Section title="Review Items">
        <p
          data-testid="status-summary"
          className="mb-4 rounded-md border border-border bg-muted px-3 py-2 text-sm font-semibold"
        >
          <span className="text-confirmed">{confirmedCount} Confirmed</span> ·{" "}
          <span className="text-unclear">{unclearCount} Unclear</span> ·{" "}
          <span className="text-missing">{missing.length} Missing</span>
          <span className="font-normal text-muted-foreground"> — {advice}</span>
        </p>
        {draft.removed > 0 && (
          <p className="mb-4 rounded-md border border-border bg-muted px-3 py-2 text-sm">
            {draft.removed} unverified AI {draft.removed === 1 ? "item was" : "items were"} removed
          </p>
        )}
        <ul className="mb-5 flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Decision status">
          {DECISIONS.map((d) => (
            <li key={d} className="flex items-center gap-1.5">
              {LABELS[d]} <StatusTag status={statuses[d]} />
            </li>
          ))}
        </ul>
        <div className="space-y-4">
          <div className="border-l-4 border-confirmed pl-3">
            <h3 className="mb-2 text-sm font-semibold text-confirmed">Confirmed</h3>
            <ItemList
              items={draft.items.filter((i) => i.status === "confirmed")}
              empty="Nothing in the request is stated clearly enough to confirm."
            />
          </div>
          <div className="border-l-4 border-unclear pl-3">
            <h3 className="mb-2 text-sm font-semibold text-unclear">Unclear</h3>
            <ItemList
              items={draft.items.filter((i) => i.status === "unclear")}
              empty="No vague or ambiguous wording found."
            />
          </div>
          <div className="border-l-4 border-missing pl-3">
            <h3 className="mb-2 text-sm font-semibold text-missing">Missing</h3>
            {missing.length ? (
              <ul className="space-y-2">
                {missing.map((d) => (
                  <li key={d} className="text-sm">
                    <span className="text-muted-foreground">{LABELS[d]}:</span> Not stated in the
                    request
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Every decision is at least mentioned.</p>
            )}
          </div>
        </div>
      </Section>

      <BriefEditor draft={draft} change={change} />

      <Section
        title="Client Questions"
        action={<CopyButton label="Copy Client Questions" getText={() => questionsText(draft)} />}
      >
        {questions.length ? (
          <ol className="space-y-4">
            {questions.map((q) => (
              <li key={q.id}>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground" htmlFor={`q-${q.id}`}>
                  {LABELS[q.category]}
                </label>
                <Textarea
                  id={`q-${q.id}`}
                  rows={2}
                  value={q.text}
                  onChange={(e) =>
                    change((d) => ({
                      ...d,
                      questionEdits: {
                        ...d.questionEdits,
                        [q.id]: { base: q.base, text: e.target.value },
                      },
                    }))
                  }
                />
                <p className="mt-1 text-xs text-muted-foreground">Why this matters: {q.why}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">No open questions.</p>
        )}
      </Section>
    </div>
  );
}
