"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitContactAction, submitInquiryAction } from "@/app/actions/public";
import { initialFormState, type FormState } from "@/lib/validation";
import { BotFields, FormMessage, SubmitButton, fieldError } from "@/components/site/form-bits";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";

function Field({ id, label, error, children, hint }: { id: string; label: string; error?: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
      <FieldError>{error}</FieldError>
    </div>
  );
}

function Done({ state }: { state: FormState }) {
  return <div className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6"><FormMessage state={state} /></div>;
}

export function ContactForm({ kind = "contact" }: { kind?: "contact" | "pitch" }) {
  const [state, action] = useActionState(submitContactAction, initialFormState);
  const e = (n: string) => fieldError(state, n);
  // React resets the fields once the action settles. After a failure the server
  // echoes the values back, so they become the defaults and nothing is lost;
  // after a success there are none and the form comes back empty.
  const v = (n: string) => state.values?.[n] ?? "";
  return (
    <form action={action} className="relative space-y-5 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6 sm:p-7" noValidate>
      <BotFields />
      <input type="hidden" name="kind" value={kind} />
      <h2 className="font-display text-2xl text-ink">{kind === "pitch" ? "Pitch us a story" : "Send us a message"}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="cf-name" label="Your name" error={e("name")}><Input id="cf-name" name="name" required maxLength={120} autoComplete="name" defaultValue={v("name")} aria-invalid={!!e("name")} /></Field>
        <Field id="cf-email" label="Email" error={e("email")}><Input id="cf-email" name="email" type="email" required maxLength={254} autoComplete="email" defaultValue={v("email")} aria-invalid={!!e("email")} /></Field>
      </div>
      <Field id="cf-subject" label={kind === "pitch" ? "Working headline" : "Subject"} error={e("subject")}><Input id="cf-subject" name="subject" required maxLength={200} defaultValue={v("subject")} aria-invalid={!!e("subject")} /></Field>
      <Field id="cf-message" label={kind === "pitch" ? "Your pitch (summary + links to published work)" : "Message"} error={e("message")}>
        <Textarea id="cf-message" name="message" rows={7} required maxLength={8000} defaultValue={v("message")} aria-invalid={!!e("message")} />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">We’ll only use your details to reply. See our <Link className="underline" href="/privacy-policy">privacy policy</Link>.</p>
        <SubmitButton size="lg" pendingLabel="Sending…">{kind === "pitch" ? "Send pitch" : "Send message"}</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function InquiryForm() {
  const [state, action] = useActionState(submitInquiryAction, initialFormState);
  if (state.ok) return <Done state={state} />;
  const e = (n: string) => fieldError(state, n);
  return (
    <form action={action} id="inquiry" className="relative scroll-mt-24 space-y-5 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6 sm:p-7" noValidate>
      <BotFields />
      <h2 className="font-display text-2xl text-ink">Start a partnership</h2>
      <p className="-mt-3 text-sm text-muted">Tell us about your brand and goals. Our partnerships team replies within two working days.</p>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="iq-company" label="Company / brand" error={e("company_name")}><Input id="iq-company" name="company_name" required autoComplete="organization" aria-invalid={!!e("company_name")} /></Field>
        <Field id="iq-contact" label="Contact person" error={e("contact_person")}><Input id="iq-contact" name="contact_person" required autoComplete="name" aria-invalid={!!e("contact_person")} /></Field>
        <Field id="iq-email" label="Work email" error={e("email")}><Input id="iq-email" name="email" type="email" required autoComplete="email" aria-invalid={!!e("email")} /></Field>
        <Field id="iq-phone" label="Phone (optional)" error={e("phone")}><Input id="iq-phone" name="phone" type="tel" autoComplete="tel" /></Field>
        <Field id="iq-web" label="Website" error={e("website")}><Input id="iq-web" name="website" type="url" placeholder="https://" aria-invalid={!!e("website")} /></Field>
        <Field id="iq-industry" label="Industry" error={e("industry")}><Input id="iq-industry" name="industry" /></Field>
        <Field id="iq-budget" label="Budget range" error={e("budget_range")}>
          <Select id="iq-budget" name="budget_range" defaultValue="">
            <option value="">Select a range</option>
            <option>Under $1,000</option><option>$1,000 – $5,000</option><option>$5,000 – $15,000</option><option>$15,000 – $50,000</option><option>$50,000+</option>
          </Select>
        </Field>
        <Field id="iq-type" label="Interested in" error={e("campaign_type")}>
          <Select id="iq-type" name="campaign_type" defaultValue="">
            <option value="">Select a format</option>
            <option>Display placements</option><option>Native / sponsored cards</option><option>Sponsored article</option><option>Newsletter sponsorship</option><option>Multi-format campaign</option>
          </Select>
        </Field>
      </div>
      <Field id="iq-msg" label="Goals, timing and anything else we should know" error={e("message")}>
        <Textarea id="iq-msg" name="message" rows={6} required aria-invalid={!!e("message")} />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">All paid placements are clearly labelled. Sponsors never influence editorial coverage.</p>
        <SubmitButton size="lg">Submit inquiry</SubmitButton>
      </div>
      {!state.ok && state.message && <FormMessage state={state} />}
    </form>
  );
}
