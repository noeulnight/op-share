import { useMemo, useState } from "react";
import { AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { Geist, Geist_Mono } from "next/font/google";
import type { GetServerSideProps } from "next";
import { getServerSession } from "next-auth/next";
import { signIn } from "next-auth/react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  authOptions,
  getAuthConfigError,
} from "@/lib/auth/config";
import { cn } from "@/lib/utils";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

type SignInPageProps = {
  callbackUrl: string;
  configError?: string;
  error?: string;
};

const errorMessages: Record<string, string> = {
  OAuthSignin: "OIDC 로그인 시작 중 오류가 발생했습니다.",
  OAuthCallback: "OIDC 콜백 처리 중 오류가 발생했습니다.",
  OAuthCreateAccount: "OIDC 계정 연결을 완료하지 못했습니다.",
  EmailCreateAccount: "계정 생성 중 오류가 발생했습니다.",
  Callback: "인증 콜백을 완료하지 못했습니다.",
  OAuthAccountNotLinked: "이미 다른 로그인 방식으로 연결된 계정입니다.",
  EmailSignin: "이메일 로그인 요청을 처리하지 못했습니다.",
  CredentialsSignin: "인증 정보가 올바르지 않습니다.",
  SessionRequired: "로그인이 필요한 페이지입니다.",
  default: "로그인을 완료하지 못했습니다. 다시 시도해 주세요.",
};

export default function SignInPage({
  callbackUrl,
  configError,
  error,
}: SignInPageProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const errorMessage = useMemo(() => {
    if (!error) {
      return null;
    }

    return errorMessages[error] ?? errorMessages.default;
  }, [error]);

  async function handleSignIn() {
    setIsSubmitting(true);
    await signIn("oidc", { callbackUrl });
  }

  return (
    <main
      className={cn(
        "dark min-h-screen bg-background text-foreground",
        geistSans.variable,
        geistMono.variable,
      )}
    >
      <div className="flex min-h-screen items-center justify-center px-5 py-10">
        <div className="w-full max-w-[380px]">
          <Card className="rounded-lg">
            <CardHeader className="gap-2 px-5 pt-5">
              <div className="mb-2">
                <div className="text-sm font-medium">OP Share</div>
              </div>
              <CardTitle className="text-xl">로그인</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 px-5 pb-5">
              {configError ? (
                <AuthNotice title="Auth configuration" message={configError} />
              ) : null}

              {errorMessage ? (
                <AuthNotice title="Sign in failed" message={errorMessage} />
              ) : null}

              <Button
                type="button"
                size="lg"
                className="h-10 w-full justify-between px-3"
                disabled={Boolean(configError) || isSubmitting}
                onClick={handleSignIn}
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="size-4" />
                  OIDC로 계속하기
                </span>
                <ArrowRight className="size-4" />
              </Button>

            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}

function AuthNotice({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
      <div className="mb-1 flex items-center gap-2 font-medium">
        <AlertCircle className="size-4" />
        {title}
      </div>
      <div className="text-xs leading-5 text-destructive/90">{message}</div>
    </div>
  );
}

export const getServerSideProps: GetServerSideProps<
  SignInPageProps
> = async (context) => {
  const callbackUrl = getCallbackUrl(context.query.callbackUrl);
  const session = await getServerSession(context.req, context.res, authOptions);

  if (session) {
    return {
      redirect: {
        destination: callbackUrl,
        permanent: false,
      },
    };
  }

  const configError = getAuthConfigError();
  const props: SignInPageProps = {
    callbackUrl,
  };

  if (configError) {
    props.configError = configError;
  }

  const signInError = getStringParam(context.query.error);

  if (signInError) {
    props.error = signInError;
  }

  return {
    props,
  };
};

function getCallbackUrl(value: string | string[] | undefined) {
  const callbackUrl = getStringParam(value) ?? "/";

  if (callbackUrl.startsWith("/")) {
    return callbackUrl;
  }

  try {
    const url = new URL(callbackUrl);
    const baseUrl = process.env.NEXTAUTH_URL
      ? new URL(process.env.NEXTAUTH_URL)
      : null;

    if (baseUrl && url.origin === baseUrl.origin) {
      return callbackUrl;
    }
  } catch {
    return "/";
  }

  return "/";
}

function getStringParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}
