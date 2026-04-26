import { RateLimitExceededError } from "@1password/sdk";
import type { NextApiResponse } from "next";

import type { OpApiError, OpApiErrorCode } from "./types";

export class OpViewerError extends Error {
  code: OpApiErrorCode;
  status: number;

  constructor(code: OpApiErrorCode, message: string, status = 500) {
    super(message);
    this.name = "OpViewerError";
    this.code = code;
    this.status = status;
  }
}

export function sendOpError(res: NextApiResponse<OpApiError>, error: unknown) {
  const mapped = mapOpError(error);

  return res.status(mapped.status).json({
    error: {
      code: mapped.code,
      message: mapped.message,
    },
  });
}

export function mapOpError(error: unknown): OpViewerError {
  if (error instanceof OpViewerError) {
    return error;
  }

  if (error instanceof RateLimitExceededError) {
    return new OpViewerError(
      "rate_limited",
      "1Password rate limit exceeded. Try again shortly.",
      429,
    );
  }

  const message =
    error instanceof Error ? error.message : "1Password request failed.";
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes("unauthorized") || lowerMessage.includes("auth")) {
    return new OpViewerError(
      "unauthorized",
      "1Password authentication failed. Check OP_SERVICE_ACCOUNT_TOKEN.",
      401,
    );
  }

  if (
    lowerMessage.includes("forbidden") ||
    lowerMessage.includes("permission")
  ) {
    return new OpViewerError(
      "forbidden",
      "The service account does not have permission to read this 1Password resource.",
      403,
    );
  }

  if (lowerMessage.includes("not found")) {
    return new OpViewerError("not_found", "The requested item was not found.", 404);
  }

  return new OpViewerError("upstream_error", message, 502);
}
