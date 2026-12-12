# KruGo Android beta
An Android Trusted Web Activity (TWA) backed by the existing HTTPS beta, not a native rewrite. The current accounts, server, design, and web push implementation are reused. Requires Android 7.0 or later and a current TWA-capable browser (Chrome recommended). Internet required. Do not collect real personal data in this private technical pilot.

## Build
GitHub Actions builds a non-debuggable release APK, verifies its signature with apksigner, and exports its SHA-256 checksum, public certificate fingerprint, and Digital Asset Links JSON. No private signing keys enter Git or the uploaded artifacts.

For an initial install-only pilot, CI uses a temporary signing key when no permanent key is configured. This key is destroyed after the job: a different key cannot update that APK in place. Do not distribute successive ephemeral builds as updates. Before broad beta distribution, the owner must generate and securely back up a permanent signing key, then configure the repository Actions secrets KRUGO_ANDROID_KEYSTORE_B64 and KRUGO_ANDROID_KEYSTORE_PASSWORD. The keystore must be PKCS12 with alias krugo and the same key/store password. Increase versionCode for each permanent release.

## Website association
Publish the generated assetlinks.json at https://krugo-beta-tzyr.onrender.com/.well-known/assetlinks.json after checking the public fingerprint against the signed APK. Until then Chrome shows a Custom Tab with its address bar. Do not bypass Digital Asset Links verification. Once verified, the browser provides full-screen TWA and supported notification delegation. Phone notification permission is still required. Actual notification delivery while the app is closed needs a physical Android test; server sleep can delay notifications. This build is not a native FCM integration.

## 0.1.1 launcher repair
Includes the browser helper's ManageDataLauncherActivity, a matching gradient launcher icon with adaptive masking, and an HTTPS preflight with retry UI for unavailable/cold-starting servers. A real device launch and notifications still require verification. The exact original crash remains unconfirmed without device logs.
