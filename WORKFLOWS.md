# Sonic Arcanum Pro — GitHub Actions CI/CD Guide

คู่มือการใช้งาน GitHub Actions Automation Suite สำหรับโปรเจกต์ **Sonic Arcanum Pro (Android Native — Kotlin & Jetpack Compose)** ใน Repository `boonpanchaiyod-code/sonic-arcanum-pro-android`

## รายการ Workflows ทั้งหมด (5 Workflows)

| ไฟล์ Workflow | หน้าที่ | เงื่อนไขการทำงาน (Trigger) |
|---|---|---|
| `.github/workflows/01-android-ci.yml` | รัน Unit Tests (`testDebugUnitTest`), Android Lint (`lintDebug`), Build Debug APK (`assembleDebug`), สรุปสาเหตุเมื่อพัง และอัปโหลด APK/Reports | `push` และ `pull_request` เข้า `main` |
| `.github/workflows/02-code-quality-detekt.yml` | ตรวจสอบคุณภาพโค้ด Kotlin ด้วย Detekt (`1.23.8`) ตามกฎใน `config/detekt/detekt.yml` | `push` / `pull_request` ที่แก้ไฟล์ `.kt` หรือ `.kts` |
| `.github/workflows/03-security-codeql-and-deps.yml` | ส่ง Dependency Graph (`gradle/actions/dependency-submission`) และสแกนความปลอดภัยด้วย CodeQL (`java-kotlin`) | `push`, `pull_request` และตั้งเวลาทุกวันจันทร์ 06:00 UTC |
| `.github/workflows/04-manual-apk-build.yml` | สั่ง Build APK ด้วยตัวเองจากหน้าเว็บ GitHub (เลือก `debug` หรือ `release-unsigned`) | `workflow_dispatch` (กดปุ่ม Run workflow) |
| `.github/workflows/05-release-drafter.yml` | สร้าง **Draft Release** เตรียมเผยแพร่ (และเซ็นชื่อ Release APK อัตโนมัติเมื่อมี GitHub Secrets ครบ) | เมื่อ Push Git Tag รูปแบบ `v*.*.*` เช่น `v1.0.0` |

## ความปลอดภัยที่ใช้
- **Full Commit SHA Pinning**: Action ภายนอกทุกตัว (`actions/checkout`, `actions/setup-java`, `gradle/actions`, `actions/upload-artifact`, `github/codeql-action`, `softprops/action-gh-release`) ถูกตรึงด้วย Commit SHA แบบเต็ม 40 ตัวอักษร
- **Minimal `GITHUB_TOKEN` Permissions**: กำหนดสิทธิ์ `contents: read` เป็นค่าพื้นฐาน และเปิด `security-events: write` / `contents: write` เฉพาะ Job ที่จำเป็น
- **No Unapproved Public Release**: Workflow `05-release-drafter.yml` ตั้งค่า `draft: true` เสมอ ผู้ดูแลต้องตรวจสอบและกด Publish Release เอง
- **Signing Secrets** (ตัวเลือกสำหรับ Release Signed APK): ตั้งค่าใน *Settings → Secrets and variables → Actions*:
  - `ANDROID_KEYSTORE_BASE64`
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`

## วิธีดาวน์โหลดไฟล์ `.apk` จาก GitHub Actions
1. เปิด Repository `boonpanchaiyod-code/sonic-arcanum-pro-android` บน GitHub
2. คลิกแท็บ **Actions** ด้านบน
3. เลือก Workflow **Android CI & Debug APK** (หรือ **Manual APK Build**) ที่รันผ่านเป็นสีเขียว ✅
4. เลื่อนลงไปที่ส่วน **Artifacts** ด้านล่างของหน้านั้น
5. กดดาวน์โหลด **`sonic-arcanum-pro-debug-apk`** แล้วแตกไฟล์ `.zip` เพื่อติดตั้งไฟล์ `.apk` ลงบนมือถือ Android
