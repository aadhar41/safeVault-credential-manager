# ADR-SECURITY-001: Vault Key Management, Encryption & Storage Architecture (`SV-003`)

**Status:** Proposed (Milestone M0)  
**Target Stack:** React 18 + Vite 7 + Apache Capacitor 8 (Android WebView, `minSdk 24`, `targetSdk 36`)

---

## 1. Context

SafeVault currently serializes credentials and Base64 file attachments as plaintext JSON under `localStorage` key `safevault_credentials`. Per `docs/security/THREAT_MODEL.md` (`SV-002`), SafeVault requires authenticated encryption at rest, a master-password unlock lifecycle, encrypted backups, and zero data loss during upgrade from v1.x.

---

## 2. Cryptographic Decisions (Native Web Crypto API)

To avoid unverified third-party cryptographic primitives and keep bundle size minimal inside the Android WebView (`minSdk 24` supports Web Crypto `SubtleCrypto`), SafeVault will use browser-native **Web Crypto (`window.crypto.subtle`)**:

1. **Key Derivation Function (KDF):**
   - **Algorithm:** `PBKDF2` with `SHA-256`
   - **Iterations:** `600,000` (OWASP recommended baseline for PBKDF2-HMAC-SHA256)
   - **Salt:** `16` bytes (`128` bits) generated via `crypto.getRandomValues(new Uint8Array(16))` per vault initialization or master-password change.
   - **Derived Key:** `256`-bit non-extractable (`extractable: false`) `CryptoKey` used solely to wrap/unwrap the Vault Data Encryption Key (DEK).
2. **Key Hierarchy (KEK + DEK):**
   - **Key Encryption Key (KEK):** Derived from the user's Master Password via PBKDF2.
   - **Data Encryption Key (DEK):** Random `256`-bit `AES-GCM` key generated once at vault creation and stored wrapped (`wrapKey` / `unwrapKey`) by the KEK.
   - **Benefit:** Changing the Master Password only re-wraps the DEK with a new KEK and salt—it does not require re-encrypting every stored credential and attachment.
3. **Authenticated Encryption (AEAD):**
   - **Algorithm:** `AES-256-GCM`
   - **Nonce / IV:** Fresh `12`-byte (`96`-bit) random IV generated via `crypto.getRandomValues(new Uint8Array(12))` for **every** encryption write. Never reuse an IV under the same key.
   - **Tag Length:** `128` bits.

---

## 3. Storage & Legacy Migration Architecture

1. **Encrypted Vault Envelope (`safevault_vault_v2`):**
   - Replace plaintext `safevault_credentials` with an IndexedDB store (or structured encrypted envelope) containing:
     - `version`: `2`
     - `kdf`: `{ algorithm: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: "<base64>" }`
     - `wrappedDek`: `{ iv: "<base64>", ciphertext: "<base64>" }`
     - `vault`: `{ iv: "<base64>", ciphertext: "<base64>" }`
2. **Legacy Plaintext Migration (`SV-014`):**
   - On startup, check for legacy `localStorage.getItem('safevault_credentials')` when no v2 vault exists.
   - Prompt the user to create a Master Password, encrypt the parsed legacy records into `safevault_vault_v2`, read back and decrypt to verify record count matches, and **only then** remove `safevault_credentials` from `localStorage`.
3. **Lock Lifecycle (`SV-015`):**
   - Locking clears the in-memory `CryptoKey` references and decrypted credential state, resetting all password visibility toggles to hidden.

---

## 4. Consequences

- **Positive:** Uses audited, hardware-accelerated Web Crypto primitives built into Android System WebView with zero external native crypto build dependencies.
- **Trade-off:** PBKDF2 at 600,000 iterations introduces ~150–400 ms unlock latency on mid-range Android devices (acceptable on unlock; mitigated by KEK/DEK wrapping).
