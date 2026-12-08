import { describe, expect, it } from "vitest";
import { FOOTER_LINKS, isActivePath } from "./site-nav";

describe("footer nav", () => {
  it("lists the five pages dropped from the header nav, in order", () => {
    expect(FOOTER_LINKS.map((link) => link.label)).toEqual([
      "Home",
      "Birthdays",
      "Foundation",
      "RCNS",
      "RI History",
    ]);
  });

  it("points every link at a distinct route with a trailing slash", () => {
    const hrefs = FOOTER_LINKS.map((link) => link.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) {
      expect(href.startsWith("/")).toBe(true);
      expect(href.endsWith("/")).toBe(true);
    }
  });
});

describe("isActivePath", () => {
  it("matches the same route regardless of trailing slash", () => {
    expect(isActivePath("/rcns/", "/rcns/")).toBe(true);
    expect(isActivePath("/rcns", "/rcns/")).toBe(true);
    expect(isActivePath("/rcns/", "/rcns")).toBe(true);
  });

  it("ignores routes that only share a prefix", () => {
    expect(isActivePath("/ri-history/deep", "/ri-history/")).toBe(false);
    expect(isActivePath("/tiktok/", "/twitter/")).toBe(false);
  });

  it("treats the root route as itself", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("", "/")).toBe(true);
  });
});
