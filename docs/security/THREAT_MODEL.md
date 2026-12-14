# SafeVault Threat Model & Security Requirements (`SV-002`)

**Document Status:** Baseline Draft (Milestone M0)  
**Target Architecture:** React 18 + Vite 7 + Apache Capacitor 8 (Android WebView, `minSdk 24`, `targetSdk 36`)

---

## 1. Protected Assets

| Asset ID | Asset | Sensitivity | Current State (Baseline) | Target State |
| :--- | :--- | :--- | :--- | :--- |
| **A-01** | Stored credentials (passwords, notes, usernames/emails) | Critical | Plaintext JSON in `localStorage` (`safevault_credentials`) | Authenticated ciphertext (AES-256-GCM) at rest |
| **A-02** | File attachments | High | Base64 data URLs inside plain JSON | Encrypted binary/payload storage with size limits |
| **A-03** | Master password & derived encryption keys | Critical | Not implemented | Derived in memory via KDF; zeroized on lock |
| **A-04** | Exported backup files | Critical | Plaintext `.json` via Web Share / download / clipboard | Encrypted, integrity-authenticated backup archive |
| **A-05** | Clipboard contents (copied passwords) | High | Unmanaged system clipboard | Auto-cleared after configurable timeout where supported |

---

## 2. Trust Boundaries

1. **TB-1 — React UI & In-Memory State:** Holds decrypted credential fields only while the vault is explicitly unlocked. Must never log secrets to `console`, crash telemetry, or analytics.
2. **TB-2 — WebView Runtime / Persistent Storage:** Boundary between volatile JS memory and persistent device storage (`localStorage`, IndexedDB, or native SQLite). Only authenticated ciphertext and non-secret KDF parameters (salt, iterations/memory cost, IV/nonce) may cross into persistent storage.
3. **TB-3 — Capacitor Bridge & Native Android OS:** Boundary between WebView JS and Android APIs (BiometricPrompt, Keystore, ClipboardManager, FileProvider/Share sheet, `FLAG_SECURE` screen capture protection).
4. **TB-4 — External Backup Files & Import Parser:** Boundary between the app and untrusted external storage or user-selected `.json` files. Imported payloads must be decrypted, authenticated, schema-validated, and size-bounded before state hydration.

---

## 3. Threat Scenarios & Mitigations

| ID | Threat | Attack Vector | Mitigation Requirement |
| :--- | :--- | :--- | :--- |
| **T-01** | Offline storage extraction | Physical device access, ADB backup, or WebView data inspection reads `safevault_credentials` | Encrypt vault payload with AES-256-GCM using a key derived from the Master Password (`SV-013`). |
| **T-02** | Backup file exposure | Exported `.json` stored in Downloads, cloud drive, or copied to clipboard is read by other apps | Encrypt all backup exports with a user-supplied or master key; remove plaintext clipboard full-vault fallback (`SV-016`). |
| **T-03** | Unattended unlocked device | User leaves app open or switches apps without locking | Implement inactivity auto-lock and Android `appStateChange` background lock, clearing in-memory keys and masking revealed fields (`SV-015`, `SV-018`). |
| **T-04** | Backup tampering or corruption | Modified ciphertext or malformed JSON causes silent data corruption or UI crash | Use AEAD (AES-256-GCM) authentication tags to reject tampered ciphertext and strict schema validation on import (`SV-016`). |
| **T-05** | Shoulder surfing / screen capture | Screen recording or recent-apps thumbnail captures visible passwords | Mask passwords by default; re-mask on navigation/lock; apply `FLAG_SECURE` on sensitive Android views (`SV-007`, `AND-003`). |
| **T-06** | Clipboard sniffing | Third-party apps or keyboard history read copied passwords | Copy only individual fields on explicit user action and clear clipboard after timeout where supported. |
| **T-07** | Legacy plaintext data loss | Upgrade from v1.x deletes or orphans existing `safevault_credentials` | Detect legacy plaintext store, require Master Password creation, verify encrypted write & record count before deleting plaintext (`SV-014`). |

---

## 4. Out-of-Scope Assumptions

- **Rooted / Compromised OS:** If the Android OS kernel or WebView process is actively compromised by root malware or memory-dumping instrumentation while the vault is unlocked, confidentiality of in-memory keys cannot be guaranteed.
- **Forgotten Master Password:** Because SafeVault is local-first with zero server key escrow, losing the Master Password (without a valid backup and password) permanently prevents decryption.

---

## 5. Security Acceptance Criteria

1. No plaintext secret values exist in persistent storage after `SV-013` and `SV-014` are completed.
2. Every encryption operation uses a unique, cryptographically random IV/nonce (`crypto.getRandomValues`).
3. Incorrect passwords or 1-bit ciphertext/tag modifications fail cleanly without modifying vault state.
4. UI security indicators accurately reflect actual cryptographic state (no decorative security badges).
