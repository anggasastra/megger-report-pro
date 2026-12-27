# Publish update OTA MeggerReport Pro (Online GitHub + Lokal Fallback)
# - Mode Patch : Buat ota/patch-vX.Y.Z.html + ota/latest.json lalu otomatis git push ke GitHub (~3 detik)
# - Mode Full  : Build installer .exe, update ota/latest.json (link GitHub Release), dan git push ke GitHub

param(
  [ValidateSet("Patch", "Full")][string]$Mode = "Patch",
  [string]$Version = "",
  [string]$Notes = "",
  [string]$UpdateDir = "",
  [switch]$NoBump,
  [switch]$NoPush
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$pkgPath = Join-Path $root "package.json"
$htmlPath = Join-Path $root "index.html"
$otaRepoDir = Join-Path $root "ota"

if (-not (Test-Path $pkgPath)) { throw "package.json tidak ditemukan di $root" }
$pkgRaw = [System.IO.File]::ReadAllText($pkgPath, [System.Text.Encoding]::UTF8)
$pkgObj = $pkgRaw | ConvertFrom-Json
$curVer = [string]$pkgObj.version
$repoOwner  = if ($pkgObj.otaRepo -and $pkgObj.otaRepo.owner)  { [string]$pkgObj.otaRepo.owner }  else { "anggasastra" }
$repoName   = if ($pkgObj.otaRepo -and $pkgObj.otaRepo.repo)   { [string]$pkgObj.otaRepo.repo }   else { "megger-report-pro" }
$repoBranch = if ($pkgObj.otaRepo -and $pkgObj.otaRepo.branch) { [string]$pkgObj.otaRepo.branch } else { "main" }

function Bump-PatchVersion([string]$v) {
  $parts = $v.Split('.')
  $maj = if ($parts.Length -ge 1) { [int]$parts[0] } else { 1 }
  $min = if ($parts.Length -ge 2) { [int]$parts[1] } else { 0 }
  $pat = if ($parts.Length -ge 3) { [int]$parts[2] } else { 0 }
  return "$maj.$min.$($pat + 1)"
}

function Push-ToGitHub([string]$commitMsg) {
  if ($NoPush) {
    Write-Output "Skip git push (-NoPush aktif)."
    return
  }
  if (-not (Test-Path (Join-Path $root ".git"))) {
    Write-Output "[INFO] Folder belum diinisialisasi Git, lewati git push."
    return
  }
  Push-Location $root
  try {
    $sshWrapper = Join-Path $env:HOME ".ssh\megger-ssh.cmd"
    if (-not (Test-Path $sshWrapper)) {
      $sshWrapper = Join-Path $env:USERPROFILE ".gemini\users\user2\.ssh\megger-ssh.cmd"
    }
    $gitArgs = @()
    if (Test-Path $sshWrapper) {
      $w = $sshWrapper -replace '\\','/'
      $gitArgs = @("-c", "core.sshCommand=$w", "-c", "ssh.variant=ssh")
    }
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
      & git add package.json package-lock.json main.js preload.js index.html publish-ota.ps1 publish-update.bat build_windows.bat .gitignore .gitattributes build ota verify-portal
      if ($LASTEXITCODE -ne 0) { throw "git add gagal." }
      $status = & git status --porcelain
      if ($status) {
        & git commit -m $commitMsg
        if ($LASTEXITCODE -ne 0) { throw "git commit gagal." }
      }
      Write-Output "Mengirim update ke GitHub ($repoOwner/$repoName branch $repoBranch)..."
      & git @gitArgs push -u origin $repoBranch
      if ($LASTEXITCODE -ne 0) { throw "git push ke GitHub gagal." }
      Write-Output "Berhasil push ke GitHub!"
    } finally {
      $ErrorActionPreference = $prevEap
    }
  } finally {
    Pop-Location
  }
}

if (-not $Version) {
  if ($NoBump) { $Version = $curVer }
  else { $Version = Bump-PatchVersion $curVer }
}
if (-not $Notes) { $Notes = "Pembaruan MeggerReport Pro v$Version" }

# Update versi di package.json dan index.html (APP_VERSION)
if ($Version -ne $curVer) {
  $newPkg = [regex]::Replace($pkgRaw, '("version"\s*:\s*")[^"]+(")', "`${1}$Version`${2}", 1)
  [System.IO.File]::WriteAllText($pkgPath, $newPkg, (New-Object System.Text.UTF8Encoding($false)))

  if (Test-Path $htmlPath) {
    $htmlRaw = [System.IO.File]::ReadAllText($htmlPath, [System.Text.Encoding]::UTF8)
    $newHtml = [regex]::Replace($htmlRaw, "(APP_VERSION\s*:\s*')[^']+(')", "`${1}$Version`${2}", 1)
    [System.IO.File]::WriteAllText($htmlPath, $newHtml, (New-Object System.Text.UTF8Encoding($false)))
  }
  Write-Output "Versi dinaikkan: v$curVer -> v$Version"
}

if (-not $UpdateDir) { $UpdateDir = Join-Path $env:APPDATA "MeggerReport Pro\MeggerUpdate" }
New-Item -ItemType Directory -Force -Path $UpdateDir | Out-Null
New-Item -ItemType Directory -Force -Path $otaRepoDir | Out-Null

if ($Mode -eq "Patch") {
  if (-not (Test-Path $htmlPath)) { throw "index.html tidak ditemukan di $root" }

  # Bersihkan patch lama di repo ota/ dan folder lokal
  Get-ChildItem -Path $otaRepoDir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like "patch-v*.html" } |
    Remove-Item -Force -ErrorAction SilentlyContinue
  Get-ChildItem -Path $UpdateDir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like "patch-v*.html" } |
    Remove-Item -Force -ErrorAction SilentlyContinue

  $fileName = "patch-v$Version.html"
  $repoTarget = Join-Path $otaRepoDir $fileName
  $localTarget = Join-Path $UpdateDir $fileName
  Copy-Item $htmlPath $repoTarget -Force
  Copy-Item $htmlPath $localTarget -Force
  $hash = (Get-FileHash $repoTarget -Algorithm SHA256).Hash.ToLower()

  $manifest = [ordered]@{
    type        = "patch"
    version     = $Version
    fileName    = $fileName
    sha256      = $hash
    notes       = $Notes
    publishedAt = (Get-Date).ToString("o")
  }
  $jsonText = $manifest | ConvertTo-Json
  [System.IO.File]::WriteAllText((Join-Path $otaRepoDir "latest.json"), $jsonText, (New-Object System.Text.UTF8Encoding($false)))
  [System.IO.File]::WriteAllText((Join-Path $UpdateDir "latest.json"), $jsonText, (New-Object System.Text.UTF8Encoding($false)))

  Push-ToGitHub "ota: patch v$Version - $Notes"

  Write-Output ""
  Write-Output "=========================================="
  Write-Output " UPDATE ONLINE (PATCH CEPAT) TERPUBLIKASI!"
  Write-Output "=========================================="
  Write-Output "  Mode    : Patch Cepat Online (~2 detik)"
  Write-Output "  Versi   : v$Version"
  Write-Output "  File    : ota/$fileName"
  Write-Output "  SHA-256 : $hash"
  Write-Output "  Catatan : $Notes"
  Write-Output ""
  Write-Output "Buka MeggerReport Pro -> klik 'Cek Update' di toolbar untuk pasang otomatis!"
  exit 0
}

# Mode Full: Build installer .exe -> update manifest -> push GitHub
Write-Output "Menjalankan npm run build untuk v$Version ..."
Push-Location $root
try {
  & npm run build
  if ($LASTEXITCODE -ne 0) { throw "npm run build gagal dengan exit code $LASTEXITCODE" }
} finally {
  Pop-Location
}

$installer = Get-ChildItem (Join-Path $root "dist") -Filter "*.exe" |
  Where-Object { $_.Name -like "*Setup*" } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $installer) { throw "Installer Setup *.exe tidak ditemukan di dist\" }
if ($installer.Name -notmatch [regex]::Escape($Version)) {
  throw "Nama installer '$($installer.Name)' tidak mengandung versi $Version."
}

Get-ChildItem -Path $UpdateDir -File -ErrorAction SilentlyContinue |
  Where-Object { ($_.Name -like "*Setup*.exe" -or $_.Name -like "*.blockmap" -or $_.Name -like "patch-v*.html") -and $_.Name -ne $installer.Name } |
  Remove-Item -Force -ErrorAction SilentlyContinue

$localTarget = Join-Path $UpdateDir $installer.Name
Copy-Item $installer.FullName $localTarget -Force
$hash = (Get-FileHash $localTarget -Algorithm SHA256).Hash.ToLower()
$encodedName = [Uri]::EscapeDataString($installer.Name)
$releaseDownloadUrl = @("https:/", "github.com", $repoOwner, $repoName, "releases", "download", "v$Version", $encodedName) -join "/"

$manifest = [ordered]@{
  type        = "installer"
  version     = $Version
  fileName    = $installer.Name
  downloadUrl = $releaseDownloadUrl
  sha256      = $hash
  notes       = $Notes
  publishedAt = (Get-Date).ToString("o")
}
$jsonText = $manifest | ConvertTo-Json
[System.IO.File]::WriteAllText((Join-Path $otaRepoDir "latest.json"), $jsonText, (New-Object System.Text.UTF8Encoding($false)))
[System.IO.File]::WriteAllText((Join-Path $UpdateDir "latest.json"), $jsonText, (New-Object System.Text.UTF8Encoding($false)))

Push-ToGitHub "release: v$Version - $Notes"

Write-Output ""
Write-Output "=========================================="
Write-Output " INSTALLER PENUH v$Version SIAP!"
Write-Output "=========================================="
Write-Output "  File lokal : $($installer.FullName)"
Write-Output "  SHA-256    : $hash"
Write-Output "  Catatan    : $Notes"
Write-Output ""
Write-Output "Untuk distribusi online ke PC lain, upload file .exe di atas ke GitHub Release tag 'v$Version'."
