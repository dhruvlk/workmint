import "server-only";
import { z } from "zod";
import { AuthError } from "@/lib/auth";

export type ActionResult<T = undefined> = {
  ok: boolean;
  message: string;
  errors?: Record<string, string[] | undefined>;
  data?: T;
};

export function fail(message: string, errors?: ActionResult["errors"]): ActionResult<never> {
  return { ok: false, message, errors };
}

export function handleError(e: unknown): ActionResult<never> {
  if (e instanceof AuthError) return fail(e.message);
  if (e instanceof z.ZodError) return fail("Please fix the highlighted fields.", z.flattenError(e).fieldErrors as Record<string, string[]>);
  const msg = e instanceof Error ? e.message : String(e);
  console.error("[admin]", msg);
  if (/duplicate key|unique/i.test(msg)) return fail("That slug or key is already in use — choose another.");
  if (/row-level security|permission denied|42501/i.test(msg)) return fail("You don’t have permission to do that.");
  if (/violates foreign key/i.test(msg)) return fail("This item is still referenced elsewhere.");
  if (/violates check constraint/i.test(msg)) return fail("One of the values isn’t allowed. Please review the form.");
  return fail(msg.length < 200 ? msg : "Something went wrong.");
}
