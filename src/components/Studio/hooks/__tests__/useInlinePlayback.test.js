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

  describe("click outside", () => {
    const click = (element, init = {}) =>
      act(() => {
        element.dispatchEvent(
          new MouseEvent("click", { bubbles: true, button: 0, ...init })
        );
      });

    const mount = (html) => {
      const element = document.createElement("div");
      element.innerHTML = html;
      document.body.appendChild(element);
      return element.firstElementChild;
    };

    afterEach(() => {
      document.body.innerHTML = "";
    });

    const playing = () => {
      const hook = setup();
      act(() => {
        hook.result.current.playInline(area, audioBlock);
      });
      return hook;
    };

    it("closes the player on a click outside the blocks", () => {
      const { result } = playing();
      click(mount("<p>page margin</p>"));
      expect(result.current.active).toBeNull();
    });

    it("keeps it open for clicks in the player, on a block, or in a popup", () => {
      const { result } = playing();
      [
        '<div data-inline-player=""><button>Play</button></div>',
        '<button data-block-id="b2"></button>',
        '<div class="MuiPopover-root"><li>Open in full screen</li></div>',
        '<div class="MuiModal-root"><button>OK</button></div>',
        '<div class="modal"><button>OK</button></div>',
      ].forEach((html) => {
        const element = mount(html);
        click(element.querySelector("button, li") || element);
      });
      expect(result.current.active).not.toBeNull();
    });

    it("ignores non-primary buttons", () => {
      const { result } = playing();
      click(mount("<p>page margin</p>"), { button: 2 });
      expect(result.current.active).not.toBeNull();
    });

    it("stops listening once the player is closed", () => {
      const spy = jest.spyOn(document, "removeEventListener");
      const { result } = playing();
      act(() => {
        result.current.stopInline();
      });
      expect(spy).toHaveBeenCalledWith("click", expect.any(Function), true);
      spy.mockRestore();
    });
  });
});
