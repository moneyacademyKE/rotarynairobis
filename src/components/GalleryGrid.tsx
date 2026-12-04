import { component$, useSignal, useVisibleTask$ } from "@builder.io/qwik";
import { cleanPostText } from "~/lib/twitter-parser";
import { mosaicColumns, mosaicRows, DEFAULT_MOSAIC_OPTIONS } from "~/lib/mosaic";

export interface GalleryItem {
  id: string | number;
  mediaSrc: string;
  text: string;
  category: string;
  account?: string | null;
  isUpcoming?: boolean;
  eventDate?: string;
}

interface GalleryGridProps {
  items: GalleryItem[];
  emptyMessage?: string;
  emptyIcon?: string;
}

/** Alt text is the only place the post's words survive in the grid. */
function imageAlt(text: string, category: string, id: string | number): string {
  const cleaned = cleanPostText(text || "").replace(/#\w+/g, "").trim();
  if (!cleaned) return `${category} #${id}`;
  const firstLine = cleaned.split("\n")[0].trim();
  if (firstLine.length <= 80) return firstLine;
  return firstLine.slice(0, 80).trimEnd() + "…";
}

/**
 * A wall of photos, not a wall of cards.
 *
 * Each tile is a bare image. Its width is decided by its own aspect ratio and
 * the row it sits in: a row's tiles share the leftover width in proportion to
 * their shape, so every photo comes out at its natural proportions and the row
 * ends flush with the container. Nothing wraps the image in a box that could
 * impose a size of its own.
 */
export const GalleryGrid = component$<GalleryGridProps>((props) => {
  const emptyMessage = props.emptyMessage || "Nothing here yet";
  const columns = useSignal(4);

  /**
   * Each photo reports its real aspect ratio as --ratio on its tile, read
   * straight from the decoded pixels. Images cached before hydration never
   * fire a load event, so already-complete ones are read directly.
   *
   * Imperative on purpose: writing the style attribute never re-renders the
   * gallery, so a lazy image decoding below the fold costs one style write,
   * not a 200-tile diff.
   */
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup, track }) => {
    const grid = document.querySelector<HTMLElement>(".gallery-mosaic");
    if (!grid) return;
    track(() => columns.value);

    const usableWidth = () => {
      const style = getComputedStyle(grid);
      return grid.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    };

    const measure = () => {
      for (const img of grid.querySelectorAll<HTMLImageElement>("img.mosaic-img")) {
        const tile = img.closest<HTMLElement>(".mosaic-tile");
        if (!tile) continue;
        const record = () => {
          const ratio = img.naturalWidth / img.naturalHeight;
          if (ratio > 0) tile.style.setProperty("--ratio", String(ratio));
        };
        if (img.complete) record();
        else img.addEventListener("load", record, { once: true });
      }
    };
    measure();

    const resize = () => {
      columns.value = mosaicColumns(usableWidth(), DEFAULT_MOSAIC_OPTIONS);
    };
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(grid);
    cleanup(() => observer.disconnect());
  });

  const rows = mosaicRows(props.items, columns.value);

  return (
    <div class="gallery-container">
      {props.items.length === 0 ? (
        <div class="empty-state">
          <div class="empty-title">{emptyMessage}</div>
        </div>
      ) : (
        <div class="gallery-mosaic">
          {rows.map((row, rowIndex) => {
            const isLastRow = rowIndex === rows.length - 1;
            return (
              <div class={["mosaic-row", isLastRow ? "last" : ""].filter(Boolean).join(" ")} key={rowIndex}>
                {row.map((item) => {
                  const photo = item.mediaSrc ? `/photos/${item.mediaSrc}` : "";
                  if (!photo) return null;
                  const dateLabel = item.eventDate || (item.isUpcoming ? "Upcoming" : "");

                  return (
                    <div class="mosaic-tile" key={`${item.id}-${item.mediaSrc}`}>
                      <img
                        src={photo}
                        alt={imageAlt(item.text || "", item.category, item.id)}
                        class="mosaic-img"
                        loading="lazy"
                      />
                      {dateLabel && <span class="mosaic-date">{dateLabel}</span>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
