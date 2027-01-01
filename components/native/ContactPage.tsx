// /contact/ — the message form is the page's task, so it sits directly under
// the hero and posts to the site's Worker route, which stores the row for the
// owner's inbox. What to write and what the owner cannot help with come from
// content/contact.json in that file's order.

import { Section } from "../Layout";
import { SiteShell } from "../site/SiteChrome";
import { ContactForm } from "../site/ContactForm";
import {
  PageHero,
  ProseSection,
  FaqSection,
  ToolClosing,
  type PageSection,
  type PageFaq,
} from "./parts";
import { uiStringsFor } from "../../lib/ui-strings";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";

export default function ContactPage({ route, content, config }: {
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
      <PageHero h1={content.h1} lead={content.heroText} />
      <Section id="message" band>
        <ContactForm strings={strings.contact} path={route.path} />
      </Section>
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
