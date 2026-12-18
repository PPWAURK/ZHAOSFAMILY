import type { ReactNode } from "react";

import {
  parseMarkdownImageLine,
  renderInlineMarkdown,
  resolveDashboardMediaUrl,
} from "@/features/dashboard/components/dashboardNewsHelpers";

export function renderRichBody(body: string, styles: Record<string, string>): ReactNode[] {
  const normalizedBody = body
    .replace(/\\n/g, "\n")
    .replace(/\r\n?/g, "\n")
    .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, "\n\n")
    .trim();
  const lines = normalizedBody ? normalizedBody.split("\n") : [];
  const elements: ReactNode[] = [];
  let listItems: ReactNode[] | null = null;
  let listType: "ol" | "ul" | null = null;

  function flushList(listIndex: number) {
    if (!listItems) {
      return;
    }

    const ListTag = listType === "ol" ? "ol" : "ul";
    const key = `list-${listIndex}`;

    elements.push(
      <ListTag key={key} className={styles.readerList}>
        {listItems}
      </ListTag>,
    );
    listItems = null;
    listType = null;
  }

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const trimmed = line.trim();
    const key = `${index}-${line.slice(0, 16)}`;

    if (!trimmed) {
      flushList(index);
      continue;
    }

    if (trimmed === "---") {
      flushList(index);
      elements.push(<hr key={key} className={styles.readerDivider} />);
      continue;
    }

    const imageMatch = parseMarkdownImageLine(trimmed);

    if (imageMatch) {
      flushList(index);
      elements.push(
        <figure key={key} className={styles.readerBodyImage}>
          <img src={resolveDashboardMediaUrl(imageMatch.src)} alt={imageMatch.alt} loading="lazy" />
        </figure>,
      );
      continue;
    }

    const titleMatch = trimmed.match(/^#\s+(.+)$/);

    if (titleMatch) {
      flushList(index);
      elements.push(
        <h2 key={key} className={styles.readerBodyTitle}>
          {renderInlineMarkdown(titleMatch[1])}
        </h2>,
      );
      continue;
    }

    const headingMatch = trimmed.match(/^##\s+(.+)$/);

    if (headingMatch) {
      flushList(index);
      elements.push(
        <h3 key={key} className={styles.readerBodyHeading}>
          {renderInlineMarkdown(headingMatch[1])}
        </h3>,
      );
      continue;
    }

    const quoteMatch = trimmed.match(/^>\s+(.+)$/);

    if (quoteMatch) {
      flushList(index);
      elements.push(
        <blockquote key={key} className={styles.readerQuote}>
          {renderInlineMarkdown(quoteMatch[1])}
        </blockquote>,
      );
      continue;
    }

    const calloutMatch = trimmed.match(/^:::callout\s+(.+)$/);

    if (calloutMatch) {
      flushList(index);
      elements.push(
        <aside key={key} className={styles.readerCallout} data-zhao-block="callout">
          {renderInlineMarkdown(calloutMatch[1])}
        </aside>,
      );
      continue;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);

    if (olMatch) {
      if (listType !== "ol") {
        flushList(index);
        listType = "ol";
        listItems = [];
      }

      const items = listItems as ReactNode[];

      items.push(<li key={items.length}>{renderInlineMarkdown(olMatch[1])}</li>);
      continue;
    }

    const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);

    if (ulMatch) {
      if (listType !== "ul") {
        flushList(index);
        listType = "ul";
        listItems = [];
      }

      const items = listItems as ReactNode[];

      items.push(<li key={items.length}>{renderInlineMarkdown(ulMatch[1])}</li>);
      continue;
    }

    flushList(index);
    elements.push(
      <p key={key} className={styles.readerBodyText}>
        {renderInlineMarkdown(line)}
      </p>,
    );
  }

  flushList(lines.length);

  return elements;
}
