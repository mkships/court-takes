import { describe, expect, it } from "vitest";
import { pairTours } from "@/lib/pair-tours";

const order = (tours: string) => pairTours([...tours].map((t, i) => ({ tour: t === "a" ? ("ATP" as const) : ("WTA" as const), id: t + i }))).map((m) => m.id);

describe("two cards side by side", () => {
  it("gives each tour a side, and the one with more matches the first place", () => {
    expect(order("aawwaww")).toEqual(["w2", "a0", "w3", "a1", "w5", "a4", "w6"]);
  });

  it("lets one tour go on where the other has none left", () => {
    expect(order("awaaa")).toEqual(["a0", "w1", "a2", "a3", "a4"]);
    expect(order("ww")).toEqual(["w0", "w1"]);
    expect(order("")).toEqual([]);
  });

  it("starts with the first match when the tours are even", () => {
    expect(order("waaw")).toEqual(["w0", "a1", "w3", "a2"]);
  });
});
