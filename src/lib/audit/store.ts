import fs from "node:fs";
import path from "node:path";

import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import type { Session } from "next-auth";

export type AuditAction =
  | "copy_field"
  | "download_file"
  | "item_detail_view"
  | "login"
  | "reveal_field"
  | "share_create";

export type AuditEvent = {
  id: number;
  action: AuditAction;
  actor: string;
  createdAt: string;
  itemId: string;
  itemTitle: string | null;
  metadata: Record<string, unknown>;
  targetId: string | null;
  targetName: string | null;
  targetType: string | null;
  vaultId: string;
};

type AuditEventInput = {
  action: AuditAction;
  itemId?: string;
  itemTitle?: string | null;
  metadata?: Record<string, unknown>;
  session: Session;
  targetId?: string | null;
  targetName?: string | null;
  targetType?: string | null;
  vaultId?: string;
};

type AuditRow = Omit<AuditEvent, "metadata"> & {
  metadata: string;
};

let sqlPromise: Promise<SqlJsStatic> | null = null;
let dbPromise: Promise<Database> | null = null;

const DB_PATH = path.join(process.cwd(), "data", "op-share.sqlite");

export async function writeAuditEvent(input: AuditEventInput) {
  const db = await getAuditDb();

  db.run(
    `
      insert into audit_events (
        action,
        actor,
        item_id,
        item_title,
        vault_id,
        target_type,
        target_id,
        target_name,
        metadata
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      input.action,
      getActor(input.session),
      input.itemId ?? "__auth__",
      input.itemTitle ?? null,
      input.vaultId ?? "__auth__",
      input.targetType ?? null,
      input.targetId ?? null,
      input.targetName ?? null,
      JSON.stringify(input.metadata ?? {}),
    ],
  );

  persistAuditDb(db);
}

export async function writeLoginAuditEvent(session: Session) {
  await writeAuditEvent({
    action: "login",
    itemId: "__auth__",
    itemTitle: "Authentication",
    session,
    targetType: "session",
    vaultId: "__auth__",
  });
}

export async function listItemAuditEvents(
  vaultId: string,
  itemId: string,
  limit = 25,
): Promise<AuditEvent[]> {
  const db = await getAuditDb();
  return queryAuditRows(db, vaultId, itemId, limit);
}

export type AuditListResult = {
  events: AuditEvent[];
  limit: number;
  offset: number;
  total: number;
};

export type AuditActionCount = {
  action: AuditAction;
  count: number;
};

export async function listAuditEvents(
  limit = 100,
  offset = 0,
): Promise<AuditListResult> {
  const db = await getAuditDb();
  const totalRow = db
    .prepare("select count(*) as total from audit_events")
    .getAsObject() as { total?: number };
  const stmt = db.prepare(
    `
      select
        id,
        action,
        actor,
        created_at as createdAt,
        item_id as itemId,
        item_title as itemTitle,
        vault_id as vaultId,
        target_type as targetType,
        target_id as targetId,
        target_name as targetName,
        metadata
      from audit_events
      order by id desc
      limit :limit
      offset :offset
    `,
  );
  const events: AuditEvent[] = [];

  try {
    stmt.bind({ ":limit": limit, ":offset": offset });

    while (stmt.step()) {
      events.push(normalizeAuditRow(stmt.getAsObject() as AuditRow));
    }
  } finally {
    stmt.free();
  }

  return {
    events,
    limit,
    offset,
    total: Number(totalRow.total ?? 0),
  };
}

export async function listAuditActionCounts(): Promise<AuditActionCount[]> {
  const db = await getAuditDb();
  const stmt = db.prepare(
    `
      select action, count(*) as count
      from audit_events
      group by action
    `,
  );
  const counts: AuditActionCount[] = [];

  try {
    while (stmt.step()) {
      const row = stmt.getAsObject() as { action?: string; count?: number };

      if (row.action) {
        counts.push({
          action: row.action as AuditAction,
          count: Number(row.count ?? 0),
        });
      }
    }
  } finally {
    stmt.free();
  }

  return counts;
}

async function getAuditDb() {
  if (!dbPromise) {
    dbPromise = openAuditDb();
  }

  return dbPromise;
}

async function openAuditDb() {
  const SQL = await getSql();
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

  const db = fs.existsSync(DB_PATH)
    ? new SQL.Database(fs.readFileSync(DB_PATH))
    : new SQL.Database();

  db.run(`
    create table if not exists audit_events (
      id integer primary key autoincrement,
      action text not null,
      actor text not null,
      item_id text not null,
      item_title text,
      vault_id text not null,
      target_type text,
      target_id text,
      target_name text,
      metadata text not null default '{}',
      created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    create index if not exists idx_audit_events_item
      on audit_events (vault_id, item_id, id desc);
  `);

  persistAuditDb(db);

  return db;
}

function queryAuditRows(
  db: Database,
  vaultId: string,
  itemId: string,
  limit: number,
) {
  const stmt = db.prepare(
    `
      select
        id,
        action,
        actor,
        created_at as createdAt,
        item_id as itemId,
        item_title as itemTitle,
        vault_id as vaultId,
        target_type as targetType,
        target_id as targetId,
        target_name as targetName,
        metadata
      from audit_events
      where vault_id = :vaultId and item_id = :itemId
      order by id desc
      limit :limit
    `,
  );
  const events: AuditEvent[] = [];

  try {
    stmt.bind({ ":vaultId": vaultId, ":itemId": itemId, ":limit": limit });

    while (stmt.step()) {
      events.push(normalizeAuditRow(stmt.getAsObject() as AuditRow));
    }
  } finally {
    stmt.free();
  }

  return events;
}

function normalizeAuditRow(row: AuditRow): AuditEvent {
  return {
    id: Number(row.id),
    action: row.action as AuditAction,
    actor: row.actor,
    createdAt: row.createdAt,
    itemId: row.itemId,
    itemTitle: row.itemTitle,
    metadata: parseMetadata(row.metadata),
    targetId: row.targetId,
    targetName: row.targetName,
    targetType: row.targetType,
    vaultId: row.vaultId,
  };
}

function parseMetadata(value: string) {
  try {
    const parsed = JSON.parse(value) as unknown;

    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function persistAuditDb(db: Database) {
  fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
}

function getSql() {
  if (!sqlPromise) {
    sqlPromise = initSqlJs();
  }

  return sqlPromise;
}

function getActor(session: Session) {
  return (
    session.user?.email ??
    session.user?.name ??
    "authenticated-user"
  );
}
