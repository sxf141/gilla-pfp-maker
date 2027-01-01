// The reading pages (/privacy/, /terms/, /cookies/, /refund/): one component
// renders each policy from its own content file in that file's section order —
// hero band, sections, FAQ when the file carries one — and closes back at the
// editor. Page words come from the content file; the row-header label and the
// checked line under dated tables come from lib/ui-strings.ts.

import { SiteShell } from "../site/SiteChrome";
import {
  PageHero,
  ProseSection,
  FaqSection,
  ToolClosing,
  type PageSection,
  type PageFaq,
  type PageCta,
} from "./parts";
import { uiStringsFor } from "../../lib/ui-strings";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";

export default function LegalPage({ route, content, config }: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = uiStringsFor(config.language);
  const sections = content.sections as unknown as PageSection[];
  const faq = (content.faq ?? []) as unknown as PageFaq[];
  const hasFaqSection = sections.some((section) => section.id === "faq");
  return (
    <SiteShell>
      <PageHero h1={content.h1} lead={content.heroText} ctas={(content.ctas ?? []) as unknown as PageCta[]} />
      {sections.map((section) =>
        section.id === "faq" ? (
          <FaqSection key={section.id} faq={faq} title={section.title} lead={section.body} />
        ) : (
          <ProseSection key={section.id} section={section} />
        ),
      )}
      {!hasFaqSection && faq.length ? <FaqSection faq={faq} title={strings.legal.faqTitle} /> : null}
      <ToolClosing title={strings.closing.title} line={strings.closing.line} action={strings.closing.action} />
    </SiteShell>
  );
}
