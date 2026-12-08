import ReactTestRenderer from "react-test-renderer";

import ReviewMaterialsPage from "@/features/exams/pages/ReviewMaterialsPage";
import {
  fetchReviewMaterials,
  fetchReviewMaterialViewUrl,
} from "@/features/exams/services/reviewMaterialsApi";

let mockAuth = { user: { permissions: ["exam.online.take"] }, isLoading: false };

jest.mock("next/link", () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock("@/features/auth/context/AuthContext", () => ({ useAuth: () => mockAuth }));
jest.mock("@/features/exams/hooks/useExamLanguage", () => ({
  useExamLanguage: () => ["zh", jest.fn()],
}));
jest.mock("@/features/exams/components/ExamShell", () => ({
  __esModule: true,
  default: ({ children }) => children,
}));
jest.mock("@/shared/components/PdfCanvasViewer", () => ({
  __esModule: true,
  default: ({ source }) => <div data-pdf-source={source} />,
}));
jest.mock("@/shared/components/confirm/ConfirmProvider", () => ({
  useConfirm: () => jest.fn().mockResolvedValue(true),
}));
jest.mock("@/features/exams/services/reviewMaterialsApi", () => ({
  fetchReviewMaterials: jest.fn(),
  fetchReviewMaterialViewUrl: jest.fn(),
  uploadReviewMaterial: jest.fn(),
  updateReviewMaterial: jest.fn(),
  deleteReviewMaterial: jest.fn(),
}));

const material = {
  id: 5,
  title: "食品安全手册",
  description: "第一章到第三章",
  originalName: "manual.pdf",
  sizeBytes: 2048,
  createdAt: "2026-12-08T10:00:00.000Z",
  updatedAt: "2026-12-08T10:00:00.000Z",
};

async function render() {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<ReviewMaterialsPage />);
  });
  return renderer;
}

const buttonWithText = (renderer, text) =>
  renderer.root
    .findAllByType("button")
    .find((button) => [].concat(button.props.children).join("") === text);

// Node test environment: the viewer listens for Escape on window.
Object.defineProperty(globalThis, "window", {
  configurable: true,
  value: { addEventListener: jest.fn(), removeEventListener: jest.fn() },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth = { user: { permissions: ["exam.online.take"] }, isLoading: false };
  fetchReviewMaterials.mockResolvedValue([material]);
  fetchReviewMaterialViewUrl.mockResolvedValue({
    url: "https://signed/x.pdf",
    expiresInSeconds: 600,
  });
});

test("candidates read materials online without upload or manage controls", async () => {
  const renderer = await render();

  expect(renderer.root.findAllByType("form")).toHaveLength(0);
  expect(buttonWithText(renderer, "删除")).toBeUndefined();
  await ReactTestRenderer.act(async () => {
    buttonWithText(renderer, "在线阅读").props.onClick();
  });

  expect(fetchReviewMaterialViewUrl).toHaveBeenCalledWith(5);
  const viewer = renderer.root.find((node) => node.props["data-pdf-source"]);
  expect(viewer.props["data-pdf-source"]).toBe("https://signed/x.pdf");
  expect(renderer.root.findAllByType("a")).toHaveLength(0);
});

test("examiners also see the upload form and manage buttons", async () => {
  mockAuth = { user: { permissions: ["exam.session.manage"] }, isLoading: false };
  const renderer = await render();

  expect(renderer.root.findAllByType("form")).toHaveLength(1);
  expect(buttonWithText(renderer, "删除")).toBeDefined();
  expect(buttonWithText(renderer, "编辑")).toBeDefined();
});

test("users without the candidate or examiner role cannot load materials", async () => {
  mockAuth = { user: { permissions: [] }, isLoading: false };
  const renderer = await render();

  expect(fetchReviewMaterials).not.toHaveBeenCalled();
  expect(JSON.stringify(renderer.toJSON())).toContain("只有考生或考官可以进入在线考试");
});
