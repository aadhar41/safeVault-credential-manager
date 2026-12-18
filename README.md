# Koshak Credential Manager

![Version](https://img.shields.io/badge/version-1.0.0-orange)
![Android](https://img.shields.io/badge/platform-Android-3DDC84?logo=android&logoColor=white)
![React](https://img.shields.io/badge/react-18.2.0-61DAFB?logo=react&logoColor=white)

Koshak is a mobile-first credential manager built with React and packaged for Android using Apache Capacitor. It provides a local interface for creating, searching, viewing, exporting, importing, and managing credential records and file attachments.

> [!WARNING]
> This version does not yet implement production-grade credential encryption. Credential data is currently stored in browser `localStorage` as plain JSON. The README description, UI labels, and README features should not be interpreted as proof that AES-256-GCM, Argon2, MFA, biometrics, or backend encryption are implemented.

## Table of Contents

- [Current Project Status](#current-project-status)
- [Implemented Features](#implemented-features)
- [Android Screenshots](#android-screenshots)
- [Technology Stack](#technology-stack)
- [Android Architecture](#android-architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running the Web App](#running-the-web-app)
- [Building the Android APK](#building-the-android-apk)
- [Available npm Scripts](#available-npm-scripts)
- [Data Storage](#data-storage)
- [Import and Export](#import-and-export)
- [Security Status](#security-status)
- [Roadmap](#roadmap)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

## Current Project Status

| Area | Status |
| :--- | :--- |
| React web interface | Implemented |
| Android packaging with Capacitor | Implemented |
| Credential create, search, view, and delete | Implemented |
| Password show/hide control | Implemented |
| Local persistence with `localStorage` | Implemented |
| File attachment upload, display, and download | Implemented |
| JSON backup export and import | Implemented |
| GitHub Actions debug APK build | Implemented |
| Automated tests | Not implemented |
| Credential encryption | Planned |
| Master password and key derivation | Planned |
| Biometrics and auto-fill | Planned |
| Backend database synchronization | Planned |

## Implemented Features

### Credential Management

- Add a credential with title, username, email, password, and notes.
- Store an optional Base32 TOTP secret or authenticator URI and generate a live code.
- Search credentials by title, username, or email.
- Open a credential detail view.
- Delete credentials.
- Temporarily reveal or hide a password.

### Persistence and Attachments

- Load saved credentials from `localStorage` when the app starts.
- Save credential changes to `localStorage`.
- Upload one or more files to a credential.
- Store uploaded file content as Base64 data URLs.
- Download an attached file from the detail screen.

### Backup and Restore

- Export credentials to a dated JSON file.
- Use the browser Web Share API when available.
- Fall back to a traditional download or clipboard copy.
- Import credentials from a `.json` backup file.
- Merge imported credentials with existing credentials after confirmation.

### Mobile Interface

- Mobile-first responsive layout.
- Android safe-area spacing.
- Fixed credential creation button.
- Three app views: list, add, and detail.
- Floating mobile-style interface with Koshak branding.

## Android Screenshots

| Credential List | Add Credential | Credential Details |
| :---: | :---: | :---: |
| ![List](public/screens/list.jpg) | ![Add](public/screens/add.jpg) | ![Details](public/screens/details.jpg) |

## Technology Stack

| Area | Technology |
| :--- | :--- |
| UI framework | React 18.2.0 |
| JavaScript syntax | JavaScript and JSX |
| Build tool | Vite 7.3.0 |
| Styling | Tailwind CSS 4.1.18 and CSS |
| Icons | Lucide React |
| Android bridge | Apache Capacitor 8.0.0 |
| Native Android entry point | Java |
| Android build system | Gradle |
| Android UI support | AndroidX |
| Android automation | GitHub Actions |

Koshak is a **React web application wrapped in an Android WebView**, not a React Native or Expo application.

## Android Architecture

```text
React / JSX interface
        |
        v
Vite build output (dist/)
        |
        v
Apache Capacitor
        |
        v
Java MainActivity (BridgeActivity)
        |
        v
Android WebView / APK
```

Key native Android files:

- [MainActivity.java](android/app/src/main/java/com/example/app/MainActivity.java)
- [AndroidManifest.xml](android/app/src/main/AndroidManifest.xml)
- [Android app build configuration](android/app/build.gradle)
- [Capacitor configuration](capacitor.config.json)

The Android package currently uses:

- Minimum SDK: 24
- Target SDK: 36
- Compile SDK: 36
- Java compatibility: Java 18
- Package/application ID: `com.example.app`

## Project Structure

```text
safeVault-credential-manager/
├── .github/workflows/android.yml
├── android/
│   ├── app/src/main/
│   └── app/build.gradle
├── public/screens/
├── src/
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── capacitor.config.json
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
└── vite.config.js
```

The complete application UI and state management are in [src/App.jsx](src/App.jsx).

## Prerequisites

For web development:

- Node.js 18 or newer
- npm

For Android builds:

- JDK 18 or newer
- Android SDK
- Android build tools supporting SDK 36
- Android Studio or a compatible Gradle environment

The GitHub Actions workflow currently uses Node.js 22 and JDK 21.

## Installation

```bash
git clone https://github.com/aadhar41/safeVault-credential-manager.git
cd safeVault-credential-manager
npm ci
```

Use `npm install` instead of `npm ci` if you need to update the npm lockfile.

## Running the Web App

```bash
npm run dev
```

Vite will print the local development URL in the terminal.

## Building the Android APK

Build the web assets and copy them into the Android project:

```bash
npm run build
npx cap sync android
```

Build a debug APK:

```bash
cd android
./gradlew assembleDebug
```

On Windows, use:

```powershell
cd android
.\gradlew.bat assembleDebug
```

The debug APK is generated under:

```text
android/app/build/outputs/apk/debug/
```

The GitHub Actions workflow in [.github/workflows/android.yml](.github/workflows/android.yml) builds the Android project and uploads a debug APK artifact.

## Available npm Scripts

| Command | Function |
| :--- | :--- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the web app into `dist/` |
| `npm test` | Placeholder only; currently no test suite is configured |

## Data Storage

Credential records are stored under the browser local-storage key:

```text
safevault_credentials
```

The application serializes all credentials to JSON and writes the JSON to `localStorage`. Deleting an entry or saving a new entry updates this value.

Attached files are converted to Base64 data URLs, making them part of the same browser-stored JSON payload. Clearing browser/WebView storage removes the data.

> [!IMPORTANT]
> Browser storage is not an encrypted credential database. Anyone with access to the device, backup, debugging tools, or WebView storage may be able to read the stored records.

## Import and Export

Exports contain the plain credential objects, including usernames, passwords, notes, and attachment Base64 URLs.

Import accepts a JSON array, asks for confirmation, and adds the imported records before the existing records. Invalid JSON is rejected with an error message.

Export behavior depends on the Android WebView/browser:

1. Try to share a file.
2. Try to share plain text.
3. Fall back to browser download.
4. Fall back to clipboard copy.

## Security Status

The following areas are **not implemented**:

- AES-256-GCM encryption
- Argon2 or another password-based key derivation function
- Master-password unlocking
- Encrypted browser or native database storage
- TOTP or hardware-key MFA
- Fingerprint or Face ID authentication
- Android credential auto-fill
- Backend synchronization
- RSA-4096 credential sharing
- Audit logging
- Cloud backups

The “Encrypted” badge in the interface is a visual UI state only; it does not indicate that stored data has been encrypted.

Before treating this app as a secure credential manager, implement and test a documented encryption and key-management architecture.

## Roadmap

- [ ] Add a real master-password unlock flow.
- [ ] Implement password-based key derivation and authenticated encryption.
- [ ] Move sensitive data to an encrypted native or browser database.
- [ ] Validate and constrain imported JSON data.
- [ ] Add fingerprint/Face ID support.
- [ ] Add Android auto-fill integration.
- [ ] Add automated unit and UI tests.
- [ ] Add end-to-end backup encryption.
- [ ] Add audit logs and secure deletion.
- [ ] Add a backend and optional cloud synchronization only if required.
- [ ] Establish a meaningful release and version policy.

## Testing

No automated test files or test framework are currently configured. `npm test` is a placeholder and does not execute a test suite.

The Android project contains generated example JUnit and Espresso test files, but they have not been configured as an application-specific test suite.

## Troubleshooting

### Gradlew cannot find Java

Set `org.gradle.java.home` in the local Gradle environment or remove the Windows-specific Java path if it is inherited from `android/gradle.properties`.

### Android build fails with SDK errors

Install Android SDK 36 and verify that Android Studio or the command-line SDK manager provides the required build tools.

### Local credentials disappear

Check whether the Android WebView cleared app storage, browser storage, or app data. This app stores credentials in `localStorage`.

### Export does not download

Some Android WebViews restrict downloads or file sharing. The app attempts multiple fallbacks, including the Web Share API and clipboard copy.

## Contributing

Contributions are welcome. Please keep credential-security claims aligned with actual implementation and test major changes before submitting them.

Before contributing:

1. Add a focused issue describing the change.
2. Do not commit credentials or personal data.
3. Do not describe unimplemented functionality as complete.
4. Run `npm run build` and verify Android sync/build results for native changes.

## License

The root [package.json](package.json) declares the ISC license. No standalone `LICENSE` file is currently present, and there is no separate license text in the repository.
