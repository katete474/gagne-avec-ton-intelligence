# ALBERT-KA — Android phone server prototype

This is an isolated experiment. It does not replace or modify the production web app, Supabase, or any existing publication.

## Current prototype scope
- Native Android application scaffold (Android 6.0+).
- Foreground service hosting a local HTTP API on port 8080.
- `GET /health` for a basic status check.
- `POST /upload` accepts one raw video body only when Content-Length is at most 50 MiB; larger uploads are rejected.
- Video files are placed in the app's private external Movies/ALBERT-KA directory. This is app-specific storage, not the public gallery.
- The phone's available storage (the device has about 65 GB total according to the owner) is the overall capacity constraint, not 50 MB.

## Important limitations
- This first version is only a local-network technical test, not a public production server.
- It has no user accounts, authentication, authorization, TLS, database of profiles/posts/comments/likes/messages, backup, or upload UI yet. Do not expose port 8080 to the Internet.
- Local Wi-Fi access requires both phones on the same network. Mobile operators may block inbound Internet connections through CGNAT; public access needs a separately designed secure tunnel or relay.
- Android battery and background restrictions can stop a phone service. Keep the phone powered during tests.
- No production migration or data deletion is included.

## Build
Open this directory as an Android Gradle project in Android Studio, or use the repository's GitHub Actions build workflow when added. Review permissions and run on a test device before any wider use.

Build automation: the GitHub Actions workflow installs Android platform 35 and build-tools 35.0.0, then creates a debug APK artifact.
