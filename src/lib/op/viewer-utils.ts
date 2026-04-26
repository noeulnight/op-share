import type { OpApiError, ShareDuration } from "./types";

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const payload = (await response.json().catch(() => null)) as
    | T
    | OpApiError
    | null;

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload
        ? payload.error.message
        : "Request failed.";

    throw new Error(message);
  }

  return payload as T;
}

export function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unexpected error.";
}

export function parseRecipients(value: string) {
  return value
    .split(/[,\n]/)
    .map((recipient) => recipient.trim())
    .filter(Boolean);
}

export function isShareDurationAllowed(
  duration: ShareDuration,
  maxExpiry: ShareDuration | undefined,
) {
  if (!maxExpiry) {
    return true;
  }

  return shareDurationRank(duration) <= shareDurationRank(maxExpiry);
}

function shareDurationRank(duration: ShareDuration) {
  const ranks: Record<ShareDuration, number> = {
    "one-hour": 1,
    "one-day": 2,
    "seven-days": 3,
    "fourteen-days": 4,
    "thirty-days": 5,
  };

  return ranks[duration];
}
