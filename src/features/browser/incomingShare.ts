import * as Sharing from "expo-sharing";

import { browseParams, findWebAddress } from "@/features/web/browser";

const shareLink = /^[a-z][a-z\d+.-]*:\/\/expo-sharing(?:[/?#]|$)/i;

export function isShareLink(path: string): boolean {
  return shareLink.test(path);
}

export function sharedBrowsePath(
  payloads: readonly Sharing.SharePayload[],
  at: string,
): string | null {
  for (const payload of payloads) {
    if (payload.shareType !== "text" && payload.shareType !== "url") {
      continue;
    }
    const url = findWebAddress(payload.value);
    if (url) {
      return `/home/browse?url=${browseParams(url).url}&at=${at}`;
    }
  }
  return null;
}

function receivingSharesUnsupported(): Sharing.SharePayload[] {
  return [];
}

function readSharedPayloads(): Sharing.SharePayload[] {
  try {
    return Sharing.getSharedPayloads();
  } catch {
    return receivingSharesUnsupported();
  }
}

function sharesStayUntilTheNextShare(): void {}

function takeSharedPayloads(): Sharing.SharePayload[] {
  const payloads = readSharedPayloads();
  try {
    Sharing.clearSharedPayloads();
  } catch {
    sharesStayUntilTheNextShare();
  }
  return payloads;
}

export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}): string | null {
  if (!isShareLink(path)) {
    return path;
  }
  return sharedBrowsePath(takeSharedPayloads(), String(Date.now()));
}
