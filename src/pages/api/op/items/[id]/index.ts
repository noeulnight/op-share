import type { NextApiRequest, NextApiResponse } from "next";

import { requireApiSession } from "@/lib/auth/guard";
import { writeAuditEvent } from "@/lib/audit/store";
import { OpViewerError, sendOpError } from "@/lib/op/errors";
import { getItemDetail } from "@/lib/op/service";
import type { ItemDetailResponse, OpApiError } from "@/lib/op/types";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ItemDetailResponse | OpApiError>,
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      error: {
        code: "bad_request",
        message: "Only GET is supported.",
      },
    });
  }

  const session = await requireApiSession(req, res);

  if (!session) {
    return;
  }

  const itemId = getSingleValue(req.query.id);
  const vaultId = getSingleValue(req.query.vaultId);

  if (!itemId || !vaultId) {
    return sendOpError(
      res,
      new OpViewerError("bad_request", "Both item id and vaultId are required.", 400),
    );
  }

  try {
    const item = await getItemDetail(vaultId, itemId);

    await writeAuditEvent({
      action: "item_detail_view",
      itemId,
      itemTitle: item.title,
      session,
      targetType: "item",
      vaultId,
    });

    return res.status(200).json({ item });
  } catch (error) {
    return sendOpError(res, error);
  }
}

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
