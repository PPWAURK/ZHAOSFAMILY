/* global File */

import {
  COVER_ASPECT_RATIO,
  COVER_MAX_OUTPUT_WIDTH,
  buildCroppedFileName,
  computeCoverOutputSize,
  isCroppableCoverImage,
} from "@/features/dashboard/utils/coverCrop";

describe("cover crop helpers", () => {
  it("uses a 16:10 aspect ratio", () => {
    expect(COVER_ASPECT_RATIO).toBe(16 / 10);
  });

  it("accepts jpeg, png and webp but not gif, svg or non-images", () => {
    const make = (type) => new File(["x"], "a", { type });

    expect(isCroppableCoverImage(make("image/jpeg"))).toBe(true);
    expect(isCroppableCoverImage(make("image/png"))).toBe(true);
    expect(isCroppableCoverImage(make("image/webp"))).toBe(true);
    expect(isCroppableCoverImage(make("image/gif"))).toBe(false);
    expect(isCroppableCoverImage(make("image/svg+xml"))).toBe(false);
    expect(isCroppableCoverImage(make("application/pdf"))).toBe(false);
  });

  it("keeps the crop size when it is smaller than the max width", () => {
    expect(computeCoverOutputSize({ x: 0, y: 0, width: 800, height: 500 })).toEqual({
      width: 800,
      height: 500,
    });
  });

  it("downscales wide crops to the max width while keeping 16:10", () => {
    const size = computeCoverOutputSize({ x: 0, y: 0, width: 4000, height: 2500 });

    expect(size.width).toBe(COVER_MAX_OUTPUT_WIDTH);
    expect(size.height).toBe(Math.round(COVER_MAX_OUTPUT_WIDTH / COVER_ASPECT_RATIO));
  });

  it("never returns an empty canvas", () => {
    const size = computeCoverOutputSize({ x: 0, y: 0, width: 0, height: 0 });

    expect(size.width).toBeGreaterThan(0);
    expect(size.height).toBeGreaterThan(0);
  });

  it("renames cropped files to .jpg", () => {
    expect(buildCroppedFileName("朱希.PNG")).toBe("朱希.jpg");
    expect(buildCroppedFileName("photo")).toBe("photo.jpg");
    expect(buildCroppedFileName("a.b.webp")).toBe("a.b.jpg");
  });
});
