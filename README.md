# BriefReady

A single-page app that turns a vague client request into an honest, editable project brief.
It never presents an assumption as a fact: the AI only proposes quotes, and plain code decides what is shown.

## Architecture

| Part | File | Role |
| --- | --- | --- |
| Page | `src/routes/index.tsx` | Input panel, review flow, draft state |
| Results | `src/components/brief/` | Highlighted request, review items, brief editor, questions |
| Verification | `src/lib/verify.ts` | Quote check, vague-word rules, decision statuses, highlighting (pure TypeScript) |
| Questions | `src/lib/questions.ts` | Fixed question templates |
| Draft | `src/lib/draft.ts` | localStorage auto-save, plain-text export |
| Server function `reviewRequest` | `src/lib/review-request.functions.ts`, `src/lib/review-request.server.ts` | The only backend code: calls Gemini |

Stack: React, TypeScript, Tailwind CSS on TanStack Start, hosted on Lovable Cloud.
There is no login, no database table, no payment and no second page.

**Note on the backend.** The brief asked for a Supabase Edge Function named `review-request`.
This project's stack does not support adding Edge Functions, so the same logic runs as a
server function named `reviewRequest`. It does the same job: it runs only on the server,
needs no user account, and is the only place that reads `GEMINI_API_KEY`.

## Data flow

1. The user pastes a request (max 4000 characters) and presses **Review Request**.
2. The browser sends `{ text }` to `reviewRequest`, which rejects empty or over-long text.
3. The server calls Gemini and returns raw `{ category, status, quote }` items, or a readable error.
4. `verify()` runs in the browser before anything is rendered:
   - an item is kept only if its quote exists in the pasted text (case-insensitive, curly and
     straight quotes equal, any whitespace run equal); the rest are discarded and counted;
   - a confirmed quote containing a vague word becomes unclear; every vague word not covered by
     an unclear item gets its own unclear item;
   - the seven decisions (goal, pages, features, content owner, deadline, responsibilities,
     definition of done) are marked Confirmed, Unclear or Missing by code. A confirmed
     deliverable does not confirm the goal.
5. The brief shows confirmed items only; everything else reads "To be confirmed".
   Client questions are built from fixed templates for every Unclear or Missing decision.
6. Input, items and edited questions are saved to `localStorage` in this browser only.

## Gemini usage

- Endpoint: `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`
  with the `x-goog-api-key` header.
- Model: `GEMINI_MODEL` (default `gemini-2.5-flash`). On 404, 429 or 503 it retries once with
  `gemini-2.5-flash-lite`.
- Google no longer serves the 2.5 models to newly created keys (it answers 404), so this project
  sets the `GEMINI_MODEL` secret to `gemini-3.5-flash-lite`.
- JSON mode with a `responseSchema`, temperature 0, 20 second timeout.
- The system instruction tells the model to copy exact quotes and to treat the request as data.
- Secrets: `GEMINI_API_KEY` (required), `GEMINI_MODEL` (optional). Lovable AI is not used.
- Pasted text is sent to Google. On the free tier Google may use inputs to improve its products.

## AI tool disclosure

- Extraction at runtime uses the Google Gemini API.
- The code was written with the help of AI coding tools (Lovable).

## Known limitations

- The quote check proves the words are in the request, not that the AI chose the right category.
- A quote that occurs twice is highlighted at its first occurrence only.
- The vague-word list is short and English only; it will miss other vague wording.
- The model can miss facts that are in the request. Review the Missing list against the original.
- The server function is public and has no rate limit; heavy use will hit the Gemini quota.
- The draft lives in one browser's localStorage; it is not synced or backed up.
- Edits apply to confirmed items. To override an unclear item, add a confirmed item.

## Tests

`bunx vitest run` covers the verification rules, including the acceptance case
"Build a modern website quickly".
