import axios from "../../axios";
import { MAX_PAGE_IMAGE_BYTES, uploadPageImageFile } from "../NewUpload";

jest.mock("../../axios", () => ({ post: jest.fn() }));
jest.mock("react-toastify", () => ({ toast: { error: jest.fn() } }));

const fileOfSize = (bytes) =>
  new File([new Uint8Array(bytes)], "page.jpg", { type: "image/jpeg" });

describe("uploadPageImageFile", () => {
  afterEach(() => jest.clearAllMocks());

  it("rejects snapshots over the upload limit without sending them", async () => {
    await expect(
      uploadPageImageFile(fileOfSize(MAX_PAGE_IMAGE_BYTES + 1), "page-1")
    ).rejects.toThrow(/too large/);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it("allows 60 seconds for the upload", async () => {
    axios.post.mockResolvedValue({ data: "https://img/page.jpg" });
    const url = await uploadPageImageFile(fileOfSize(1000), "page-1");
    expect(url).toBe("https://img/page.jpg");
    expect(axios.post).toHaveBeenCalledWith(
      "/upload-page-image",
      expect.any(FormData),
      expect.objectContaining({ timeout: 60000 })
    );
  });
});
