import React from "react";
import ReactTestRenderer from "react-test-renderer";
import TrainingUploadWorkspace from "@/features/training/components/TrainingUploadWorkspace";
import { createQueuedFile } from "@/features/training/utils/trainingUploadQueue";

jest.mock("next/link", () => {
  const React = require("react");
  return {
    __esModule: true,
    default: ({ children, ...props }) => React.createElement("a", props, children),
  };
});

const POSITIONS = [
  { code: "FOH", isActive: true, name: { zh: "前厅" } },
  { code: "BOH", isActive: true, name: { zh: "后厨" } },
];

function renderWorkspace(overrides = {}) {
  const noop = jest.fn();
  const files = [
    createQueuedFile({ name: "a.pdf", type: "application/pdf", size: 10 }, "a"),
    createQueuedFile({ name: "b.mp4", type: "video/mp4", size: 20 }, "b"),
  ];
  const props = {
    isRequired: false,
    isPrintable: false,
    shouldNotify: true,
    isUploading: false,
    showValidation: false,
    pendingFileCount: 2,
    positionOptions: POSITIONS,
    positionsError: "",
    queuedFiles: files,
    onAddFiles: noop,
    onClearUploadedFiles: noop,
    onItemChange: noop,
    onTogglePosition: jest.fn(),
    onApplyPositionsToAll: noop,
    onRemoveFile: jest.fn(),
    onRequiredChange: noop,
    onPrintableChange: noop,
    onNotifyChange: noop,
    onUpload: noop,
    pageStyles: {},
    t: { page: { stepLabel: "UPLOAD", stepDetail: "detail" } },
    ...overrides,
  };
  let renderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<TrainingUploadWorkspace {...props} />);
  });

  return { renderer, props };
}

test("shows one card per file, each with its own multi-select position group", () => {
  const { renderer } = renderWorkspace();
  const cards = renderer.root.findAllByType("article");
  const groups = renderer.root.findAll(
    (node) => node.type === "div" && node.props.role === "group",
  );

  expect(cards).toHaveLength(2);
  expect(groups).toHaveLength(2);
});

test("toggling a position button reports the file and position", () => {
  const { renderer, props } = renderWorkspace();
  const [firstGroup] = renderer.root.findAll(
    (node) => node.type === "div" && node.props.role === "group",
  );
  const [fohButton] = firstGroup.findAllByType("button");

  ReactTestRenderer.act(() => fohButton.props.onClick());

  expect(props.onTogglePosition).toHaveBeenCalledWith("a", "FOH");
});

test("flags materials without positions once validation is on", () => {
  const { renderer } = renderWorkspace({ showValidation: true });
  const alerts = renderer.root.findAll(
    (node) => node.type === "p" && node.props.role === "alert",
  );

  expect(alerts).toHaveLength(2);
});

test("removing a material reports its id", () => {
  const { renderer, props } = renderWorkspace();
  const removeButton = renderer.root.findAll(
    (node) => node.type === "button" && node.props["aria-label"] === "移除 a.pdf",
  )[0];

  ReactTestRenderer.act(() => removeButton.props.onClick());

  expect(props.onRemoveFile).toHaveBeenCalledWith("a");
});
