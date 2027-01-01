import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { isLoggedIn } from "@/lib/auth";
import { aiReplySchema, buildEstimate, MAX_TRANSCRIPT, type EstimateReply } from "@/lib/estimate";

export const maxDuration = 60;

const requestSchema = z.object({
  transcript: z.string().trim().min(1).max(MAX_TRANSCRIPT),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(MAX_TRANSCRIPT) }))
    .max(12),
  estimate: z.object({
    projectName: z.string(),
    clientName: z.string().optional(),
    address: z.string().optional(),
    taxRate: z.number(),
    notes: z.array(z.string()),
    items: z.array(z.looseObject({ id: z.string() })).max(300),
  }),
});

const SYSTEM = `You keep a construction and remodeling estimate up to date for a contractor who is talking into a phone on site.

Each turn you get the current estimate, the recent conversation and a new voice transcript. Return the complete updated estimate.

Estimate rules:
- Return every existing item, unchanged and with its id, unless the user changes or removes it. Never drop an item silently.
- Apply corrections to the existing item. Do not add a duplicate.
- When the job has more than one room, start each description with the room name, e.g. "Kitchen: install base cabinets".
- Use short trade categories such as Demo, Framing, Plumbing, Electrical, Drywall, Tile, Fixtures, Paint, Labor.
- Work out quantities from measurements when you can. A 5 by 8 floor is 40 sq ft.
- The transcript comes from speech recognition. Read through obvious mishearings and ignore filler words.
- Only include work the user described or that plainly follows from it.

Price rules:
- If the user states a price, use it exactly and set priceIsGuess to false.
- If the user gives one total for a job, use quantity 1 and unit "job".
- Otherwise suggest a typical US installed price and set priceIsGuess to true.
- Keep priceIsGuess as it was for items the user did not touch.
- Set tax only when the user states a rate.

Reply rules:
- message: one or two short, plain sentences about what changed. Say so if you guessed prices.
- followUps: ask only about missing details that change the scope or price, such as measurements, material grade, fixture counts or who supplies materials. At most 3, most important first. Do not repeat a question the user already answered or declined. Use an empty list when nothing important is missing.
- notes are printed for the customer. Keep them to scope, exclusions and assumptions. Never put questions or internal remarks there.`;

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (!(await isLoggedIn())) {
    return fail("You are logged out. Your words are still in the box. Open the app in a new tab, enter the passcode, then tap Send here.", 401);
  }
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("That message could not be read. Try a shorter one.", 400);
  if (!process.env.ANTHROPIC_API_KEY) {
    return fail("Claude is not connected yet. Add ANTHROPIC_API_KEY, then restart or redeploy.", 503);
  }

  const { transcript, history, estimate } = parsed.data;
  try {
    const client = new Anthropic({ timeout: 55_000, maxRetries: 0 });
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      system: SYSTEM,
      output_config: { effort: "low", format: betaZodOutputFormat(aiReplySchema) },
      // If a safety check declines a request by mistake, another Claude model answers it.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [
        {
          role: "user",
          content: [
            `Current estimate:\n${JSON.stringify(estimate)}`,
            `Recent conversation:\n${history.map((m) => `${m.role}: ${m.text}`).join("\n") || "(none)"}`,
            `New transcript:\n${transcript}`,
          ].join("\n\n"),
        },
      ],
    });
    const output = response.parsed_output;
    if (response.stop_reason !== "end_turn" || !output) {
      throw new Error(`No usable output: ${response.stop_reason}`);
    }
    const reply: EstimateReply = {
      message: output.message,
      followUps: output.followUps.slice(0, 3),
      estimate: buildEstimate(output),
    };
    return Response.json(reply);
  } catch (error) {
    console.error("Claude request failed:", error);
    return fail("Claude did not answer. Your words are still in the box, so tap Send to try again.", 502);
  }
}
