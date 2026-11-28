# Creates the Android release key for SnapPick, once, outside the repository:
#   <home>\snappick-keys\snappick-release.keystore   the key
#   <home>\snappick-keys\signing.properties          where it is and its password (read by the release build)
# Back both files up somewhere safe. Without them an update cannot be installed over the published app.
# Run it yourself in a PowerShell window: it asks for a password that only you should know.
$ErrorActionPreference = 'Stop'

$dir = Join-Path $HOME 'snappick-keys'
$store = Join-Path $dir 'snappick-release.keystore'
$props = Join-Path $dir 'signing.properties'
if (Test-Path $store) { Write-Host "A key already exists at $store. Nothing was changed."; return }

$keytool = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin\keytool.exe' } else { 'keytool' }

function Read-Plain([string]$prompt) {
  $secure = Read-Host $prompt -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

$first = Read-Plain 'New key password (at least 8 characters, letters and numbers, no spaces)'
$second = Read-Plain 'Type it again'
if ($first -cne $second) { Write-Host 'The two passwords differ. Nothing was created.'; return }
if ($first -notmatch '^[A-Za-z0-9!@#%^*_+=.\-]{8,}$') { Write-Host 'Use at least 8 letters, numbers or ! @ # % ^ * _ + = . - (no spaces). Nothing was created.'; return }

New-Item -ItemType Directory -Force $dir | Out-Null
$env:SNAPPICK_KEY_PASSWORD = $first
try {
  & $keytool -genkeypair -keystore $store -storetype PKCS12 -alias snappick -keyalg RSA -keysize 2048 -validity 10000 `
    -dname 'CN=SnapPick, O=SnapPick, C=MY' -storepass:env SNAPPICK_KEY_PASSWORD
  if ($LASTEXITCODE -ne 0) { throw 'keytool could not create the key.' }

  $path = $store.Replace('\', '/')
  [IO.File]::WriteAllText($props, "storeFile=$path`nstorePassword=$first`nkeyAlias=snappick`nkeyPassword=$first`n", [Text.Encoding]::ASCII)

  Write-Host ''
  Write-Host "Key created in $dir"
  Write-Host 'Copy that folder to a safe place (for example a private cloud drive or a USB stick).'
  Write-Host ''
  Write-Host 'Fingerprints (public; Google sign-in needs the SHA-1):'
  & $keytool -list -v -keystore $store -alias snappick -storepass:env SNAPPICK_KEY_PASSWORD | Select-String 'SHA1:|SHA256:'
}
finally {
  Remove-Item Env:SNAPPICK_KEY_PASSWORD -ErrorAction SilentlyContinue
  Remove-Variable first, second
}
