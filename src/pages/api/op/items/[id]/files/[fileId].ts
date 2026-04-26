import type { NextApiRequest, NextApiResponse } from "next";

import { requireApiSession } from "@/lib/auth/guard";
import { writeAuditEvent } from "@/lib/audit/store";
import { OpViewerError, sendOpError } from "@/lib/op/errors";
import { downloadItemFile } from "@/lib/op/service";
import type { OpApiError } from "@/lib/op/types";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Buffer | OpApiError>,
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
  const fileId = getSingleValue(req.query.fileId);
  const vaultId = getSingleValue(req.query.vaultId);

  if (!itemId || !fileId || !vaultId) {
    return sendOpError(
      res,
      new OpViewerError(
        "bad_request",
        "Item id, file id, and vaultId are required.",
        400,
      ),
    );
  }

  try {
    const { content, file } = await downloadItemFile(vaultId, itemId, fileId);
    const body = Buffer.from(content);

    await writeAuditEvent({
      action: "download_file",
      itemId,
      metadata: {
        size: file.size,
      },
      session,
      targetId: file.id,
      targetName: file.name,
      targetType: "file",
      vaultId,
    });

    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Length", String(body.length));
    res.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeRFC5987ValueChars(file.name)}`,
    );

    return res.status(200).send(body);
  } catch (error) {
    return sendOpError(res, error);
  }
}

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function encodeRFC5987ValueChars(value: string) {
  return encodeURIComponent(value).replace(/['()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}
