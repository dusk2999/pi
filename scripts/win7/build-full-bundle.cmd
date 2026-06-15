@echo off
setlocal EnableExtensions
set "REPO_ROOT=%~dp0..\.."
set "VENDOR=%REPO_ROOT%\vendor"
set "TOOLS=%VENDOR%\win7-tools"

node "%REPO_ROOT%\scripts\win7\build-portable.mjs" ^
  --repo-root "%REPO_ROOT%" ^
  --out "%REPO_ROOT%\out\win7" ^
  --node-runtime "%VENDOR%\node18-win7" ^
  --strict-app ^
  --require-full-tools ^
  --tool-dir "PortableGit=%TOOLS%\git" ^
  --tool-dir "curl=%TOOLS%\curl" ^
  --tool-dir "ripgrep=%TOOLS%\rg" ^
  --tool-dir "fd=%TOOLS%\fd" ^
  --tool-dir "jq=%TOOLS%\jq" ^
  --tool-dir "nmap=%TOOLS%\nmap" ^
  --tool-dir "npcap=%TOOLS%\npcap" ^
  --tool-dir "7zip=%TOOLS%\7zip" ^
  --tool-dir "clink=%TOOLS%\clink" ^
  --tool-dir "busybox=%TOOLS%\busybox" ^
  --tool-dir "conemu=%TOOLS%\conemu"

set "EXIT_CODE=%ERRORLEVEL%"
endlocal
exit /b %EXIT_CODE%
