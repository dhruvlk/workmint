import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/auth-forms";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="display text-[2.5rem] leading-tight text-ink">Welcome back</h1>
      <p className="mt-2 text-sm text-muted">Sign in to the Workmint newsroom.</p>
      <div className="mt-8"><Suspense><LoginForm /></Suspense></div>
    </>
  );
}
