import type { NextApiRequest, NextApiResponse } from "next";

import { requireApiSession } from "@/lib/auth/guard";
import { writeAuditEvent } from "@/lib/audit/store";
import { OpViewerError, sendOpError } from "@/lib/op/errors";
import { revealItemField } from "@/lib/op/service";
import type { OpApiError, RevealResponse } from "@/lib/op/types";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<RevealResponse | OpApiError>,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: {
        code: "bad_request",
        message: "Only POST is supported.",
      },
    });
  }

  const session = await requireApiSession(req, res);

  if (!session) {
    return;
  }

  const itemId = getSingleValue(req.query.id);
  const { vaultId, fieldId } = parseBody(req.body);

  if (!itemId || !vaultId || !fieldId) {
    return sendOpError(
      res,
      new OpViewerError(
        "bad_request",
        "Item id, vaultId, and fieldId are required.",
        400,
      ),
    );
  }

  try {
    const field = await revealItemField(vaultId, itemId, fieldId);

    await writeAuditEvent({
      action: "reveal_field",
      itemId,
      session,
      targetId: fieldId,
      targetName: field.title,
      targetType: "field",
      vaultId,
    });

    return res.status(200).json({
      field,
    });
  } catch (error) {
    return sendOpError(res, error);
  }
}

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseBody(body: unknown) {
  if (!body || typeof body !== "object") {
    return {};
  }

  return body as {
    vaultId?: string;
    fieldId?: string;
  };
}
