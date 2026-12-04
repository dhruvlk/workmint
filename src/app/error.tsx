"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="main" className="container-page flex min-h-[70vh] flex-col items-center justify-center py-20 text-center">
      <h1 className="font-display text-3xl text-ink">Something went wrong.</h1>
      <p className="mt-3 max-w-md text-muted">An unexpected error occurred. You can try again — if it keeps happening, please let us know.</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-subtle">Ref: {error.digest}</p>}
      <Button className="mt-8" onClick={reset}>Try again</Button>
    </main>
  );
}
