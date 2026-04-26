import type { NextApiRequest, NextApiResponse } from "next";

import { requireApiSession } from "@/lib/auth/guard";
import { sendOpError } from "@/lib/op/errors";
import { listReadableItems } from "@/lib/op/service";
import type { ItemsResponse, OpApiError } from "@/lib/op/types";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ItemsResponse | OpApiError>,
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

  try {
    return res.status(200).json(
      await listReadableItems({
        query: getSingleValue(req.query.query),
      }),
    );
  } catch (error) {
    return sendOpError(res, error);
  }
}

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
