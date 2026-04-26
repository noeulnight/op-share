import { Copy, Download } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  ItemDetail,
  ItemFieldView,
  ItemSummary,
  ShareDuration,
  SharePolicyResponse,
} from "@/lib/op/types";
import type {
  LoadState,
  RevealedFields,
  ShareState,
} from "@/lib/op/viewer-types";

import { FieldRow } from "./field-row";
import { IconTooltip, InlineError } from "./shared";
import { ShareDialog } from "./share-dialog";

export function ItemDetailPanel({
  busyFieldId,
  detailState,
  item,
  onCopy,
  onReveal,
  onShare,
  revealedFields,
  setShareDialogOpen,
  setShareDuration,
  setShareOneTimeOnly,
  setShareRecipients,
  shareDialogOpen,
  shareDuration,
  shareOneTimeOnly,
  sharePolicyState,
  shareRecipients,
  shareState,
}: {
  busyFieldId: string | null;
  detailState: LoadState<ItemDetail>;
  item: ItemSummary;
  onCopy: (field: ItemFieldView) => Promise<void>;
  onReveal: (field: ItemFieldView) => Promise<string | undefined>;
  onShare: () => Promise<void>;
  revealedFields: RevealedFields;
  setShareDialogOpen: (open: boolean) => void;
  setShareDuration: (duration: ShareDuration) => void;
  setShareOneTimeOnly: (enabled: boolean) => void;
  setShareRecipients: (recipients: string) => void;
  shareDialogOpen: boolean;
  shareDuration: ShareDuration;
  shareOneTimeOnly: boolean;
  sharePolicyState: LoadState<SharePolicyResponse["policy"]>;
  shareRecipients: string;
  shareState: ShareState;
}) {
  const detail = detailState.data;

  return (
    <>
      <header className="bg-background px-6 pt-5 pb-2">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap gap-2">
              <Badge variant="secondary">{item.categoryLabel}</Badge>
              <Badge variant="outline">{item.vault.title}</Badge>
              {item.tags.slice(0, 3).map((tag) => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>
            <h2 className="truncate text-2xl font-semibold">{item.title}</h2>
            {(shareState.url || shareState.error) && (
              <p className="mt-2 break-all text-sm text-muted-foreground">
                {shareState.url
                  ? `Share link copied: ${shareState.url}`
                  : shareState.error}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ShareDialog
              item={item}
              onOpenChange={setShareDialogOpen}
              onShare={onShare}
              open={shareDialogOpen}
              setShareDuration={setShareDuration}
              setShareOneTimeOnly={setShareOneTimeOnly}
              setShareRecipients={setShareRecipients}
              shareDuration={shareDuration}
              shareOneTimeOnly={shareOneTimeOnly}
              sharePolicyState={sharePolicyState}
              shareRecipients={shareRecipients}
              shareState={shareState}
            />
          </div>
        </div>
      </header>

      <ScrollArea className="min-h-0 flex-1 overflow-hidden">
        <div className="w-full space-y-5 p-6">
          {detailState.status === "loading" ? (
            <DetailSkeleton />
          ) : detailState.status === "error" ? (
            <InlineError message={detailState.error} />
          ) : detail ? (
            <ItemDetailBody
              busyFieldId={busyFieldId}
              detail={detail}
              onCopy={onCopy}
              onReveal={onReveal}
              revealedFields={revealedFields}
            />
          ) : null}
        </div>
      </ScrollArea>
    </>
  );
}

function ItemDetailBody({
  busyFieldId,
  detail,
  onCopy,
  onReveal,
  revealedFields,
}: {
  busyFieldId: string | null;
  detail: ItemDetail;
  onCopy: (field: ItemFieldView) => Promise<void>;
  onReveal: (field: ItemFieldView) => Promise<string | undefined>;
  revealedFields: RevealedFields;
}) {
  const sshKeyField =
    detail.category === "SshKey"
      ? detail.sections
          .flatMap((section) => section.fields)
          .find((field) => field.type === "SshKey")
      : undefined;

  return (
    <>
      {sshKeyField && (
        <SshKeyDownloadSection
          busy={busyFieldId === sshKeyField.id}
          detail={detail}
          field={sshKeyField}
          onReveal={onReveal}
          revealedValue={revealedFields[sshKeyField.id]}
        />
      )}

      {detail.websites.length > 0 && (
        <section className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">Websites</h3>
          <div className="mt-3 divide-y">
            {detail.websites.map((website) => (
              <WebsiteRow
                key={`${website.label}:${website.url}`}
                url={website.url}
              />
            ))}
          </div>
        </section>
      )}

      {detail.sections.map((section) => (
        <section className="rounded-lg border bg-card p-4" key={section.id}>
          <h3 className="text-sm font-medium">{section.title}</h3>
          <Separator className="my-3" />
          <div className="divide-y">
            {section.fields.map((field) => (
              <FieldRow
                busy={busyFieldId === field.id}
                field={field}
                key={field.id}
                onCopy={onCopy}
                onReveal={onReveal}
                revealedValue={revealedFields[field.id]}
              />
            ))}
          </div>
        </section>
      ))}

      {detail.files.length > 0 && (
        <section className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">Files</h3>
          <Separator className="my-3" />
          <div className="divide-y">
            {detail.files.map((file) => (
              <div
                className="grid min-h-14 grid-cols-1 gap-2 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                key={file.id}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatFileSize(file.size)}
                  </p>
                </div>
                <a
                  className={buttonVariants({
                    className: "justify-self-start md:justify-self-end",
                    size: "sm",
                    variant: "secondary",
                  })}
                  href={`/api/op/items/${encodeURIComponent(
                    detail.id,
                  )}/files/${encodeURIComponent(
                    file.id,
                  )}?vaultId=${encodeURIComponent(detail.vault.id)}`}
                >
                  <Download className="size-4" />
                  Download
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {detail.auditEvents.length > 0 && (
        <section className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">Audit log</h3>
          <div className="divide-y">
            {detail.auditEvents.map((event) => (
              <div
                className="grid gap-1 py-3 text-sm md:grid-cols-[12rem_minmax(0,1fr)_auto] md:items-center"
                key={event.id}
              >
                <span className="text-muted-foreground">
                  {formatAuditTime(event.createdAt)}
                </span>
                <span className="min-w-0 truncate">
                  {formatAuditAction(event)}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {event.actor}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {detail.notes && (
        <section className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">Notes</h3>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {detail.notes}
          </p>
        </section>
      )}
    </>
  );
}

function formatAuditAction(event: ItemDetail["auditEvents"][number]) {
  if (event.action === "copy_field") {
    return `Copied ${event.targetName ?? "field"}`;
  }

  if (event.action === "download_file") {
    return `Downloaded ${event.targetName ?? "file"}`;
  }

  if (event.action === "reveal_field") {
    return `Revealed ${event.targetName ?? "field"}`;
  }

  if (event.action === "item_detail_view") {
    return "Viewed item detail";
  }

  return "Created share link";
}

function formatAuditTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function WebsiteRow({ url }: { url: string }) {
  const displayUrl = trimUrlQueryAndHash(url);

  async function copyUrl() {
    await navigator.clipboard.writeText(displayUrl);
  }

  return (
    <div className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] gap-2 py-2 md:items-center">
      <a
        className="min-w-0 break-all text-sm text-emerald-300 underline-offset-4 hover:underline"
        href={url}
        rel="noreferrer"
        target="_blank"
      >
        {displayUrl}
      </a>
      <IconTooltip label="Copy URL">
        <Button
          aria-label="Copy URL"
          onClick={copyUrl}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Copy className="size-4" />
        </Button>
      </IconTooltip>
    </div>
  );
}

function SshKeyDownloadSection({
  busy,
  detail,
  field,
  onReveal,
  revealedValue,
}: {
  busy: boolean;
  detail: ItemDetail;
  field: ItemFieldView;
  onReveal: (field: ItemFieldView) => Promise<string | undefined>;
  revealedValue: string | undefined;
}) {
  const fileName = `${toSafeFileName(detail.title)}.key`;

  async function downloadKeyFile() {
    const value = revealedValue ?? field.value ?? (await onReveal(field));

    if (!value) {
      return;
    }

    downloadTextFile(value, fileName);
    await writeClientAuditEvent({
      action: "download_file",
      itemId: detail.id,
      itemTitle: detail.title,
      targetId: field.id,
      targetName: fileName,
      targetType: "ssh-key",
      vaultId: detail.vault.id,
    });
  }

  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-sm font-medium">SSH key file</h3>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {fileName}
          </p>
        </div>
        <Button
          disabled={busy}
          onClick={downloadKeyFile}
          size="sm"
          type="button"
          variant="secondary"
        >
          <Download className="size-4" />
          Download key
        </Button>
      </div>
    </section>
  );
}

function formatFileSize(size: number) {
  if (!Number.isFinite(size) || size < 0) {
    return "Unknown size";
  }

  if (size < 1024) {
    return `${size} B`;
  }

  const units = ["KB", "MB", "GB"] as const;
  let value = size / 1024;

  for (const unit of units) {
    if (value < 1024 || unit === "GB") {
      return `${value.toFixed(value >= 10 ? 0 : 1)} ${unit}`;
    }

    value /= 1024;
  }
}

function downloadTextFile(content: string, fileName: string) {
  const blob = new Blob([ensureTrailingNewline(content)], {
    type: "application/octet-stream",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function ensureTrailingNewline(value: string) {
  return value.endsWith("\n") ? value : `${value}\n`;
}

function toSafeFileName(value: string) {
  return (
    value
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "ssh-key"
  );
}

function trimUrlQueryAndHash(value: string) {
  try {
    const url = new URL(value);

    return `${url.origin}${url.pathname}`;
  } catch {
    return value.split(/[?#]/, 1)[0] || value;
  }
}

async function writeClientAuditEvent(body: {
  action: "download_file";
  itemId: string;
  itemTitle: string;
  targetId: string;
  targetName: string;
  targetType: string;
  vaultId: string;
}) {
  await fetch("/api/op/audit", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  }).catch(() => null);
}

function DetailSkeleton() {
  return (
    <div className="space-y-5">
      {Array.from({ length: 3 }).map((_, index) => (
        <section className="rounded-lg bg-card p-4" key={index}>
          <Skeleton className="h-4 w-32" />
          <Separator className="my-3" />
          <div className="space-y-4">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-5/6" />
            <Skeleton className="h-5 w-2/3" />
          </div>
        </section>
      ))}
    </div>
  );
}
