# Sonic Arcanum Pro — Android

Native Android rebuild of the Omega Note Ascension browser prototype.

## Stack
- Kotlin + Jetpack Compose
- Android AudioRecord microphone capture
- Local YIN pitch detection (audio is not uploaded)

## Build
Requires JDK 17, Android SDK 35, and Gradle 8.9.

```bash
gradle assembleDebug
gradle testDebugUnitTest
```

GitHub Actions builds the debug APK and runs unit tests on pushes and pull requests to `main`.

## Current status
This is the initial native foundation. It has not yet been built or tested on a physical Android device. The original browser prototype remains unchanged in its own repository.

## Vocal safety
Use a comfortable range. Stop if you experience pain, hoarseness, or fatigue. Pitch readings are estimates, not a medical or professional vocal assessment.
