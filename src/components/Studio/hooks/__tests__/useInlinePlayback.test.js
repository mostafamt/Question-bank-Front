import { act, renderHook } from "@testing-library/react";
import useInlinePlayback from "../useInlinePlayback";
import { NARRATION_STATUS } from "../useReaderNarration";

const audioBlock = { blockId: "b1", typeOfLabel: "audio", audio: "a.mp3" };
const imageBlock = { blockId: "b2", typeOfLabel: "image", image: "i.png" };
const area = { width: 300, height: 40 };

const channel = (status = NARRATION_STATUS.IDLE) => ({
  status,
  pause: jest.fn(),
});

const setup = (props = {}) =>
  renderHook((p) => useInlinePlayback(p), {
    initialProps: {
      activePageIndex: 0,
      enabled: true,
      readerAudio: { narration: channel(), music: channel() },
      ...props,
    },
  });

describe("useInlinePlayback", () => {
  it("plays one block at a time", () => {
    const { result } = setup();
    act(() => {
      expect(result.current.playInline(area, audioBlock)).toBe(true);
    });
    expect(result.current.active).toMatchObject({ blockId: "b1", mode: "audio", src: "a.mp3" });

    act(() => {
      result.current.playInline(area, imageBlock);
    });
    expect(result.current.active.blockId).toBe("b2");
  });

  it("returns false for blocks that need the modal", () => {
    const { result } = setup();
    act(() => {
      // Text in a rectangle below the text minimum
      expect(
        result.current.playInline(
          { width: 100, height: 20 },
          { blockId: "t", typeOfLabel: "text", text: "x" }
        )
      ).toBe(false);
    });
    expect(result.current.active).toBeNull();
  });

  it("does nothing outside reader mode", () => {
    const { result } = setup({ enabled: false });
    act(() => {
      expect(result.current.playInline(area, audioBlock)).toBe(false);
    });
  });

  it("stops on page change", () => {
    const { result, rerender } = setup();
    act(() => {
      result.current.playInline(area, audioBlock);
    });
    rerender({
      activePageIndex: 1,
      enabled: true,
      readerAudio: { narration: channel(), music: channel() },
    });
    expect(result.current.active).toBeNull();
  });

  it("stops on Escape", () => {
    const { result } = setup();
    act(() => {
      result.current.playInline(area, audioBlock);
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(result.current.active).toBeNull();
  });

  it("pauses narration and music when a block starts", () => {
    const narration = channel(NARRATION_STATUS.PLAYING);
    const music = channel(NARRATION_STATUS.PLAYING);
    const { result } = setup({ readerAudio: { narration, music } });
    act(() => {
      result.current.playInline(area, audioBlock);
    });
    expect(narration.pause).toHaveBeenCalled();
    expect(music.pause).toHaveBeenCalled();
    // Still reported as playing until the pause lands: the block keeps playing
    expect(result.current.active).not.toBeNull();
  });

  it("stops the block when narration is started again", () => {
    const { result, rerender } = setup();
    act(() => {
      result.current.playInline(area, audioBlock);
    });
    rerender({
      activePageIndex: 0,
      enabled: true,
      readerAudio: { narration: channel(NARRATION_STATUS.PLAYING), music: channel() },
    });
    expect(result.current.active).toBeNull();
  });
});
