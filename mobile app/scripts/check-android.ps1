# Inspect the packaged artifact, including permissions contributed by dependencies.
param(
    [string]$Apk = "$PSScriptRoot/../android/app/build/outputs/apk/release/app-release.apk",
    [string]$Sdk = $env:ANDROID_HOME,
    [switch]$RequireReleaseKey
)
$ErrorActionPreference = 'Stop'
if (!$Sdk) { throw 'Set ANDROID_HOME or pass -Sdk' }
$tools = Get-ChildItem "$Sdk/build-tools" -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' } |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
$apkPath = (Resolve-Path -LiteralPath $Apk).Path
$signing = & "$tools/apksigner.bat" verify --print-certs $apkPath
if ($LASTEXITCODE) { throw 'APK signature check failed' }
$debugKey = [bool]($signing -match 'CN=Android Debug')
if ($debugKey) { Write-Warning 'Android debug certificate. Internal testing only.' }
$package = & "$tools/aapt.exe" dump badging $apkPath
if ($LASTEXITCODE) { throw 'Could not read the APK' }
if (!($package -match "^package: name='com.devorbit.mobile'")) { throw 'Unexpected app ID' }
if ($package -match '^application-debuggable') { throw 'Debuggable application' }
$manifest = & "$tools/aapt.exe" dump xmltree $apkPath AndroidManifest.xml
if ($LASTEXITCODE) { throw 'Could not read the manifest' }
if (!($manifest -match 'android:allowBackup.*\(type 0x12\)0x0$')) { throw 'Android backup is not disabled' }
if ($manifest -match 'android:usesCleartextTraffic.*\(type 0x12\)0xffffffff') { throw 'Cleartext traffic enabled' }
$permissions = foreach ($line in $package) {
    if ($line -match "^uses-permission[^:]*: name='([^']+)'") { $Matches[1] }
}
foreach ($name in 'SYSTEM_ALERT_WINDOW','READ_EXTERNAL_STORAGE','WRITE_EXTERNAL_STORAGE','USE_BIOMETRIC','USE_FINGERPRINT') {
    if ($permissions -contains "android.permission.$name") { throw "Unexpected permission $name" }
}
foreach ($name in 'INTERNET','POST_NOTIFICATIONS','VIBRATE','RECEIVE_BOOT_COMPLETED') {
    if ($permissions -notcontains "android.permission.$name") { throw "Missing permission $name" }
}
if ($RequireReleaseKey -and $debugKey) { throw 'Refusing a debug certificate for distribution' }
$package | Select-String "^(package:|sdkVersion:|targetSdkVersion:|native-code:)"
Write-Output 'Verified APK signature, package, manifest and permission checks'
