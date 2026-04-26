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

export type ItemSummary = {
  id: string;
  title: string;
  category: string;
  vault: VaultSummary;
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

export type ItemDetail = ItemSummary & {
  notes: string | null;
  sections: ItemSectionView[];
};

export type ItemsResponse = {
  items: ItemSummary[];
  vaults: VaultSummary[];
};

export type ItemDetailResponse = {
  item: ItemDetail;
};

export type RevealResponse = {
  field: {
    id: string;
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
