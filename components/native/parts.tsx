// Shared parts for the inner pages: the hero band, a section renderer that
// speaks the content files' shape (body with markdown links, items, steps,
// table), the dated-table renderer, and the close-out that returns to the
// tool. Page words come from content/*.json; any wording this code adds
// itself arrives as props from lib/ui-strings.ts keys.

import { uiStringsFor } from "../../lib/ui-strings";
import { Section, Points, Faq, Closing } from "../Layout";

export type PageCta = { label: string; href: string; primary?: boolean };
export type PageItem = { title: string; body: string };
export type PageTableRow = { cells: string[]; sourceUrl?: string };
export type PageTable = {
  caption?: string;
  columns?: string[];
  rows: (PageTableRow | string[])[];
  lastCheckedAt?: string;
};
export type PageSection = {
  id: string;
  title: string;
  body?: string;
  items?: PageItem[];
  steps?: PageItem[];
  table?: PageTable;
};
export type PageFaq = { question: string; answer: string };

/** The h1 band every inner page opens with, plus its approved CTAs. */
export function PageHero({ h1, lead, ctas }: { h1: React.ReactNode; lead?: React.ReactNode; ctas?: PageCta[] }) {
  return (
    <section className="ss-hero ss-lines">
      <div className="ss-container">
        <h1>{h1}</h1>
        {lead ? <p className="ss-hero-lead">{lead}</p> : null}
        {ctas && ctas.length ? (
          <div className="ss-hero-actions">
            {ctas.map((cta) => (
              <a key={`${cta.href} ${cta.label}`} href={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"}>
                {cta.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * One content section: title heading, body paragraphs with [text](href)
 * links resolved, then items or steps as points, then the section's table.
 * Sections render in the order content/*.json lists them.
 */
export function ProseSection({ section }: { section: PageSection }) {
  const steps = section.steps ?? [];
  const items = section.items ?? [];
  return (
    <Section id={section.id} title={section.title}>
      {section.body ? section.body : null}
      {steps.length ? <Points ordered items={steps.map((step) => ({ title: step.title, text: step.body }))} /> : null}
      {items.length ? <Points items={items.map((item) => ({ title: item.title, text: item.body }))} /> : null}
      {section.table ? <DataTable
          table={section.table}
          rowHeaderLabel={uiStringsFor("en").legal.rowHeader}
          checkedTemplate={(date) => uiStringsFor("en").legal.checkedLine.replace("{date}", date)}
        /> : null}
    </Section>
  );
}

/**
 * The site's dated tables (pricing compare, refund windows): scroll frame,
 * first column as row headers, the check date and the compared source shown
 * once under the table so a cited price always carries its link.
 */
export function DataTable({ table, rowHeaderLabel, checkedTemplate }: {
  table: PageTable;
  rowHeaderLabel: string;
  checkedTemplate: (date: string) => React.ReactNode;
}) {
  const columns = table.columns ?? [];
  const rows = table.rows ?? [];
  const source = rows
    .map((row) => (Array.isArray(row) ? null : row.sourceUrl))
    .find((url): url is string => Boolean(url));
  return (
    <figure className="ss-table-wrap">
      <div className="ss-scroll">
        <table className="ss-table">
          {table.caption ? <caption className="ss-table-caption">{table.caption}</caption> : null}
          <thead>
            <tr>
              <th scope="col"><span className="ss-sr">{rowHeaderLabel}</span></th>
              {columns.map((column) => (
                <th key={column} scope="col">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const cells = Array.isArray(row) ? row : row.cells;
              return (
                <tr key={index}>
                  {cells.map((cell, cellIndex) =>
                    cellIndex === 0 ? (
                      <th key={cellIndex} scope="row">{cell}</th>
                    ) : (
                      <td key={cellIndex}>{cell}</td>
                    ),
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <figcaption className="ss-table-note">
        {source ? <a href={source} rel="noopener">{new URL(source).host}</a> : null}
        {source && table.lastCheckedAt ? <span aria-hidden="true"> · </span> : null}
        {table.lastCheckedAt ? checkedTemplate(table.lastCheckedAt) : null}
      </figcaption>
    </figure>
  );
}

/** The page's FAQ, when the content file has one; the section's body rides as the lead. */
export function FaqSection({ faq, title, lead }: { faq: PageFaq[]; title: string; lead?: React.ReactNode }) {
  if (!faq.length) return null;
  return (
    <Section id="faq" title={title} lead={lead}>
      <Faq items={faq} />
    </Section>
  );
}

/** Close-out band that returns to the free editor; href lets the page that holds the tool link back to it in place. */
export function ToolClosing({ title, line, action, href = "/" }: { title: string; line: string; action: string; href?: string }) {
  return (
    <Closing
      id="back-to-tool"
      title={title}
      line={line}
      action={<a className="ss-primary" href={href}>{action}</a>}
    />
  );
}
