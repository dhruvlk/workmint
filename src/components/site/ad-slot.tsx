"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AdCreative } from "@/lib/data/types";
import { useConsent } from "@/components/site/consent";
import { cn } from "@/lib/utils";

function pick(ads: AdCreative[]): AdCreative[] {
  if (!ads.length) return [];
  const max = ads[0].placement_max || 1;
  const rotation = ads[0].placement_rotation;
  if (rotation === "priority") return ads.slice(0, max);
  const pool = [...ads];
  const chosen: AdCreative[] = [];
  while (chosen.length < max && pool.length) {
    let idx: number;
    if (rotation === "random") idx = Math.floor(Math.random() * pool.length);
    else {
      const total = pool.reduce((s, a) => s + (a.weight || 1), 0);
      let r = Math.random() * total;
      idx = pool.findIndex((a) => (r -= a.weight || 1) < 0);
      if (idx < 0) idx = 0;
    }
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

function track(ad: AdCreative, event: "impression") {
  const body = JSON.stringify({ adId: ad.ad_id, placement: ad.placement_key, event });
  try {
    if (!navigator.sendBeacon?.("/api/track/ad", new Blob([body], { type: "application/json" }))) {
      fetch("/api/track/ad", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    }
  } catch {}
}

const clickHref = (ad: AdCreative) => `/api/ads/click?ad=${ad.ad_id}&p=${encodeURIComponent(ad.placement_key)}`;

function Creative({ ad, adsenseClient, marketingConsent }: { ad: AdCreative; adsenseClient?: string; marketingConsent: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const insRef = useRef<HTMLModElement>(null);

  // Viewable impression: ≥50% visible for ≥1s (IAB-style), once per mount.
  useEffect(() => {
    const el = ref.current;
    if (!el || ad.ad_type === "adsense") return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let done = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (done) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          timer = setTimeout(() => {
            done = true;
            track(ad, "impression");
            io.disconnect();
          }, 1000);
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0, 0.5, 1] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [ad]);

  useEffect(() => {
    if (ad.ad_type !== "adsense" || !marketingConsent || !adsenseClient || !insRef.current) return;
    try {
      ((window as unknown as { adsbygoogle: unknown[] }).adsbygoogle ||= []).push({});
    } catch {}
  }, [ad.ad_type, marketingConsent, adsenseClient]);

  const linkProps = ad.has_destination
    ? { href: clickHref(ad), target: "_blank", rel: "sponsored nofollow noopener noreferrer" }
    : null;

  if (ad.ad_type === "adsense") {
    if (!adsenseClient || !marketingConsent || !ad.adsense_slot) return null;
    return (
      <ins
        ref={insRef}
        className="adsbygoogle block"
        style={{ display: "block" }}
        data-ad-client={adsenseClient}
        data-ad-slot={ad.adsense_slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    );
  }

  if (ad.ad_type === "html" && ad.html_code) {
    return <div ref={ref} className="[&_a]:text-brand [&_img]:mx-auto [&_img]:rounded-md" dangerouslySetInnerHTML={{ __html: ad.html_code }} />;
  }

  if (ad.ad_type === "native" || ad.ad_type === "sponsored_card") {
    const Inner = (
      <div className="flex flex-col gap-4 rounded-md bg-bg-elevated p-3 text-left transition-colors hover:bg-surface sm:flex-row sm:items-center">
        {ad.image_url && (
          // eslint-disable-next-line @next/next/no-img-element -- advertiser assets may live on any host
          <img src={ad.image_url} alt={ad.alt_text ?? ""} loading="lazy" className="aspect-[16/10] w-full rounded-[var(--radius-img)] object-cover sm:w-44" />
        )}
        <div className="min-w-0 flex-1">
          <p className="kicker text-accent">Sponsored · {ad.sponsor_label ?? ad.advertiser_name}</p>
          {ad.headline && <p className="mt-1.5 font-serif text-[1.125rem] font-medium leading-snug text-ink">{ad.headline}</p>}
          {ad.body && <p className="mt-1 line-clamp-2 text-sm text-muted">{ad.body}</p>}
          {ad.cta_label && <span className="mt-2 inline-block text-sm font-medium text-ink underline decoration-border-strong underline-offset-4">{ad.cta_label} →</span>}
        </div>
      </div>
    );
    return <div ref={ref}>{linkProps ? <a {...linkProps}>{Inner}</a> : Inner}</div>;
  }

  if (ad.ad_type === "promo_banner") {
    const Inner = (
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center text-[13px]">
        {ad.headline && <span className="font-medium">{ad.headline}</span>}
        {ad.body && <span className="opacity-80">{ad.body}</span>}
        {ad.cta_label && <span className="underline underline-offset-2">{ad.cta_label}</span>}
      </div>
    );
    return <div ref={ref}>{linkProps ? <a {...linkProps} className="block">{Inner}</a> : Inner}</div>;
  }

  // image
  if (!ad.image_url) return null;
  const img = (
    <picture>
      {ad.mobile_image_url && <source media="(max-width: 640px)" srcSet={ad.mobile_image_url} />}
      <img src={ad.image_url} alt={ad.alt_text ?? `Advertisement from ${ad.advertiser_name ?? "a partner"}`} loading="lazy" className="mx-auto h-auto max-w-full rounded-[var(--radius-img)]" />
    </picture>
  );
  return <div ref={ref}>{linkProps ? <a {...linkProps} className="block">{img}</a> : img}</div>;
}

export function AdSlot({
  ads,
  className,
  label = true,
  adsenseClient,
  consentRequired = true,
  variant = "default",
}: {
  ads?: AdCreative[];
  className?: string;
  label?: boolean;
  adsenseClient?: string;
  consentRequired?: boolean;
  variant?: "default" | "banner";
}) {
  const [chosen, setChosen] = useState<AdCreative[]>([]);
  const consent = useConsent(consentRequired);
  const key = useMemo(() => (ads ?? []).map((a) => a.ad_id).join(","), [ads]);

  // Selection happens on the client so cached (ISR) pages still rotate creatives.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- randomised rotation must run client-side
    setChosen(pick(ads ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!chosen.length) return null;
  const visible = chosen.filter((a) => a.ad_type !== "adsense" || (adsenseClient && consent.marketing));
  if (!visible.length) return null;

  if (variant === "banner") {
    return (
      <aside aria-label="Advertisement" className={cn("chrome-hide border-b border-border bg-surface-muted text-ink [&_a]:hover:text-brand", className)}>
        {visible.map((ad) => (
          <Creative key={ad.ad_id} ad={ad} adsenseClient={adsenseClient} marketingConsent={consent.marketing} />
        ))}
      </aside>
    );
  }

  return (
    <aside aria-label="Advertisement" className={cn("chrome-hide ad-inline not-prose", className)}>
      {label && (
        <p className="mb-2 flex items-center gap-3 text-[10.5px] font-medium uppercase tracking-[0.16em] text-subtle">
          Advertisement <span aria-hidden className="h-px flex-1 bg-border" />
        </p>
      )}
      <div className="rounded-[var(--radius-card)] bg-surface-muted p-3">
        <div className="space-y-4">
          {visible.map((ad) => (
            <Creative key={ad.ad_id} ad={ad} adsenseClient={adsenseClient} marketingConsent={consent.marketing} />
          ))}
        </div>
      </div>
    </aside>
  );
}
