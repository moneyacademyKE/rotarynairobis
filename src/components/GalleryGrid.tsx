import { component$, useContext, useSignal, useVisibleTask$ } from "@builder.io/qwik";
import { cleanPostText } from "~/lib/twitter-parser";
import { getCategoryBadge } from "~/lib/gallery-utils";
import { DrawerContext } from "~/routes/layout";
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

function cardTitle(text: string, category: string, id: string | number): string {
  const cleaned = cleanPostText(text || "").replace(/#\w+/g, "").trim();
  if (!cleaned) return `${category} #${id}`;
  const firstLine = cleaned.split("\n")[0].trim();
  if (firstLine.length <= 80) return firstLine;
  return firstLine.slice(0, 80).trimEnd() + "…";
}

export const GalleryGrid = component$<GalleryGridProps>((props) => {
  const drawer = useContext(DrawerContext);
  const emptyMessage = props.emptyMessage || "Nothing here yet";
  const columns = useSignal(4);

  /**
   * Every photo reports its real aspect ratio as --ratio on its card, read
   * straight from the decoded pixels. Images cached before hydration never
   * fire a load event, so already-complete ones are read directly.
   *
   * Imperative on purpose: writing the style attribute never re-renders the
   * gallery, so a lazy image decoding below the fold costs one style write,
   * not a 200-card diff.
   */
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup, track }) => {
    const grid = document.querySelector<HTMLElement>(".gallery-mosaic");
    if (!grid) return;
    track(() => columns.value);

    const usableWidth = () =>
      grid.clientWidth -
      parseFloat(getComputedStyle(grid).paddingLeft) -
      parseFloat(getComputedStyle(grid).paddingRight);

    const measure = () => {
      for (const img of grid.querySelectorAll<HTMLImageElement>("img.card-media-img")) {
        const card = img.closest<HTMLElement>(".prompt-card");
        if (!card) continue;
        const record = () => {
          const ratio = img.naturalWidth / img.naturalHeight;
          if (ratio > 0) card.style.setProperty("--ratio", String(ratio));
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
          {rows.map((row, rowIndex) => (
            <div class="mosaic-row" key={rowIndex}>
              {row.map((item) => {
                const title = cardTitle(item.text || "", item.category, item.id);
                const caption = cleanPostText(item.text || "").replace(/#\w+/g, "").trim() || title;
                const photo = item.mediaSrc ? `/photos/${item.mediaSrc}` : "";

                return (
                  <button
                    key={`${item.id}-${item.mediaSrc}`}
                    type="button"
                    class={["prompt-card", item.isUpcoming ? "upcoming" : ""].filter(Boolean).join(" ")}
                    onClick$={() => {
                      drawer.title = title;
                      drawer.category = getCategoryBadge(item.category);
                      drawer.mediaSrc = photo;
                      drawer.mediaType = "image";
                      drawer.content = caption;
                      drawer.isOpen = true;
                    }}
                  >
                    {(item.isUpcoming || item.eventDate) && (
                      <div class="upcoming-badge">
                        {item.isUpcoming && <span>Upcoming</span>}
                        {item.eventDate && <span class="card-date">{item.eventDate}</span>}
                      </div>
                    )}
                    <div class="card-media-wrapper">
                      {photo && (
                        <img src={photo} alt={title} class="card-media-img poster" loading="lazy" />
                      )}
                    </div>
                    <p class="card-face-caption">{title}</p>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
