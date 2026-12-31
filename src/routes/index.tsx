import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Confirm } from "@/components/brief/parts";
import { Results } from "@/components/brief/Results";
import { EMPTY_DRAFT, clearDraft, loadDraft, saveDraft, type Draft } from "@/lib/draft";
import { reviewRequest } from "@/lib/review-request.functions";
import { MAX_CHARS, verify } from "@/lib/verify";

const TITLE = "BriefReady: from a vague request to a clear, honest brief";
const DESCRIPTION =
  "Paste a vague client request and get an honest, editable project brief: what was said, what is unclear, and what is missing.";
const SAMPLES = [
  {
    label: "Try sample: Build a modern website quickly",
    text: "Build a modern website quickly",
  },
  {
    label: "Sample: Messy chat",
    text: "Hey! Need an e-commerce store for our handmade candles ASAP. Simple checkout, maybe 4-5 pages, we have product photos ready. Needs to look super clean and modern!",
  },
  {
    label: "Sample: Detailed request",
    text: "Build a 3-page portfolio website (Home, Projects, Contact) for an architect. Client will provide all text and PDF case studies by Jan 15. Done when deployed on our custom domain with a working contact form.",
  },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<"review" | "clear" | null>(null);

  // The saved draft is read after the first render so server and browser output match.
  useEffect(() => {
    const saved = loadDraft();
    if (saved) setDraft(saved);
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) saveDraft(draft);
  }, [draft, ready]);

  const review = useServerFn(reviewRequest);
  const mutation = useMutation({
    mutationFn: (text: string) => review({ data: { text } }),
    onSuccess: (result, text) => {
      if (!result.ok) return setError(result.error);
      // Nothing from the AI reaches the screen before it passes verification.
      const verified = verify(text, result.items);
      setDraft((d) => ({
        ...d,
        reviewedText: text,
        items: verified.items,
        removed: verified.removed,
        questionEdits: {},
        dirty: false,
      }));
    },
    onError: () => setError("The review could not be completed. Check your connection and try again."),
  });

  const runReview = () => {
    setAsking(null);
    setError(null);
    mutation.mutate(draft.input);
  };
  const userChange = (fn: (d: Draft) => Draft) => setDraft((d) => ({ ...fn(d), dirty: true }));

  const loading = mutation.isPending;
  const hasResults = draft.reviewedText !== null;
  const textChanged = hasResults && draft.input !== draft.reviewedText;

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6" data-ready={ready}>
      <header className="mb-6 border-b-2 border-foreground pb-4">
        <h1 className="font-display text-2xl font-semibold leading-tight sm:text-3xl">{TITLE}</h1>
      </header>

      <main className="grid flex-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="space-y-3 rounded-lg border border-border bg-card p-5 lg:sticky lg:top-6">
          <label htmlFor="request" className="font-display text-xl font-semibold">
            Client request
          </label>
          <Textarea
            id="request"
            rows={10}
            maxLength={MAX_CHARS}
            placeholder="Paste one client request here"
            className="font-mono text-sm"
            value={draft.input}
            onChange={(e) => setDraft((d) => ({ ...d, input: e.target.value }))}
          />
          <p className="text-right text-xs text-muted-foreground">
            {draft.input.length} / {MAX_CHARS}
          </p>
          <p className="text-xs text-muted-foreground">
            Remove phone numbers, passwords, or sensitive client data before pasting. Your text is
            sent to Google Gemini, which may use free-tier inputs to improve its products.
          </p>

          {textChanged && (
            <p className="rounded-md border border-unclear/40 bg-unclear-soft px-3 py-2 text-sm text-unclear">
              Text changed: review again
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {SAMPLES.map((sample) => (
              <Button
                key={sample.label}
                type="button"
                variant="outline"
                onClick={() => setDraft((d) => ({ ...d, input: sample.text }))}
              >
                {sample.label}
              </Button>
            ))}
            <Button
              type="button"
              disabled={!draft.input.trim() || loading}
              onClick={() => (draft.dirty ? setAsking("review") : runReview())}
            >
              {loading ? "Reviewing…" : "Review Request"}
            </Button>
          </div>

          {asking === "review" && (
            <Confirm
              message="A new review will replace your edits, added items and edited questions."
              confirmLabel="Replace and review"
              onConfirm={runReview}
              onCancel={() => setAsking(null)}
            />
          )}

          {error && (
            <div role="alert" className="rounded-md border border-missing/40 bg-missing-soft p-3 text-sm">
              <p className="text-missing">{error}</p>
              <Button type="button" size="sm" className="mt-2" disabled={loading} onClick={runReview}>
                Try again
              </Button>
            </div>
          )}

          <div className="border-t border-border pt-3">
            {asking === "clear" ? (
              <Confirm
                message="Clear the pasted text, the results and all your edits?"
                confirmLabel="Yes, clear draft"
                onConfirm={() => {
                  clearDraft();
                  setDraft(EMPTY_DRAFT);
                  setError(null);
                  setAsking(null);
                }}
                onCancel={() => setAsking(null)}
              />
            ) : (
              <Button type="button" variant="ghost" size="sm" onClick={() => setAsking("clear")}>
                Clear draft
              </Button>
            )}
          </div>
        </section>

        <section aria-label="Results" className="min-w-0">
          {hasResults ? (
            <Results draft={draft} change={userChange} />
          ) : (
            <div className="rounded-lg border border-dashed border-input p-8 text-center text-sm text-muted-foreground">
              {loading
                ? "Reviewing the request…"
                : "Paste a client request and press Review Request. You will see what the client actually said, what is unclear, and what is missing."}
            </div>
          )}
        </section>
      </main>

      <footer className="mt-8 border-t border-border pt-4 text-xs text-muted-foreground">
        Extraction uses the Google Gemini API. Built with the help of AI coding tools (Lovable).
      </footer>
    </div>
  );
}
