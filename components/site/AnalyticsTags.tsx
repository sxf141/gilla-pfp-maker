// Production measurement. Renders nothing (return null): the whole job runs in
// one effect, only on the production build, appending every tag Shipsite keeps
// current in lib/site-config.json (analyticsTags) to <head> — GA4, Google Tag
// Manager, Clarity, Cloudflare Web Analytics and Plausible. A preview build or
// an unconfigured tag never loads anything. The vendor bootstraps below are
// ordinary code, never script text.
//
// Every URL this file creates is one of the sanctioned measurement hosts in
// scripts/csp-script-hosts.mjs, which the production CSP already allows. The
// analytics ids here are the owner's public identifiers, read from the site
// config; no secret is named or stored in this file.

"use client";

import { useEffect } from "react";

import { siteConfig, type SiteConfig } from "../../lib/site-config";

type AnalyticsTags = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

type MeasurementWindow = {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  plausible?: (...args: unknown[]) => void;
};

let mounted = false;

export function AnalyticsTags(): null {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    if (mounted) return;
    const tags = (siteConfig as SiteConfig & { analyticsTags?: AnalyticsTags }).analyticsTags;
    if (!tags || typeof tags !== "object") return;
    mounted = true;

    const head = document.head;
    const w = window as unknown as MeasurementWindow;

    const added = new Set<string>();

    /** Appends one async tag script: deduplicated per src, so a remount or a
     *  second tag never loads the same bootstrap twice. */
    const addScript = (src: string, attrs?: Record<string, string>) => {
      if (added.has(src)) return;
      for (const existing of head.querySelectorAll("script[src]")) {
        if (existing.getAttribute("src") === src) {
          added.add(src);
          return;
        }
      }
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.dataset.shipsiteAnalytics = "";
      for (const [key, value] of Object.entries(attrs ?? {})) el.setAttribute(key, value);
      head.appendChild(el);
      added.add(src);
    };

    const ga4 = typeof tags.ga4 === "string" ? tags.ga4.trim() : "";
    const gtm = typeof tags.gtm === "string" ? tags.gtm.trim() : "";
    const clarity = typeof tags.clarity === "string" ? tags.clarity.trim() : "";
    const cloudflare = typeof tags.cloudflare === "string" ? tags.cloudflare.trim() : "";
    const plausible = tags.plausible ?? {};

    // GA4: the dataLayer + gtag bootstrap, then the gtag.js loader.
    if (ga4 && /^[A-Za-z0-9_-]+$/.test(ga4)) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag(...args: unknown[]) {
        (w.dataLayer as unknown[]).push(args);
      };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    // Google Tag Manager: the gtm.js start event, then the container loader.
    if (gtm && /^[A-Za-z0-9_-]+$/.test(gtm)) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }

    // Clarity: the queue stub, then the tag loader.
    if (clarity && /^[A-Za-z0-9_-]+$/.test(clarity)) {
      w.clarity =
        w.clarity ||
        function clarity(...args: unknown[]) {
          const fn = w.clarity as ((...args: unknown[]) => void) & { q?: unknown[] };
          fn.q = fn.q || [];
          fn.q.push(args);
        };
      addScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
    }

    // Cloudflare Web Analytics: the beacon with its token attribute.
    if (cloudflare) {
      addScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: cloudflare }),
      });
    }

    // Plausible: the src comes from the config (never written here); an
    // invalid or non-https URL is skipped, the domain rides on data-domain.
    if (typeof plausible.src === "string" && plausible.src) {
      try {
        const url = new URL(plausible.src);
        if (url.protocol === "https:") {
          addScript(plausible.src, {
            ...(typeof plausible.domain === "string" && plausible.domain
              ? { "data-domain": plausible.domain }
              : {}),
          });
        }
      } catch {
        // An unparseable configured URL contributes nothing.
      }
    }
  }, []);

  return null;
}
