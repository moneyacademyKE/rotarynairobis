import { describe, expect, it } from "vitest";
import { imageRatio, mosaicColumns, mosaicRows, DEFAULT_MOSAIC_OPTIONS } from "./mosaic";

describe("mosaicColumns", () => {
  const opts = DEFAULT_MOSAIC_OPTIONS;

  it("aims for tiles about as wide as the target row height", () => {
    expect(mosaicColumns(720, opts)).toBe(3);
  });

  it("never drops below the minimum, even on a narrow screen", () => {
    expect(mosaicColumns(100, opts)).toBe(opts.minColumns);
  });

  it("caps a very wide container", () => {
    expect(mosaicColumns(5000, opts)).toBe(opts.maxColumns);
  });

  it("falls back to the minimum when the width is unknown", () => {
    expect(mosaicColumns(0, opts)).toBe(opts.minColumns);
    expect(mosaicColumns(Number.NaN, opts)).toBe(opts.minColumns);
  });
});

describe("mosaicRows", () => {
  it("splits items into rows of the given width", () => {
    expect(mosaicRows([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("keeps a single short row when there are fewer items than columns", () => {
    expect(mosaicRows(["a"], 3)).toEqual([["a"]]);
  });

  it("returns nothing for an empty gallery", () => {
    expect(mosaicRows([], 3)).toEqual([]);
  });
});

describe("imageRatio", () => {
  it("is width over height", () => {
    expect(imageRatio(1080, 1441)).toBeCloseTo(1080 / 1441);
  });

  it("is zero until the image has pixels", () => {
    expect(imageRatio(0, 0)).toBe(0);
    expect(imageRatio(Number.NaN, 100)).toBe(0);
  });
});
