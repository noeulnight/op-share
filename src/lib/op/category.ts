import type { ItemCategoryTone } from "./types";

const CATEGORY_LABELS: Record<string, string> = {
  ApiCredentials: "API Credentials",
  BankAccount: "Bank Account",
  CreditCard: "Credit Card",
  CryptoWallet: "Crypto Wallet",
  DriverLicense: "Driver License",
  MedicalRecord: "Medical Record",
  OutdoorLicense: "Outdoor License",
  SecureNote: "Secure Note",
  SocialSecurityNumber: "SSN",
  SoftwareLicense: "Software License",
  SshKey: "SSH Key",
};

const CATEGORY_TONES: Record<string, ItemCategoryTone> = {
  ApiCredentials: "emerald",
  Login: "blue",
  Password: "amber",
  SecureNote: "neutral",
  SshKey: "violet",
};

export function getCategoryLabel(category: string) {
  return CATEGORY_LABELS[category] ?? splitPascalCase(category);
}

export function getCategoryTone(category: string): ItemCategoryTone {
  return CATEGORY_TONES[category] ?? "neutral";
}

function splitPascalCase(value: string) {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}
