param([string]$ApiUrl='https://srv2091881.hstgr.cloud/service360/api',[ValidateSet('service360','wms')][string[]]$Variants=@('service360','wms'))
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
$source=Join-Path $root 'mobile'
# Short native object paths are required by the Windows Android toolchain.
$stage='C:\s360\m'
if([IO.Path]::GetFullPath($stage) -ne 'C:\s360\m'){throw 'Unexpected Android staging path'}
$signing=Get-Content (Join-Path $root '.runtime/android-signing/signing.json') -Raw | ConvertFrom-Json
$env:JAVA_HOME=Split-Path (Split-Path (Get-Command java.exe).Source)
$env:ANDROID_HOME=Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
$env:SERVICE360_RELEASE_BUILD='true'
$env:SERVICE360_KEYSTORE=$signing.keystore
$env:SERVICE360_STORE_PASSWORD=$signing.storePassword
$env:SERVICE360_KEY_PASSWORD=$signing.keyPassword
$env:EXPO_PUBLIC_API_URL=$ApiUrl
$env:EXPO_PUBLIC_DEMO_MODE='false'
$env:NODE_ENV='production'
$env:CI='1'
try{
 New-Item -ItemType Directory -Force $stage,(Join-Path $root 'releases') | Out-Null
 foreach($directory in @('src','assets','plugins')){
  robocopy (Join-Path $source $directory) (Join-Path $stage $directory) /E /NFL /NDL /NJH /NJS /NP | Out-Null
  if($LASTEXITCODE -gt 7){throw "Copy failed: $directory"}
 }
 foreach($file in @('app.json','app.config.js','package.json','package-lock.json','tsconfig.json')){Copy-Item (Join-Path $source $file) (Join-Path $stage $file) -Force}
 Push-Location $stage
 try{
  # Keep the lockfile dependency graph aligned with the source project.
  npm install --ignore-scripts --no-audit --no-fund
  if($LASTEXITCODE -ne 0){throw 'Android staging dependencies failed'}
  foreach($variant in $Variants){
   $env:EXPO_PUBLIC_APP_ID=$variant
   Write-Host "Building $variant Android app"
   $history="C:\s360\$variant-ui-history"
   if(Test-Path android/.gradle){robocopy android/.gradle $history /E /NFL /NDL /NJH /NJS /NP | Out-Null}
   node node_modules/expo/bin/cli prebuild --platform android --no-install
   if($LASTEXITCODE -ne 0){throw "Prebuild failed: $variant"}
   if(Test-Path $history){robocopy $history android/.gradle /E /NFL /NDL /NJH /NJS /NP | Out-Null}
   Push-Location android
   try{
    .\gradlew.bat assembleRelease --no-daemon --max-workers=2 '-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=768m' '-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64' -I (Join-Path $root 'tools/android-short-paths.gradle')
    if($LASTEXITCODE -ne 0){throw "Android build failed: $variant"}
   }finally{Pop-Location}
   $name=if($variant -eq 'wms'){'WMS'}else{'Service360'}
   $releaseVersion=node -p "require('./app.config.js')({config:{}}).version"
   if($LASTEXITCODE -ne 0){throw 'Unable to determine Android version'}
   $destination=Join-Path $root "releases/$name-$releaseVersion.apk"
   Copy-Item 'android/app/build/outputs/apk/release/app-release.apk' $destination -Force
   Write-Host "Created $destination"
  }
 }finally{Pop-Location}
}finally{
 Remove-Item Env:SERVICE360_STORE_PASSWORD,Env:SERVICE360_KEY_PASSWORD -ErrorAction SilentlyContinue
}
