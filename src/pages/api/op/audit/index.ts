import type { NextApiRequest, NextApiResponse } from "next";

import { requireApiSession } from "@/lib/auth/guard";
import {
  listAuditEvents,
  writeAuditEvent,
  type AuditAction,
  type AuditEvent,
} from "@/lib/audit/store";
import { OpViewerError, sendOpError } from "@/lib/op/errors";
import type { OpApiError } from "@/lib/op/types";

type AuditWriteResponse = {
  ok: true;
};

type AuditListResponse = {
  events: AuditEvent[];
  limit: number;
  offset: number;
  total: number;
};

const ALLOWED_ACTIONS = new Set<AuditAction>(["copy_field", "download_file"]);

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AuditListResponse | AuditWriteResponse | OpApiError>,
) {
  const session = await requireApiSession(req, res);

  if (!session) {
    return;
  }

  if (req.method === "GET") {
    try {
      return res.status(200).json(
        await listAuditEvents(
          getBoundedInt(req.query.limit, 50, 1, 200),
          getBoundedInt(req.query.offset, 0, 0, 100000),
        ),
      );
    } catch (error) {
      return sendOpError(res, error);
    }
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({
      error: {
        code: "bad_request",
        message: "Only GET and POST are supported.",
      },
    });
  }

  const body = parseBody(req.body);

  if (
    !body.action ||
    !ALLOWED_ACTIONS.has(body.action) ||
    !body.itemId ||
    !body.vaultId
  ) {
    return sendOpError(
      res,
      new OpViewerError("bad_request", "Valid action, itemId, and vaultId are required.", 400),
    );
  }

  try {
    await writeAuditEvent({
      action: body.action,
      itemId: body.itemId,
      itemTitle: body.itemTitle,
      metadata: body.metadata,
      session,
      targetId: body.targetId,
      targetName: body.targetName,
      targetType: body.targetType,
      vaultId: body.vaultId,
    });

    return res.status(200).json({ ok: true });
  } catch (error) {
    return sendOpError(res, error);
  }
}

function parseBody(body: unknown) {
  if (!body || typeof body !== "object") {
    return {};
  }

  return body as {
    action?: AuditAction;
    itemId?: string;
    itemTitle?: string;
    metadata?: Record<string, unknown>;
    targetId?: string;
    targetName?: string;
    targetType?: string;
    vaultId?: string;
  };
}

function getBoundedInt(
  value: string | string[] | undefined,
  fallback: number,
  min: number,
  max: number,
) {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw ?? fallback);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(min, Math.min(max, Math.trunc(parsed)));
}
