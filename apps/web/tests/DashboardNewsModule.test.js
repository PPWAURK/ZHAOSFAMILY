import ReactTestRenderer from "react-test-renderer";
import DashboardNewsModule from "@/features/dashboard/components/DashboardNewsModule";
import { DASHBOARD_COPY } from "@/features/dashboard/constants/dashboard-copy";
import {
  confirmDashboardNewsRead,
  fetchDashboardNewsPosts,
} from "@/features/dashboard/services/dashboardNewsApi";

let mockUser = { id: 1, jobRole: "store-manager" };

jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, isLoading: false }),
}));

jest.mock("@/shared/components/confirm/ConfirmProvider", () => ({
  useConfirm: () => jest.fn().mockResolvedValue(true),
}));

jest.mock("@/shared/components/PdfCanvasViewer", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("@/shared/hooks/useMediaUrl", () => ({
  useMediaUrl: () => ({ url: null, isLoading: false, error: null }),
}));

jest.mock("@/shared/api/api-client", () => ({
  fetchSignedMediaUrl: jest.fn(),
}));

jest.mock("@/features/dashboard/components/DashboardNewsMarkdownEditor", () => ({
  __esModule: true,
  default: () => null,
  DashboardNewsInlineEditor: () => null,
}));

jest.mock("@/features/dashboard/components/DashboardNewsFormControls", () => ({
  DashboardNewsAttachmentDropzone: () => null,
  DashboardNewsTagInput: () => null,
}));

jest.mock("@/features/dashboard/services/dashboardNewsApi", () => ({
  confirmDashboardNewsRead: jest.fn(),
  createDashboardNewsPost: jest.fn(),
  updateDashboardNewsPost: jest.fn(),
  deleteDashboardNewsPost: jest.fn(),
  fetchDashboardNewsPosts: jest.fn(),
  getDashboardNewsAttachmentUrl: jest.fn(),
  uploadDashboardNewsAttachment: jest.fn(),
}));

const copy = DASHBOARD_COPY.zh.newsModule;

function createPost(overrides = {}) {
  return {
    id: "post-1",
    title: "Operations notice",
    summary: "summary",
    body: "Body text of the notice",
    category: "operations",
    visibility: "public",
    tags: ["alpha"],
    createdAt: "2026-12-01T10:00:00.000Z",
    author: { name: "Alice" },
    restaurantName: "ZHAO Groupe",
    attachment: null,
    canEdit: false,
    canDelete: false,
    readConfirmation: null,
    ...overrides,
  };
}

async function renderModule() {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<DashboardNewsModule lang="zh" copy={copy} />);
    await Promise.resolve();
  });
  return renderer;
}

function textOf(renderer) {
  return JSON.stringify(renderer.toJSON());
}

function findButton(renderer, label) {
  return renderer.root.find((node) => node.type === "button" && node.props["aria-label"] === label);
}

beforeEach(() => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  };
  jest.clearAllMocks();
  mockUser = { id: 1, jobRole: "store-manager" };
  fetchDashboardNewsPosts.mockResolvedValue([]);
});

test("loads posts with the default filters and shows the first news post", async () => {
  fetchDashboardNewsPosts.mockResolvedValue([createPost()]);

  const renderer = await renderModule();

  expect(fetchDashboardNewsPosts).toHaveBeenCalledWith({ q: "", visibility: "all" });
  const output = textOf(renderer);
  expect(output).toContain("Operations notice");
  expect(output).toContain("Body text of the notice");
  expect(output).toContain("#alpha");
});

test("shows the empty state when there are no posts", async () => {
  const renderer = await renderModule();

  expect(textOf(renderer)).toContain(copy.empty);
});

test("shows the load error message when fetching fails", async () => {
  fetchDashboardNewsPosts.mockRejectedValue(new Error("boom"));

  const renderer = await renderModule();

  expect(textOf(renderer)).toContain("boom");
});

test("routes posts into columns by category and switches tabs", async () => {
  fetchDashboardNewsPosts.mockResolvedValue([
    createPost({ id: "a", title: "News post", category: "operations" }),
    createPost({ id: "b", title: "Praise post", category: "people" }),
    createPost({ id: "c", title: "Issue post", category: "quality" }),
  ]);

  const renderer = await renderModule();
  expect(textOf(renderer)).toContain("News post");
  expect(textOf(renderer)).not.toContain("Praise post");

  const congratsTab = renderer.root.find(
    (node) => node.type === "button" && node.props.id === "news-tab-congrats",
  );
  await ReactTestRenderer.act(async () => {
    congratsTab.props.onClick();
  });

  expect(textOf(renderer)).toContain("Praise post");
  expect(textOf(renderer)).not.toContain("News post");

  const issuesTab = renderer.root.find(
    (node) => node.type === "button" && node.props.id === "news-tab-issues",
  );
  await ReactTestRenderer.act(async () => {
    issuesTab.props.onClick();
  });
  expect(textOf(renderer)).toContain("Issue post");
});

test("moves through posts of the same column with wrap-around arrows", async () => {
  fetchDashboardNewsPosts.mockResolvedValue([
    createPost({ id: "a", title: "Newest", createdAt: "2026-12-10T10:00:00.000Z" }),
    createPost({ id: "b", title: "Older", createdAt: "2026-12-01T10:00:00.000Z" }),
  ]);

  const renderer = await renderModule();
  expect(textOf(renderer)).toContain("Newest");

  const next = findButton(renderer, `${copy.columns.news.title} next`);
  await ReactTestRenderer.act(async () => {
    next.props.onClick();
  });
  expect(textOf(renderer)).toContain("Older");

  await ReactTestRenderer.act(async () => {
    findButton(renderer, `${copy.columns.news.title} next`).props.onClick();
  });
  expect(textOf(renderer)).toContain("Newest");
});

test("hides edit and delete buttons unless the post allows them", async () => {
  fetchDashboardNewsPosts.mockResolvedValue([createPost({ canEdit: false, canDelete: false })]);
  let renderer = await renderModule();
  expect(textOf(renderer)).not.toContain(copy.reader.edit);
  expect(textOf(renderer)).not.toContain(copy.reader.delete);

  fetchDashboardNewsPosts.mockResolvedValue([createPost({ canEdit: true, canDelete: true })]);
  renderer = await renderModule();
  expect(textOf(renderer)).toContain(copy.reader.edit);
  expect(textOf(renderer)).toContain(copy.reader.delete);
});

test("confirming a required read calls the API and shows the confirmed message", async () => {
  fetchDashboardNewsPosts.mockResolvedValue([
    createPost({ readConfirmation: { isRequired: true, confirmedAt: null } }),
  ]);
  confirmDashboardNewsRead.mockResolvedValue({
    isRequired: true,
    confirmedAt: "2026-12-02T10:00:00.000Z",
  });

  const renderer = await renderModule();
  const confirmButton = renderer.root.find(
    (node) => node.type === "button" && node.props.className?.includes("readConfirmationButton"),
  );

  await ReactTestRenderer.act(async () => {
    await confirmButton.props.onClick();
  });

  expect(confirmDashboardNewsRead).toHaveBeenCalledWith("post-1");
  expect(textOf(renderer)).toContain(copy.reader.readConfirmed);
});

test("only holding users see the publish form", async () => {
  mockUser = { id: 1, jobRole: "store-manager" };
  let renderer = await renderModule();
  expect(textOf(renderer)).not.toContain(copy.publish.title);

  mockUser = { id: 2, jobRole: "HOLDING" };
  renderer = await renderModule();
  expect(textOf(renderer)).toContain(copy.publish.title);
});
