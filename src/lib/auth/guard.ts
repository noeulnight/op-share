import type {
  GetServerSidePropsContext,
  NextApiRequest,
  NextApiResponse,
} from "next";
import { getServerSession } from "next-auth/next";
import type { Session } from "next-auth";

import type { OpApiError } from "@/lib/op/types";

import { authOptions, getAuthConfigError, getSignInPath } from "./config";

export async function requireApiSession(
  req: NextApiRequest,
  res: NextApiResponse<OpApiError>,
) {
  const configError = getAuthConfigError();

  if (configError) {
    res.status(500).json({
      error: {
        code: "auth_config",
        message: configError,
      },
    });
    return null;
  }

  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    res.status(401).json({
      error: {
        code: "auth_required",
        message: "Sign in required.",
      },
    });
    return null;
  }

  return session;
}

export async function requirePageSession(context: GetServerSidePropsContext) {
  const configError = getAuthConfigError();

  if (configError) {
    return {
      props: {
        authConfigError: configError,
      },
    };
  }

  const session = await getServerSession(context.req, context.res, authOptions);

  if (!session) {
    return {
      redirect: {
        destination: getSignInPath(context.resolvedUrl || "/"),
        permanent: false,
      },
    };
  }

  return {
    props: {
      session: toSerializableSession(session),
    },
  };
}

function toSerializableSession(session: Session) {
  return JSON.parse(JSON.stringify(session)) as Session;
}
