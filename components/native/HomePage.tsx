// / — the maker's home. The fur-code editor is the first screen (the approved
// comp's composition): code in, coat out, round-crop check, square PNG saved
// on the visitor's own device. The sections below come from content/home.json
// in that file's order; the color section's swatch aside is drawn by the
// tool's own color math, not a picture.

import { HeroTool, Section, Points, Cards, inline } from "../Layout";
import FurCodeEditor, { EDITOR_OPTIONS } from "./FurCodeEditor";
import { ProseSection, FaqSection, ToolClosing, type PageSection, type PageFaq } from "./parts";
import { SiteShell } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";
import { furCodeToHex } from "../../lib/fur-art";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";

const SWATCH_CODES = ["049", "371", "208"];

export default function HomePage({ route, content, config }: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = uiStringsFor(config.language);
  const sections = content.sections as unknown as PageSection[];
  const faq = (content.faq ?? []) as unknown as PageFaq[];
  return (
    <SiteShell>
      <HeroTool id="tool" title={content.h1} intro={content.heroText}>
        <FurCodeEditor strings={strings.editor} options={EDITOR_OPTIONS} />
      </HeroTool>
      {sections.map((section) => {
        if (section.id === "color-and-look") {
          return (
            <Section
              key={section.id}
              id={section.id}
              title={section.title}
              aside={
                <div className="ss-swatch-aside">
                  <div className="ss-swatch-row" aria-hidden="true">
                    {SWATCH_CODES.map((code) => (
                      <span key={code} className="ss-swatch-chip" style={{ background: furCodeToHex(code) ?? "var(--surface-alt)" }}>
                        <i>{code}</i>
                      </span>
                    ))}
                  </div>
                  <small className="ss-swatch-note">{strings.editor.swatchNote}</small>
                </div>
              }
            >
              {section.body ? inline(section.body) : null}
              {section.items?.length ? (
                <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
              ) : null}
            </Section>
          );
        }
        if (section.id === "crop-and-export") {
          return (
            <Section key={section.id} id={section.id} title={section.title} band>
              {section.body ? inline(section.body) : null}
              <Cards>
                {(section.items ?? []).map((item) => (
                  <div key={item.title} className="ss-fact-card">
                    <h3>{item.title}</h3>
                    <p>{inline(item.body)}</p>
                  </div>
                ))}
              </Cards>
            </Section>
          );
        }
        if (section.id === "faq") {
          return <FaqSection key={section.id} faq={faq} title={section.title} lead={section.body} />;
        }
        return <ProseSection key={section.id} section={section} />;
      })}
      {!sections.some((section) => section.id === "faq") && faq.length ? (
        <FaqSection faq={faq} title={strings.legal.faqTitle} />
      ) : null}
      <ToolClosing title={strings.closing.title} line={strings.closing.line} action={strings.closing.action} href="#tool" />
    </SiteShell>
  );
}
