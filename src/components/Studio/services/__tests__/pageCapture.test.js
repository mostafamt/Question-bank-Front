import {
  dataUrlByteSize,
  encodeSnapshot,
  getSnapshotScale,
} from "../pageCapture.service";
import { MAX_PAGE_IMAGE_BYTES } from "../../../../utils/NewUpload";

jest.mock("html2canvas", () => jest.fn());
jest.mock("../../../../axios", () => ({ post: jest.fn() }));

const container = ({ renderedWidth, naturalWidth }) => {
  const el = document.createElement("div");
  Object.defineProperty(el, "clientWidth", { value: renderedWidth });
  const img = document.createElement("img");
  img.setAttribute("data-page-image", "");
  Object.defineProperty(img, "clientWidth", { value: renderedWidth });
  Object.defineProperty(img, "naturalWidth", { value: naturalWidth });
  el.appendChild(img);
  return el;
};

// A data URL whose decoded size is `bytes`
const dataUrlOfSize = (bytes) =>
  `data:image/jpeg;base64,${"A".repeat(Math.ceil((bytes * 4) / 3))}`;

describe("getSnapshotScale", () => {
  it("renders the page image at its natural width", () => {
    expect(getSnapshotScale(container({ renderedWidth: 800, naturalWidth: 1200 }))).toBe(1.5);
  });

  it("caps very large page images", () => {
    expect(getSnapshotScale(container({ renderedWidth: 1000, naturalWidth: 6000 }))).toBe(2);
  });

  it("scales down when zoomed in past the natural size", () => {
    expect(getSnapshotScale(container({ renderedWidth: 2400, naturalWidth: 1200 }))).toBe(0.5);
  });

  it("falls back to 1 when nothing is rendered", () => {
    expect(getSnapshotScale(container({ renderedWidth: 0, naturalWidth: 0 }))).toBe(1);
  });
});

describe("dataUrlByteSize", () => {
  it("returns the decoded size", () => {
    expect(dataUrlByteSize("data:text/plain;base64,aGVsbG8=")).toBe(5); // "hello"
    expect(dataUrlByteSize("data:text/plain;base64,aGk=")).toBe(2); // "hi"
  });
});

describe("encodeSnapshot", () => {
  it("encodes as JPEG at the highest quality that fits", () => {
    const toDataURL = jest.fn(() => dataUrlOfSize(1000));
    const result = encodeSnapshot({ toDataURL });
    expect(toDataURL).toHaveBeenCalledTimes(1);
    expect(toDataURL).toHaveBeenCalledWith("image/jpeg", 0.85);
    expect(result.startsWith("data:image/jpeg")).toBe(true);
  });

  it("lowers the quality until the snapshot fits the upload limit", () => {
    const toDataURL = jest.fn((type, quality) =>
      dataUrlOfSize(quality > 0.6 ? MAX_PAGE_IMAGE_BYTES + 1 : 1000)
    );
    encodeSnapshot({ toDataURL });
    expect(toDataURL.mock.calls.map(([, q]) => q)).toEqual([0.85, 0.7, 0.55]);
  });
});
