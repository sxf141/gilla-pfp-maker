// /pricing/ — scannable plan cards on a monthly/yearly switch, the honest
// buying note for this free-first launch (checkout is switched off, so no buy
// button renders anywhere), the compare table with its cited source and check
// date, and the FAQ. Plan words come verbatim from content/pricing.json; the
// price slots and period labels are the site's own strings.

import { Section, Plans, PlanCard } from "../Layout";
import { SiteShell } from "../site/SiteChrome";
import {
  PageHero,
  ProseSection,
  FaqSection,
  DataTable,
  ToolClosing,
  type PageSection,
  type PageFaq,
  type PageTable,
} from "./parts";
import { uiStringsFor } from "../../lib/ui-strings";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";

export default function PricingPage({ route, content, config }: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = uiStringsFor(config.language);
  const sections = content.sections as unknown as PageSection[];
  const plansSection = sections.find((section) => section.id === "plans");
  const items = plansSection?.items ?? [];
  const card = (index: number) => items[index] ?? { title: "", body: "" };
  const faq = (content.faq ?? []) as unknown as PageFaq[];
  const hasFaqSection = sections.some((section) => section.id === "faq");
  return (
    <SiteShell>
      <PageHero h1={content.h1} lead={content.heroText} />
      {plansSection ? (
        <Section id="plans" title={plansSection.title} lead={plansSection.body}>
          <Plans
            periods={{
              month: strings.pricing.monthLabel,
              year: strings.pricing.yearLabel,
              label: strings.pricing.periodsLabel,
            }}
            defaultPeriod="month"
          >
            <PlanCard name={card(0).title} price={strings.pricing.prices.free} terms={card(0).body} />
            <PlanCard
              name={card(1).title}
              price={strings.pricing.prices.proMonth}
              period={strings.pricing.perMonth}
              billing="month"
              terms={card(1).body}
            />
            <PlanCard
              name={card(2).title}
              price={strings.pricing.prices.proYear}
              period={strings.pricing.perYear}
              billing="year"
              terms={card(2).body}
            />
            <PlanCard name={card(3).title} price={strings.pricing.prices.pack10} period={strings.pricing.oneTime} terms={card(3).body} />
            <PlanCard name={card(4).title} price={strings.pricing.prices.pack30} period={strings.pricing.oneTime} featured terms={card(4).body} />
          </Plans>
          <p className="ss-plan-note">{strings.pricing.salesPausedNote}</p>
        </Section>
      ) : null}
      {sections.map((section) => {
        if (section.id === "plans") return null;
        if (section.table) {
          return (
            <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
              <DataTable
                table={section.table as unknown as PageTable}
                rowHeaderLabel={strings.pricing.compareRowHeader}
                checkedTemplate={(date) => strings.pricing.checkedLine.replace("{date}", date)}
              />
            </Section>
          );
        }
        if (section.id === "faq") {
          return <FaqSection key={section.id} faq={faq} title={section.title} lead={section.body} />;
        }
        return <ProseSection key={section.id} section={section} />;
      })}
      {!hasFaqSection && faq.length ? <FaqSection faq={faq} title={strings.pricing.faqTitle} /> : null}
      <ToolClosing title={strings.closing.title} line={strings.closing.line} action={strings.closing.action} />
    </SiteShell>
  );
}
