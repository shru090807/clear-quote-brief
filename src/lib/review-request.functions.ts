import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { reviewWithGemini } from "./review-request.server";

// Public on purpose: BriefReady has no accounts. It stores nothing and returns only the model's raw items.
export const reviewRequest = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string() }).parse(d))
  .handler(async ({ data }) => reviewWithGemini(data.text));
