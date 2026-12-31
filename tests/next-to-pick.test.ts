import { describe, expect, it } from "vitest";
import { nextToPick } from "@/app/_today/next-to-pick";
import type { MatchState } from "@/lib/types";

const eight = ["m1", "m2", "m3", "m4"].map((id) => ({ id }));
const open = (): MatchState => "open";

describe("the match a pick slides on to", () => {
  it("is the next one without a pick", () => {
    expect(nextToPick(eight, { m1: "a" }, open, 0)).toBe(1);
    expect(nextToPick(eight, { m1: "a", m2: "b" }, open, 0)).toBe(2);
  });

  it("goes round to one that was skipped", () => {
    expect(nextToPick(eight, { m2: "a", m3: "a", m4: "b" }, open, 3)).toBe(0);
  });

  it("leaves out matches that no longer take picks", () => {
    expect(nextToPick(eight, { m1: "a" }, (m) => (m.id === "m2" ? "locked" : "open"), 0)).toBe(2);
  });

  it("is the list of picks once nothing is left", () => {
    expect(nextToPick(eight, { m1: "a", m2: "a", m3: "a", m4: "b" }, open, 3)).toBe(4);
    expect(nextToPick(eight, {}, () => "over", 0)).toBe(4);
  });
});
