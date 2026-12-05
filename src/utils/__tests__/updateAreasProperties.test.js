import { updateAreasProperties } from "../ocr";

jest.mock("tesseract.js", () => ({}));

describe("updateAreasProperties", () => {
  it("saves percentages for every block when one block moves", () => {
    const areasProperties = [
      [
        { id: "a", isServer: true, x: 10, y: 10, width: 20, height: 5 },
        { id: "b", isServer: true, x: 50, y: 50, width: 25, height: 5 },
      ],
    ];
    const areas = [
      [
        // Being moved: reported by the area selector in %
        { x: 12, y: 11, width: 20, height: 5, unit: "%" },
        // Untouched: still in px for display, percentages in metadata
        {
          x: 400,
          y: 300,
          width: 200,
          height: 30,
          unit: "px",
          _percentX: 50,
          _percentY: 50,
          _percentWidth: 25,
          _percentHeight: 5,
        },
      ],
    ];

    const [page] = updateAreasProperties(areasProperties, 0, areas, false, "");
    expect(page[0]).toMatchObject({ x: 12, y: 11, width: 20, height: 5 });
    expect(page[1]).toMatchObject({ x: 50, y: 50, width: 25, height: 5 });
  });

  it("saves percentages for a newly drawn block", () => {
    const areasProperties = [[]];
    const areas = [[{ x: 5, y: 6, width: 7, height: 8, unit: "%" }]];
    const [page] = updateAreasProperties(areasProperties, 0, areas, false, "");
    expect(page[0]).toMatchObject({ x: 5, y: 6, width: 7, height: 8 });
  });
});
