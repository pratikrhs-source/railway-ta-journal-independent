# RAILWAY S&T – TRAVELLING ALLOWANCE JOURNAL GENERATOR

Independent Android application containing the complete React/Vite app inside the APK.

## Build APK (phone-friendly workflow)

1. Open the **Actions** tab in this repository.
2. Select **Build Independent Android APK**.
3. Tap **Run workflow** and confirm the `main` branch.
4. Wait for the workflow to finish with a green check.
5. Open the workflow run and download the artifact named `railway-ta-journal-independent-debug-apk`.
6. Extract the ZIP and install `app-debug.apk` on the Android phone.

The workflow builds the React app and packages its compiled files into the Android app. The APK does not load the Google AI Studio website and is designed to work offline after installation.

The PDF download bridge saves generated PDFs to the Android Downloads folder.

**Important:** This is a debug APK for testing. Verify form calculations, both PDF pages, Hindi text, and PDF saving on the phone before relying on it. Keep the AI Studio project published until the APK has been successfully built and tested.
