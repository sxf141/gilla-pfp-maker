// The shared chrome. SiteHeader derives the active link from usePathname so
// aria-current never depends on a page passing its path; SiteFooter renders
// config.footerGroups in columns with config.footerNote verbatim, so every
// public page is one click away. No account and no buy action in the chrome:
// sign-in and checkout are off in this free-first launch.

"use client";

import { usePathname } from "next/navigation";
import { Header, Footer, Brand } from "../Layout";
import { siteConfig, type SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";
import { AnalyticsTags } from "./AnalyticsTags";

type NavLink = { label: string; href: string };

/** Skip link + header row (brand, approved nav with aria-current, drawer). */
export function SiteHeader({ config = siteConfig, locales, currentLocale, currentPath }: {
  config?: SiteConfig;
  locales?: unknown[];
  currentLocale?: string;
  currentPath?: string;
} = {}) {
  const pathname = usePathname();
  const strings = uiStringsFor(config.language).chrome;
  const active = currentPath ?? pathname ?? "/";
  const nav = (config.nav ?? []) as NavLink[];
  void locales;
  void currentLocale;
  return (
    <>
      <a className="ss-skip" href="#main">
        {strings.skipToContent}
      </a>
      <Header
        brand={<Brand name={config.brandName} logo={config.brandLogo} />}
        links={nav.map((link) => (
          <a
            key={link.href}
            href={link.href}
            aria-current={link.href === active ? "page" : undefined}
            aria-label={link.href === "/" ? strings.homeLinkAria : undefined}
          >
            {link.label}
          </a>
        ))}
        menuLabel={strings.menuLabel}
      />
    </>
  );
}

/** The footer, one column per config.footerGroups entry, the note verbatim. */
export function SiteFooter({ config = siteConfig }: { config?: SiteConfig } = {}) {
  const groups = (config.footerGroups ?? []) as { title: string; links: NavLink[] }[];
  return (
    <Footer smallprint={config.footerNote}>
      {groups.map((group) => (
        <nav key={group.title} className="ss-footer-group" aria-label={group.title}>
          <p className="ss-footer-head">{group.title}</p>
          {group.links.map((link) => (
            <a key={`${group.title}-${link.href}`} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
      ))}
    </Footer>
  );
}

/** Skip link + header + main#main + footer: the whole shell around a page's sections. */
export function SiteShell({ config, children }: { config?: SiteConfig; children: React.ReactNode }) {
  return (
    <>
      {/* Production measurement: renders nothing, loads the configured tags once. */}
      <AnalyticsTags />
      <SiteHeader config={config} />
      <main id="main">{children}</main>
      <SiteFooter config={config} />
    </>
  );
}
