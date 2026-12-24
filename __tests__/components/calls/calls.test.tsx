import { act, fireEvent, render, screen } from "@testing-library/react";
import { PhoneCall } from "@/components/calls/phone-call";
import { TvCall } from "@/components/calls/tv-call";
import { EMPTY_CALL, type CallSnapshot } from "@/lib/calls/client";

let call: CallSnapshot;
const setDevices = jest.fn();
jest.mock("@/lib/hooks/use-call", () => ({
  useCall: () => ({ call, client: { setDevices } }),
}));
jest.mock("@/lib/hooks/use-wake-lock", () => ({ useWakeLock: () => {} }));

type TvWindow = { ReactNativeWebView?: { postMessage: jest.Mock } };

const tino = {
  id: "tino",
  name: "Tino",
  micOn: true,
  cameraOn: true,
  live: true,
};

const microphone = { kind: "audio", enabled: true, stop: jest.fn() };
const camera = { kind: "video", enabled: true, stop: jest.fn() };
const media = { getTracks: () => [microphone, camera] };
const getUserMedia = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  call = { ...EMPTY_CALL, status: "on-call", id: "me" };
  getUserMedia.mockResolvedValue(media);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);
});
afterEach(() => {
  delete (window as TvWindow).ReactNativeWebView;
});

describe("the family call on a TV", () => {
  it("shows how to join, and keeps the remote on its one button", () => {
    const postMessage = jest.fn();
    (window as TvWindow).ReactNativeWebView = { postMessage };
    render(<TvCall />);
    expect(screen.getByText("Nobody is here yet")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Close the call" });
    expect(button).toHaveFocus();
    button.blur();
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(button).toHaveFocus();
    // Or Back on the remote would close the app instead of the call.
    expect(postMessage).toHaveBeenCalledWith(
      JSON.stringify({ type: "settings", open: true }),
    );
  });

  it("shows everyone without any sound", () => {
    call.roster = { screens: 1, people: [tino, { ...tino, id: "2" }] };
    const { container } = render(<TvCall />);
    const videos = [...container.querySelectorAll("video")];
    expect(videos).toHaveLength(2);
    expect(videos.every((video) => video.muted)).toBe(true);
  });

  it("starts the pictures with OK when the TV held them back", async () => {
    const play = jest
      .fn()
      .mockRejectedValue(new DOMException("held back", "NotAllowedError"));
    HTMLMediaElement.prototype.play = play;
    call.roster = { screens: 1, people: [tino] };
    call.streams = new Map([["tino", {} as MediaStream]]);
    render(<TvCall />);
    const button = await screen.findByRole("button", { name: /Press OK/ });
    play.mockClear().mockResolvedValue(undefined);
    fireEvent.click(button);
    expect(play).toHaveBeenCalled();
    expect(button).toHaveTextContent("Close the call");
  });

  it("offers another try when calls are unavailable", () => {
    call.status = "unavailable";
    call.problem = "service";
    render(<TvCall />);
    expect(screen.getByText(/fault is on our side/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus();
  });
});

describe("the family call on a phone or iPad", () => {
  const join = async () => {
    fireEvent.click(screen.getByRole("button", { name: /Turn on my camera/ }));
    const button = await screen.findByRole("button", { name: /Join/ });
    const name = screen.getByLabelText<HTMLInputElement>("Your name");
    const remembered = name.value;
    if (!remembered) {
      expect(button).toBeDisabled();
      fireEvent.change(name, { target: { value: " Rudo " } });
    }
    fireEvent.click(button);
    return remembered;
  };

  it("leaves the camera off until asked", () => {
    render(<PhoneCall />);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.getByText(/Nobody can see or hear you/)).toBeInTheDocument();
  });

  it("explains a blocked camera", async () => {
    getUserMedia.mockRejectedValue(new DOMException("no", "NotAllowedError"));
    render(<PhoneCall />);
    fireEvent.click(screen.getByRole("button", { name: /Turn on my camera/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/blocked/);
  });

  it("says when a TV is showing the call, and mutes and hides", async () => {
    call.roster = { screens: 1, people: [{ ...tino, id: "me" }, tino] };
    const { container } = render(<PhoneCall />);
    await join();
    expect(screen.getByText("Showing on 1 TV")).toBeInTheDocument();
    const [other, self] = container.querySelectorAll("video");
    expect([other.muted, self.muted]).toEqual([false, true]);
    fireEvent.click(screen.getByRole("button", { name: "Mute" }));
    expect(setDevices).toHaveBeenLastCalledWith(false, true);
    fireEvent.click(screen.getByRole("button", { name: "Hide me" }));
    expect(setDevices).toHaveBeenLastCalledWith(false, false);
  });

  it("remembers the name for the next call", async () => {
    render(<PhoneCall />);
    expect(await join()).toBe("");
    expect(screen.getByText("Rudo")).toBeInTheDocument();
    act(() => screen.getByRole("button", { name: "Leave" }).click());
    expect(await join()).toBe("Rudo");
  });

  it("turns the camera and microphone off on leaving", async () => {
    render(<PhoneCall />);
    await join();
    expect(camera.stop).not.toHaveBeenCalled();
    act(() => screen.getByRole("button", { name: "Leave" }).click());
    expect(camera.stop).toHaveBeenCalled();
    expect(microphone.stop).toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /Turn on my camera/ }),
    ).toBeInTheDocument();
  });
});
