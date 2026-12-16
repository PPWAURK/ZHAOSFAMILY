import React from "react";
import ReactTestRenderer from "react-test-renderer";
import PermissionsPage from "@/features/permissions/pages/PermissionsPage";
import {
  fetchManageableRestaurants,
  fetchPermissionRoles,
  fetchPermissionUsers,
} from "@/features/permissions/services/permissionsApi";

jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => ({
    user: { permissions: ["system.permission.manage"] },
  }),
}));

jest.mock("@/features/training/components/TrainingLayout", () => {
  const React = require("react");
  const { TRAINING_COPY } = require("@/features/training/constants/training-copy");
  const styles = new Proxy({}, { get: (_target, property) => property });

  return {
    __esModule: true,
    default: ({ children, pageCopy }) => {
      const t = { ...TRAINING_COPY.zh, ...(pageCopy?.zh || {}) };
      return typeof children === "function"
        ? children({ lang: "zh", styles, t })
        : React.createElement(React.Fragment, null, children);
    },
  };
});

jest.mock("@/shared/components/toast/ToastProvider", () => ({
  useToast: () => ({ success: jest.fn(), error: jest.fn() }),
}));

jest.mock("@/features/permissions/services/permissionsApi", () => ({
  fetchManageableRestaurants: jest.fn(),
  fetchPermissionRoles: jest.fn(),
  fetchPermissionUsers: jest.fn(),
  updatePermissionUserManagedRestaurants: jest.fn(),
  updatePermissionUserRoles: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  fetchManageableRestaurants.mockResolvedValue([]);
  fetchPermissionRoles.mockResolvedValue([]);
  fetchPermissionUsers.mockResolvedValue([
    {
      id: 1,
      name: "Test User",
      email: "test@example.com",
      accountStatus: "approved",
      jobRole: "holding",
      restaurant: null,
      managedRestaurants: [],
      roles: ["training-admin", "super-admin"],
      permissions: ["system.permission.manage"],
    },
    {
      id: 2,
      name: "Roleless User",
      email: "roleless@example.com",
      accountStatus: "approved",
      jobRole: "holding",
      restaurant: null,
      managedRestaurants: [],
      roles: null,
      permissions: [],
    },
  ]);
});

test("loads permission data and normalizes each user's role list", async () => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<PermissionsPage />);
    await Promise.resolve();
  });

  expect(fetchManageableRestaurants).toHaveBeenCalledTimes(1);
  expect(fetchPermissionRoles).toHaveBeenCalledTimes(1);
  expect(fetchPermissionUsers).toHaveBeenCalledTimes(1);
  ReactTestRenderer.act(() => renderer.unmount());
});

function makeStoreUsers(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: 100 + index,
    name: `Staff ${index + 1}`,
    email: `staff${index + 1}@example.com`,
    accountStatus: index % 10 === 0 ? "pending" : "approved",
    jobRole: index % 2 === 0 ? "front-server" : "back-rice",
    restaurant: index < 20 ? { id: 1, name: "Store A" } : { id: 2, name: "Store B" },
    managedRestaurants: [],
    roles: index === 5 ? ["training-admin"] : [],
    permissions: [],
  }));
}

async function renderWithUsers(users) {
  fetchPermissionUsers.mockResolvedValue(users);
  fetchPermissionRoles.mockResolvedValue([
    { name: "training-admin", description: null, permissions: [] },
  ]);
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<PermissionsPage />);
    await Promise.resolve();
  });
  return renderer;
}

function countCards(renderer) {
  return renderer.root.findAll(
    (node) => node.type === "article" && node.props.className === "permissionUserCard",
  ).length;
}

function textOf(renderer) {
  return JSON.stringify(renderer.toJSON());
}

function selectByLabel(renderer, label) {
  return renderer.root.find(
    (node) => typeof node.type === "function" && node.props["aria-label"] === label,
  );
}

test("paginates users and shows the filtered count", async () => {
  const renderer = await renderWithUsers(makeStoreUsers(30));

  expect(countCards(renderer)).toBe(24);
  expect(textOf(renderer)).toContain("显示 30 人 / 共 30 人");

  const nextButton = renderer.root.find(
    (node) => node.type === "button" && node.props.children === "下一页",
  );
  await ReactTestRenderer.act(async () => nextButton.props.onClick());

  expect(countCards(renderer)).toBe(6);
  ReactTestRenderer.act(() => renderer.unmount());
});

test("search, combined filters and clear update the visible users", async () => {
  const renderer = await renderWithUsers(makeStoreUsers(30));
  const searchInput = renderer.root.find(
    (node) => node.type === "input" && node.props.type === "search",
  );

  await ReactTestRenderer.act(async () =>
    searchInput.props.onChange({ target: { value: "STAFF2" } }),
  );
  // Staff 2 and Staff 20-29.
  expect(countCards(renderer)).toBe(11);

  await ReactTestRenderer.act(async () =>
    selectByLabel(renderer, "门店").props.onChange("store-2"),
  );
  await ReactTestRenderer.act(async () =>
    selectByLabel(renderer, "账号状态").props.onChange("pending"),
  );
  // Only Staff 21 (index 20) is pending in Store B.
  expect(countCards(renderer)).toBe(1);
  expect(textOf(renderer)).toContain("staff21@example.com");

  await ReactTestRenderer.act(async () =>
    selectByLabel(renderer, "系统角色").props.onChange("training-admin"),
  );
  expect(countCards(renderer)).toBe(0);
  expect(textOf(renderer)).toContain("没有符合条件的人员");

  const clearButton = renderer.root.find(
    (node) => node.type === "button" && node.props.children === "清除筛选",
  );
  await ReactTestRenderer.act(async () => clearButton.props.onClick());

  expect(countCards(renderer)).toBe(24);
  expect(searchInput.props.value).toBe("");
  ReactTestRenderer.act(() => renderer.unmount());
});
