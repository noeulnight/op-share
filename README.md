# op-share

shadcn 기반 1Password viewer입니다. 1Password 데이터는 서버에서 `@1password/sdk`와 service account token으로 읽고, 앱 접근은 OIDC/Auth.js 로그인 세션으로 보호합니다.

## Setup

Install dependencies:

```bash
pnpm install
```

Create `.env.local`:

```env
OP_SERVICE_ACCOUNT_TOKEN=

OIDC_ISSUER=
OIDC_CLIENT_ID=
OIDC_CLIENT_SECRET=
NEXTAUTH_SECRET=
NEXTAUTH_URL=http://localhost:3000
```

Generate a local `NEXTAUTH_SECRET`:

```bash
openssl rand -base64 32
```

## OIDC Provider

Register this app in your OIDC provider.

Local callback URL:

```text
http://localhost:3000/api/auth/callback/oidc
```

Production callback URL:

```text
https://your-domain.example/api/auth/callback/oidc
```

Use the provider's issuer URL as `OIDC_ISSUER`. It must support standard discovery at:

```text
<OIDC_ISSUER>/.well-known/openid-configuration
```

## 1Password

Create a 1Password service account and grant it access only to the vaults this viewer should expose. Put its token in:

```env
OP_SERVICE_ACCOUNT_TOKEN=
```

The app is read-heavy, but share link creation uses the 1Password item sharing API and may be restricted by your 1Password account policy.

## Run

```bash
pnpm dev
```

Open:

```text
http://localhost:3000
```

Unauthenticated users are redirected to OIDC sign-in. `/api/op/*` routes require a valid Auth.js session.

## Verify

```bash
pnpm lint
pnpm build
```

Useful manual checks:

- Without OIDC env vars, `/api/op/items` returns `auth_config`.
- Without a session, `/api/op/items` returns `auth_required`.
- After sign-in, vaults and items load.
- Reveal, TOTP display, and share link creation work only while signed in.
