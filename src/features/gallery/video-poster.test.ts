// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureVideoPoster } from "./video-poster";

const file = new File(["video"], "clip.mp4", { type: "video/mp4" });
const revoke = vi.fn();

type FakeVideo = EventTarget & {
  videoWidth: number;
  videoHeight: number;
  duration: number;
  currentTime: number;
  src: string;
  load: () => void;
  removeAttribute: (name: string) => void;
};

function fakeVideo(overrides: Partial<FakeVideo> = {}): FakeVideo {
  return Object.assign(new EventTarget(), {
    videoWidth: 640,
    videoHeight: 360,
    duration: 10,
    currentTime: 0,
    src: "",
    load: vi.fn(),
    removeAttribute: vi.fn(),
    ...overrides,
  });
}

const drawImage = vi.fn();

function stubElements(video: FakeVideo, blob: Blob | null = new Blob(["jpeg"])): void {
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage }),
    toBlob: (done: (value: Blob | null) => void) => done(blob),
  };
  vi.spyOn(document, "createElement").mockImplementation(
    (tag: string) => (tag === "video" ? video : canvas) as unknown as HTMLElement,
  );
}

const emit = (video: FakeVideo, type: string) => video.dispatchEvent(new Event(type));

describe("captureVideoPoster", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    URL.createObjectURL = vi.fn(() => "blob:clip");
    URL.revokeObjectURL = revoke;
    revoke.mockClear();
    drawImage.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns a JPEG of the frame one second in", async () => {
    const video = fakeVideo();
    stubElements(video);

    const result = captureVideoPoster(file);
    emit(video, "loadedmetadata");
    expect(video.currentTime).toBe(1);
    emit(video, "seeked");
    const poster = await result;

    expect([poster?.name, poster?.type]).toEqual(["poster.jpg", "image/jpeg"]);
    expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 640, 360);
    expect(revoke).toHaveBeenCalledWith("blob:clip");
  });

  it("seeks to the middle of a very short video", async () => {
    const video = fakeVideo({ duration: 0.5 });
    stubElements(video);

    const result = captureVideoPoster(file);
    emit(video, "loadedmetadata");
    expect(video.currentTime).toBe(0.25);
    emit(video, "seeked");
    await result;
  });

  it("returns null when the video cannot be decoded", async () => {
    const video = fakeVideo();
    stubElements(video);

    const result = captureVideoPoster(file);
    emit(video, "error");

    expect(await result).toBeNull();
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it("gives up after 10 seconds", async () => {
    stubElements(fakeVideo());
    const done = vi.fn();

    void captureVideoPoster(file).then(done);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(done).toHaveBeenCalledWith(null);
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the video has no picture", { videoWidth: 0 }, new Blob(["jpeg"])],
    ["the canvas yields nothing", {}, null],
  ])("returns null when %s", async (_name, overrides, blob) => {
    const video = fakeVideo(overrides);
    stubElements(video, blob);

    const result = captureVideoPoster(file);
    emit(video, "loadedmetadata");
    emit(video, "seeked");

    expect(await result).toBeNull();
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it("returns null when drawing throws", async () => {
    const video = fakeVideo();
    stubElements(video);
    drawImage.mockImplementationOnce(() => {
      throw new Error("tainted");
    });

    const result = captureVideoPoster(file);
    emit(video, "seeked");

    expect(await result).toBeNull();
  });
});
