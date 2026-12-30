# Playtesting

All commands are PowerShell, run from the project root.

**One-time setup:** if you see "running scripts is disabled on this system", run this, answer `Y`, then retry:

`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

## Browser

1. `npm install` (first time, or after dependencies change)
2. `npx expo start --web`
3. Open http://localhost:8081 if it doesn't open by itself.
4. Press `F12`, then `Ctrl+Shift+M`, and pick a phone size.
5. Play. Code changes reload automatically; `r` in the terminal forces it.
6. `Ctrl+C` to stop.

Saves live in the browser. Clear the site's data to start fresh.

## Automated checks

1. `npm test`
2. `npx tsc --noEmit`

## APK: build on this PC

1. Close memory-hungry apps.
2. `$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"`
3. `$env:NODE_ENV = "production"`
4. `cd android`
5. `.\gradlew assembleRelease` (the first run is slow)
6. `cd ..`
7. `New-Item -ItemType Directory -Force .builds; Copy-Item android\app\build\outputs\apk\release\app-release.apk .builds\`

APK: `.builds\app-release.apk`

If it runs out of memory: `.\gradlew assembleRelease --no-daemon --max-workers=2`

## APK: build in the cloud (if the local build fails)

Needs a free Expo account.

1. `npx eas-cli login`
2. `npx eas-cli build -p android --profile preview`
3. Download the APK from the link it prints.

## Install on Android

**Without a cable**

1. Send the APK to the phone (Google Drive, email, etc.).
2. Tap it, allow "Install unknown apps" when asked, then **Install**.

**With USB**

1. Phone: Settings > About phone > tap **Build number** 7 times.
2. Phone: Settings > Developer options > turn on **USB debugging**.
3. Plug in and accept the prompt on the phone.
4. `& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r .builds\app-release.apk`

## Notes

- Local builds are signed with the debug key: fine for playtesting, not for the Play Store.
- Local and cloud builds use different keys. To switch between them, uninstall first, which **deletes the phone's saves** (export them first).
