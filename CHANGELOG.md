# Changelog

All notable changes to **Koshak Credential Manager** are documented in this file.

## v1.0.0 — Initial Encrypted Release (December 2026)

### Security & Cryptography (M3 / M5)
- **AES-256-GCM Vault Storage (`SV-014`, `SV-015`):** Local-first PBKDF2-SHA256 + AES-256-GCM encryption with seamless legacy SafeVault migration and lock/unlock lifecycle.
- **Encrypted Backup & Restore (`SV-016`):** Password-protected `.koshak` JSON export/import.
- **Auto-Lock & Clipboard Protection (`SV-018`):** Inactivity timeout, immediate background locking, and clipboard auto-clear.
- **Password Generator (`SV-011`):** Cryptographically secure generator with live strength meter.
- **TOTP 2FA Authenticator (`SV-021`):** Offline RFC 6238 HMAC-SHA1 code generator with 30-second countdown.
- **Security Audit Dashboard (`SV-020`):** On-device scanner for weak passwords, reused passwords, and missing 2FA.

### UX & Vault Workflows (M1 / M2)
- **Design Tokens & Brand Identity (`SV-004`):** Midnight navy (`#0E1726`) and champagne-gold (`#D6BA82` / `#EFE0B9`) theme with interlocking K-Shield SVG logo.
- **Primary Navigation & Home Overview (`SV-005`, `SV-006`):** Sticky bottom navigation bar and live Vault Overview summary strip.
- **Editing, Favorites & Sorting (`SV-007`, `SV-009`):** Inline editing, favorites pinning, and multi-mode sorting.
- **Categories, Tags & Search Filters (`SV-008`, `SV-010`):** Multi-facet filtering and tag search.
- **Archive & Recoverable Trash (`SV-012`):** Safe archiving and soft-delete trash with restore/purge.

### Android Integration (M4)
- **Biometric Unlock (`SV-017`):** Platform authenticator integration with graceful Master Password fallback.
- **Android Autofill Evaluation (`SV-019`):** Documented v1.1 native `AutofillService` architecture.
