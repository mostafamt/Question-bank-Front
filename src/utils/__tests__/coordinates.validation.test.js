import {
  clampPercentCoords,
  getPercentCoords,
  isValidPercentCoords,
} from "../coordinates";

// A real block from the API: px values saved with unit "percentage"
const BROKEN = {
  x: 343.19314119674766,
  y: 389.76996923963213,
  width: 170.4432022473697,
  height: 32.38396750256127,
};

describe("getPercentCoords", () => {
  it("uses the values of an area the selector reported in %", () => {
    const area = { x: 10, y: 20, width: 30, height: 5, unit: "%", _percentX: 99 };
    expect(getPercentCoords(area)).toEqual({ x: 10, y: 20, width: 30, height: 5 });
  });

  it("uses the _percent* metadata of an area displayed in px", () => {
    const area = {
      x: 400,
      y: 300,
      width: 200,
      height: 30,
      unit: "px",
      _percentX: 50,
      _percentY: 50,
      _percentWidth: 25,
      _percentHeight: 5,
    };
    expect(getPercentCoords(area)).toEqual({ x: 50, y: 50, width: 25, height: 5 });
  });
});

describe("isValidPercentCoords", () => {
  it("accepts a box inside the page", () => {
    expect(isValidPercentCoords({ x: 10, y: 10, width: 50, height: 20 })).toBe(true);
    expect(isValidPercentCoords({ x: 0, y: 0, width: 100, height: 100 })).toBe(true);
  });

  it("allows small rounding overflow", () => {
    expect(isValidPercentCoords({ x: 50, y: 0, width: 50.3, height: 10 })).toBe(true);
  });

  it("rejects px values labelled as percentages", () => {
    expect(isValidPercentCoords(BROKEN)).toBe(false);
  });

  it("rejects boxes past the edges, negative and non-numeric values", () => {
    expect(isValidPercentCoords({ x: 80, y: 0, width: 30, height: 10 })).toBe(false);
    expect(isValidPercentCoords({ x: -5, y: 0, width: 10, height: 10 })).toBe(false);
    expect(isValidPercentCoords({ x: 10, y: 0, width: -1, height: 10 })).toBe(false);
    expect(isValidPercentCoords({ x: NaN, y: 0, width: 10, height: 10 })).toBe(false);
    expect(isValidPercentCoords({ x: "10", y: 0, width: 10, height: 10 })).toBe(false);
    expect(isValidPercentCoords(null)).toBe(false);
  });
});

describe("clampPercentCoords", () => {
  it("puts a broken block back inside the page", () => {
    const clamped = clampPercentCoords(BROKEN);
    expect(isValidPercentCoords(clamped)).toBe(true);
    // Width > 100 is unusable → fallback size; the height is kept
    expect(clamped.width).toBe(20);
    expect(clamped.x).toBe(80);
    expect(clamped.height).toBeCloseTo(BROKEN.height);
    expect(clamped.y).toBeCloseTo(100 - BROKEN.height);
  });

  it("keeps a usable size and only moves the box", () => {
    expect(clampPercentCoords({ x: 90, y: 10, width: 30, height: 10 })).toEqual({
      x: 70,
      y: 10,
      width: 30,
      height: 10,
    });
  });
});
