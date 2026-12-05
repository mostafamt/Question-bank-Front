import {
  INLINE_MODES,
  getInlineContent,
  getInlinePlayMode,
} from "../inlinePlayback.service";

const OBJECT_ID = "6af0c9e117fdce000855dd3b";
const big = { width: 800, height: 600 };
const tiny = { width: 170, height: 32 };

describe("getInlineContent", () => {
  it("returns the source for each type", () => {
    expect(getInlineContent({ typeOfLabel: "audio", audio: "a.mp3" })).toEqual({
      mode: INLINE_MODES.AUDIO,
      src: "a.mp3",
    });
    expect(getInlineContent({ typeOfLabel: "video", text: "v.mp4" })).toEqual({
      mode: INLINE_MODES.VIDEO,
      src: "v.mp4",
    });
    expect(getInlineContent({ typeOfLabel: "image", image: "i.png" })).toEqual({
      mode: INLINE_MODES.IMAGE,
      src: "i.png",
    });
  });

  it("treats an object id as an object, whatever the label type", () => {
    expect(getInlineContent({ typeOfLabel: "video", text: OBJECT_ID })).toEqual({
      mode: INLINE_MODES.OBJECT,
      src: OBJECT_ID,
    });
  });

  it("returns the HTML for text", () => {
    expect(getInlineContent({ typeOfLabel: "text", text: "<p>Hello</p>" })).toEqual({
      mode: INLINE_MODES.TEXT,
      src: "<p>Hello</p>",
    });
  });

  it("returns null for missing content", () => {
    expect(getInlineContent({ typeOfLabel: "text", text: "<p><br></p>" })).toBeNull();
    expect(getInlineContent({ typeOfLabel: "number", text: "5" })).toBeNull();
    expect(getInlineContent({ typeOfLabel: "audio" })).toBeNull();
    expect(getInlineContent(null)).toBeNull();
  });
});

describe("getInlinePlayMode", () => {
  it("always plays audio and images inline", () => {
    expect(getInlinePlayMode({ typeOfLabel: "audio", audio: "a.mp3" }, tiny)).toBe(
      INLINE_MODES.AUDIO
    );
    expect(getInlinePlayMode({ typeOfLabel: "image", image: "i.png" }, tiny)).toBe(
      INLINE_MODES.IMAGE
    );
  });

  it("plays video inline only in a big enough rectangle", () => {
    const video = { typeOfLabel: "video", video: "v.mp4" };
    expect(getInlinePlayMode(video, { width: 200, height: 110 })).toBe(
      INLINE_MODES.VIDEO
    );
    expect(getInlinePlayMode(video, { width: 199, height: 110 })).toBeNull();
  });

  it("plays objects inline only in a big enough rectangle", () => {
    const object = { text: OBJECT_ID };
    expect(getInlinePlayMode(object, big)).toBe(INLINE_MODES.OBJECT);
    expect(getInlinePlayMode(object, { width: 250, height: 180 })).toBe(INLINE_MODES.OBJECT);
    expect(getInlinePlayMode(object, { width: 249, height: 180 })).toBeNull();
    expect(getInlinePlayMode(object, { width: 250, height: 179 })).toBeNull();
  });

  it("plays text inline only in a big enough rectangle", () => {
    const text = { typeOfLabel: "text", text: "<p>Hi</p>" };
    expect(getInlinePlayMode(text, { width: 120, height: 40 })).toBe(INLINE_MODES.TEXT);
    expect(getInlinePlayMode(text, { width: 120, height: 39 })).toBeNull();
  });
});
