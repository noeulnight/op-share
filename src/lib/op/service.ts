import { getOpClient } from "./client";
import { OpViewerError } from "./errors";
import { AllowedType, ItemShareDuration } from "@1password/sdk";
import type { FileAttributes, Item } from "@1password/sdk";
import {
  listAuditActionCounts,
  listAuditEvents,
  listItemAuditEvents,
} from "@/lib/audit/store";
import {
  normalizeItemDetail,
  normalizeItemSummary,
  normalizeRevealField,
  normalizeVault,
} from "./normalize";
import type {
  DashboardResponse,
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

export async function listReadableItems(params: { query?: string } = {}) {
  const client = await getOpClient();
  const query = params.query?.trim().toLowerCase();
  const vaultOverviews = await client.vaults.list({ decryptDetails: true });
  const vaults = vaultOverviews.map(normalizeVault);
  const itemsByVault = await Promise.all(
    vaults.map(async (vault) => listVaultItems(vault)),
  );
  const items = itemsByVault
    .flat()
    .sort((left, right) => left.title.localeCompare(right.title));

  return {
    vaults,
    items: query ? await searchItems(items, query) : items,
  };
}

export async function getDashboardSummary(): Promise<DashboardResponse> {
  const client = await getOpClient();
  const { items, vaults } = await listReadableItems();
  const details = await Promise.all(
    items.map(async (summary) => {
      const item = await client.items.get(summary.vault.id, summary.id);

      return normalizeItemDetail(item, summary.vault);
    }),
  );
  const auditPage = await listAuditEvents(10, 0);
  const actionCounts = await listAuditActionCounts();
  const sensitiveActionCounts = {
    copy_field: 0,
    download_file: 0,
    login: 0,
    reveal_field: 0,
    share_create: 0,
  };

  for (const count of actionCounts) {
    if (count.action in sensitiveActionCounts) {
      sensitiveActionCounts[count.action as keyof typeof sensitiveActionCounts] =
        count.count;
    }
  }

  return {
    auditTotal: auditPage.total,
    categoryCounts: countCategories(items),
    fileCount: details.reduce((total, detail) => total + detail.files.length, 0),
    itemCount: items.length,
    recentAuditEvents: auditPage.events,
    sensitiveActionCounts,
    vaultCount: vaults.length,
  };
}

export async function getItemDetail(vaultId: string, itemId: string) {
  const client = await getOpClient();
  const [vaultOverview, item] = await Promise.all([
    client.vaults.getOverview(vaultId),
    client.items.get(vaultId, itemId),
  ]);

  const detail = normalizeItemDetail(item, normalizeVault(vaultOverview));

  return {
    ...detail,
    auditEvents: await listItemAuditEvents(vaultId, itemId),
  };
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

export async function downloadItemFile(
  vaultId: string,
  itemId: string,
  fileId: string,
) {
  const client = await getOpClient();
  const item = await client.items.get(vaultId, itemId);
  const file = findItemFile(item, fileId);

  if (!file) {
    throw new OpViewerError("not_found", "The requested file was not found.", 404);
  }

  const content = await client.items.files.read(vaultId, itemId, file);

  return {
    content,
    file,
  };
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

function countCategories(items: ItemSummary[]) {
  const counts = new Map<
    string,
    {
      count: number;
      label: string;
      value: string;
    }
  >();

  for (const item of items) {
    const current = counts.get(item.category) ?? {
      count: 0,
      label: item.categoryLabel,
      value: item.category,
    };

    current.count += 1;
    counts.set(item.category, current);
  }

  return Array.from(counts.values()).sort((left, right) => {
    if (right.count !== left.count) {
      return right.count - left.count;
    }

    return left.label.localeCompare(right.label);
  });
}

async function searchItems(items: ItemSummary[], query: string) {
  const matchedItems = await Promise.all(
    items.map(async (item) => {
      if (item.searchText.includes(query)) {
        return item;
      }

      const detail = await getItemDetail(item.vault.id, item.id);

      return detail.searchText.includes(query) ? item : null;
    }),
  );

  return matchedItems.filter((item): item is ItemSummary => Boolean(item));
}

function findItemFile(item: Item, fileId: string): FileAttributes | null {
  if (item.document?.id === fileId) {
    return item.document;
  }

  const attachment = item.files.find((file) => file.attributes.id === fileId);

  return attachment?.attributes ?? null;
}
