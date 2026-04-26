import type {
  Item,
  ItemFile,
  ItemField,
  ItemOverview,
  ItemSection,
  VaultOverview,
  Website,
} from "@1password/sdk";

import { getCategoryLabel, getCategoryTone } from "./category";
import type {
  ItemDetail,
  ItemFileView,
  ItemFieldView,
  ItemSectionView,
  ItemSummary,
  VaultSummary,
} from "./types";

const UNCATEGORIZED_SECTION_ID = "__uncategorized__";

export function normalizeVault(vault: VaultOverview): VaultSummary {
  return {
    id: vault.id,
    title: vault.title,
    type: String(vault.vaultType),
  };
}

export function normalizeItemSummary(
  item: ItemOverview,
  vault: VaultSummary,
): ItemSummary {
  const category = String(item.category);

  return {
    id: item.id,
    title: item.title,
    category,
    categoryLabel: getCategoryLabel(category),
    categoryTone: getCategoryTone(category),
    vault,
    searchText: buildSummarySearchText(item, vault, category),
    tags: item.tags ?? [],
    websites: normalizeWebsites(item.websites),
    createdAt: dateToJson(item.createdAt),
    updatedAt: dateToJson(item.updatedAt),
  };
}

export function normalizeItemDetail(
  item: Item,
  vault: VaultSummary,
): ItemDetail {
  const category = String(item.category);

  return {
    id: item.id,
    title: item.title,
    category,
    categoryLabel: getCategoryLabel(category),
    categoryTone: getCategoryTone(category),
    vault,
    searchText: buildDetailSearchText(item, vault, category),
    tags: item.tags ?? [],
    websites: normalizeWebsites(item.websites),
    createdAt: dateToJson(item.createdAt),
    updatedAt: dateToJson(item.updatedAt),
    auditEvents: [],
    files: normalizeFiles(item),
    notes: item.notes || null,
    sections: normalizeSections(item.sections ?? [], item.fields ?? [], category),
  };
}

export function normalizeRevealField(item: Item, fieldId: string) {
  const field = item.fields.find((candidate) => candidate.id === fieldId);

  if (!field) {
    return null;
  }

  return {
    id: field.id,
    title: field.title || field.id,
    value: field.value ?? "",
  };
}

function normalizeSections(
  sections: ItemSection[],
  fields: ItemField[],
  category: string,
): ItemSectionView[] {
  const fieldsBySection = new Map<string, ItemFieldView[]>();

  for (const field of fields) {
    if (shouldHideField(field, category)) {
      continue;
    }

    const sectionId = field.sectionId ?? UNCATEGORIZED_SECTION_ID;
    const fieldViews = fieldsBySection.get(sectionId) ?? [];

    fieldViews.push(normalizeField(field));
    fieldsBySection.set(sectionId, fieldViews);
  }

  const sectionViews = sections.map((section) => ({
    id: section.id,
    title: section.title.trim() || "Section",
    fields: fieldsBySection.get(section.id) ?? [],
  }));

  const uncategorizedFields = fieldsBySection.get(UNCATEGORIZED_SECTION_ID);

  if (uncategorizedFields?.length) {
    sectionViews.unshift({
      id: UNCATEGORIZED_SECTION_ID,
      title: "Item fields",
      fields: uncategorizedFields,
    });
  }

  return sectionViews.filter((section) => section.fields.length > 0);
}

function normalizeField(field: ItemField): ItemFieldView {
  const concealed = field.fieldType === "Concealed";

  return {
    id: field.id,
    title: field.title || field.id,
    type: String(field.fieldType),
    value: concealed ? null : field.value ?? "",
    concealed,
    sectionId: field.sectionId ?? null,
  };
}

function normalizeFiles(item: Item): ItemFileView[] {
  const attachments = (item.files ?? []).map((file) =>
    normalizeItemFile(file, "attachment"),
  );

  if (!item.document) {
    return attachments;
  }

  return [
    {
      id: item.document.id,
      name: item.document.name,
      size: item.document.size,
      sectionId: null,
      fieldId: null,
      kind: "document",
    },
    ...attachments,
  ];
}

function normalizeItemFile(
  file: ItemFile,
  kind: ItemFileView["kind"],
): ItemFileView {
  return {
    id: file.attributes.id,
    name: file.attributes.name,
    size: file.attributes.size,
    sectionId: file.sectionId || null,
    fieldId: file.fieldId || null,
    kind,
  };
}

function shouldHideField(field: ItemField, category: string) {
  if (category !== "SshKey") {
    return false;
  }

  const title = field.title.trim().toLowerCase();
  const id = field.id.trim().toLowerCase();
  const value = field.value.trim().toLowerCase();

  return (
    (title === "type" || title === "유형" || id === "type") &&
    value === "private key"
  );
}

function normalizeWebsites(websites: Website[] = []) {
  return websites.map((website) => ({
    label: website.label,
    url: website.url,
  }));
}

function buildSummarySearchText(
  item: Pick<ItemOverview, "tags" | "title" | "websites">,
  vault: VaultSummary,
  category: string,
) {
  return [
    item.title,
    category,
    getCategoryLabel(category),
    vault.title,
    ...(item.tags ?? []),
    ...normalizeWebsites(item.websites).flatMap((website) => [
      website.label,
      website.url,
      getUrlHost(website.url),
    ]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function buildDetailSearchText(item: Item, vault: VaultSummary, category: string) {
  return [
    buildSummarySearchText(item, vault, category),
    item.notes,
    ...(item.files ?? []).map((file) => file.attributes.name),
    item.document?.name,
    ...(item.fields ?? []).flatMap((field) => [
      field.title,
      field.fieldType,
      field.fieldType === "Concealed" ? null : field.value,
    ]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function getUrlHost(value: string) {
  try {
    return new URL(value).hostname;
  } catch {
    return "";
  }
}

function dateToJson(date: Date | string | undefined) {
  if (!date) {
    return null;
  }

  if (date instanceof Date) {
    return date.toISOString();
  }

  return new Date(date).toISOString();
}
