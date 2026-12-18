import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+\.[^\s]+/.test(v), "Enter a full URL starting with https://")
  .optional()
  .transform((v) => v || null);

/** Honeypot + minimum fill time: cheap, effective bot filters. */
export const antiBot = {
  website_url: z.string().max(0, "Bot detected").optional().default(""),
  started_at: z.coerce.number().optional(),
};

export const subscribeSchema = z.object({
  email,
  name: z.string().trim().max(80).optional().transform((v) => v || null),
  source: z.string().trim().max(40).optional().default("website"),
  consent: z.literal("on", { message: "Please confirm you want to receive the newsletter" }),
  ...antiBot,
});

export const commentSchema = z.object({
  article_id: z.guid(),
  parent_id: z.guid().optional().or(z.literal("")).transform((v) => v || null),
  name: z.string().trim().min(2, "Please add your name").max(80),
  email,
  content: z.string().trim().min(2, "Comment is too short").max(5000, "Comment is too long (5,000 characters max)"),
  ...antiBot,
});

export const contactSchema = z.object({
  kind: z.enum(["contact", "pitch"]).default("contact"),
  name: z.string().trim().min(2, "Please add your name").max(120, "Name should be 120 characters or fewer"),
  email,
  subject: z.string().trim().min(2, "Please add a subject").max(200, "Subject should be 200 characters or fewer"),
  message: z
    .string()
    // Browsers submit line breaks as CRLF but count them as one character for maxlength.
    .transform((v) => v.replace(/\r\n?/g, "\n"))
    .pipe(z.string().trim().min(10, "Message should be at least 10 characters").max(8000, "Message should be 8,000 characters or fewer")),
  ...antiBot,
});

export const inquirySchema = z.object({
  company_name: z.string().trim().min(2, "Company name is required").max(160),
  contact_person: z.string().trim().min(2, "Contact name is required").max(120),
  email,
  phone: z.string().trim().max(40).optional().transform((v) => v || null),
  website: optionalUrl,
  industry: z.string().trim().max(80).optional().transform((v) => v || null),
  budget_range: z.string().trim().max(60).optional().transform((v) => v || null),
  campaign_type: z.string().trim().max(60).optional().transform((v) => v || null),
  message: z.string().trim().min(10, "Tell us a little about your goals").max(6000),
  ...antiBot,
});

export type FormState = {
  ok: boolean;
  message: string;
  errors?: Record<string, string[] | undefined>;
  /** What the visitor typed, echoed back on failure so the form can keep it. */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { ok: false, message: "" };

export function zodErrors(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
}

/** Rejects honeypot hits and forms submitted faster than a human could. */
export function looksAutomated(data: { website_url?: string; started_at?: number }) {
  if (data.website_url) return true;
  if (data.started_at && Date.now() - data.started_at < 1500) return true;
  return false;
}
