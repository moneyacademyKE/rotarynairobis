/**
 * Navigation data for the fixed footer menu.
 *
 * PR #37 cut the header nav to Events / Photos / Recaps / About. The five
 * routes below kept working but lost their entry point, so they live here and
 * render in the footer on every page.
 */

export interface NavLink {
  href: string;
  label: string;
}

export const FOOTER_LINKS: readonly NavLink[] = [
  { href: "/twitter/", label: "Home" },
  { href: "/birthdays/", label: "Birthdays" },
  { href: "/foundation/", label: "Foundation" },
  { href: "/rcns/", label: "RCNS" },
  { href: "/ri-history/", label: "RI History" },
];

/** Route comparison that ignores a trailing slash on either side. */
export function isActivePath(pathname: string, href: string): boolean {
  return normalizeRoute(pathname) === normalizeRoute(href);
}

function normalizeRoute(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}
