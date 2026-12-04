import type { CmsPage } from "@/lib/data/types";
import { sanitizeRichText } from "@/lib/html";
import { formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/site/page-header";

export function CmsPageView({ page, children, aside, eyebrow }: { page: CmsPage; children?: React.ReactNode; aside?: React.ReactNode; eyebrow?: string }) {
  return (
    <>
      <PageHeader title={page.title} description={page.summary} eyebrow={eyebrow} />
      <div className="container-page">
        <div className={aside ? "grid gap-12 pb-16 lg:grid-cols-12" : "mx-auto max-w-[720px] pb-16"}>
          <div className={aside ? "lg:col-span-7" : ""}>
            <div className="prose-page" dangerouslySetInnerHTML={{ __html: sanitizeRichText(page.content_html) }} />
            {children}
            <p className="mt-12 border-t border-border pt-4 text-[13px] text-muted">Last updated {formatDate(page.updated_at)}</p>
          </div>
          {aside && <div className="lg:col-span-5">{aside}</div>}
        </div>
      </div>
    </>
  );
}
