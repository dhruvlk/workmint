import type { Metadata } from "next";
import { ForgotForm } from "@/components/admin/auth-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="display text-[2.5rem] leading-tight text-ink">Forgot your password?</h1>
      <p className="mt-2 text-sm text-muted">Enter your work email and we’ll send a secure reset link.</p>
      <div className="mt-8"><ForgotForm /></div>
    </>
  );
}
