# Google Play Store Release Preparation & Compliance Guide

## 1. Release Readiness Summary (Honest Status)
- **What Is Ready in Repository**:
  - Clean modular Kotlin + Jetpack Compose Android project (`minSdk 26`, `targetSdk 35`, `compileSdk 35`).
  - `isMinifyEnabled = true`, `isShrinkResources = true`, ProGuard keep rules configured.
  - Runtime `RECORD_AUDIO` permission handling with explicit consent notice, non-blocking offline fallback (`Sweep Simulation` & pure touch gameplay), and `<uses-feature android:name="android.hardware.microphone" android:required="false" />`.
  - Automated CI/CD workflows (`01-android-ci.yml`, `02-code-quality-detekt.yml`, `03-security-codeql-and-deps.yml`, `04-manual-apk-build.yml`, `05-release-drafter.yml`) with **AAB bundle support** ready for Play Console internal testing.
- **What Cannot Be Completed Inside This Container**:
  - Android SDK / JDK / Gradle are not installed inside the web container runtime, so `assembleRelease` / `bundleRelease` / `testDebugUnitTest` / `lintDebug` / `detekt` execute on **GitHub Actions (`ubuntu-latest`)** or your local Android Studio installation rather than inside this container.
  - Play Store publication requires your own **Google Play Console Developer Account**, hosted **Privacy Policy URL**, **Release Upload Keystore** (never share keystore passwords or `.jks` secrets in chat), **Store Graphics** (512x512 icon, 1024x500 feature graphic, phone screenshots), and Google Play Console review.

---

## 2. Google Play Store Listing Copy

- **App Title (<= 30 chars)**: `Sonic Arcanum Runner`
- **Short Description (<= 80 chars)**: `Fast 9:16 arcane action runner & boss raid RPG with optional voice pitch magic.`
- **Full Description**:
  > Enter the Arcane Sanctum and sprint through ancient runic ruins in **Sonic Arcanum Runner** — a portrait action runner and boss-raid RPG featuring responsive arcade combat and optional acoustic voice-reactive skills.
  >
  > **Key Features**
  > - **Fast Runner-to-Boss Combat**: Auto-run or dash across fractured stone corridors, jump shockwaves, phase-dash void orbs, and challenge the Violet Colossus & EP12 Abyssal Sovereign.
  > - **4 Guardian Heroes & Classes**: Switch between Ignis Vael, Aurelia Lumis, Noctis Vael, and Lyris Bloom with customizable classes, weapons, relics, and upgradeable skills.
  > - **3 Core Modes + Raid Frontier**: Compete in Race rankings (`1ST–4TH`), coordinate Team bursts, or endure escalating Survival waves.
  > - **Optional Sonic Arcanum Studio**: Toggle on-device microphone pitch detection (16 Hz – 94 kHz YIN DSP with transient spike protection) to inspect your vocal note/octave or charge Resonance Overdrive — or keep mic off and play 100% with touch controls.
  > - **Offline-First & Private**: Progress saves locally on your device. Microphone audio is analyzed in real time in memory only and is never recorded, uploaded, or shared.

---

## 3. Data Safety & Permissions Declaration

| Permission / Data Type | Collected? | Shared? | Purpose & Behavior |
|---|---|---|---|
| `android.permission.RECORD_AUDIO` | Processed **in-memory on device only** | **No** | Optional feature (`required="false"`). Used only when the user taps Start Mic in the Sonic Studio or enables Voice-Reactive mode. No audio files are saved or transmitted to any server. |
| Game Progress (Gold, Gems, Quests, Loadout) | Stored locally (`SharedPreferences`) | **No** | Offline save state on user device. Can be cleared anytime from Settings or Android App Info. |
| Prototype Sign-In Profile | Local mock/guest profile only | **No** | Labeled clearly in-app as **Offline Prototype Profile** (no external auth server or analytics SDKs). |
| Network / Ads / Tracking SDKs | **None** | **No** | Zero third-party ad SDKs, zero analytics trackers, zero `INTERNET` permission required. |

---

## 4. Generating Signed `.aab` for Google Play Console

1. Generate a private upload keystore locally (never commit `.jks` to Git):
   ```bash
   keytool -genkeypair -v -keystore arcanum-upload.jks -alias arcanum_upload \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Add base64 keystore + passwords to **GitHub Repository Settings -> Secrets and variables -> Actions**:
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
3. Build Android App Bundle locally or via CI:
   ```bash
   gradle testDebugUnitTest lintDebug detekt bundleRelease
   ```
4. Upload `app/build/outputs/bundle/release/app-release.aab` to **Google Play Console -> Testing -> Internal testing** before promoting to Production.
