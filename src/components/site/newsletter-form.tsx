"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight } from "lucide-react";
import { subscribeAction } from "@/app/actions/public";
import { initialFormState } from "@/lib/validation";
import { BotFields, FormMessage, SubmitButton, fieldError } from "@/components/site/form-bits";
import { cn } from "@/lib/utils";

export function NewsletterForm({
  compact = false,
  source = "website",
  consentText,
  tone = "default",
}: {
  compact?: boolean;
  source?: string;
  consentText: string;
  tone?: "default" | "inverse";
}) {
  const [state, action] = useActionState(subscribeAction, initialFormState);
  const id = useId();
  const inverse = tone === "inverse";

  return (
    <AnimatePresence mode="wait" initial={false}>
      {state.ok ? (
        <motion.div key="done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          <FormMessage state={state} />
        </motion.div>
      ) : (
        <motion.form key="form" action={action} className="relative space-y-3" exit={{ opacity: 0, y: -6 }} noValidate>
          <BotFields />
          <input type="hidden" name="source" value={source} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor={`${id}-email`} className="sr-only">Email address</label>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={Boolean(fieldError(state, "email"))}
              className={cn(
                "min-w-0 flex-1 rounded-full border px-5 text-[15px] transition focus:outline-none focus:ring-2",
                compact ? "h-11 min-h-11" : "h-12 min-h-12",
                inverse
                  ? "border-white/25 bg-white/10 text-white placeholder:text-white/55 focus:border-wm-aqua focus:ring-wm-aqua/30"
                  : "border-border-strong bg-surface text-ink placeholder:text-subtle focus:border-brand-fill focus:ring-brand-fill/20",
              )}
            />
            <SubmitButton
              size={compact ? "md" : "lg"}
              variant="primary"
              className={cn(compact && "h-11", inverse && "bg-wm-aqua text-wm-navy hover:bg-wm-turquoise")}
            >
              Subscribe <ArrowRight />
            </SubmitButton>
          </div>
          <label className={cn("flex items-start gap-2.5 text-xs leading-relaxed", inverse ? "text-white/75" : "text-muted")}>
            <input type="checkbox" name="consent" required className="mt-0.5 size-4 shrink-0 accent-[var(--brand-fill)]" />
            <span>{consentText} See our <Link href="/privacy-policy" className="underline underline-offset-2">privacy policy</Link>.</span>
          </label>
          {(fieldError(state, "email") || fieldError(state, "consent")) && (
            <p role="alert" className={cn("text-xs font-medium", inverse ? "text-wm-ice" : "text-danger")}>
              {fieldError(state, "email") ?? fieldError(state, "consent")}
            </p>
          )}
          {!state.ok && state.message && !state.errors && <FormMessage state={state} />}
        </motion.form>
      )}
    </AnimatePresence>
  );
}
