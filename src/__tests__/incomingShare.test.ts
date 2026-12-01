import * as Sharing from "expo-sharing";

import {
  isShareLink,
  redirectSystemPath,
  sharedBrowsePath,
} from "@/features/browser/incomingShare";

jest.mock("expo-sharing", () => ({
  getSharedPayloads: jest.fn(() => []),
  clearSharedPayloads: jest.fn(),
}));

function shared(value: string, shareType: Sharing.ShareType = "url") {
  return { value, shareType, mimeType: "text/plain" };
}

function share(...payloads: Sharing.SharePayload[]) {
  jest.mocked(Sharing.getSharedPayloads).mockReturnValueOnce(payloads);
}

afterEach(() => {
  jest.clearAllMocks();
});

it("recognizes the link expo-sharing opens the app with", () => {
  expect(isShareLink("soyoli://expo-sharing")).toBe(true);
  expect(isShareLink("soyoli-dev://expo-sharing/")).toBe(true);
  expect(isShareLink("soyoli://expo-sharing-other")).toBe(false);
  expect(isShareLink("soyoli://home")).toBe(false);
  expect(isShareLink("/home")).toBe(false);
});

it("opens a URL shared from a browser in the in-app browser", () => {
  expect(
    sharedBrowsePath([shared("https://kakuyomu.jp/works/1?a=1&b=2")], "7"),
  ).toBe(
    "/home/browse?url=https%3A%2F%2Fkakuyomu.jp%2Fworks%2F1%3Fa%3D1%26b%3D2&at=7",
  );
});

it("opens the URL inside shared text", () => {
  expect(
    sharedBrowsePath(
      [shared("『作品名』 https://kakuyomu.jp/works/1 #カクヨム", "text")],
      "7",
    ),
  ).toBe("/home/browse?url=https%3A%2F%2Fkakuyomu.jp%2Fworks%2F1&at=7");
});

it("opens nothing for shared text without a URL or shared files", () => {
  expect(sharedBrowsePath([shared("転生 魔法", "text")], "7")).toBeNull();
  expect(
    sharedBrowsePath([shared("content://media/1.png", "image")], "7"),
  ).toBeNull();
  expect(sharedBrowsePath([], "7")).toBeNull();
});

it("redirects a share to the in-app browser and forgets the share", () => {
  share(shared("https://syosetu.org/novel/1/"));
  expect(
    redirectSystemPath({ path: "soyoli://expo-sharing", initial: true }),
  ).toMatch(
    /^\/home\/browse\?url=https%3A%2F%2Fsyosetu\.org%2Fnovel%2F1%2F&at=\d+$/,
  );
  expect(Sharing.clearSharedPayloads).toHaveBeenCalled();
});

it("still opens the share when forgetting it fails", () => {
  share(shared("https://syosetu.org/novel/1/"));
  jest.mocked(Sharing.clearSharedPayloads).mockImplementationOnce(() => {
    throw new Error("unsupported");
  });
  expect(
    redirectSystemPath({ path: "soyoli://expo-sharing", initial: false }),
  ).toMatch(
    /^\/home\/browse\?url=https%3A%2F%2Fsyosetu\.org%2Fnovel%2F1%2F&at=\d+$/,
  );
});

it("stays where it is when the share has no URL", () => {
  share(shared("転生 魔法", "text"));
  expect(
    redirectSystemPath({ path: "soyoli://expo-sharing", initial: false }),
  ).toBeNull();
});

it("stays where it is when the shares cannot be read", () => {
  jest.mocked(Sharing.getSharedPayloads).mockImplementationOnce(() => {
    throw new Error("unsupported");
  });
  expect(
    redirectSystemPath({ path: "soyoli://expo-sharing", initial: false }),
  ).toBeNull();
});

it("passes other links through untouched", () => {
  const devClient =
    "soyoli-dev://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8081";
  expect(redirectSystemPath({ path: devClient, initial: true })).toBe(
    devClient,
  );
  expect(Sharing.getSharedPayloads).not.toHaveBeenCalled();
});
