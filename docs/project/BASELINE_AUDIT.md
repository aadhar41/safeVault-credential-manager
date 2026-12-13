# SafeVault Baseline Audit (`SV-001`)

**Audit Date:** 2026-12-13  
**Repository:** `aadhar41/safeVault-credential-manager`  
**Audited Branch:** `master` (via `docs/baseline-audit`)

---

## 1. Environment & Build Verification

| Check | Local Environment (`AADHAR-PC`) | GitHub Actions CI (`ubuntu-latest`) |
| :--- | :--- | :--- |
| **Node.js / npm** | `v22.16.0` / `11.7.0` | Node `22` (`actions/setup-node@v4`) |
| **Java / JDK** | Not configured (`JAVA_HOME` unset in UCRT64) | JDK `21` Temurin (`actions/setup-java@v4`) |
| **`npm ci`** | Pass (180 packages; 17 audit vulnerabilities reported) | Runs `npm install --include=dev` |
| **`npm run build`** | Pass (`dist/index.html` 0.52 kB, CSS 19.75 kB, JS 160.86 kB) | Runs `npm run build` |
| **`npx cap sync android`** | Pass (0.525s; requires `dist/` from `npm run build` first) | Runs `npx cap sync android` |
| **`assembleDebug` APK** | Blocked locally until `JAVA_HOME` is configured | Builds via `./gradlew assembleDebug` and uploads `SafeVault-Debug-APK` |

*Note:* `npm run build` emits a Node module-type warning (`MODULE_TYPELESS_PACKAGE_JSON`) because `postcss.config.js` uses ES module syntax while `package.json` omits `"type": "module"`.

---

## 2. Dependency & Package Findings (`package.json`)

- **Package Metadata:** `"name"` is still set to `"your-project-name"` (`version: "1.0.0"`, `license: "ISC"`). No standalone `LICENSE` file exists in the repository root.
- **Runtime Dependencies:**
  - `react`: `^18.2.0`
  - `react-dom`: `^18.2.0`
  - `lucide-react`: `^0.300.0`
- **Dev Dependencies:**
  - `@capacitor/android`: `^8.0.0`
  - `@capacitor/cli`: `^8.0.0`
  - `vite`: `^7.3.0`
  - `@vitejs/plugin-react`: `^5.1.2`
  - `tailwindcss`: `^4.1.18`, `@tailwindcss/postcss`: `^4.1.18`, `autoprefixer`: `^10.4.23`, `postcss`: `^8.5.6`
- **Test Script:** `"test": "echo \"Error: no test specified\" && exit 1"` (no test runner installed yet).

---

## 3. Application Source Findings (`src/App.jsx`)

- **Total Lines:** `560` lines (monolithic single-component architecture).
- **State & Storage:**
  - Lines `24–25` & `35–36`: Reads from and writes plain JSON directly to `localStorage` under the key `safevault_credentials` via `useEffect`.
  - Lines `28–32` & `40`: Local component state manages `searchQuery`, `view` (`'home'`, `'add'`, `'detail'`), `selectedItem`, `showPassword`, `isSecureMode`, and `formData`.
- **Trust Signals:**
  - Line `258`: Renders `{isSecureMode ? '● Encrypted' : '○ Unlocked'}` purely from a boolean UI toggle (`isSecureMode` defaults to `true`) with no underlying encryption.

---

## 4. Android & CI Configuration

- **Capacitor Config (`capacitor.config.json`):**
  - `appId`: `"com.example.app"`
  - `appName`: `"SafeVault Credential Manager"`
  - `webDir`: `"dist"`
- **Android Gradle (`android/app/build.gradle`):**
  - `applicationId`: `"com.example.app"`
  - `compileSdk`: `36`, `targetSdk`: `36`, `minSdk`: `24`
  - `sourceCompatibility`: `JavaVersion.VERSION_18`
- **CI Workflow (`.github/workflows/android.yml`):**
  - Triggers only on `push` to `[main, master]` (does not yet run on `pull_request`).
  - Sanitizes `org.gradle.java.home` from `android/gradle.properties` before running Gradle.
  - Does not currently run linting or `npm test`.

---

## 5. Summary of Baseline Gaps & Risks

1. **Critical — Plaintext Storage & Exports:** Credentials and Base64 attachments are stored as plain JSON in `localStorage` (`safevault_credentials`) and exported in plaintext.
2. **High — Misleading UI Badge:** Line `258` of `src/App.jsx` renders a decorative `"● Encrypted"` badge without backing encryption.
3. **High — Missing Test & PR Quality Gates:** `npm test` exits with an error, and `.github/workflows/android.yml` does not trigger on pull requests.
4. **Medium — Placeholder Identifiers & Metadata:** `applicationId` (`com.example.app`), package name (`your-project-name`), `"type": "module"` in `package.json`, and missing `LICENSE` file need cleanup before release.
5. **Low — Local Android Build Setup:** `JAVA_HOME` must be pointed to a local JDK (e.g., Android Studio JBR) to build APKs locally on Windows.
