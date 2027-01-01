import { describe, expect, it } from "vitest";
import { inOrder } from "@/app/_today/order";

const at = (id: string, hour?: number) => ({ id, startsAt: hour === undefined ? undefined : `2027-01-01T${String(hour).padStart(2, "0")}:00:00.000Z` });
const ids = (list: { id: string }[]) => list.map((m) => m.id).join("");

describe("the order of the day's matches", () => {
  it("keeps the match of the day first and puts the others in the order they start", () => {
    expect(ids(inOrder([at("a", 9), at("b", 11), at("c", 4), at("d", 2), at("e", 23)]))).toBe("adcbe");
  });

  it("keeps matches with the same time in the order they came in", () => {
    expect(ids(inOrder([at("a", 9), at("b", 5), at("c", 5), at("d", 2)]))).toBe("adbc");
  });

  it("changes nothing when a match has no time, as on the practice day", () => {
    expect(ids(inOrder([at("a", 9), at("b"), at("c", 4)]))).toBe("abc");
  });
});
