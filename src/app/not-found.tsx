import { ArrowLink } from "@/components/ui/arrow-link";

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-[70dvh] flex-col bg-bg px-6">
      <div className="flex flex-1 flex-col items-center justify-center py-20 text-center">
        <p className="kicker text-brand">Error 404</p>
        <h1 className="display mt-4 max-w-xl text-[2.75rem] leading-[1.05] text-ink sm:text-[3.5rem]">This page has <em className="italic">wandered off</em></h1>
        <p className="mt-4 max-w-md font-serif text-[1.125rem] leading-relaxed text-muted">The link may be broken, or the article may have moved. Try searching, or head back to the front page.</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <ArrowLink href="/" tone="solid">Back to home</ArrowLink>
          <ArrowLink href="/search">Search articles</ArrowLink>
        </div>
      </div>
    </main>
  );
}
