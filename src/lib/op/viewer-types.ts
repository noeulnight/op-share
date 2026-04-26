import type { SharePolicyResponse } from "./types";

export type LoadState<T> =
  | { status: "idle"; data: null; error: null }
  | { status: "loading"; data: T | null; error: null }
  | { status: "success"; data: T; error: null }
  | { status: "error"; data: T | null; error: string };

export type RevealedFields = Record<string, string>;

export type ShareState = {
  busy: boolean;
  url: string | null;
  error: string | null;
};

export const initialSharePolicyState: LoadState<
  SharePolicyResponse["policy"]
> = {
  status: "idle",
  data: null,
  error: null,
};
