import { component$, useContext } from "@builder.io/qwik";
import { cleanPostText } from "~/lib/twitter-parser";
import { getCategoryBadge } from "~/lib/gallery-utils";
import { DrawerContext } from "~/routes/layout";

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

  return (
    <div class="gallery-container">
      {props.items.length === 0 ? (
        <div class="empty-state">
          <div class="empty-title">{emptyMessage}</div>
        </div>
      ) : (
        <div class="gallery-grid">
          {props.items.map((item) => {
            const thumb = item.mediaSrc;
            const title = cardTitle(item.text || "", item.category, item.id);
            const caption = cleanPostText(item.text || "").replace(/#\w+/g, "").trim() || title;
            const photo = thumb ? `/photos/${thumb}` : "";

            return (
              <button
                key={`${item.id}-${thumb}`}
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
                    <img
                      src={photo}
                      alt={title}
                      class="card-media-img poster"
                      loading="lazy"
                    />
                  )}
                </div>
                <p class="card-face-caption">{title}</p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
