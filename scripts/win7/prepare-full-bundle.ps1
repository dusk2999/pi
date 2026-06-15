param(
  [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path,
  [string]$VendorDir = (Join-Path $RepoRoot "vendor"),
  [string]$DownloadsDir = (Join-Path $VendorDir "win7-downloads"),
  [string]$ToolsDir = (Join-Path $VendorDir "win7-tools")
)

$ErrorActionPreference = "Stop"

$versions = @{
  Node = "18.20.2"
  Git = "2.46.2"
  Ripgrep = "14.1.1"
  Fd = "9.0.0"
  Jq = "1.6"
  Nmap = "7.99"
  Npcap = "1.88"
  SevenZip = "26.01"
  Clink = "1.9.26"
  BusyBox = "FRP-6075-g169694ebd"
  ConEmu = "23.07.24"
}

$urls = @{
  Node = "https://github.com/Alex313031/node18-win7/releases/download/v18.20.2/node-v18.20.2-win-x64.zip"
  Git = "https://github.com/git-for-windows/git/releases/download/v2.46.2.windows.1/PortableGit-2.46.2-64-bit.7z.exe"
  Ripgrep = "https://github.com/BurntSushi/ripgrep/releases/download/14.1.1/ripgrep-14.1.1-x86_64-pc-windows-msvc.zip"
  Fd = "https://github.com/sharkdp/fd/releases/download/v9.0.0/fd-v9.0.0-x86_64-pc-windows-msvc.zip"
  Jq = "https://github.com/jqlang/jq/releases/download/jq-1.6/jq-win64.exe"
  Nmap = "https://nmap.org/dist/nmap-7.99-setup.exe"
  Npcap = "https://npcap.com/dist/npcap-1.88.exe"
  SevenZipExtra = "https://www.7-zip.org/a/7z2601-extra.7z"
  Clink = "https://github.com/chrisant996/clink/releases/download/v1.9.26/clink.1.9.26.ac0bbf.zip"
  BusyBox = "https://frippery.org/files/busybox/busybox-w64-FRP-6075-g169694ebd.exe"
  ConEmu = "https://github.com/ConEmu/ConEmu/releases/download/v23.07.24/ConEmuPack.230724.7z"
}

function New-CleanDirectory([string]$Path) {
  if (Test-Path $Path) {
    Remove-Item -LiteralPath $Path -Recurse -Force
  }
  New-Item -ItemType Directory -Force -Path $Path | Out-Null
}

function Download-File([string]$Url, [string]$Path) {
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Path) | Out-Null
  if (Test-Path $Path) {
    Write-Host "Using cached $Path"
    return
  }
  Write-Host "Downloading $Url"
  Invoke-WebRequest -Uri $Url -OutFile $Path -UseBasicParsing
}

function Expand-Zip([string]$ZipPath, [string]$Destination) {
  New-CleanDirectory $Destination
  Expand-Archive -Path $ZipPath -DestinationPath $Destination -Force
}

function Get-7Zip {
  $cmd = Get-Command 7z.exe -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $common = @(
    "$env:ProgramFiles\7-Zip\7z.exe",
    "${env:ProgramFiles(x86)}\7-Zip\7z.exe"
  )
  foreach ($path in $common) {
    if ($path -and (Test-Path $path)) { return $path }
  }
  throw "7z.exe is required to extract PortableGit and 7-Zip Extra. Install 7-Zip on the build machine first."
}

function Expand-With7Zip([string]$ArchivePath, [string]$Destination) {
  $sevenZip = Get-7Zip
  New-CleanDirectory $Destination
  & $sevenZip x "-o$Destination" -y $ArchivePath | Out-Host
  if ($LASTEXITCODE -ne 0) {
    throw "7z extraction failed: $ArchivePath"
  }
}

function Copy-FirstExe([string]$FromRoot, [string]$Pattern, [string]$ToFile) {
  $match = Get-ChildItem -LiteralPath $FromRoot -Recurse -Filter $Pattern | Select-Object -First 1
  if (-not $match) {
    throw "Could not find $Pattern under $FromRoot"
  }
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $ToFile) | Out-Null
  Copy-Item -LiteralPath $match.FullName -Destination $ToFile -Force
}

function Flatten-ToContainingDirectory([string]$Target, [string]$FileName) {
  $match = Get-ChildItem -LiteralPath $Target -Recurse -Filter $FileName | Select-Object -First 1
  if (-not $match) {
    throw "Could not find $FileName under $Target"
  }
  if ($match.Directory.FullName -eq (Resolve-Path $Target).Path) {
    return
  }
  $flatten = "$Target.flatten"
  New-CleanDirectory $flatten
  Copy-Item -Path (Join-Path $match.Directory.FullName "*") -Destination $flatten -Recurse -Force
  Remove-Item -LiteralPath $Target -Recurse -Force
  Rename-Item -LiteralPath $flatten -NewName (Split-Path -Leaf $Target)
}

New-Item -ItemType Directory -Force -Path $DownloadsDir | Out-Null
New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null

$nodeZip = Join-Path $DownloadsDir "node-v18.20.2-win-x64.zip"
$gitArchive = Join-Path $DownloadsDir "PortableGit-2.46.2-64-bit.7z.exe"
$rgZip = Join-Path $DownloadsDir "ripgrep-14.1.1-x86_64-pc-windows-msvc.zip"
$fdZip = Join-Path $DownloadsDir "fd-v9.0.0-x86_64-pc-windows-msvc.zip"
$jqExe = Join-Path $DownloadsDir "jq-win64.exe"
$nmapSetup = Join-Path $DownloadsDir "nmap-7.99-setup.exe"
$npcapSetup = Join-Path $DownloadsDir "npcap-1.88.exe"
$sevenZipExtra = Join-Path $DownloadsDir "7z2601-extra.7z"
$clinkZip = Join-Path $DownloadsDir "clink.1.9.26.ac0bbf.zip"
$busyBoxExe = Join-Path $DownloadsDir "busybox-w64-FRP-6075-g169694ebd.exe"
$conEmuPack = Join-Path $DownloadsDir "ConEmuPack.230724.7z"

Download-File $urls.Node $nodeZip
Download-File $urls.Git $gitArchive
Download-File $urls.Ripgrep $rgZip
Download-File $urls.Fd $fdZip
Download-File $urls.Jq $jqExe
Download-File $urls.Nmap $nmapSetup
Download-File $urls.Npcap $npcapSetup
Download-File $urls.SevenZipExtra $sevenZipExtra
Download-File $urls.Clink $clinkZip
Download-File $urls.BusyBox $busyBoxExe
Download-File $urls.ConEmu $conEmuPack

$nodeExtract = Join-Path $VendorDir "node18-win7-extract"
$nodeRuntime = Join-Path $VendorDir "node18-win7"
Expand-Zip $nodeZip $nodeExtract
New-CleanDirectory $nodeRuntime
$nodeRoot = Get-ChildItem -LiteralPath $nodeExtract -Directory | Select-Object -First 1
if (-not $nodeRoot) { throw "Node archive did not contain a runtime directory." }
Copy-Item -Path (Join-Path $nodeRoot.FullName "*") -Destination $nodeRuntime -Recurse -Force

$gitTarget = Join-Path $ToolsDir "git"
Expand-With7Zip $gitArchive $gitTarget

$rgExtract = Join-Path $ToolsDir "rg-extract"
$rgTarget = Join-Path $ToolsDir "rg"
Expand-Zip $rgZip $rgExtract
New-CleanDirectory $rgTarget
Copy-FirstExe $rgExtract "rg.exe" (Join-Path $rgTarget "rg.exe")

$fdExtract = Join-Path $ToolsDir "fd-extract"
$fdTarget = Join-Path $ToolsDir "fd"
Expand-Zip $fdZip $fdExtract
New-CleanDirectory $fdTarget
Copy-FirstExe $fdExtract "fd.exe" (Join-Path $fdTarget "fd.exe")

$jqTarget = Join-Path $ToolsDir "jq"
New-CleanDirectory $jqTarget
Copy-Item -LiteralPath $jqExe -Destination (Join-Path $jqTarget "jq.exe") -Force

$sevenZipTarget = Join-Path $ToolsDir "7zip"
Expand-With7Zip $sevenZipExtra $sevenZipTarget

$clinkTarget = Join-Path $ToolsDir "clink"
Expand-Zip $clinkZip $clinkTarget
Flatten-ToContainingDirectory $clinkTarget "clink.bat"

$busyBoxTarget = Join-Path $ToolsDir "busybox"
New-CleanDirectory $busyBoxTarget
Copy-Item -LiteralPath $busyBoxExe -Destination (Join-Path $busyBoxTarget "busybox.exe") -Force
Copy-Item -LiteralPath $busyBoxExe -Destination (Join-Path $busyBoxTarget "busybox64.exe") -Force
"BusyBox-w32 $($versions.BusyBox) non-Unicode x64 build for Windows 7 compatibility." |
  Set-Content -Path (Join-Path $busyBoxTarget "VERSION.txt") -Encoding ASCII

$conEmuTarget = Join-Path $ToolsDir "conemu"
Expand-With7Zip $conEmuPack $conEmuTarget
Flatten-ToContainingDirectory $conEmuTarget "ConEmu64.exe"
if (-not (Test-Path (Join-Path $conEmuTarget "ConEmu.xml"))) {
  New-Item -ItemType File -Path (Join-Path $conEmuTarget "ConEmu.xml") | Out-Null
}

$curlTarget = Join-Path $ToolsDir "curl"
New-CleanDirectory $curlTarget
$gitCurlDir = Join-Path $gitTarget "mingw64\bin"
if (Test-Path (Join-Path $gitCurlDir "curl.exe")) {
  Copy-Item -LiteralPath (Join-Path $gitCurlDir "curl.exe") -Destination (Join-Path $curlTarget "curl.exe") -Force
  Get-ChildItem -LiteralPath $gitCurlDir -Filter "*.dll" | Copy-Item -Destination $curlTarget -Force
} else {
  Write-Warning "PortableGit curl.exe was not found; tools\curl will be incomplete."
}

$npcapTarget = Join-Path $ToolsDir "npcap"
New-CleanDirectory $npcapTarget
Copy-Item -LiteralPath $npcapSetup -Destination (Join-Path $npcapTarget "npcap-installer.exe") -Force

$nmapTarget = Join-Path $ToolsDir "nmap"
New-CleanDirectory $nmapTarget
Copy-Item -LiteralPath $nmapSetup -Destination (Join-Path $nmapTarget "nmap-setup.exe") -Force
try {
  $nmapExtract = Join-Path $ToolsDir "nmap-extract"
  Expand-With7Zip $nmapSetup $nmapExtract
  $nmapExe = Get-ChildItem -LiteralPath $nmapExtract -Recurse -Filter "nmap.exe" | Select-Object -First 1
  if ($nmapExe) {
    Copy-Item -Path (Join-Path $nmapExe.Directory.FullName "*") -Destination $nmapTarget -Recurse -Force
  } else {
    Write-Warning "Could not find nmap.exe after extracting installer; keeping installer only."
  }
} catch {
  Write-Warning "Could not pre-extract Nmap installer: $($_.Exception.Message)"
}

$metadata = @{
  createdAt = (Get-Date).ToString("o")
  versions = $versions
  urls = $urls
}
$metadata | ConvertTo-Json -Depth 8 | Set-Content -Path (Join-Path $ToolsDir "tool-downloads.json") -Encoding UTF8

Write-Host ""
Write-Host "Prepared Win7 runtime and tools:"
Write-Host "  Node runtime: $nodeRuntime"
Write-Host "  Tools:        $ToolsDir"
Write-Host "Next: scripts\win7\build-full-bundle.cmd"
