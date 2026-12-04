import type { Metadata } from "next";
import { ResetForm } from "@/components/admin/auth-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPage() {
  return (
    <>
      <h1 className="display text-[2.5rem] leading-tight text-ink">Choose a new password</h1>
      <p className="mt-2 text-sm text-muted">Use at least 10 characters. A passphrase works well.</p>
      <div className="mt-8"><ResetForm /></div>
    </>
  );
}
