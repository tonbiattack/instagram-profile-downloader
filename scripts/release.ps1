# リリース用 zip を作る（Windows / PowerShell）
# 使い方: pwsh -File scripts/release.ps1 -Version 1.0.0
param(
  [Parameter(Mandatory = $true)]
  [string]$Version
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$manifest = Get-Content (Join-Path $root "manifest.json") -Raw | ConvertFrom-Json
if ($manifest.version -ne $Version) {
  throw "manifest.json の version ($($manifest.version)) と -Version ($Version) が一致しません。"
}

$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Path $dist -Force | Out-Null
$zip = Join-Path $dist ("instagram-profile-downloader-v{0}.zip" -f $Version)
if (Test-Path $zip) { Remove-Item $zip -Force }

# 拡張として読み込むのに必要なファイルだけを、zip 直下に置く
$files = @(
  "manifest.json",
  "background.js",
  "content.js",
  "popup.html",
  "popup.js",
  "LICENSE",
  "README.md",
  "CHANGELOG.md"
) | ForEach-Object { Join-Path $root $_ }
$files += Join-Path $root "icons"

Compress-Archive -Path $files -DestinationPath $zip -CompressionLevel Optimal

$item = Get-Item $zip
$hash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
Write-Output ("created {0}" -f $item.FullName)
Write-Output ("size    {0:N0} bytes" -f $item.Length)
Write-Output ("sha256  {0}" -f $hash)
