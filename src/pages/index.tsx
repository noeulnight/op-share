import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ClipboardList,
  Gauge,
  List,
  RefreshCw,
  Search,
} from "lucide-react";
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
import type { AuditEvent } from "@/lib/audit/store";
import { requirePageSession } from "@/lib/auth/guard";
import { cn } from "@/lib/utils";
import type {
  DashboardResponse,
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

const initialDashboardState: LoadState<DashboardResponse> = {
  status: "idle",
  data: null,
  error: null,
};

type AuditListResponse = {
  events: AuditEvent[];
  limit: number;
  offset: number;
  total: number;
};

const initialAuditState: LoadState<AuditListResponse> = {
  status: "idle",
  data: null,
  error: null,
};

type ActiveView = "audit" | "dashboard" | "items";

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
  const [dashboardState, setDashboardState] =
    useState<LoadState<DashboardResponse>>(initialDashboardState);
  const [auditState, setAuditState] =
    useState<LoadState<AuditListResponse>>(initialAuditState);
  const [activeView, setActiveView] = useState<ActiveView>("dashboard");
  const [selectedItem, setSelectedItem] = useState<ItemSummary | null>(null);
  const [selectedVaultId, setSelectedVaultId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [revealedFields, setRevealedFields] = useState<RevealedFields>({});
  const [busyFieldId, setBusyFieldId] = useState<string | null>(null);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareDuration, setShareDuration] = useState<ShareDuration>("one-hour");
  const [shareOneTimeOnly, setShareOneTimeOnly] = useState(false);
  const [shareRecipients, setShareRecipients] = useState("");
  const [sharePolicyState, setSharePolicyState] = useState<
    LoadState<SharePolicyResponse["policy"]>
  >(initialSharePolicyState);
  const [shareState, setShareState] = useState<ShareState>({
    busy: false,
    url: null,
    error: null,
  });
  const [auditOffset, setAuditOffset] = useState(0);
  const [auditRefreshKey, setAuditRefreshKey] = useState(0);
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);
  const searchEffectReady = useRef(false);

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
    if (activeView !== "dashboard") {
      return;
    }

    let cancelled = false;

    async function loadDashboard() {
      setDashboardState({
        status: "loading",
        data: dashboardState.data,
        error: null,
      });

      try {
        const data = await fetchJson<DashboardResponse>("/api/op/dashboard");

        if (!cancelled) {
          setDashboardState({ status: "success", data, error: null });
        }
      } catch (error) {
        if (!cancelled) {
          setDashboardState({
            status: "error",
            data: null,
            error: getErrorMessage(error),
          });
        }
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView, dashboardRefreshKey]);

  useEffect(() => {
    if (!searchEffectReady.current) {
      searchEffectReady.current = true;
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setItemsState((current) => ({
        status: "loading",
        data: current.data,
        error: null,
      }));

      try {
        const params = new URLSearchParams();
        const normalizedQuery = query.trim();

        if (normalizedQuery) {
          params.set("query", normalizedQuery);
        }

        const data = await fetchJson<ItemsResponse>(
          `/api/op/items${params.size ? `?${params.toString()}` : ""}`,
        );

        if (cancelled) {
          return;
        }

        setItemsState({ status: "success", data, error: null });
        setSelectedItem((current) => {
          if (
            current &&
            data.items.some(
              (item) =>
                item.id === current.id && item.vault.id === current.vault.id,
            )
          ) {
            return current;
          }

          return (
            data.items.find((item) =>
              selectedVaultId ? item.vault.id === selectedVaultId : true,
            ) ?? null
          );
        });
      } catch (error) {
        if (!cancelled) {
          setItemsState((current) => ({
            status: "error",
            data: current.data,
            error: getErrorMessage(error),
          }));
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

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

  useEffect(() => {
    if (activeView !== "audit") {
      return;
    }

    let cancelled = false;

    async function loadAuditEvents() {
      setAuditState({ status: "loading", data: auditState.data, error: null });

      try {
        const data = await fetchJson<AuditListResponse>(
          `/api/op/audit?limit=50&offset=${auditOffset}`,
        );

        if (!cancelled) {
          setAuditState({ status: "success", data, error: null });
        }
      } catch (error) {
        if (!cancelled) {
          setAuditState({
            status: "error",
            data: null,
            error: getErrorMessage(error),
          });
        }
      }
    }

    loadAuditEvents();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView, auditOffset, auditRefreshKey]);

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
        item.categoryLabel,
        item.searchText,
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
    setActiveView("items");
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
    const item = selectedItem;

    if (!item) {
      return;
    }

    let value: string | null | undefined = field.concealed
      ? revealedFields[field.id]
      : field.value;

    if (field.concealed && !value) {
      value = await fetchFieldValue(field);
    }

    if (value) {
      await navigator.clipboard.writeText(value);
      await writeAuditEvent({
        action: "copy_field",
        itemId: item.id,
        itemTitle: item.title,
        targetId: field.id,
        targetName: field.title,
        targetType: "field",
        vaultId: item.vault.id,
      });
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
              <SidebarGroupLabel>Views</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activeView === "dashboard"}
                      onClick={() => setActiveView("dashboard")}
                    >
                      <Gauge />
                      <span>Dashboard</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      isActive={activeView === "audit"}
                      onClick={() => {
                        setActiveView("audit");
                        setAuditOffset(0);
                      }}
                    >
                      <ClipboardList />
                      <span>Audit</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarSeparator />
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
                            isActive={
                              activeView === "items" &&
                              selectedVaultId === vault.id
                            }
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
                {getHeaderTitle(activeView, selectedVault?.title)}
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                {getHeaderSubtitle({
                  activeView,
                  auditTotal: auditState.data?.total ?? 0,
                  dashboard: dashboardState.data,
                  itemCount: filteredItems.length,
                })}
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

          {activeView === "dashboard" ? (
            <DashboardPanel
              dashboardState={dashboardState}
              onRefresh={() =>
                setDashboardRefreshKey((current) => current + 1)
              }
            />
          ) : activeView === "audit" ? (
            <AuditPanel
              auditState={auditState}
              onNext={() =>
                setAuditOffset((current) =>
                  Math.min(
                    current + (auditState.data?.limit ?? 50),
                    Math.max(
                      0,
                      (auditState.data?.total ?? 0) -
                        (auditState.data?.limit ?? 50),
                    ),
                  ),
                )
              }
              onPrevious={() =>
                setAuditOffset((current) =>
                  Math.max(0, current - (auditState.data?.limit ?? 50)),
                )
              }
              onRefresh={() => setAuditRefreshKey((current) => current + 1)}
            />
          ) : (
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
          )}
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}

async function writeAuditEvent(body: {
  action: "copy_field";
  itemId: string;
  itemTitle: string;
  targetId: string;
  targetName: string;
  targetType: string;
  vaultId: string;
}) {
  await fetchJson<{ ok: true }>("/api/op/audit", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  }).catch(() => null);
}

function DashboardPanel({
  dashboardState,
  onRefresh,
}: {
  dashboardState: LoadState<DashboardResponse>;
  onRefresh: () => void;
}) {
  const dashboard = dashboardState.data;

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-6 py-5">
        <div>
          <h2 className="text-lg font-semibold">Dashboard</h2>
        </div>
        <Button
          disabled={dashboardState.status === "loading"}
          onClick={onRefresh}
          size="sm"
          type="button"
          variant="outline"
        >
          <RefreshCw className="size-4" />
          Refresh
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-6">
        {dashboardState.status === "loading" ? (
          <div className="text-sm text-muted-foreground">
            Loading dashboard...
          </div>
        ) : dashboardState.status === "error" ? (
          <InlineError message={dashboardState.error} />
        ) : dashboard ? (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <MetricBox label="Vaults" value={dashboard.vaultCount} />
              <MetricBox label="Items" value={dashboard.itemCount} />
              <MetricBox label="Files" value={dashboard.fileCount} />
              <MetricBox label="Audit events" value={dashboard.auditTotal} />
            </div>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <section className="rounded-lg border bg-card p-4">
                <h3 className="text-sm font-medium">Category breakdown</h3>
                <div className="mt-3 divide-y">
                  {dashboard.categoryCounts.length ? (
                    dashboard.categoryCounts.map((category) => (
                      <div
                        className="flex items-center justify-between gap-3 py-3"
                        key={category.value}
                      >
                        <Badge variant="secondary">{category.label}</Badge>
                        <span className="text-sm text-muted-foreground">
                          {category.count}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="py-3 text-sm text-muted-foreground">
                      No items available.
                    </p>
                  )}
                </div>
              </section>

              <section className="rounded-lg border bg-card p-4">
                <h3 className="text-sm font-medium">Sensitive actions</h3>
                <div className="mt-3 divide-y">
                  {getSensitiveActionRows(dashboard).map((row) => (
                    <div
                      className="flex items-center justify-between gap-3 py-3"
                      key={row.label}
                    >
                      <span className="text-sm">{row.label}</span>
                      <span className="text-sm text-muted-foreground">
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <section className="rounded-lg border bg-card p-4">
              <h3 className="text-sm font-medium">Recent activity</h3>
              <div className="mt-3 divide-y">
                {dashboard.recentAuditEvents.length ? (
                  dashboard.recentAuditEvents.map((event) => (
                    <div
                      className="grid grid-cols-1 gap-1 py-3 text-sm lg:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)_12rem] lg:items-center lg:gap-3"
                      key={event.id}
                    >
                      <span className="text-muted-foreground">
                        {formatAuditTime(event.createdAt)}
                      </span>
                      <span className="min-w-0 truncate">
                        {formatAuditAction(event)}
                      </span>
                      <span className="min-w-0 truncate text-muted-foreground">
                        {event.itemTitle ?? event.itemId}
                      </span>
                      <span className="min-w-0 truncate text-xs text-muted-foreground">
                        {event.actor}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="py-3 text-sm text-muted-foreground">
                    No recent activity.
                  </p>
                )}
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function MetricBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function getSensitiveActionRows(dashboard: DashboardResponse) {
  return [
    { label: "Signed in", value: dashboard.sensitiveActionCounts.login },
    { label: "Viewed secrets", value: dashboard.sensitiveActionCounts.reveal_field },
    { label: "Copied fields", value: dashboard.sensitiveActionCounts.copy_field },
    {
      label: "Downloaded files",
      value: dashboard.sensitiveActionCounts.download_file,
    },
    {
      label: "Created shares",
      value: dashboard.sensitiveActionCounts.share_create,
    },
  ];
}

function AuditPanel({
  auditState,
  onNext,
  onPrevious,
  onRefresh,
}: {
  auditState: LoadState<AuditListResponse>;
  onNext: () => void;
  onPrevious: () => void;
  onRefresh: () => void;
}) {
  const page = auditState.data;
  const events = page?.events ?? [];
  const start = page && page.total > 0 ? page.offset + 1 : 0;
  const end = page ? Math.min(page.offset + page.events.length, page.total) : 0;
  const hasPrevious = Boolean(page && page.offset > 0);
  const hasNext = Boolean(page && page.offset + page.limit < page.total);

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-6 py-5">
        <div>
          <h2 className="text-lg font-semibold">Audit log</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {page ? `${start}-${end} of ${page.total}` : "Loading events"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            disabled={auditState.status === "loading"}
            onClick={onRefresh}
            size="sm"
            type="button"
            variant="outline"
          >
            <RefreshCw className="size-4" />
            Refresh
          </Button>
          <Button
            disabled={!hasPrevious || auditState.status === "loading"}
            onClick={onPrevious}
            size="sm"
            type="button"
            variant="outline"
          >
            Previous
          </Button>
          <Button
            disabled={!hasNext || auditState.status === "loading"}
            onClick={onNext}
            size="sm"
            type="button"
            variant="outline"
          >
            Next
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-6">
        {auditState.status === "loading" ? (
          <div className="text-sm text-muted-foreground">
            Loading audit events...
          </div>
        ) : auditState.status === "error" ? (
          <InlineError message={auditState.error} />
        ) : events.length ? (
          <div className="rounded-lg border bg-card">
            <div className="grid grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)_12rem] gap-3 border-b px-4 py-3 text-xs font-medium text-muted-foreground">
              <span>Time</span>
              <span>Action</span>
              <span>Item</span>
              <span>Actor</span>
            </div>
            <div className="divide-y">
              {events.map((event) => (
                <div
                  className="grid grid-cols-1 gap-1 px-4 py-3 text-sm lg:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)_12rem] lg:gap-3 lg:items-center"
                  key={event.id}
                >
                  <span className="text-muted-foreground">
                    {formatAuditTime(event.createdAt)}
                  </span>
                  <span className="min-w-0 truncate">
                    {formatAuditAction(event)}
                  </span>
                  <span className="min-w-0 truncate text-muted-foreground">
                    {event.itemTitle ?? event.itemId}
                  </span>
                  <span className="min-w-0 truncate text-xs text-muted-foreground">
                    {event.actor}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              title="No audit events"
              description="Reveal, copy, download, or share an item to create audit events."
            />
          </div>
        )}
      </div>
    </section>
  );
}

function formatAuditAction(event: AuditEvent) {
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

  if (event.action === "login") {
    return "Signed in";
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

function getHeaderTitle(activeView: ActiveView, vaultTitle: string | undefined) {
  if (activeView === "dashboard") {
    return "Dashboard";
  }

  if (activeView === "audit") {
    return "Audit";
  }

  return vaultTitle ?? "Vaults";
}

function getHeaderSubtitle({
  activeView,
  auditTotal,
  dashboard,
  itemCount,
}: {
  activeView: ActiveView;
  auditTotal: number;
  dashboard: DashboardResponse | null;
  itemCount: number;
}) {
  if (activeView === "dashboard") {
    return dashboard
      ? `${dashboard.vaultCount} vaults, ${dashboard.itemCount} items`
      : "Operational summary";
  }

  if (activeView === "audit") {
    return `${auditTotal} events`;
  }

  return `${itemCount} items`;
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
