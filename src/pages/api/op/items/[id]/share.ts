import type { NextApiRequest, NextApiResponse } from "next";

import { requireApiSession } from "@/lib/auth/guard";
import { OpViewerError, sendOpError } from "@/lib/op/errors";
import { createItemShareLink } from "@/lib/op/service";
import type { OpApiError, ShareResponse } from "@/lib/op/types";
import type { ShareDuration } from "@/lib/op/types";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ShareResponse | OpApiError>,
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
  const { duration, oneTimeOnly, recipients, vaultId } = parseBody(req.body);

  if (!itemId || !vaultId) {
    return sendOpError(
      res,
      new OpViewerError("bad_request", "Item id and vaultId are required.", 400),
    );
  }

  try {
    return res.status(200).json({
      url: await createItemShareLink(vaultId, itemId, {
        duration: duration ?? "one-hour",
        oneTimeOnly: oneTimeOnly ?? false,
        recipients: recipients ?? [],
      }),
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
    duration?: ShareDuration;
    oneTimeOnly?: boolean;
    recipients?: string[];
    vaultId?: string;
  };
}
