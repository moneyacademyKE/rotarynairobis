/**
 * Mosaic layout model.
 *
 * A uniform grid gives every photo the same box, so a portrait poster and a
 * square get squeezed into one shape. Here each photo keeps its own aspect
 * ratio: a tile's width is decided by the image, not by the column count.
 *
 * The layout itself is CSS's job — a row of flex items whose `flex-grow`
 * equals the photo's aspect ratio distributes the leftover space in
 * proportion, so the row ends flush with the container and every photo in
 * that row comes out the same height at its own natural width. This module
 * only supplies the two numbers CSS cannot know: how many photos a row
 * holds, and each photo's ratio.
 */

export interface MosaicOptions {
  /** Nominal tile height in px; a row is aimed at roughly this tall. */
  targetHeight: number;
  /** Smallest and largest number of photos per row. */
  minColumns: number;
  maxColumns: number;
}

export const DEFAULT_MOSAIC_OPTIONS: MosaicOptions = {
  targetHeight: 240,
  minColumns: 2,
  maxColumns: 6,
};

/**
 * How many photos fit in a row of this width. Derived from the target tile
 * height so a row is roughly as tall as it is dense, and clamped so a phone
 * never shows a single photo and a wide screen never shows a dozen.
 */
export function mosaicColumns(containerWidth: number, opts: MosaicOptions = DEFAULT_MOSAIC_OPTIONS): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return opts.minColumns;
  const columns = Math.round(containerWidth / opts.targetHeight);
  return Math.min(opts.maxColumns, Math.max(opts.minColumns, columns));
}

/** Split items into rows of `columns` photos; the last row may be short. */
export function mosaicRows<T>(items: T[], columns: number): T[][] {
  const size = Math.max(1, Math.floor(columns));
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}

/** Aspect ratio of a loaded image, or 0 when it has no pixels yet. */
export function imageRatio(naturalWidth: number, naturalHeight: number): number {
  if (!Number.isFinite(naturalWidth) || !Number.isFinite(naturalHeight)) return 0;
  if (naturalWidth <= 0 || naturalHeight <= 0) return 0;
  return naturalWidth / naturalHeight;
}
