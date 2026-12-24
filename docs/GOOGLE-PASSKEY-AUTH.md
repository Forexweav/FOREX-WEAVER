# Google sign-in and passkeys

This feature adds provider identity links and WebAuthn passkey credential storage to the existing PostgreSQL database. It does not store biometric data: fingerprint/face/PIN verification remains on the user's device and the server stores only the public-key credential.

## Configuration

Set these server-only environment variables in the deployment environment:

- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: OAuth client credentials from a Google Cloud OAuth client configured for the exact callback URL `{APP_URL}/api/auth/google/callback`.
- `WEBAUTHN_RP_ID`: the app's hostname only (no scheme or path).
- `WEBAUTHN_RP_NAME`: user-visible relying-party name.
- `WEBAUTHN_ORIGIN`: exact HTTPS origin of the deployed app (HTTP is suitable only for localhost development).

Never expose the Google client secret in client-side code or commit real credentials.

## Account linking safety

The current implementation uses the server-side OAuth authorization-code flow, state validation, S256 PKCE, and Google UserInfo over the returned access token; it requires Google to report a verified email. Do not silently attach a Google identity to an existing account solely because an email string matches. Linking requires an active Forex Weaver session plus a fresh password check (five-minute, user-bound, HMAC-signed proof). If a Google email matches an existing account, require the user to sign in to that account first, then explicitly link Google from account settings.

## Passkeys

Use WebAuthn registration and authentication challenges with short expiry, single-use challenge consumption, origin/RP-ID verification, user verification required, and signature-counter / credential checks. The server must never receive or store fingerprint images/templates. On Android, the platform authenticator may use fingerprint, face, or device PIN depending on device configuration.

## Rollout

1. Apply the additive `0002_google_accounts_passkeys.sql` migration in a controlled environment.
2. Configure `APP_URL`, `AUTH_REAUTH_SECRET`, Google OAuth credentials, and the exact callback URL.
3. Complete and test WebAuthn challenge flows and passkey device management.
4. Add safe passkey recovery and removal flows.
5. Run build, automated security/regression tests, and Android Chrome tests before enabling in production.

The database migration is additive; existing password hashes, users, sessions, roles and trading settings are not changed.


## Current implementation checkpoint

The feature branch now includes the first Google OAuth slice:

- `/api/auth/google/start` begins the Google authorization-code flow with a random, HttpOnly, short-lived state cookie and S256 PKCE verifier.
- `/api/auth/google/callback` exchanges the code server-side and retrieves the verified Google profile from Google's UserInfo endpoint over TLS.
- Existing users can connect Google only while already signed in from Account settings.
- A Google identity can belong to only one Forex Weaver account. Matching email addresses are never silently linked.
- Google sign-in creates the normal Forex Weaver session only for an identity already linked to that user.
- If an identity is not linked, the user is directed to sign in with their existing password and connect it explicitly. New Google-only account creation is not enabled in this first slice.

Configure `APP_URL` to the canonical HTTPS application origin, set `AUTH_REAUTH_SECRET` to a fresh random secret (for example, `openssl rand -hex 32`), and register the exact redirect URI `{APP_URL}/api/auth/google/callback` in Google Cloud Console. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` only in the hosting provider's secret environment settings; never commit real values.

Passkey registration and assertion verification are not enabled yet. The database table is only the storage foundation; it must not be presented as fingerprint login until server-side WebAuthn challenge verification, origin/RP checks, replay protection, credential counter handling, and device-management tests are implemented. No biometric data is sent to or stored by Forex Weaver; the device authenticator performs the biometric check locally.

This branch has not been deployed and its migration has not been run against production. Complete dependency-lockfile updates and automated build/security tests before release.


## One-time WebAuthn challenge storage

The additive `webauthn_challenges` table stores only a SHA-256 hash of each random challenge, its purpose, optional user binding, expiry, and consumption timestamp. Verification must atomically consume an unexpired, unused challenge before accepting a WebAuthn response. The raw challenge is never persisted. Challenges are short-lived and should be periodically pruned after expiry. The migration is additive and does not change existing account or trading data.

The server helper in `src/lib/webauthn-challenges.ts` generates 256-bit random challenges, stores only their SHA-256 hashes, binds them to a purpose and (when applicable) a user, and consumes them with one atomic conditional update. Registration and authentication endpoints must call `consumeWebAuthnChallenge()` only after cryptographic response verification has succeeded, and must reject the response if consumption returns `false`. This ensures failed verification does not burn a legitimate challenge while still preventing replay after a successful verification.
