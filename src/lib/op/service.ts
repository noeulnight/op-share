import { getOpClient } from "./client";
import { OpViewerError } from "./errors";
import { AllowedType, ItemShareDuration } from "@1password/sdk";
import {
  normalizeItemDetail,
  normalizeItemSummary,
  normalizeRevealField,
  normalizeVault,
} from "./normalize";
import type {
  ItemSummary,
  ShareDuration,
  SharePolicyResponse,
  VaultSummary,
} from "./types";

const ACTIVE_ITEMS_FILTER = {
  type: "ByState",
  content: {
    active: true,
    archived: false,
  },
} as const;

export async function listReadableItems() {
  const client = await getOpClient();
  const vaultOverviews = await client.vaults.list({ decryptDetails: true });
  const vaults = vaultOverviews.map(normalizeVault);
  const itemsByVault = await Promise.all(
    vaults.map(async (vault) => listVaultItems(vault)),
  );

  return {
    vaults,
    items: itemsByVault
      .flat()
      .sort((left, right) => left.title.localeCompare(right.title)),
  };
}

export async function getItemDetail(vaultId: string, itemId: string) {
  const client = await getOpClient();
  const [vaultOverview, item] = await Promise.all([
    client.vaults.getOverview(vaultId),
    client.items.get(vaultId, itemId),
  ]);

  return normalizeItemDetail(item, normalizeVault(vaultOverview));
}

export async function revealItemField(
  vaultId: string,
  itemId: string,
  fieldId: string,
) {
  const client = await getOpClient();
  const item = await client.items.get(vaultId, itemId);
  const field = normalizeRevealField(item, fieldId);

  if (!field) {
    throw new OpViewerError("not_found", "The requested field was not found.", 404);
  }

  return field;
}

export async function getItemSharePolicy(
  vaultId: string,
  itemId: string,
): Promise<SharePolicyResponse["policy"]> {
  const client = await getOpClient();
  const policy = await client.items.shares.getAccountPolicy(vaultId, itemId);

  return {
    allowedRecipientTypes: policy.allowedRecipientTypes.map(String),
    allowedTypes: policy.allowedTypes.map(String),
    defaultExpiry: fromSdkShareDuration(policy.defaultExpiry),
    files: {
      allowed: policy.files.allowed,
      maxSize: policy.files.maxSize,
    },
    maxExpiry: fromSdkShareDuration(policy.maxExpiry),
  };
}

export async function createItemShareLink(
  vaultId: string,
  itemId: string,
  params: {
    duration: ShareDuration;
    oneTimeOnly: boolean;
    recipients: string[];
  },
) {
  const client = await getOpClient();
  const item = await client.items.get(vaultId, itemId);
  const policy = await client.items.shares.getAccountPolicy(vaultId, itemId);
  const expireAfter = toSdkShareDuration(params.duration);

  if (!isDurationAllowed(params.duration, fromSdkShareDuration(policy.maxExpiry))) {
    throw new OpViewerError(
      "bad_request",
      "The selected share duration is not allowed by the account policy.",
      400,
    );
  }

  if (params.recipients.length === 0 && !policy.allowedTypes.includes(AllowedType.Public)) {
    throw new OpViewerError(
      "bad_request",
      "Public share links are not allowed by the account policy. Add recipients.",
      400,
    );
  }

  const recipients =
    params.recipients.length > 0
      ? await client.items.shares.validateRecipients(policy, params.recipients)
      : undefined;

  return client.items.shares.create(item, policy, {
    expireAfter,
    oneTimeOnly: params.oneTimeOnly,
    recipients,
  });
}

function toSdkShareDuration(duration: ShareDuration) {
  if (duration === "one-day") {
    return ItemShareDuration.OneDay;
  }

  if (duration === "seven-days") {
    return ItemShareDuration.SevenDays;
  }

  if (duration === "fourteen-days") {
    return ItemShareDuration.FourteenDays;
  }

  if (duration === "thirty-days") {
    return ItemShareDuration.ThirtyDays;
  }

  return ItemShareDuration.OneHour;
}

function fromSdkShareDuration(duration: ItemShareDuration): ShareDuration {
  if (duration === ItemShareDuration.OneDay) {
    return "one-day";
  }

  if (duration === ItemShareDuration.SevenDays) {
    return "seven-days";
  }

  if (duration === ItemShareDuration.FourteenDays) {
    return "fourteen-days";
  }

  if (duration === ItemShareDuration.ThirtyDays) {
    return "thirty-days";
  }

  return "one-hour";
}

function isDurationAllowed(duration: ShareDuration, maxExpiry: ShareDuration) {
  return durationRank(duration) <= durationRank(maxExpiry);
}

function durationRank(duration: ShareDuration) {
  const ranks: Record<ShareDuration, number> = {
    "one-hour": 1,
    "one-day": 2,
    "seven-days": 3,
    "fourteen-days": 4,
    "thirty-days": 5,
  };

  return ranks[duration];
}

async function listVaultItems(vault: VaultSummary): Promise<ItemSummary[]> {
  const client = await getOpClient();
  const items = await client.items.list(vault.id, ACTIVE_ITEMS_FILTER);

  return items.map((item) => normalizeItemSummary(item, vault));
}
