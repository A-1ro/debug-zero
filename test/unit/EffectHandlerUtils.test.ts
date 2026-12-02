import { describe, it, expect } from "vitest";
import { applyOperation, undoOperation, preCardSetNumber } from "../../src/server/effects/handlers/_utils";
import type { EffectContext } from "../../src/shared/types/effects";

// ============================================================
// applyOperation
// ============================================================

describe("applyOperation", () => {
  it("add: setNumber + effectiveValue", () => {
    expect(applyOperation(10, "add", 3)).toBe(13);
  });

  it("sub: setNumber - effectiveValue", () => {
    expect(applyOperation(10, "sub", 3)).toBe(7);
  });

  it("mul: setNumber * effectiveValue", () => {
    expect(applyOperation(4, "mul", 3)).toBe(12);
  });

  it("div: ceil(setNumber / effectiveValue)", () => {
    expect(applyOperation(10, "div", 3)).toBe(4); // ceil(10/3) = 4
  });

  it("div: exact division", () => {
    expect(applyOperation(9, "div", 3)).toBe(3);
  });

  it("div: returns setNumber unchanged when effectiveValue is 0 (guard)", () => {
    expect(applyOperation(10, "div", 0)).toBe(10);
  });

  it("supports negative results (e.g. sub past zero)", () => {
    expect(applyOperation(2, "sub", 3)).toBe(-1);
  });
});

// ============================================================
// undoOperation
// ============================================================

describe("undoOperation", () => {
  it("add: reverses to setNumber - effectiveValue", () => {
    expect(undoOperation(13, "add", 3)).toBe(10);
  });

  it("sub: reverses to setNumber + effectiveValue", () => {
    expect(undoOperation(7, "sub", 3)).toBe(10);
  });

  it("mul: reverses to setNumber / effectiveValue", () => {
    expect(undoOperation(12, "mul", 3)).toBe(4);
  });

  it("mul: returns setNumber unchanged when effectiveValue is 0 (guard)", () => {
    expect(undoOperation(12, "mul", 0)).toBe(12);
  });

  it("div: approximate reversal via multiplication (cannot exactly reverse Math.ceil)", () => {
    // applyOperation(10, "div", 3) === 4, but undo multiplies back to 12, not 10.
    expect(undoOperation(4, "div", 3)).toBe(12);
  });

  it("round-trips exactly for add/sub/mul", () => {
    const original = 10;
    for (const [op, value] of [["add", 5], ["sub", 5], ["mul", 5]] as const) {
      const after = applyOperation(original, op, value);
      expect(undoOperation(after, op, value)).toBe(original);
    }
  });
});

// ============================================================
// preCardSetNumber
// ============================================================

describe("preCardSetNumber", () => {
  it("prefers ctx.setNumberBefore when present", () => {
    const ctx = { setNumberBefore: 7 } as EffectContext;
    expect(preCardSetNumber(ctx, 999, "add", 3)).toBe(7);
  });

  it("falls back to undoOperation when ctx.setNumberBefore is absent", () => {
    const ctx = {} as EffectContext;
    expect(preCardSetNumber(ctx, 13, "add", 3)).toBe(10);
  });

  it("falls back to undoOperation when ctx.setNumberBefore is undefined explicitly", () => {
    const ctx = { setNumberBefore: undefined } as EffectContext;
    expect(preCardSetNumber(ctx, 7, "sub", 3)).toBe(10);
  });
});
