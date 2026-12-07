/**
 * Receipt contract tests — what gets posted, what stays silent, and what
 * happens when the direct send fails. No network: the send boundary is
 * injected, exactly like the poller's.
 */

import { describe, it, expect } from "bun:test";
import {
  renderReceipt,
  eatClock,
  plainText,
  announce,
  recoverAfterFailure,
  sendReceipt,
  RE_ESCALATE_EVERY,
  type ReceiptDeps,
  type ReceiptTarget,
  type EscalationState,
} from "./poll-receipt";
import type { TickReport } from "./tick";

function report(over: Partial<TickReport> = {}): TickReport {
  return {
    at: "2026-11-23T15:20:00.000Z",
    poll: { skipped: false, polled: 0, newPosts: 0, newPhotos: 0 },
    classify: { done: 0, failed: 0, skipped: 0 },
    build: { skipped: true, published: [], failed: [], rowsWritten: 0 },
    ...over,
  };
}

function capturingDeps(fail?: string): { deps: ReceiptDeps; notes: string[]; escalated: string[] } {
  const notes: string[] = [];
  const escalated: string[] = [];
  const deps: ReceiptDeps = {
    send: async () => {
      if (fail) throw new Error(fail);
    },
    note: (line) => notes.push(line),
    escalate: (text) => escalated.push(text),
  };
  return { deps, notes, escalated };
}

const target: ReceiptTarget = { token: "t", chatId: "-1000", threadId: "6322" };

describe("renderReceipt", () => {
  it("posts nothing on a quiet tick", () => {
    expect(renderReceipt(report())).toBe("");
  });

  it("posts nothing when the poll is skipped and nothing moved", () => {
    expect(renderReceipt(report({ poll: { skipped: true, polled: 0, newPosts: 0, newPhotos: 0 } }))).toBe("");
  });

  it("reports ingestion counts when facts arrived", () => {
    const html = renderReceipt(
      report({
        poll: { skipped: false, polled: 12, newPosts: 3, newPhotos: 4 },
        classify: { done: 4, failed: 0, skipped: 0 },
        build: { published: ["recent", "gallery"], failed: [], rowsWritten: 87 },
      }),
    );
    expect(html).toContain("updates 12");
    expect(html).toContain("new posts 3");
    expect(html).toContain("new photos 4");
    expect(html).toContain("classified 4");
    expect(html).toContain("galleries 2 · rows 87");
    expect(html).not.toContain("unclassified");
  });

  it("counts errored classify jobs as unclassified, never lost", () => {
    const html = renderReceipt(report({ classify: { done: 1, failed: 2, skipped: 0 } }));
    expect(html).toContain("classified 1 · unclassified 2");
  });

  it("reports a poll error instead of pretending the tick was clean", () => {
    const html = renderReceipt(report({ poll: { skipped: false, error: "409 conflict", polled: 0, newPosts: 0, newPhotos: 0 } }));
    expect(html).toContain("🚫 poll: 409 conflict");
  });

  it("reports every failed gallery key with its error", () => {
    const html = renderReceipt(
      report({ build: { published: ["recent"], failed: [{ key: "gallery", error: "kv busy" }], rowsWritten: 5 } }),
    );
    expect(html).toContain("🚫 build: gallery: kv busy");
    expect(html).not.toContain("galleries 1");
  });

  it("escapes error text so a provider message cannot inject markup", () => {
    const html = renderReceipt(
      report({ poll: { skipped: false, error: "<script>x</script> & co", polled: 0, newPosts: 0, newPhotos: 0 } }),
    );
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt; &amp; co");
    expect(html).not.toContain("<script>");
  });

  it("heads every receipt with the site clock, not UTC", () => {
    expect(eatClock("2026-11-23T15:20:00.000Z")).toBe("2026-11-23 18:20 EAT");
    expect(eatClock("2026-11-23T22:45:00.000Z")).toBe("2026-11-24 01:45 EAT");
  });
});

describe("announce", () => {
  it("posts directly and escalates nothing when the send succeeds", async () => {
    const { deps, notes, escalated } = capturingDeps();
    await announce(target, "⏰ <b>rcns-local-poll</b>", deps);
    expect(escalated).toEqual([]);
    expect(notes.length).toBe(1);
    expect(notes[0]).toContain("[receipt] posted");
  });

  it("hands the text to trigger_cmd when the direct send fails", async () => {
    const { deps, notes, escalated } = capturingDeps("network down");
    await announce(target, "⏰ <b>rcns-local-poll</b> · posts 3", deps);
    expect(escalated).toEqual(["⏰ rcns-local-poll · posts 3"]);
    expect(notes[0]).toContain("direct send failed: network down");
  });

  it("escalates plain text, never markup an agent would repost verbatim", async () => {
    const { deps, escalated } = capturingDeps("blocked");
    await announce(target, "a\nb", deps);
    expect(escalated[0]).toBe("a\nb");
    expect(plainText("<b>x</b> y")).toBe("x y");
  });

  it("escalates the first failure of a streak and suppresses the repeats", async () => {
    const state: EscalationState = { failures: 0 };
    const first = capturingDeps("network down");
    await announce(target, "receipt", first.deps, state);
    expect(first.escalated).toEqual(["receipt"]);

    const repeat = capturingDeps("network down");
    await announce(target, "receipt", repeat.deps, state);
    expect(repeat.escalated).toEqual([]);
    expect(repeat.notes.join(" ")).toContain("suppressed");
  });

  it("re-escalates every Nth consecutive failure as a heartbeat", async () => {
    const state: EscalationState = { failures: 0 };
    const escalations: number[] = [];
    for (let i = 1; i <= RE_ESCALATE_EVERY + 1; i++) {
      const cap = capturingDeps("down");
      await announce(target, "receipt", cap.deps, state);
      if (cap.escalated.length > 0) escalations.push(i);
    }
    expect(escalations).toEqual([1, RE_ESCALATE_EVERY + 1]);
  });

  it("resets the streak once a send succeeds", async () => {
    const state: EscalationState = { failures: 4 };
    const ok = capturingDeps();
    await announce(target, "receipt", ok.deps, state);
    expect(state.failures).toBe(0);

    const next = capturingDeps("down");
    await announce(target, "receipt", next.deps, state);
    expect(next.escalated).toEqual(["receipt"]);
  });
});

describe("recoverAfterFailure", () => {
  it("announces the first quiet tick after a failure streak", async () => {
    const state: EscalationState = { failures: 3 };
    const { deps, notes, escalated } = capturingDeps();
    await recoverAfterFailure(target, state, deps);
    expect(escalated).toEqual([]);
    expect(notes[0]).toContain("[receipt] posted");
    expect(notes[0]).toContain("recovered after 3 failed ticks");
    expect(state.failures).toBe(0);
  });

  it("escalates the recovery line when even the recovery send fails", async () => {
    const state: EscalationState = { failures: 2 };
    const { deps, escalated } = capturingDeps("still down");
    await recoverAfterFailure(target, state, deps);
    expect(escalated).toHaveLength(1);
    expect(escalated[0]).toContain("recovered after 2 failed ticks");
  });

  it("stays silent on a quiet tick when nothing was failing", async () => {
    const state: EscalationState = { failures: 0 };
    const { deps, escalated, notes } = capturingDeps();
    await recoverAfterFailure(target, state, deps);
    expect(escalated).toEqual([]);
    expect(notes).toEqual([]);
  });
});

describe("sendReceipt", () => {
  it("refuses to call the API without a token or chat", async () => {
    await expect(sendReceipt({ token: "", chatId: "-1" }, "hi")).rejects.toThrow(
      "RCNS_RECEIPT_TOKEN / RCNS_RECEIPT_CHAT_ID missing",
    );
    await expect(sendReceipt({ token: "t", chatId: "" }, "hi")).rejects.toThrow(
      "RCNS_RECEIPT_TOKEN / RCNS_RECEIPT_CHAT_ID missing",
    );
  });
});
