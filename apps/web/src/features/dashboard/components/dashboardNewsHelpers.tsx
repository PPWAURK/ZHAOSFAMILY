import type { ReactNode } from "react";

import { getDashboardNewsAttachmentUrl } from "@/features/dashboard/services/dashboardNewsApi";
import type { DashboardNewsPost } from "@/features/dashboard/types/dashboardNews";

export type ColumnKey = "news" | "congrats" | "issues";
type NewsAttachment = NonNullable<DashboardNewsPost["attachment"]>;
export type FeaturedMedia =
  | {
      kind: "attachment";
      alt: string;
      href: string;
      mediaKind: "image" | "video" | "pdf";
      objectKey: string;
    }
  | { kind: "body"; alt: string; src: string };

export const DRAFT_STORAGE_PREFIX = "zhao_dashboard_news_draft";
export const BOARD_CATEGORY_TO_BACKEND_CATEGORY = {
  news: "operations",
  congrats: "people",
  issues: "quality",
};

export function resolveColumn(category: string): ColumnKey {
  if (category === "people") return "congrats";
  if (category === "quality") return "issues";
  return "news";
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toISOString().slice(0, 10);
}

export function parseTags(tagsInput: string): string[] {
  return tagsInput
    .split(",")
    .map((tag) => tag.trim().replace(/^#+/, ""))
    .filter(Boolean)
    .slice(0, 8);
}

export function sortPosts(
  posts: DashboardNewsPost[],
  lang: string,
  sortKey: string,
): DashboardNewsPost[] {
  return [...posts].sort((left, right) => {
    if (sortKey === "oldest") {
      return String(left.createdAt).localeCompare(String(right.createdAt));
    }

    if (sortKey === "title") {
      return left.title.localeCompare(right.title, lang);
    }

    return String(right.createdAt).localeCompare(String(left.createdAt));
  });
}

export function groupPostsByColumn(
  posts: DashboardNewsPost[],
): Record<ColumnKey, DashboardNewsPost[]> {
  return posts.reduce(
    (groups, post) => {
      groups[resolveColumn(post.category)].push(post);
      return groups;
    },
    { news: [], congrats: [], issues: [] } as Record<ColumnKey, DashboardNewsPost[]>,
  );
}

export function getDraftStorageKey(userId: string | number): string {
  return `${DRAFT_STORAGE_PREFIX}_${userId}`;
}

export function getBoardCategory(category: string): ColumnKey {
  return resolveColumn(category);
}

export function getBackendCategory(boardCategory: string): string {
  return (
    (BOARD_CATEGORY_TO_BACKEND_CATEGORY as Record<string, string>)[boardCategory] || "operations"
  );
}

export function getPostCategoryLabel(
  copy: { categories: Record<string, string> },
  category: string,
): string {
  return copy.categories[getBoardCategory(category)] || category;
}

export function parseMarkdownImageLine(line: string): { alt: string; src: string } | null {
  const match = line.match(/^!\[([^\]]*)]\((https?:\/\/[^)\s]+)\)$/);

  if (!match) {
    return null;
  }

  return {
    alt: match[1] || "image",
    src: match[2],
  };
}

export function findFirstBodyImage(body: string): { alt: string; src: string } | null | undefined {
  return body
    .split("\n")
    .map((line) => parseMarkdownImageLine(line.trim()))
    .find(Boolean);
}

export function isImageAttachment(attachment: NewsAttachment | null | undefined): boolean {
  if (!attachment) {
    return false;
  }

  if (attachment.mimeType?.toLowerCase().startsWith("image/")) {
    return true;
  }

  return /\.(avif|gif|jpe?g|png|svg|webp)$/i.test(attachment.name || "");
}

export function getAttachmentMediaKind(
  attachment: NewsAttachment | null | undefined,
): "image" | "video" | "pdf" | null {
  const mimeType = attachment?.mimeType?.toLowerCase() || "";
  const fileName = attachment?.name || "";

  if (isImageAttachment(attachment)) {
    return "image";
  }

  if (mimeType.startsWith("video/") || /\.(m4v|mov|mp4|webm)$/i.test(fileName)) {
    return "video";
  }

  if (mimeType === "application/pdf" || /\.pdf$/i.test(fileName)) {
    return "pdf";
  }

  return null;
}

export function getFeaturedMedia(post: DashboardNewsPost): FeaturedMedia | null {
  const attachment = post.attachment;
  const attachmentKind = getAttachmentMediaKind(attachment);

  if (attachmentKind && attachment?.objectKey) {
    return {
      kind: "attachment",
      alt: attachment.name || post.title,
      href: attachment.href,
      mediaKind: attachmentKind,
      objectKey: attachment.objectKey,
    };
  }

  const bodyImage = findFirstBodyImage(post.body);

  if (bodyImage) {
    return {
      kind: "body",
      alt: bodyImage.alt || post.title,
      src: resolveDashboardMediaUrl(bodyImage.src),
    };
  }

  return null;
}

export function resolveDashboardMediaUrl(src: string): string {
  try {
    const url = new URL(src);
    const objectKey = url.searchParams.get("objectKey");

    return objectKey ? getDashboardNewsAttachmentUrl(objectKey) : src;
  } catch {
    return src;
  }
}

export function parseStyleAttributes(
  attributes: string,
): { fontSize: string; fontWeight: number } | null {
  const matchedSize = attributes.match(/(?:^|;)size=(\d+)(?:;|$)/);
  const matchedWeight = attributes.match(/(?:^|;)weight=(\d+)(?:;|$)/);
  const size = Number(matchedSize?.[1]);
  const weight = Number(matchedWeight?.[1]);

  if (
    !Number.isInteger(size) ||
    size < 12 ||
    size > 32 ||
    size % 2 !== 0 ||
    ![400, 500, 600, 700].includes(weight)
  ) {
    return null;
  }

  return { fontSize: `${size}px`, fontWeight: weight };
}

export function renderBasicInlineMarkdown(text: string, keyPrefix = ""): ReactNode[] | string {
  const tokens: ReactNode[] = [];
  const remaining = text;

  // Only the controlled inline syntax emitted by the editor is rendered.
  const pattern =
    /(\[\[zhao-underline\]\]([\s\S]*?)\[\[\/zhao-underline\]\]|\*\*(.+?)\*\*|\*(.+?)\*|\[(.+?)\]\((.+?)\)|(?:\\.|[^*[\]()])+)/g;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(remaining)) !== null) {
    const full = match[1];
    const key = `${keyPrefix}-${tokens.length}`;

    if (full.startsWith("[[zhao-underline]]")) {
      tokens.push(<u key={key}>{renderBasicInlineMarkdown(match[2], key)}</u>);
    } else if (full.startsWith("**") && full.endsWith("**")) {
      tokens.push(<strong key={key}>{match[3]}</strong>);
    } else if (full.startsWith("*") && full.endsWith("*")) {
      tokens.push(<em key={key}>{match[4]}</em>);
    } else if (full.startsWith("[")) {
      tokens.push(
        <a key={key} href={match[6]} target="_blank" rel="noreferrer">
          {match[5]}
        </a>,
      );
    } else {
      tokens.push(full);
    }
  }

  return tokens.length > 0 ? tokens : text;
}

export function renderInlineMarkdown(text: string): ReactNode[] | string {
  const stylePattern = /\[\[zhao-style:([^\]]+)\]\]([\s\S]*?)\[\[\/zhao-style\]\]/g;
  const elements: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = stylePattern.exec(text)) !== null) {
    const leadingText = text.slice(cursor, match.index);

    if (leadingText) {
      elements.push(...renderBasicInlineMarkdown(leadingText, `text-${elements.length}`));
    }

    const style = parseStyleAttributes(match[1]);

    if (style) {
      elements.push(
        <span key={`style-${elements.length}`} style={style}>
          {renderBasicInlineMarkdown(match[2], `style-${elements.length}`)}
        </span>,
      );
    } else {
      elements.push(match[0]);
    }

    cursor = stylePattern.lastIndex;
  }

  const trailingText = text.slice(cursor);

  if (trailingText) {
    elements.push(...renderBasicInlineMarkdown(trailingText, `text-${elements.length}`));
  }

  return elements.length > 0 ? elements : text;
}
