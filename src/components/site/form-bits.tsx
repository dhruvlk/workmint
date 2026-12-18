"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { FormState } from "@/lib/validation";
import { cn } from "@/lib/utils";

/** Honeypot + timing fields used by the server-side bot filter. */
export function BotFields() {
  const [startedAt, setStartedAt] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- timestamp must be taken on the client after mount
  useEffect(() => setStartedAt(String(Date.now())), []);
  return (
    <>
      <input type="hidden" name="started_at" value={startedAt} />
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this field empty
          <input type="text" name="website_url" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
    </>
  );
}

export function SubmitButton({ children, className, pendingLabel, ...props }: ButtonProps & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} aria-busy={pending || undefined} className={className} {...props}>
      {pending && <Loader2 className="animate-spin" />}
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}

export function FormMessage({ state, className }: { state: FormState; className?: string }) {
  if (!state.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      aria-live="polite"
      className={cn(
        "flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm",
        state.ok ? "bg-brand-soft text-brand-strong dark:text-brand" : "bg-danger-soft text-danger",
        className,
      )}
    >
      {state.ok && <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
      {state.message}
    </p>
  );
}

export function fieldError(state: FormState, name: string) {
  return state.errors?.[name]?.[0];
}
