import React from "react";
import { Select } from "@/shared/ui";
import ReactTestRenderer from "react-test-renderer";

import PurchaseQuickAdd from "@/features/inventory/components/PurchaseQuickAdd";
import { INVENTORY_COPY } from "@/features/inventory/constants/inventory-copy";
import { createPurchase } from "@/features/inventory/services/bureauInventoryApi";

jest.mock("@/features/inventory/services/bureauInventoryApi", () => ({
  createPurchase: jest.fn(),
}));

const { act } = ReactTestRenderer;
const copy = INVENTORY_COPY.zh;
const PRODUCTS = [{ id: "216", nameCn: "名片", unit: "", designationFr: "Carte de visite" }];

function renderForm() {
  let renderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <PurchaseQuickAdd copy={copy} products={PRODUCTS} onCreated={() => undefined} />,
    );
  });
  return renderer;
}

// Fields render as <Field>: a <label> next to either a native input or the shared Select.
function field(renderer, label) {
  const labelNode = renderer.root
    .findAllByType("label")
    .find((node) => node.children.join("") === label);
  const wrapper = labelNode.parent;
  const inputs = wrapper.findAllByType("input");
  return inputs.length > 0 ? inputs[0] : wrapper.findByType(Select);
}

function type(renderer, label, value) {
  const control = field(renderer, label);
  act(() => control.props.onChange(control.type === Select ? value : { target: { value } }));
}

function valueOf(renderer, label) {
  return field(renderer, label).props.value;
}

async function submit(renderer) {
  await act(async () => {
    renderer.root.findByType("form").props.onSubmit({ preventDefault: () => undefined });
  });
}

describe("PurchaseQuickAdd unit price", () => {
  const { quantity, totalHt, unitHtInput } = copy.purchases;

  beforeEach(() => {
    createPurchase.mockReset();
    createPurchase.mockResolvedValue({});
  });

  test("computes the total from the unit price and saves that total", async () => {
    const renderer = renderForm();
    type(renderer, copy.product, "216");
    type(renderer, quantity, "100");
    type(renderer, unitHtInput, "0,0971");
    expect(valueOf(renderer, totalHt)).toBe("9.71");

    await submit(renderer);

    expect(createPurchase).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 216, quantity: 100, totalPriceHt: 9.71 }),
    );
    expect(valueOf(renderer, unitHtInput)).toBe("");
    expect(valueOf(renderer, totalHt)).toBe("");
  });

  test("shows the unit price of a typed total and follows the quantity", () => {
    const renderer = renderForm();
    type(renderer, totalHt, "30");
    expect(valueOf(renderer, unitHtInput)).toBe("");
    type(renderer, quantity, "12");
    expect(valueOf(renderer, unitHtInput)).toBe("2.5");
    type(renderer, quantity, "7");
    expect(valueOf(renderer, unitHtInput)).toBe("4.2857");
    expect(valueOf(renderer, totalHt)).toBe("30");
  });

  test("keeps the typed unit price when the quantity changes", () => {
    const renderer = renderForm();
    type(renderer, unitHtInput, "1.5");
    type(renderer, quantity, "4");
    expect(valueOf(renderer, totalHt)).toBe("6");
    type(renderer, quantity, "10");
    expect(valueOf(renderer, totalHt)).toBe("15");
    expect(valueOf(renderer, unitHtInput)).toBe("1.5");
  });

  test("refuses an unreadable unit price", async () => {
    const renderer = renderForm();
    type(renderer, copy.product, "216");
    type(renderer, quantity, "5");
    type(renderer, unitHtInput, "abc");

    await submit(renderer);

    expect(createPurchase).not.toHaveBeenCalled();
  });
});
