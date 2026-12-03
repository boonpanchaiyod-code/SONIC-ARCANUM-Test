# Sonic Arcanum Pro — Android Native & Web PWA Studio

## 1. Native Android Application (Kotlin + Jetpack Compose)
- **Package**: `com.sonicarcanum.pro`
- **Stack**: Kotlin `2.0.21`, Jetpack Compose (BOM `2024.11.00`), Android Gradle Plugin `8.7.3`, Gradle `8.9`, JDK `17`, Android SDK `35` (`minSdk 26`).
- **Audio & DSP Modules**:
  - `AudioRecorderEngine.kt`: Native `AudioRecord` capture probing `192 kHz / 96 kHz / 48 kHz / 44.1 kHz` with runtime `RECORD_AUDIO` permission checks.
  - `YinPitchDetector.kt`: Local YIN (CMNDF) + Parabolic Interpolation pitch detection, Crest-Factor transient guard, Median+EMA `PitchStabilizer`, and `SustainedNoteLocker`.
  - `NoteMapper.kt`: Maps 16 Hz – 94,000 Hz across Octave 0–12 (Notes C–B) and resonance tiers.
  - `SonicArcanumScreen.kt`: Phone-responsive dark studio Compose UI with live waveform canvas, sustained hold controls, and DSP sliders.

### Build Locally
Requires JDK 17, Android SDK 35, and Gradle 8.9:
```bash
gradle testDebugUnitTest
gradle lintDebug
gradle detekt
gradle assembleDebug
```

## 2. GitHub Actions CI/CD & Downloading Debug APK
See [WORKFLOWS.md](./WORKFLOWS.md) for the complete 5-workflow automation suite under `.github/workflows/`.
Once pushed to `boonpanchaiyod-code/sonic-arcanum-pro-android`, open the **Actions** tab → **Android CI & Debug APK** → download **`sonic-arcanum-pro-debug-apk`** from **Artifacts**.

## 3. Vocal Safety
Use a comfortable vocal range. Stop immediately if you experience pain, hoarseness, or vocal fatigue. Pitch readings are acoustic estimates, not medical assessments.
