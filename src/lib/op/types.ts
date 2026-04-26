import type { AuditEvent } from "@/lib/audit/store";

export type OpApiErrorCode =
  | "auth_config"
  | "auth_required"
  | "missing_token"
  | "bad_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "upstream_error";

export type OpApiError = {
  error: {
    code: OpApiErrorCode;
    message: string;
  };
};

export type VaultSummary = {
  id: string;
  title: string;
  type: string;
};

export type ItemCategoryTone =
  | "amber"
  | "blue"
  | "emerald"
  | "neutral"
  | "violet";

export type ItemSummary = {
  id: string;
  title: string;
  category: string;
  categoryLabel: string;
  categoryTone: ItemCategoryTone;
  vault: VaultSummary;
  searchText: string;
  tags: string[];
  websites: Array<{
    label: string;
    url: string;
  }>;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ItemFieldView = {
  id: string;
  title: string;
  type: string;
  value: string | null;
  concealed: boolean;
  sectionId: string | null;
};

export type ItemSectionView = {
  id: string;
  title: string;
  fields: ItemFieldView[];
};

export type ItemFileView = {
  id: string;
  name: string;
  size: number;
  sectionId: string | null;
  fieldId: string | null;
  kind: "attachment" | "document";
};

export type ItemDetail = ItemSummary & {
  auditEvents: AuditEvent[];
  files: ItemFileView[];
  notes: string | null;
  sections: ItemSectionView[];
};

export type ItemsResponse = {
  items: ItemSummary[];
  vaults: VaultSummary[];
};

export type DashboardResponse = {
  auditTotal: number;
  categoryCounts: Array<{
    count: number;
    label: string;
    value: string;
  }>;
  fileCount: number;
  itemCount: number;
  recentAuditEvents: AuditEvent[];
  sensitiveActionCounts: Record<
    "copy_field" | "download_file" | "login" | "reveal_field" | "share_create",
    number
  >;
  vaultCount: number;
};

export type ItemDetailResponse = {
  item: ItemDetail;
};

export type RevealResponse = {
  field: {
    id: string;
    title?: string;
    value: string;
  };
};

export type ShareDuration =
  | "one-hour"
  | "one-day"
  | "seven-days"
  | "fourteen-days"
  | "thirty-days";

export type SharePolicyResponse = {
  policy: {
    allowedRecipientTypes: string[];
    allowedTypes: string[];
    defaultExpiry: ShareDuration;
    files: {
      allowed: boolean;
      maxSize: number;
    };
    maxExpiry: ShareDuration;
  };
};

export type ShareResponse = {
  url: string;
};
