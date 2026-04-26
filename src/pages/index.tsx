import { useEffect, useMemo, useState } from "react";
import { Archive, List, Search } from "lucide-react";
import { Geist, Geist_Mono } from "next/font/google";
import type { GetServerSideProps } from "next";
import { signOut, useSession } from "next-auth/react";

import { ItemDetailPanel } from "@/components/op-share/item-detail-panel";
import { ItemList } from "@/components/op-share/item-list";
import { EmptyState, InlineError } from "@/components/op-share/shared";
import { VaultMenuSkeleton } from "@/components/op-share/vault-menu-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { requirePageSession } from "@/lib/auth/guard";
import { cn } from "@/lib/utils";
import type {
  ItemDetail,
  ItemFieldView,
  ItemSummary,
  ItemsResponse,
  ShareDuration,
  SharePolicyResponse,
  ShareResponse,
} from "@/lib/op/types";
import type {
  LoadState,
  RevealedFields,
  ShareState,
} from "@/lib/op/viewer-types";
import { initialSharePolicyState } from "@/lib/op/viewer-types";
import {
  fetchJson,
  getErrorMessage,
  isShareDurationAllowed,
  parseRecipients,
} from "@/lib/op/viewer-utils";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const initialItemsState: LoadState<ItemsResponse> = {
  status: "idle",
  data: null,
  error: null,
};

const initialDetailState: LoadState<ItemDetail> = {
  status: "idle",
  data: null,
  error: null,
};

type HomeProps = {
  authConfigError?: string;
};

export default function Home({ authConfigError }: HomeProps) {
  if (authConfigError) {
    return <AuthConfigError message={authConfigError} />;
  }

  return <AuthenticatedHome />;
}

function AuthenticatedHome() {
  const { data: session } = useSession();
  const [itemsState, setItemsState] =
    useState<LoadState<ItemsResponse>>(initialItemsState);
  const [detailState, setDetailState] =
    useState<LoadState<ItemDetail>>(initialDetailState);
  const [selectedItem, setSelectedItem] = useState<ItemSummary | null>(null);
  const [selectedVaultId, setSelectedVaultId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [revealedFields, setRevealedFields] = useState<RevealedFields>({});
  const [busyFieldId, setBusyFieldId] = useState<string | null>(null);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareDuration, setShareDuration] =
    useState<ShareDuration>("one-hour");
  const [shareOneTimeOnly, setShareOneTimeOnly] = useState(false);
  const [shareRecipients, setShareRecipients] = useState("");
  const [sharePolicyState, setSharePolicyState] =
    useState<LoadState<SharePolicyResponse["policy"]>>(initialSharePolicyState);
  const [shareState, setShareState] = useState<ShareState>({
    busy: false,
    url: null,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;

    async function loadItems() {
      setItemsState({ status: "loading", data: null, error: null });

      try {
        const data = await fetchJson<ItemsResponse>("/api/op/items");

        if (cancelled) {
          return;
        }

        setItemsState({ status: "success", data, error: null });
        setSelectedVaultId((current) => current ?? data.vaults[0]?.id ?? null);
        setSelectedItem((current) => current ?? data.items[0] ?? null);
      } catch (error) {
        if (!cancelled) {
          setItemsState({
            status: "error",
            data: null,
            error: getErrorMessage(error),
          });
        }
      }
    }

    loadItems();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedItem) {
      return;
    }

    let cancelled = false;

    async function loadDetail(item: ItemSummary) {
      setDetailState({
        status: "loading",
        data: detailState.data,
        error: null,
      });
      setRevealedFields({});
      setShareState({ busy: false, url: null, error: null });
      setShareDialogOpen(false);
      setShareOneTimeOnly(false);
      setShareRecipients("");
      setSharePolicyState(initialSharePolicyState);

      try {
        const detail = await fetchJson<{ item: ItemDetail }>(
          `/api/op/items/${encodeURIComponent(item.id)}?vaultId=${encodeURIComponent(
            item.vault.id,
          )}`,
        );

        if (!cancelled) {
          setDetailState({
            status: "success",
            data: detail.item,
            error: null,
          });
        }
      } catch (error) {
        if (!cancelled) {
          setDetailState({
            status: "error",
            data: null,
            error: getErrorMessage(error),
          });
        }
      }
    }

    loadDetail(selectedItem);

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedItem]);

  useEffect(() => {
    if (!shareDialogOpen || !selectedItem) {
      return;
    }

    let cancelled = false;

    async function loadPolicy(item: ItemSummary) {
      setSharePolicyState({
        status: "loading",
        data: sharePolicyState.data,
        error: null,
      });

      try {
        const data = await fetchJson<SharePolicyResponse>(
          `/api/op/items/${encodeURIComponent(item.id)}/share-policy?vaultId=${encodeURIComponent(
            item.vault.id,
          )}`,
        );

        if (!cancelled) {
          setSharePolicyState({
            status: "success",
            data: data.policy,
            error: null,
          });
          setShareDuration((current) =>
            isShareDurationAllowed(current, data.policy.maxExpiry)
              ? current
              : data.policy.defaultExpiry,
          );
        }
      } catch (error) {
        if (!cancelled) {
          setSharePolicyState({
            status: "error",
            data: null,
            error: getErrorMessage(error),
          });
        }
      }
    }

    loadPolicy(selectedItem);

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareDialogOpen, selectedItem]);

  const filteredItems = useMemo(() => {
    const items = (itemsState.data?.items ?? []).filter((item) =>
      selectedVaultId ? item.vault.id === selectedVaultId : true,
    );
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return items;
    }

    return items.filter((item) =>
      [
        item.title,
        item.category,
        item.vault.title,
        ...item.tags,
        ...item.websites.map((website) => website.url),
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [itemsState.data?.items, query, selectedVaultId]);

  const selectedVault = useMemo(() => {
    return (
      itemsState.data?.vaults.find((vault) => vault.id === selectedVaultId) ??
      null
    );
  }, [itemsState.data?.vaults, selectedVaultId]);

  function selectVault(vaultId: string) {
    setSelectedVaultId(vaultId);
    setQuery("");

    const nextItem =
      itemsState.data?.items.find((item) => item.vault.id === vaultId) ?? null;

    setSelectedItem(nextItem);
  }

  async function revealField(field: ItemFieldView) {
    if (!selectedItem) {
      return undefined;
    }

    if (revealedFields[field.id]) {
      setRevealedFields((current) => {
        const next = { ...current };
        delete next[field.id];
        return next;
      });
      return undefined;
    }

    const value = await fetchFieldValue(field);

    if (value) {
      setRevealedFields((current) => ({
        ...current,
        [field.id]: value,
      }));
    }

    return value;
  }

  async function fetchFieldValue(field: ItemFieldView) {
    if (!selectedItem) {
      return undefined;
    }

    setBusyFieldId(field.id);

    try {
      const data = await fetchJson<{ field: { id: string; value: string } }>(
        `/api/op/items/${encodeURIComponent(selectedItem.id)}/reveal`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            vaultId: selectedItem.vault.id,
            fieldId: field.id,
          }),
        },
      );

      return data.field.value;
    } catch (error) {
      setDetailState({
        status: "error",
        data: detailState.data,
        error: getErrorMessage(error),
      });

      return undefined;
    } finally {
      setBusyFieldId(null);
    }
  }

  async function copyField(field: ItemFieldView) {
    let value: string | null | undefined = field.concealed
      ? revealedFields[field.id]
      : field.value;

    if (field.concealed && !value) {
      value = await fetchFieldValue(field);
    }

    if (value) {
      await navigator.clipboard.writeText(value);
    }
  }

  async function shareItem() {
    if (!selectedItem) {
      return;
    }

    setShareState({ busy: true, url: null, error: null });

    try {
      const data = await fetchJson<ShareResponse>(
        `/api/op/items/${encodeURIComponent(selectedItem.id)}/share`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            duration: shareDuration,
            oneTimeOnly: shareOneTimeOnly,
            recipients: parseRecipients(shareRecipients),
            vaultId: selectedItem.vault.id,
          }),
        },
      );

      await navigator.clipboard.writeText(data.url);
      setShareState({ busy: false, url: data.url, error: null });
    } catch (error) {
      setShareState({
        busy: false,
        url: null,
        error: getErrorMessage(error),
      });
    }
  }

  function updateShareDialogOpen(open: boolean) {
    if (open) {
      setShareDuration("one-hour");
      setShareOneTimeOnly(false);
      setShareRecipients("");
      setShareState({ busy: false, url: null, error: null });
      setSharePolicyState(initialSharePolicyState);
    }

    setShareDialogOpen(open);
  }

  return (
    <div
      className={cn(
        geistSans.className,
        geistMono.variable,
        "h-svh overflow-hidden bg-sidebar text-foreground",
      )}
    >
      <SidebarProvider>
        <Sidebar collapsible="icon" variant="inset">
          <SidebarHeader>
            <div className="flex items-center gap-2 px-2 py-1.5">
              <div className="min-w-0">
                <h1 className="truncate text-sm font-semibold leading-none">
                  1Password Viewer
                </h1>
              </div>
            </div>
          </SidebarHeader>
          <SidebarSeparator />
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Vaults</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {itemsState.status === "loading" ? (
                    <VaultMenuSkeleton />
                  ) : itemsState.status === "error" ? (
                    <div className="px-2 py-1">
                      <InlineError message={itemsState.error} />
                    </div>
                  ) : itemsState.data?.vaults.length ? (
                    itemsState.data.vaults.map((vault) => {
                      const itemCount = itemsState.data.items.filter(
                        (item) => item.vault.id === vault.id,
                      ).length;

                      return (
                        <SidebarMenuItem key={vault.id}>
                          <SidebarMenuButton
                            isActive={selectedVaultId === vault.id}
                            onClick={() => selectVault(vault.id)}
                          >
                            <Archive />
                            <span>{vault.title}</span>
                          </SidebarMenuButton>
                          <SidebarMenuBadge>{itemCount}</SidebarMenuBadge>
                        </SidebarMenuItem>
                      );
                    })
                  ) : (
                    <div className="px-2 py-3 text-xs text-sidebar-foreground/70">
                      No readable vaults
                    </div>
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarRail />
        </Sidebar>

        <SidebarInset>
          <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
            <SidebarTrigger />
            <Separator className="h-5" orientation="vertical" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-medium">
                {selectedVault?.title ?? "Vaults"}
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                {filteredItems.length} items
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden max-w-48 truncate text-xs text-muted-foreground sm:block">
                {session?.user?.email ?? session?.user?.name}
              </span>
              <Button
                onClick={() => signOut({ callbackUrl: "/" })}
                size="sm"
                type="button"
                variant="ghost"
              >
                Sign out
              </Button>
            </div>
          </header>

          <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[360px_minmax(0,1fr)]">
            <section className="flex min-h-0 flex-col overflow-hidden border-r bg-muted/20">
              <div className="space-y-3 border-b p-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Search items in this vault"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">
                    <List className="size-3" />
                    {filteredItems.length} items
                  </Badge>
                </div>
              </div>

              <ItemList
                items={filteredItems}
                itemsState={itemsState}
                onSelectItem={setSelectedItem}
                selectedItem={selectedItem}
              />
            </section>

            <section className="flex min-h-0 min-w-0 flex-col overflow-hidden">
              {selectedItem ? (
                <ItemDetailPanel
                  busyFieldId={busyFieldId}
                  detailState={detailState}
                  item={selectedItem}
                  onCopy={copyField}
                  onReveal={revealField}
                  onShare={shareItem}
                  revealedFields={revealedFields}
                  setShareDialogOpen={updateShareDialogOpen}
                  setShareDuration={setShareDuration}
                  setShareOneTimeOnly={setShareOneTimeOnly}
                  setShareRecipients={setShareRecipients}
                  shareOneTimeOnly={shareOneTimeOnly}
                  sharePolicyState={sharePolicyState}
                  shareRecipients={shareRecipients}
                  shareState={shareState}
                  shareDialogOpen={shareDialogOpen}
                  shareDuration={shareDuration}
                />
              ) : (
                <div className="flex flex-1 items-center justify-center p-8">
                  <EmptyState
                    title="Select an item"
                    description="Choose a vault from the sidebar, then choose an item."
                  />
                </div>
              )}
            </section>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}

function AuthConfigError({ message }: { message: string }) {
  return (
    <div className="flex h-svh items-center justify-center bg-background p-6 text-foreground">
      <div className="max-w-lg rounded-lg border bg-card p-6">
        <h1 className="text-base font-semibold">OIDC configuration required</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}

export const getServerSideProps: GetServerSideProps<HomeProps> = async (
  context,
) => requirePageSession(context);
