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
import { InlineError } from "./shared";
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
      <header className="border-b bg-background px-6 py-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap gap-2">
              <Badge variant="secondary">{item.category}</Badge>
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
  return (
    <>
      {detail.websites.length > 0 && (
        <section className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium">Websites</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            {detail.websites.map((website) => (
              <li
                className="min-w-0 text-sm text-muted-foreground"
                key={`${website.label}:${website.url}`}
              >
                <a
                  className="break-all text-emerald-300 underline-offset-4 hover:underline"
                  href={website.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  {website.url}
                </a>
              </li>
            ))}
          </ul>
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
