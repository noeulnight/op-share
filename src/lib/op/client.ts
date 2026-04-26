import { createClient, type Client } from "@1password/sdk";

import { OpViewerError } from "./errors";

let clientPromise: Promise<Client> | null = null;

export function getOpClient() {
  const token = process.env.OP_SERVICE_ACCOUNT_TOKEN;

  if (!token) {
    throw new OpViewerError(
      "missing_token",
      "Set OP_SERVICE_ACCOUNT_TOKEN on the server to read 1Password items.",
      503,
    );
  }

  clientPromise ??= createClient({
    auth: token,
    integrationName: "op-share",
    integrationVersion: "0.1.0",
  });

  return clientPromise;
}
