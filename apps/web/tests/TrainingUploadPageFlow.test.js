import React from "react";
import ReactTestRenderer from "react-test-renderer";
import TrainingUploadPage from "@/features/training/pages/TrainingUploadPage";
import {
  createTrainingMaterial,
  fetchTrainingPositions,
  uploadTrainingMedia,
} from "@/features/training/services/trainingMediaApi";

let workspaceProps;

jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => ({
    user: { id: 1, permissions: ["training.material.create"] },
    isLoading: false,
  }),
}));

jest.mock("@/features/training/components/TrainingLayout", () => {
  const React = require("react");
  const styles = new Proxy({}, { get: (_target, property) => property });

  return {
    __esModule: true,
    default: ({ children }) =>
      React.createElement(
        React.Fragment,
        null,
        children({ lang: "zh", styles, t: { page: {} } }),
      ),
  };
});

jest.mock("@/features/training/components/TrainingUploadWorkspace", () => ({
  __esModule: true,
  default: (props) => {
    workspaceProps = props;
    return null;
  },
}));

jest.mock("@/features/training/services/trainingMediaApi", () => ({
  createTrainingMaterial: jest.fn(),
  fetchTrainingPositions: jest.fn(),
  uploadTrainingMedia: jest.fn(),
}));

function makeFile(name) {
  return { name, type: "application/pdf", size: 100, lastModified: 1 };
}

function uploadResultFor(file) {
  return {
    bucket: "private",
    objectKey: `training/${file.name}`,
    originalName: file.name,
    mimeType: "application/pdf",
    size: file.size,
  };
}

let renderer;

async function act(callback) {
  await ReactTestRenderer.act(async () => {
    await callback();
  });
}

function itemByName(name) {
  return workspaceProps.queuedFiles.find((item) => item.file.name === name);
}

async function renderPageWithTwoFiles() {
  await act(async () => {
    renderer = ReactTestRenderer.create(<TrainingUploadPage />);
  });
  await act(async () => {
    workspaceProps.onAddFiles([makeFile("a.pdf"), makeFile("b.pdf")]);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  workspaceProps = undefined;
  fetchTrainingPositions.mockRejectedValue(new Error("offline"));
  uploadTrainingMedia.mockImplementation(async (file) => uploadResultFor(file));
  createTrainingMaterial.mockImplementation(async (input) => ({
    id: input.title,
  }));
});

afterEach(() => {
  ReactTestRenderer.act(() => renderer.unmount());
});

test("blocks submission and flags every material that has no position", async () => {
  await renderPageWithTwoFiles();
  await act(async () => {
    workspaceProps.onTogglePosition(itemByName("a.pdf").id, "FOH");
  });

  await act(async () => {
    workspaceProps.onUpload();
  });

  expect(uploadTrainingMedia).not.toHaveBeenCalled();
  expect(createTrainingMaterial).not.toHaveBeenCalled();
  expect(workspaceProps.showValidation).toBe(true);
});

test("links each material to its own set of positions in one submission", async () => {
  await renderPageWithTwoFiles();
  const [a, b] = workspaceProps.queuedFiles;
  await act(async () => {
    workspaceProps.onTogglePosition(a.id, "FOH");
    workspaceProps.onTogglePosition(a.id, "BOH");
    workspaceProps.onTogglePosition(b.id, "CASH");
  });

  await act(async () => {
    workspaceProps.onUpload();
  });

  expect(createTrainingMaterial).toHaveBeenCalledTimes(2);
  expect(createTrainingMaterial).toHaveBeenCalledWith(
    expect.objectContaining({ title: "a", positionIds: ["FOH", "BOH"] }),
  );
  expect(createTrainingMaterial).toHaveBeenCalledWith(
    expect.objectContaining({ title: "b", positionIds: ["CASH"] }),
  );
  expect(
    workspaceProps.queuedFiles.every((item) => item.status === "uploaded"),
  ).toBe(true);
});

test("keeps going after one material fails and retries without re-uploading the file", async () => {
  await renderPageWithTwoFiles();
  const [a, b] = workspaceProps.queuedFiles;
  await act(async () => {
    workspaceProps.onTogglePosition(a.id, "FOH");
    workspaceProps.onTogglePosition(b.id, "BOH");
  });
  createTrainingMaterial.mockImplementationOnce(async () => {
    throw new Error("boom");
  });

  await act(async () => {
    workspaceProps.onUpload();
  });

  expect(itemByName("a.pdf").status).toBe("failed");
  expect(itemByName("a.pdf").error).toBe("boom");
  expect(itemByName("b.pdf").status).toBe("uploaded");
  expect(uploadTrainingMedia).toHaveBeenCalledTimes(2);

  await act(async () => {
    workspaceProps.onUpload();
  });

  expect(itemByName("a.pdf").status).toBe("uploaded");
  expect(uploadTrainingMedia).toHaveBeenCalledTimes(2);
  expect(createTrainingMaterial).toHaveBeenCalledTimes(3);
});

test("can copy one material's positions onto all pending materials", async () => {
  await renderPageWithTwoFiles();
  const [a] = workspaceProps.queuedFiles;
  await act(async () => {
    workspaceProps.onTogglePosition(a.id, "FOH");
    workspaceProps.onTogglePosition(a.id, "BOH");
  });

  await act(async () => {
    workspaceProps.onApplyPositionsToAll(a.id);
  });

  expect(itemByName("b.pdf").positionIds).toEqual(["FOH", "BOH"]);
});
