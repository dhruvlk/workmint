"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Script from "next/script";
import { AnimatePresence, motion } from "motion/react";
import { Cookie } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export interface Integrations {
  ga4_measurement_id: string;
  gtm_container_id: string;
  google_ads_id: string;
  google_ads_conversion_label: string;
  meta_pixel_id: string;
  clarity_project_id: string;
  adsense_client_id: string;
  consent_required: boolean;
}

type Consent = { analytics: boolean; marketing: boolean; decided: boolean };
const KEY = "wm-consent";
const EMPTY: Consent = { analytics: false, marketing: false, decided: false };

// --- tiny external store so any component can read consent ----------------
let current: Consent = EMPTY;
const listeners = new Set<() => void>();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    current = raw ? { ...EMPTY, ...JSON.parse(raw), decided: true } : EMPTY;
  } catch {
    current = EMPTY;
  }
}
function save(next: Consent) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify({ analytics: next.analytics, marketing: next.marketing, at: Date.now() }));
    document.cookie = `${KEY}=${next.analytics ? "a" : ""}${next.marketing ? "m" : ""}; path=/; max-age=${60 * 60 * 24 * 180}; SameSite=Lax`;
  } catch {}
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
let loaded = false;
function getSnapshot() {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    load();
  }
  return current;
}

export function useConsent(required = true): Consent {
  const c = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  return required ? c : { analytics: true, marketing: true, decided: true };
}

export function CookieSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event("wm:open-consent"))}
      className="link-underline text-[14px] text-ink-soft hover:text-ink"
    >
      Cookie settings
    </button>
  );
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function ConsentManager({ integrations }: { integrations: Integrations }) {
  const consent = useConsent(integrations.consent_required);
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState({ analytics: false, marketing: false });
  const [showPrefs, setShowPrefs] = useState(false);

  const hasAnalytics = Boolean(integrations.ga4_measurement_id || integrations.gtm_container_id || integrations.clarity_project_id);
  const hasMarketing = Boolean(integrations.meta_pixel_id || integrations.google_ads_id || integrations.adsense_client_id);
  const needsBanner = integrations.consent_required && (hasAnalytics || hasMarketing);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- decide banner visibility after reading stored consent
    if (needsBanner && !consent.decided) setOpen(true);
    const onOpen = () => {
      setPrefs({ analytics: consent.analytics, marketing: consent.marketing });
      setShowPrefs(true);
      setOpen(true);
    };
    window.addEventListener("wm:open-consent", onOpen);
    return () => window.removeEventListener("wm:open-consent", onOpen);
  }, [needsBanner, consent.decided, consent.analytics, consent.marketing]);

  // Push consent mode updates for Google tags.
  useEffect(() => {
    if (typeof window.gtag !== "function") return;
    window.gtag("consent", "update", {
      analytics_storage: consent.analytics ? "granted" : "denied",
      ad_storage: consent.marketing ? "granted" : "denied",
      ad_user_data: consent.marketing ? "granted" : "denied",
      ad_personalization: consent.marketing ? "granted" : "denied",
    });
  }, [consent.analytics, consent.marketing]);

  const decide = useCallback((next: { analytics: boolean; marketing: boolean }) => {
    save({ ...next, decided: true });
    setOpen(false);
    setShowPrefs(false);
  }, []);

  const usesGoogle = Boolean(integrations.ga4_measurement_id || integrations.gtm_container_id || integrations.google_ads_id);

  return (
    <>
      {usesGoogle && (
        <Script id="gtag-consent-default" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',wait_for_update:500});`}
        </Script>
      )}

      {/* Analytics (only after consent) */}
      {consent.analytics && integrations.gtm_container_id && (
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(integrations.gtm_container_id)});`}
        </Script>
      )}
      {(consent.analytics && integrations.ga4_measurement_id) || (consent.marketing && integrations.google_ads_id) ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(integrations.ga4_measurement_id || integrations.google_ads_id)}`}
            strategy="afterInteractive"
          />
          <Script id="gtag-config" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());` +
              (consent.analytics && integrations.ga4_measurement_id ? `gtag('config',${JSON.stringify(integrations.ga4_measurement_id)},{anonymize_ip:true});` : "") +
              (consent.marketing && integrations.google_ads_id ? `gtag('config',${JSON.stringify(integrations.google_ads_id)});` : "")}
          </Script>
        </>
      ) : null}
      {consent.analytics && integrations.clarity_project_id && (
        <Script id="clarity" strategy="lazyOnload">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",${JSON.stringify(integrations.clarity_project_id)});`}
        </Script>
      )}

      {/* Marketing (only after consent) */}
      {consent.marketing && integrations.meta_pixel_id && (
        <Script id="meta-pixel" strategy="lazyOnload">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(integrations.meta_pixel_id)});fbq('track','PageView');`}
        </Script>
      )}
      {consent.marketing && integrations.adsense_client_id && (
        <Script
          id="adsense"
          strategy="lazyOnload"
          crossOrigin="anonymous"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(integrations.adsense_client_id)}`}
        />
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-modal="false"
            aria-labelledby="consent-title"
            className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-[var(--radius-card)] border border-border bg-bg-elevated p-5 shadow-[var(--shadow-lg)] sm:inset-x-auto sm:right-5 sm:bottom-5"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand"><Cookie className="size-4" /></span>
              <div className="min-w-0">
                <h2 id="consent-title" className="font-display text-lg text-ink">Your privacy, your choice</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  We use essential storage to run the site and cookieless, first-party analytics. With your permission we’ll also use
                  optional analytics and advertising tools. <Link href="/cookie-policy" className="underline underline-offset-2">Learn more</Link>.
                </p>
              </div>
            </div>
            {showPrefs && (
              <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface p-4">
                <label className="flex items-center justify-between gap-4 text-sm"><span><strong className="text-ink">Essential</strong><br /><span className="text-muted">Always on — required for the site to work.</span></span><Switch checked disabled aria-label="Essential cookies" /></label>
                <label className="flex items-center justify-between gap-4 text-sm"><span><strong className="text-ink">Analytics</strong><br /><span className="text-muted">Helps us understand what readers find useful.</span></span><Switch checked={prefs.analytics} onCheckedChange={(v) => setPrefs((p) => ({ ...p, analytics: v }))} aria-label="Analytics cookies" /></label>
                <label className="flex items-center justify-between gap-4 text-sm"><span><strong className="text-ink">Marketing</strong><br /><span className="text-muted">Measures and personalises advertising.</span></span><Switch checked={prefs.marketing} onCheckedChange={(v) => setPrefs((p) => ({ ...p, marketing: v }))} aria-label="Marketing cookies" /></label>
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {showPrefs ? (
                <Button size="sm" onClick={() => decide(prefs)}>Save preferences</Button>
              ) : (
                <>
                  <Button size="sm" onClick={() => decide({ analytics: true, marketing: true })}>Accept all</Button>
                  <Button size="sm" variant="secondary" onClick={() => decide({ analytics: false, marketing: false })}>Reject optional</Button>
                  <Button size="sm" variant="ghost" onClick={() => setShowPrefs(true)}>Customise</Button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
