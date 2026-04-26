import { useState } from "react";
import { Copy, Eye, EyeOff, Loader2, Timer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ItemFieldView } from "@/lib/op/types";

import { IconTooltip } from "./shared";
import { OtpCodeValue } from "./otp-code-value";

export function FieldRow({
  busy,
  field,
  onCopy,
  onReveal,
  revealedValue,
}: {
  busy: boolean;
  field: ItemFieldView;
  onCopy: (field: ItemFieldView) => Promise<void>;
  onReveal: (field: ItemFieldView) => Promise<string | undefined>;
  revealedValue: string | undefined;
}) {
  const [showOtpSource, setShowOtpSource] = useState(false);
  const rawValue = field.concealed ? revealedValue : field.value;
  const isOtpAuthValue = Boolean(rawValue?.startsWith("otpauth://"));

  return (
    <div className="grid min-h-14 grid-cols-1 gap-2 py-3 md:grid-cols-[12rem_minmax(0,1fr)_auto] md:items-center">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{field.title}</p>
      </div>
      <div className="min-w-0">
        {isOtpAuthValue && rawValue ? (
          showOtpSource ? (
            <p className="min-w-0 whitespace-pre-wrap break-all font-mono text-sm text-muted-foreground">
              {rawValue}
            </p>
          ) : (
            <OtpCodeValue value={rawValue} />
          )
        ) : (
          <FieldValue field={field} rawValue={rawValue} revealedValue={revealedValue} />
        )}
      </div>
      <div className="flex items-center gap-1">
        {isOtpAuthValue && (
          <IconTooltip label={showOtpSource ? "Show OTP" : "Show original"}>
            <Button
              aria-label={showOtpSource ? "Show OTP" : "Show original"}
              onClick={() => setShowOtpSource((current) => !current)}
              size="icon"
              type="button"
              variant="ghost"
            >
              <Timer className="size-4" />
            </Button>
          </IconTooltip>
        )}
        {field.concealed && (
          <IconTooltip label={revealedValue ? "Hide value" : "Reveal value"}>
            <Button
              aria-label={revealedValue ? "Hide value" : "Reveal value"}
              disabled={busy}
              onClick={() => onReveal(field)}
              size="icon"
              type="button"
              variant="ghost"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : revealedValue ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </Button>
          </IconTooltip>
        )}
        <IconTooltip label="Copy value">
          <Button
            aria-label="Copy value"
            disabled={busy}
            onClick={() => onCopy(field)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <Copy className="size-4" />
          </Button>
        </IconTooltip>
      </div>
    </div>
  );
}

function FieldValue({
  field,
  rawValue,
  revealedValue,
}: {
  field: ItemFieldView;
  rawValue: string | null | undefined;
  revealedValue: string | undefined;
}) {
  const value = field.concealed
    ? revealedValue
      ? revealedValue
      : "••••••••••••"
    : rawValue || "—";

  if (!field.concealed && rawValue && field.type === "Url") {
    return (
      <a
        className="break-all text-sm text-emerald-300 underline-offset-4 hover:underline"
        href={rawValue}
        rel="noreferrer"
        target="_blank"
      >
        {rawValue}
      </a>
    );
  }

  if (!field.concealed && rawValue && field.type === "Email") {
    return (
      <a
        className="break-all text-sm text-emerald-300 underline-offset-4 hover:underline"
        href={`mailto:${rawValue}`}
      >
        {rawValue}
      </a>
    );
  }

  if (!field.concealed && rawValue && field.type === "Date") {
    return (
      <p className="min-w-0 break-all text-sm">
        {formatDateValue(rawValue)}
      </p>
    );
  }

  return (
    <p
      className={cn(
        "min-w-0 whitespace-pre-wrap break-all text-sm",
        field.concealed && "font-mono tracking-normal",
        !revealedValue && field.concealed && "text-muted-foreground",
      )}
    >
      {value}
    </p>
  );
}

function formatDateValue(value: string) {
  const numeric = Number(value);
  const date =
    Number.isFinite(numeric) && value.length <= 10
      ? new Date(numeric * 1000)
      : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
  }).format(date);
}
