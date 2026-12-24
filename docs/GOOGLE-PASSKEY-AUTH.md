# Google sign-in and passkeys

This feature branch adds Google identity linking and device passkey authentication to Forex Weaver. Passkeys use the WebAuthn standard through `@simplewebauthn/server` and `@simplewebauthn/browser` (server 13.3.3 and browser 13.3.0). The server stores public-key credential material, never fingerprint images or biometric templates.

## Configuration

Set these server-only environment variables in the deployment environment:

- `APP_URL`: canonical application origin.
- `AUTH_REAUTH_SECRET`: a fresh random secret of at least 32 characters (for example, `openssl rand -hex 32`).
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: Google OAuth client credentials. Register the exact callback `{APP_URL}/api/auth/google/callback`.
- `WEBAUTHN_RP_ID`: hostname only, without scheme or path (for example, `app.example.com`).
- `WEBAUTHN_RP_NAME`: user-visible relying-party name.
- `WEBAUTHN_ORIGIN`: exact origin, including scheme and port if any (for example, `https://app.example.com`). HTTP is allowed only for localhost development.

The RP ID must match the deployed host. WebAuthn requires HTTPS outside localhost. Never expose OAuth secrets to the browser or commit real credentials.

## Google account linking

The OAuth authorization-code flow validates state and S256 PKCE, exchanges the code server-side, and obtains the profile from Google's UserInfo endpoint over TLS. Google must report a verified email. Linking requires an active Forex Weaver session plus a fresh password check (five-minute, user-bound, HMAC-signed proof). Matching email addresses are never silently linked. An unlinked Google identity cannot sign in until the user signs in with their existing password and explicitly connects Google from settings. Google-only account creation is not enabled.

## Passkey registration and login

- Account settings require a fresh password verification before adding or removing passkeys.
- Registration and authentication use random 256-bit challenges. Only SHA-256 hashes are stored in PostgreSQL; challenges expire after five minutes and are bound to a purpose and user.
- SimpleWebAuthn verifies the response, exact origin, RP ID, and user verification. The challenge is atomically consumed only after cryptographic verification succeeds, preventing successful replay.
- Challenges remain in their original base64url string representation throughout verification and one-time consumption; they are not decoded as UTF-8 text.
- Credentials are unique, stored against the user's account, and include public key, counter, transport hints, device type, and backup state.
- Authentication is rate-limited by account and, when available, client IP. Passkey removal is restricted to the signed-in account and requires fresh password verification.
- Password login remains available as a recovery route.

On Android, the authenticator may ask for fingerprint, face recognition, or the device PIN, depending on the device and browser configuration. The operating system or password manager performs this check locally; Forex Weaver never receives biometric data.

## Database changes

The changes are additive:
1. `0002_google_accounts_passkeys.sql` creates provider identity links and passkey credential storage.
2. `0003_webauthn_challenges.sql` creates one-time WebAuthn challenge storage.

Neither migration changes existing password hashes, users, sessions, roles, trading settings, or trading data. Do not run these migrations against production until the branch has passed review and the owner explicitly approves rollout.

## Verification and rollout status

The feature branch includes Google OAuth routes, passkey registration and authentication routes, passkey management and login UI, and a branch-only GitHub Actions workflow intended to run the existing tests and production build. The workflow's result must be checked before treating the implementation as validated.

Still required before production use:
- Confirm the CI run passes and resolve all type, build, and test failures.
- Exercise registration, login, replay rejection, expiry, duplicate credentials, and removal in a real PostgreSQL test environment.
- Test on Android Chrome and at least one desktop platform authenticator.
- Configure the real Google OAuth and WebAuthn environment values in the deployment provider.
- Obtain explicit approval before running either migration or deploying.

No production migration, deployment, or merge to `main` has been performed.
