# Android Autofill Evaluation & Implementation Plan (SV-019)

## Status
- **Issue:** `#18` (`SV-019`)
- **Milestone:** M4 — Backup & Android
- **Decision:** Deferred to post-v1.0 native Android module (`koshak-autofill-service`)

## Why Deferred from WebView v1.0
Koshak v1.0 uses a local-first Web Crypto (`PBKDF2-SHA256` + `AES-256-GCM`) architecture inside a Capacitor WebView. Implementing Android's native `AutofillService` requires:
1. A Kotlin/Java service extending `android.service.autofill.AutofillService` declared in `AndroidManifest.xml` with `BIND_AUTOFILL_SERVICE`.
2. An XML configuration resource (`res/xml/autofill_service.xml`) defining compatibility packages and settings activity.
3. A secure native bridge (Android Keystore + `EncryptedSharedPreferences` or SQLCipher) so the native service can query matching domain/package records **without** keeping the unencrypted vault in memory.

## Planned Architecture (v1.1)
- **Trigger:** Android OS sends `FillRequest` with `AssistStructure` view nodes (`autofillHints` for `username`/`password`).
- **Auth Gate:** Prompt `BiometricPrompt` before unlocking the index via Android Keystore (`SV-017`).
- **Response:** Return `FillResponse` containing only the matched credential's `Dataset`.
- **Save Flow:** Handle `SaveRequest` by passing new credentials through the Capacitor bridge into the AES-256-GCM vault.

## Security Guardrails
- Never expose plaintext passwords in `AutofillService` logs or unencrypted caches.
- Enforce `FLAG_SECURE` on the unlock prompt overlay.
- Restrict autofill dataset matching strictly to verified package names or HTTPS origins.
