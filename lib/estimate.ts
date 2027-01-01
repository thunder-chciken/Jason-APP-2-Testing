import { z } from "zod";

export type LineItem = {
  id: string;
  category: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  /** True when Grok suggested the price and the user never stated one. */
  priceIsGuess: boolean;
  notes?: string;
};

export type Estimate = {
  projectName: string;
  clientName?: string;
  address?: string;
  items: LineItem[];
  notes: string[];
  subtotal: number;
  /** Fraction, so 8.25% is 0.0825. */
  taxRate: number;
  tax: number;
  total: number;
};

export type ChatMessage = { role: "user" | "assistant"; text: string };

export type EstimateReply = {
  message: string;
  followUps: string[];
  estimate: Estimate;
};

export const MAX_TRANSCRIPT = 8000;

export const emptyEstimate: Estimate = {
  projectName: "New estimate",
  items: [],
  notes: [],
  subtotal: 0,
  taxRate: 0,
  tax: 0,
  total: 0,
};

/** What Grok returns. It never does the math: totals are computed below. */
export const grokReplySchema = z.object({
  message: z.string().describe("One or two short sentences confirming what changed."),
  followUps: z.array(z.string()).describe("0 to 3 short questions about missing details."),
  projectName: z.string(),
  clientName: z.string().nullable(),
  address: z.string().nullable(),
  taxRatePercent: z.number().describe("Sales tax as a percent, e.g. 8.25. 0 if not stated."),
  notes: z.array(z.string()).describe("Notes the customer may read."),
  items: z.array(
    z.object({
      id: z.string().describe("Keep the existing id. Use an empty string for a new item."),
      category: z.string(),
      description: z.string(),
      quantity: z.number(),
      unit: z.string(),
      unitPrice: z.number().describe("US dollars per unit."),
      priceIsGuess: z.boolean().describe("False only if the user stated this price."),
      notes: z.string().nullable(),
    }),
  ),
});

export type GrokReply = z.infer<typeof grokReplySchema>;

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function buildEstimate(reply: GrokReply): Estimate {
  const used = new Set<string>();
  const items = reply.items.map((item): LineItem => {
    const id = item.id && !used.has(item.id) ? item.id : crypto.randomUUID().slice(0, 8);
    used.add(id);
    const unitPrice = cents(item.unitPrice);
    return {
      ...item,
      id,
      unitPrice,
      total: cents(item.quantity * unitPrice),
      notes: item.notes || undefined,
    };
  });
  const subtotal = cents(items.reduce((sum, item) => sum + item.total, 0));
  const taxRate = Math.min(Math.max(reply.taxRatePercent, 0), 100) / 100;
  const tax = cents(subtotal * taxRate);
  return {
    projectName: reply.projectName || emptyEstimate.projectName,
    clientName: reply.clientName || undefined,
    address: reply.address || undefined,
    items,
    notes: reply.notes,
    subtotal,
    taxRate,
    tax,
    total: cents(subtotal + tax),
  };
}

export function groupByCategory(items: LineItem[]): [string, LineItem[]][] {
  const groups = new Map<string, LineItem[]>();
  for (const item of items) {
    groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  }
  return [...groups];
}

export const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export const percent = (rate: number) => `${Number((rate * 100).toFixed(3))}%`;
