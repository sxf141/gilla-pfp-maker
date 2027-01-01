// /about/ — what this maker is, what it deliberately does not do, and who
// runs it. The page reads straight from content/about.json in that file's
// section order and closes back at the editor. No wording of its own: page
// words come from the content file, chrome words from lib/ui-strings.ts.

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

export default function AboutPage({ route, content, config }: {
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
