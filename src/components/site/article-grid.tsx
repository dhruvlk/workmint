import type { ArticleCard } from "@/lib/data/types";
import { StandardCard, SponsoredCard } from "@/components/site/article-cards";
import { Stagger, StaggerItem } from "@/components/site/reveal";
import { EmptyState } from "@/components/site/empty-state";

export function ArticleGrid({ items, emptyTitle = "Nothing here yet", emptyDescription, insertAfter, insert }: {
  items: ArticleCard[]; emptyTitle?: string; emptyDescription?: string; insertAfter?: number; insert?: React.ReactNode;
}) {
  if (!items.length) return <EmptyState title={emptyTitle} description={emptyDescription} />;
  return (
    <Stagger className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((a, i) => (
        <StaggerItemWithInsert key={a.id} show={insertAfter !== undefined && i === insertAfter && !!insert} insert={insert}>
          {a.sponsored ? <SponsoredCard a={a} /> : <StandardCard a={a} priority={i < 3} />}
        </StaggerItemWithInsert>
      ))}
    </Stagger>
  );
}

function StaggerItemWithInsert({ children, show, insert }: { children: React.ReactNode; show: boolean; insert?: React.ReactNode }) {
  return (
    <>
      <StaggerItem>{children}</StaggerItem>
      {show && <div className="sm:col-span-2 lg:col-span-3">{insert}</div>}
    </>
  );
}
