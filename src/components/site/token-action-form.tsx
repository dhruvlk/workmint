"use client";

import { useActionState } from "react";
import { confirmSubscriptionAction, unsubscribeAction } from "@/app/actions/newsletter-token";
import { initialFormState } from "@/lib/validation";
import { FormMessage, SubmitButton } from "@/components/site/form-bits";

export function TokenActionForm({ token, kind }: { token: string; kind: "confirm" | "unsubscribe" }) {
  const [state, action] = useActionState(kind === "confirm" ? confirmSubscriptionAction : unsubscribeAction, initialFormState);
  if (state.message) return <FormMessage state={state} />;
  return (
    <form action={action}>
      <input type="hidden" name="token" value={token} />
      <SubmitButton size="lg" variant={kind === "confirm" ? "primary" : "secondary"}>
        {kind === "confirm" ? "Confirm my subscription" : "Unsubscribe me"}
      </SubmitButton>
    </form>
  );
}
