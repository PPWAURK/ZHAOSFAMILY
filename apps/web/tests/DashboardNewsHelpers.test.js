import ReactTestRenderer from "react-test-renderer";
import {
  formatDate,
  getAttachmentMediaKind,
  getBackendCategory,
  getBoardCategory,
  getFeaturedMedia,
  groupPostsByColumn,
  parseTags,
  sortPosts,
} from "@/features/dashboard/components/dashboardNewsHelpers";
import { renderRichBody } from "@/features/dashboard/components/dashboardNewsRichBody";

jest.mock("@/features/dashboard/services/dashboardNewsApi", () => ({
  getDashboardNewsAttachmentUrl: (key) => `/media/${key}`,
}));

test("maps backend categories to board columns and back", () => {
  expect(getBoardCategory("people")).toBe("congrats");
  expect(getBoardCategory("quality")).toBe("issues");
  expect(getBoardCategory("operations")).toBe("news");
  expect(getBackendCategory("congrats")).toBe("people");
  expect(getBackendCategory("unknown")).toBe("operations");
});

test("groups posts by column", () => {
  const groups = groupPostsByColumn([
    { id: "1", category: "people" },
    { id: "2", category: "quality" },
    { id: "3", category: "other" },
  ]);

  expect(groups.congrats.map((post) => post.id)).toEqual(["1"]);
  expect(groups.issues.map((post) => post.id)).toEqual(["2"]);
  expect(groups.news.map((post) => post.id)).toEqual(["3"]);
});

test("parses tags: trims, strips hashes, drops empties, caps at 8", () => {
  expect(parseTags(" #a, b ,,##c ")).toEqual(["a", "b", "c"]);
  expect(parseTags("1,2,3,4,5,6,7,8,9,10")).toHaveLength(8);
});

test("sorts posts by newest, oldest and title", () => {
  const posts = [
    { title: "b", createdAt: "2026-01-02" },
    { title: "a", createdAt: "2026-01-03" },
    { title: "c", createdAt: "2026-01-01" },
  ];

  expect(sortPosts(posts, "en", "newest").map((p) => p.title)).toEqual(["a", "b", "c"]);
  expect(sortPosts(posts, "en", "oldest").map((p) => p.title)).toEqual(["c", "b", "a"]);
  expect(sortPosts(posts, "en", "title").map((p) => p.title)).toEqual(["a", "b", "c"]);
});

test("formats dates defensively", () => {
  expect(formatDate(null)).toBe("-");
  expect(formatDate("not a date")).toBe("not a date");
  expect(formatDate("2026-12-01T10:00:00.000Z")).toBe("2026-12-01");
});

test("detects attachment media kinds and picks featured media", () => {
  expect(getAttachmentMediaKind({ name: "a.png", mimeType: "" })).toBe("image");
  expect(getAttachmentMediaKind({ name: "a.mp4", mimeType: "" })).toBe("video");
  expect(getAttachmentMediaKind({ name: "a.bin", mimeType: "application/pdf" })).toBe("pdf");
  expect(getAttachmentMediaKind({ name: "a.txt", mimeType: "text/plain" })).toBeNull();

  const withAttachment = getFeaturedMedia({
    title: "t",
    body: "",
    attachment: { name: "a.png", mimeType: "image/png", objectKey: "k", href: "/h" },
  });
  expect(withAttachment).toMatchObject({ kind: "attachment", mediaKind: "image", objectKey: "k" });

  const withBodyImage = getFeaturedMedia({
    title: "t",
    body: "intro\n![alt](https://example.com/x.png)",
    attachment: null,
  });
  expect(withBodyImage).toMatchObject({ kind: "body", src: "https://example.com/x.png" });
  expect(getFeaturedMedia({ title: "t", body: "plain", attachment: null })).toBeNull();
});

test("renders rich body blocks and groups consecutive list items", async () => {
  const body = ["# Title", "## Heading", "> quote", "1. one", "2. two", "- x", "para"].join("\n");
  const styles = new Proxy({}, { get: (_t, key) => String(key) });

  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<div>{renderRichBody(body, styles)}</div>);
  });
  const tree = renderer.toJSON();
  const tags = tree.children.map((node) => node.type);

  expect(tags).toEqual(["h2", "h3", "blockquote", "ol", "ul", "p"]);
  expect(tree.children[3].children).toHaveLength(2);
});
