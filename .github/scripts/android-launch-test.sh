#!/usr/bin/env bash
set -euo pipefail
adb install dist/KruGo-beta.apk
adb shell pm list packages | grep -q '^package:com.android.chrome'
adb logcat -c
adb shell svc wifi disable
adb shell svc data disable
adb shell cmd connectivity airplane-mode enable
adb shell am start -W -n app.krugo.beta/.KruGoLauncherActivity
ready=0
for i in $(seq 1 45); do
  adb shell uiautomator dump /sdcard/krugo-ui.xml >/dev/null 2>&1 || true
  if adb shell cat /sdcard/krugo-ui.xml 2>/dev/null | grep -q 'Try again'; then ready=1; break; fi
  sleep 2
done
adb logcat -d -s AndroidRuntime:E > dist/offline-crash.txt
if grep -q 'Process: app.krugo.beta' dist/offline-crash.txt; then cat dist/offline-crash.txt; exit 1; fi
test "$ready" = 1
echo 'PASS: offline launch shows retry UI without app crash'
adb shell am force-stop app.krugo.beta
adb shell cmd connectivity airplane-mode disable
adb shell svc wifi enable
adb shell svc data enable
sleep 10
adb logcat -c
adb shell am start -W -n app.krugo.beta/.KruGoLauncherActivity
launched=0
for i in $(seq 1 45); do
  adb shell dumpsys activity activities > dist/activity-state.txt
  if grep -E 'mResumedActivity|topResumedActivity' dist/activity-state.txt | grep -q 'com.android.chrome'; then launched=1; break; fi
  sleep 2
done
sleep 5
adb logcat -d -s AndroidRuntime:E > dist/online-crash.txt
if grep -q 'Process: app.krugo.beta' dist/online-crash.txt; then cat dist/online-crash.txt; exit 1; fi
test "$launched" = 1
echo 'PASS: online launch hands off to Chrome without app crash'
adb exec-out screencap -p > dist/launch.png
