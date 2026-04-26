export async function generateTotp(uri: string) {
  try {
    const url = new URL(uri);
    const secret = url.searchParams.get("secret");

    if (!secret) {
      return {
        code: "",
        remaining: 0,
        error: "OTP secret is missing.",
      };
    }

    const period = Number(url.searchParams.get("period") ?? "30");
    const digits = Number(url.searchParams.get("digits") ?? "6");
    const algorithm = (url.searchParams.get("algorithm") ?? "SHA1").toUpperCase();
    const now = Math.floor(Date.now() / 1000);
    const counter = Math.floor(now / period);
    const remaining = period - (now % period);
    const key = await crypto.subtle.importKey(
      "raw",
      decodeBase32(secret),
      {
        name: "HMAC",
        hash: algorithmToHash(algorithm),
      },
      false,
      ["sign"],
    );
    const signature = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, counterToBuffer(counter)),
    );
    const offset = signature[signature.length - 1] & 0x0f;
    const binary =
      ((signature[offset] & 0x7f) << 24) |
      ((signature[offset + 1] & 0xff) << 16) |
      ((signature[offset + 2] & 0xff) << 8) |
      (signature[offset + 3] & 0xff);
    const code = String(binary % 10 ** digits).padStart(digits, "0");

    return {
      code,
      remaining,
      error: null,
    };
  } catch {
    return {
      code: "",
      remaining: 0,
      error: "Unable to generate OTP.",
    };
  }
}

function decodeBase32(value: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const normalized = value.toUpperCase().replace(/=+$/g, "").replace(/\s/g, "");
  const bytes: number[] = [];
  let bits = 0;
  let buffer = 0;

  for (const char of normalized) {
    const index = alphabet.indexOf(char);

    if (index === -1) {
      throw new Error("Invalid base32 character.");
    }

    buffer = (buffer << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((buffer >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return new Uint8Array(bytes);
}

function algorithmToHash(algorithm: string) {
  if (algorithm === "SHA256") {
    return "SHA-256";
  }

  if (algorithm === "SHA512") {
    return "SHA-512";
  }

  return "SHA-1";
}

function counterToBuffer(counter: number) {
  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;

  view.setUint32(0, high);
  view.setUint32(4, low);

  return buffer;
}
