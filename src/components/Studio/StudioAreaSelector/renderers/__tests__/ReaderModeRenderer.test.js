import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ReaderModeRenderer from "../ReaderModeRenderer";
import InlinePlaybackContext from "../../../context/InlinePlaybackContext";

jest.mock("../../../WhiteAreaOverlay", () => () => null);
jest.mock("../../../../../api/bookapi", () => ({ getObject: jest.fn() }));

const areaProps = [
  { blockId: "b1", typeOfLabel: "image", image: "i.png", label: "Picture" },
  { blockId: "b2", typeOfLabel: "text", text: "Hi" },
];
const pxStyle = (area) => ({
  position: "absolute",
  top: `${area.y}px`,
  left: `${area.x}px`,
  width: `${area.width}px`,
  height: `${area.height}px`,
});

const renderWith = (inline, areas) =>
  render(
    <InlinePlaybackContext.Provider value={inline}>
      <ReaderModeRenderer
        areas={[areas]}
        areasProperties={[areaProps]}
        activePage={0}
        getBlockStyle={pxStyle}
        onPlayBlock={jest.fn()}
        deletedDeepBlockAreas={[[]]}
        pages={[{ url: "page.png" }]}
        imageScaleFactor={1}
        getImageSource={() => "page.png"}
      />
    </InlinePlaybackContext.Provider>
  );

const areas = [
  { x: 10, y: 10, width: 300, height: 200 },
  { x: 10, y: 300, width: 100, height: 20 },
];

describe("ReaderModeRenderer inline playback", () => {
  const inline = {
    active: { blockId: "b1", mode: "image", src: "i.png" },
    stopInline: jest.fn(),
    openFullscreen: jest.fn(),
  };

  it("draws the active block as a player and the others as buttons", () => {
    renderWith(inline, areas);
    expect(screen.getByRole("region", { name: "Playing: Picture" })).toBeTruthy();
    expect(screen.getByAltText("Picture").getAttribute("src")).toBe("i.png");
    // Only the other block keeps its click button
    expect(screen.getAllByRole("button", { name: /^Play / })).toHaveLength(1);
  });

  it("does not remount the player when the block moves (zoom / resize)", () => {
    const { rerender } = renderWith(inline, areas);
    const player = screen.getByRole("region", { name: "Playing: Picture" });

    const zoomed = [{ x: 20, y: 20, width: 600, height: 400 }, areas[1]];
    rerender(
      <InlinePlaybackContext.Provider value={inline}>
        <ReaderModeRenderer
          areas={[zoomed]}
          areasProperties={[areaProps]}
          activePage={0}
          getBlockStyle={pxStyle}
          onPlayBlock={jest.fn()}
          deletedDeepBlockAreas={[[]]}
          pages={[{ url: "page.png" }]}
          imageScaleFactor={2}
          getImageSource={() => "page.png"}
        />
      </InlinePlaybackContext.Provider>
    );
    const after = screen.getByRole("region", { name: "Playing: Picture" });
    expect(after).toBe(player);
    expect(after.style.width).toBe("600px");
  });

  it("closes and opens in full screen from the toolbar", () => {
    renderWith(inline, areas);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(inline.stopInline).toHaveBeenCalledWith({ restoreFocus: true });
    fireEvent.click(screen.getByRole("button", { name: "Open in full screen" }));
    expect(inline.openFullscreen).toHaveBeenCalledWith(areaProps[0]);
  });

  it("renders only buttons when nothing plays", () => {
    renderWith({ ...inline, active: null }, areas);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.getAllByRole("button", { name: /^Play / })).toHaveLength(2);
  });

  it("shows text inside the rectangle, sanitized", () => {
    renderWith(
      {
        ...inline,
        active: {
          blockId: "b2",
          mode: "text",
          src: '<p>Bonjour</p><img src="x" onerror="alert(1)">',
        },
      },
      areas
    );
    const player = screen.getByRole("region", { name: /^Playing/ });
    expect(screen.getByText("Bonjour")).toBeTruthy();
    expect(player.innerHTML).not.toContain("onerror");
  });
});
