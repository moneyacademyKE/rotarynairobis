import { component$ } from "@builder.io/qwik";
import { routeLoader$ } from "@builder.io/qwik-city";
import { parseD1PostRows } from "../../domain/specs";
import { GalleryGrid } from "../../components/GalleryGrid";
import { dateFromSnippet, parseEventDate, formatCardDate } from "../../lib/twitter-parser";
import { getGallery } from "../../lib/gallery";

export const useTikTokData = routeLoader$(async ({ platform }) => {
  const rows = await getGallery(platform.env, "gallery:tiktok");
  return parseD1PostRows(rows);
});

export default component$(() => {
  const posts = useTikTokData();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const items = posts.value.map((post, index) => {
    const text = post.text || post.snippet || "";
    // The classifier's sentence carries the date it read off the poster. The
    // caption is social copy and names other days, so it only fills the gap.
    const parsedDate = dateFromSnippet(post.snippet, post.text) ?? parseEventDate(text, post.created_at || undefined);

    let isUpcoming = false;
    if (parsedDate) {
      isUpcoming = parsedDate >= today;
    } else {
      // Heuristic fallback: recent posts with future call-to-action keywords
      const lowercase = text.toLowerCase();
      const hasFutureKeyword = [
        "join us", "register", "upcoming", "save the date", "invites you",
        "tomorrow", "this coming", "this saturday", "this sunday", "no fellowship"
      ].some(kw => lowercase.includes(kw));
      isUpcoming = index < 6 && hasFutureKeyword;
    }

    return {
      id: post.id,
      mediaSrc: post.photos[0] || "",
      text: post.text || "",
      category: "Event Poster",
      account: post.account,
      isUpcoming,
      eventDate: formatCardDate(parsedDate),
    };
  });

  // Upcoming events float to the top, past events follow in original order
  const sorted = [
    ...items.filter(i => i.isUpcoming),
    ...items.filter(i => !i.isUpcoming),
  ];

  return (
    <>
      <h1 class="sr-only">Event Posters</h1>
      <GalleryGrid 
        items={sorted} 
        emptyMessage="No event posters found" 
        emptyIcon="📅" 
      />
    </>
  );
});
