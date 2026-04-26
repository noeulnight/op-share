import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { generateTotp } from "@/lib/op/totp";

export function OtpCodeValue({ value }: { value: string }) {
  const [otpState, setOtpState] = useState<{
    code: string;
    remaining: number;
    error: string | null;
  }>({
    code: "",
    remaining: 0,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;

    async function updateOtp() {
      const result = await generateTotp(value);

      if (!cancelled) {
        setOtpState(result);
      }
    }

    updateOtp();
    const interval = window.setInterval(updateOtp, 1000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [value]);

  if (otpState.error) {
    return (
      <p className="min-w-0 break-all text-sm text-muted-foreground">
        {otpState.error}
      </p>
    );
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="font-mono text-lg font-semibold tabular-nums">
        {otpState.code || "------"}
      </span>
      <Badge variant="outline">{otpState.remaining}s</Badge>
    </div>
  );
}
