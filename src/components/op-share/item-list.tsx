import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { ItemSummary } from "@/lib/op/types";
import type { LoadState } from "@/lib/op/viewer-types";

import { EmptyState, InlineError, ItemListSkeleton } from "./shared";

export function ItemList({
  items,
  itemsState,
  onSelectItem,
  selectedItem,
}: {
  items: ItemSummary[];
  itemsState: LoadState<unknown>;
  onSelectItem: (item: ItemSummary) => void;
  selectedItem: ItemSummary | null;
}) {
  return (
    <ScrollArea className="min-h-0 flex-1 overflow-hidden">
      <div className="space-y-1 p-2">
        {itemsState.status === "loading" ? (
          <ItemListSkeleton />
        ) : itemsState.status === "error" ? (
          <InlineError message={itemsState.error} />
        ) : items.length ? (
          items.map((item) => (
            <button
              key={`${item.vault.id}:${item.id}`}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted",
                selectedItem?.id === item.id &&
                  selectedItem.vault.id === item.vault.id &&
                  "bg-muted",
              )}
              onClick={() => onSelectItem(item)}
              type="button"
            >
              <ItemFavicon item={item} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {item.title}
              </span>
              <Badge className="shrink-0" variant="secondary">
                {item.categoryLabel}
              </Badge>
            </button>
          ))
        ) : (
          <EmptyState
            title="No items found"
            description="Select another vault or adjust the search query."
          />
        )}
      </div>
    </ScrollArea>
  );
}

function ItemFavicon({ item }: { item: ItemSummary }) {
  const faviconUrl = getFaviconUrl(item.websites[0]?.url);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const failed = Boolean(faviconUrl && failedUrl === faviconUrl);

  if (!faviconUrl || failed) {
    return (
      <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-muted text-xs font-medium uppercase text-muted-foreground">
        {abbreviateTitle(item.title)}
      </div>
    );
  }

  return (
    <div className="size-8 shrink-0 overflow-hidden rounded-sm bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt=""
        className="size-full object-cover"
        loading="lazy"
        onError={() => setFailedUrl(faviconUrl)}
        src={faviconUrl}
      />
    </div>
  );
}

function getFaviconUrl(value: string | undefined) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);

    return `${url.origin}/favicon.ico`;
  } catch {
    return null;
  }
}

function abbreviateTitle(value: string) {
  const words = value
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  return value.slice(0, 2).toUpperCase() || "OP";
}
