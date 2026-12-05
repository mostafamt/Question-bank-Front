import { renderHook } from "@testing-library/react";
import usePlayBlock from "../usePlayBlock";

const audioBlock = { blockId: "b1", typeOfLabel: "audio", audio: "a.mp3" };

describe("usePlayBlock", () => {
  it("plays inline when it can", () => {
    const openModal = jest.fn();
    const playInline = jest.fn(() => true);
    const { result } = renderHook(() =>
      usePlayBlock({ openModal, setFormState: jest.fn(), playInline })
    );
    result.current.onPlayBlock({}, audioBlock);
    expect(playInline).toHaveBeenCalled();
    expect(openModal).not.toHaveBeenCalled();
  });

  it("falls back to the modal", () => {
    const openModal = jest.fn();
    const { result } = renderHook(() =>
      usePlayBlock({ openModal, setFormState: jest.fn(), playInline: () => false })
    );
    result.current.onPlayBlock({}, audioBlock);
    expect(openModal).toHaveBeenCalledWith(expect.anything(), { url: "a.mp3" });
  });

  it("opens the modal directly for full screen", () => {
    const openModal = jest.fn();
    const playInline = jest.fn(() => true);
    const { result } = renderHook(() =>
      usePlayBlock({ openModal, setFormState: jest.fn(), playInline })
    );
    result.current.playInModal(null, audioBlock);
    expect(playInline).not.toHaveBeenCalled();
    expect(openModal).toHaveBeenCalled();
  });

  it("opens text read-only for readers", () => {
    const openModal = jest.fn();
    const { result } = renderHook(() =>
      usePlayBlock({ openModal, setFormState: jest.fn(), playInline: () => false })
    );
    result.current.onPlayBlock({}, { blockId: "t", typeOfLabel: "text", text: "Hi" });
    expect(openModal).toHaveBeenCalledWith(
      "quill",
      expect.objectContaining({ readOnly: true })
    );
  });
});
