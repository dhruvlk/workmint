import type { Metadata } from "next";
import { TokenActionForm } from "@/components/site/token-action-form";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="container-page flex min-h-[55vh] flex-col items-center justify-center py-20 text-center">
      <h1 className="display text-[2.8rem] text-ink sm:text-[3.6rem]">Unsubscribe</h1>
      <p className="mt-3 max-w-md text-muted">Click below to stop receiving the newsletter. You can resubscribe any time.</p>
      <div className="mt-8">
        {token ? <TokenActionForm token={token} kind="unsubscribe" /> : <p className="text-danger">This link is missing its token.</p>}
      </div>
    </div>
  );
}
