import {
  applyPositionsToAll,
  createQueuedFile,
  getItemsMissingPositions,
  getPendingItems,
  resolveMediaType,
  splitOversizedFiles,
  toggleItemPosition,
} from "@/features/training/utils/trainingUploadQueue";

function makeFile(name, type = "application/pdf", size = 10) {
  return { name, type, size };
}

describe("trainingUploadQueue", () => {
  test("creates a queue item titled after the file with no positions", () => {
    const item = createQueuedFile(makeFile("Opening guide.pdf"), "a");

    expect(item).toMatchObject({
      id: "a",
      title: "Opening guide",
      positionIds: [],
      status: "ready",
      mediaType: "AUTO",
    });
  });

  test("toggles positions without mutating the original item", () => {
    const item = createQueuedFile(makeFile("a.pdf"), "a");
    const withFoh = toggleItemPosition(item, "FOH");
    const withBoth = toggleItemPosition(withFoh, "BOH");
    const withoutFoh = toggleItemPosition(withBoth, "FOH");

    expect(item.positionIds).toEqual([]);
    expect(withBoth.positionIds).toEqual(["FOH", "BOH"]);
    expect(withoutFoh.positionIds).toEqual(["BOH"]);
  });

  test("lets different materials keep different positions", () => {
    const first = toggleItemPosition(createQueuedFile(makeFile("a.pdf"), "a"), "FOH");
    const second = toggleItemPosition(
      toggleItemPosition(createQueuedFile(makeFile("b.pdf"), "b"), "BOH"),
      "CASH",
    );

    expect(first.positionIds).toEqual(["FOH"]);
    expect(second.positionIds).toEqual(["BOH", "CASH"]);
  });

  test("reports pending materials that have no position yet", () => {
    const withPosition = toggleItemPosition(createQueuedFile(makeFile("a.pdf"), "a"), "FOH");
    const without = createQueuedFile(makeFile("b.pdf"), "b");
    const done = { ...createQueuedFile(makeFile("c.pdf"), "c"), status: "uploaded" };

    expect(
      getItemsMissingPositions([withPosition, without, done]).map((i) => i.id),
    ).toEqual(["b"]);
  });

  test("applies positions to every material that is not uploaded", () => {
    const pending = createQueuedFile(makeFile("a.pdf"), "a");
    const done = {
      ...toggleItemPosition(createQueuedFile(makeFile("b.pdf"), "b"), "BOH"),
      status: "uploaded",
    };

    const result = applyPositionsToAll([pending, done], ["FOH", "CASH"]);

    expect(result[0].positionIds).toEqual(["FOH", "CASH"]);
    expect(result[1].positionIds).toEqual(["BOH"]);
  });

  test("treats failed materials as pending so they can be retried", () => {
    const failed = { ...createQueuedFile(makeFile("a.pdf"), "a"), status: "failed" };
    const uploading = { ...createQueuedFile(makeFile("b.pdf"), "b"), status: "uploading" };

    expect(getPendingItems([failed, uploading]).map((i) => i.id)).toEqual(["a"]);
  });

  test("resolves the automatic media type from the file", () => {
    const video = createQueuedFile(makeFile("a.mp4", "video/mp4"), "a");
    const forced = { ...video, mediaType: "ARTICLE" };

    expect(resolveMediaType(video)).toBe("VIDEO");
    expect(resolveMediaType(forced)).toBe("ARTICLE");
  });

  test("filters files larger than 5GB", () => {
    const big = makeFile("big.mp4", "video/mp4", 6 * 1024 * 1024 * 1024);
    const small = makeFile("small.mp4", "video/mp4");

    expect(splitOversizedFiles([big, small])).toEqual({
      accepted: [small],
      oversizedCount: 1,
    });
  });
});
