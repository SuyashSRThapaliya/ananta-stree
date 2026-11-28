import { describe, expect, it } from "vitest";
import { collectCites, collectNotes, plainText, stripPrivate } from "@/lib/content/walk";
import { signSvix, verifySvix } from "@/lib/webhooks";
import { utcToZonedLocal, zonedLocalToUtc } from "@/lib/time";
import { isValidSlug, slugify } from "@/lib/slug";
import { redact } from "@/lib/log";
import type { Doc } from "@/lib/content/types";

const doc: Doc = {
  type: "doc",
  content: [
    { type: "paragraph", content: [
      { type: "text", text: "Public words " },
      { type: "text", text: "with a note", marks: [{ type: "bold" }, { type: "privateNote", attrs: { noteId: "n1", note: "SECRET NOTE" } }] },
      { type: "cite", attrs: { citeId: "s1", title: "A paper", url: "https://doi.org/x", detail: "", sourceKind: "paper" } },
    ] },
    { type: "privateNoteBlock", content: [{ type: "text", text: "SECRET BLOCK" }] },
    { type: "figure", attrs: { data: { mediaId: "", caption: "Figure caption", alt: "Alt words" } } },
  ],
};

describe("private notes", () => {
  it("are removed from the public document but keep the passage text", () => {
    const pub = JSON.stringify(stripPrivate(doc));
    expect(pub).not.toContain("SECRET");
    expect(pub).toContain("with a note");
    expect(pub).toContain("bold");
  });
  it("never reach search text", () => {
    const t = plainText(doc);
    expect(t).toContain("Public words");
    expect(t).toContain("Figure caption");
    expect(t).not.toContain("SECRET");
  });
  it("are collected for the dashboard", () => {
    expect(collectNotes(doc)).toEqual([{ noteId: "n1", passage: "with a note", body: "SECRET NOTE" }]);
    expect(collectCites(doc)[0].title).toBe("A paper");
  });
});

describe("webhook signatures", () => {
  const secret = "whsec_" + Buffer.from("test-secret-key-123").toString("base64");
  const body = JSON.stringify({ type: "email.bounced", data: { email_id: "abc" } });
  const ts = Math.floor(Date.now() / 1000);
  const headers = (sig: string, t = ts) => new Headers({ "svix-id": "msg_1", "svix-timestamp": String(t), "svix-signature": sig });
  it("accepts a valid signature", () => expect(verifySvix(body, headers(signSvix(body, "msg_1", ts, secret)), secret)).toBe(true));
  it("rejects a tampered body", () => expect(verifySvix(body + " ", headers(signSvix(body, "msg_1", ts, secret)), secret)).toBe(false));
  it("rejects old timestamps", () => expect(verifySvix(body, headers(signSvix(body, "msg_1", ts - 3600, secret), ts - 3600), secret)).toBe(false));
  it("rejects when no secret is configured", () => expect(verifySvix(body, headers("v1,x"), "")).toBe(false));
});

describe("time zones", () => {
  it("converts Chicago wall time to UTC across DST", () => {
    expect(zonedLocalToUtc("2026-07-01T09:00", "America/Chicago").toISOString()).toBe("2026-07-01T14:00:00.000Z");
    expect(zonedLocalToUtc("2026-12-01T09:00", "America/Chicago").toISOString()).toBe("2026-12-01T15:00:00.000Z");
    expect(zonedLocalToUtc("2026-12-01T09:00", "Asia/Kathmandu").toISOString()).toBe("2026-12-01T03:15:00.000Z");
  });
  it("round-trips", () => expect(utcToZonedLocal(new Date("2026-12-01T15:00:00Z"), "America/Chicago")).toBe("2026-12-01T09:00"));
});

describe("slugs and logs", () => {
  it("slugifies titles", () => expect(slugify("What can a movement tell us about a brain?")).toBe("what-can-a-movement-tell-us-about-a-brain"));
  it("validates slugs", () => { expect(isValidSlug("ok-slug-2")).toBe(true); expect(isValidSlug("Bad Slug")).toBe(false); });
  it("redacts addresses and tokens but keeps ids", () => {
    const out = redact("sent to a.b@example.com token AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_- id 3f2504e0-4f89-11d3-9a0c-0305e82c3301");
    expect(out).not.toContain("example.com");
    expect(out).toContain("[token]");
    expect(out).toContain("3f2504e0-4f89-11d3-9a0c-0305e82c3301");
  });
});
