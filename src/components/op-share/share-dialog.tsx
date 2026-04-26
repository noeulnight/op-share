import { Check, Copy, Loader2, Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ItemSummary, ShareDuration, SharePolicyResponse } from "@/lib/op/types";
import type { LoadState, ShareState } from "@/lib/op/viewer-types";
import { isShareDurationAllowed } from "@/lib/op/viewer-utils";

const SHARE_DURATION_OPTIONS: Array<{
  label: string;
  value: ShareDuration;
}> = [
  { label: "1 hour", value: "one-hour" },
  { label: "1 day", value: "one-day" },
  { label: "7 days", value: "seven-days" },
  { label: "14 days", value: "fourteen-days" },
  { label: "30 days", value: "thirty-days" },
];

export function ShareDialog({
  item,
  onOpenChange,
  onShare,
  open,
  setShareDuration,
  setShareOneTimeOnly,
  setShareRecipients,
  shareDuration,
  shareOneTimeOnly,
  sharePolicyState,
  shareRecipients,
  shareState,
}: {
  item: ItemSummary;
  onOpenChange: (open: boolean) => void;
  onShare: () => Promise<void>;
  open: boolean;
  setShareDuration: (duration: ShareDuration) => void;
  setShareOneTimeOnly: (enabled: boolean) => void;
  setShareRecipients: (recipients: string) => void;
  shareDuration: ShareDuration;
  shareOneTimeOnly: boolean;
  sharePolicyState: LoadState<SharePolicyResponse["policy"]>;
  shareRecipients: string;
  shareState: ShareState;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button type="button" variant="secondary" />}>
        <Share2 className="size-4" />
        Share
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share item</DialogTitle>
          <DialogDescription>
            Create a 1Password share link for {item.title}.
          </DialogDescription>
        </DialogHeader>
        {shareState.url ? (
          <ShareResult url={shareState.url} />
        ) : (
          <ShareForm
            onShare={onShare}
            setShareDuration={setShareDuration}
            setShareOneTimeOnly={setShareOneTimeOnly}
            setShareRecipients={setShareRecipients}
            shareDuration={shareDuration}
            shareOneTimeOnly={shareOneTimeOnly}
            sharePolicyState={sharePolicyState}
            shareRecipients={shareRecipients}
            shareState={shareState}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ShareResult({ url }: { url: string }) {
  return (
    <>
      <div className="rounded-lg border bg-muted/30 p-3">
        <p className="mb-2 text-sm font-medium">Share link created</p>
        <a
          className="break-all text-sm text-emerald-300 underline-offset-4 hover:underline"
          href={url}
          rel="noreferrer"
          target="_blank"
        >
          {url}
        </a>
      </div>
      <DialogFooter>
        <DialogClose render={<Button variant="ghost" />}>Close</DialogClose>
        <Button onClick={() => navigator.clipboard.writeText(url)} type="button">
          <Copy className="size-4" />
          Copy link
        </Button>
      </DialogFooter>
    </>
  );
}

function ShareForm({
  onShare,
  setShareDuration,
  setShareOneTimeOnly,
  setShareRecipients,
  shareDuration,
  shareOneTimeOnly,
  sharePolicyState,
  shareRecipients,
  shareState,
}: {
  onShare: () => Promise<void>;
  setShareDuration: (duration: ShareDuration) => void;
  setShareOneTimeOnly: (enabled: boolean) => void;
  setShareRecipients: (recipients: string) => void;
  shareDuration: ShareDuration;
  shareOneTimeOnly: boolean;
  sharePolicyState: LoadState<SharePolicyResponse["policy"]>;
  shareRecipients: string;
  shareState: ShareState;
}) {
  return (
    <>
      {sharePolicyState.status === "loading" && (
        <div className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-3/4" />
        </div>
      )}
      {sharePolicyState.status === "error" && (
        <p className="text-sm text-destructive">{sharePolicyState.error}</p>
      )}
      <div className="space-y-2">
        {SHARE_DURATION_OPTIONS.map((option) => (
          <button
            className={cn(
              "flex w-full items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-left text-sm transition-colors hover:bg-muted",
              shareDuration === option.value && "bg-muted",
            )}
            disabled={
              sharePolicyState.status === "loading" ||
              !isShareDurationAllowed(
                option.value,
                sharePolicyState.data?.maxExpiry,
              )
            }
            key={option.value}
            onClick={() => setShareDuration(option.value)}
            type="button"
          >
            <span>{option.label}</span>
            {shareDuration === option.value && (
              <Check className="size-4 text-emerald-300" />
            )}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        <label className="text-sm font-medium" htmlFor="share-recipients">
          Recipients
        </label>
        <Input
          id="share-recipients"
          onChange={(event) => setShareRecipients(event.target.value)}
          placeholder="email@example.com, team.example.com"
          value={shareRecipients}
        />
        <p className="text-xs text-muted-foreground">
          Leave empty to create a public link when policy allows it.
        </p>
      </div>
      <button
        className={cn(
          "flex w-full items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-left text-sm transition-colors hover:bg-muted",
          shareOneTimeOnly && "bg-muted",
        )}
        onClick={() => setShareOneTimeOnly(!shareOneTimeOnly)}
        type="button"
      >
        <span>One-time link</span>
        {shareOneTimeOnly && <Check className="size-4 text-emerald-300" />}
      </button>
      {shareState.error && (
        <p className="text-sm text-destructive">{shareState.error}</p>
      )}
      <DialogFooter>
        <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
        <Button
          disabled={
            shareState.busy ||
            sharePolicyState.status === "loading" ||
            sharePolicyState.status === "error"
          }
          onClick={onShare}
          type="button"
        >
          {shareState.busy && <Loader2 className="size-4 animate-spin" />}
          Create link
        </Button>
      </DialogFooter>
    </>
  );
}
