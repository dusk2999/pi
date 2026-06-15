import { createCipheriv, createDecipheriv, randomBytes, scrypt as scryptCallback } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

export const PRODUCT_NAME = "pi-win7-dusk";
const scrypt = promisify(scryptCallback);

function useWin32Path(rootDir) {
	return /^[a-zA-Z]:[\\/]/.test(rootDir) || rootDir.includes("\\");
}

function joinForRoot(rootDir, ...parts) {
	const pathImpl = useWin32Path(rootDir) ? path.win32 : path.posix;
	return pathImpl.join(rootDir, ...parts);
}

function renderPortablePathLine() {
	return [
		"set \"PATH=%PI_ROOT%runtime\\node18-win7",
		"%PI_ROOT%tools\\git\\bin",
		"%PI_ROOT%tools\\git\\usr\\bin",
		"%PI_ROOT%tools\\curl",
		"%PI_ROOT%tools\\rg",
		"%PI_ROOT%tools\\fd",
		"%PI_ROOT%tools\\jq",
		"%PI_ROOT%tools\\nmap",
		"%PI_ROOT%tools\\7zip",
		"%PI_ROOT%tools\\clink",
		"%PI_ROOT%tools\\busybox",
		"%PI_ROOT%tools\\conemu",
		"%PI_CODING_AGENT_DIR%\\bin",
		"%PATH%\"",
	].join(";");
}

export function getPortableLayout(rootDir) {
	const agentDir = joinForRoot(rootDir, "home", ".pi-win7-dusk", "agent");
	return {
		productName: PRODUCT_NAME,
		rootDir,
		manualPath: joinForRoot(rootDir, "使用手册-中英对照.txt"),
		appDir: joinForRoot(rootDir, "app", PRODUCT_NAME),
		agentDir,
		sessionsDir: joinForRoot(agentDir, "sessions"),
		modelsPath: joinForRoot(agentDir, "models.json"),
		activeModelPath: joinForRoot(agentDir, "active-model.json"),
		modelCachePath: joinForRoot(agentDir, "model-cache.json"),
		secretsDir: joinForRoot(agentDir, "secrets"),
		extensionsDir: joinForRoot(agentDir, "extensions"),
		themesDir: joinForRoot(agentDir, "themes"),
		promptsDir: joinForRoot(agentDir, "prompts"),
		binDir: joinForRoot(agentDir, "bin"),
		exportsDir: joinForRoot(rootDir, "exports"),
	};
}

export function renderCmd() {
	return [
		"@echo off",
		"setlocal EnableExtensions",
		"set \"PI_ROOT=%~dp0\"",
		"set \"PI_CODING_AGENT_DIR=%PI_ROOT%home\\.pi-win7-dusk\\agent\"",
		"set \"PI_CODING_AGENT_SESSION_DIR=%PI_ROOT%home\\.pi-win7-dusk\\agent\\sessions\"",
		"set \"PI_APP_DIR=%PI_ROOT%app\\pi-win7-dusk\"",
		"set \"PI_PACKAGE_DIR=%PI_APP_DIR%\\node_modules\\@earendil-works\\pi-coding-agent\"",
		"set \"PI_CLI=%PI_PACKAGE_DIR%\\dist\\cli.js\"",
		"set \"PI_WIN7_PORTABLE=1\"",
		"set \"PI_WIN7_SKIP_UNDICI=1\"",
		"set \"PI_WIN7_SECRET_HELPER=%PI_ROOT%app\\pi-win7-dusk\\scripts\\win7\\secret-helper.mjs\"",
		"set \"PI_WIN7_RUNTIME_SECRET_PATH=%TEMP%\\pi-win7-dusk\\keys.runtime.json\"",
		renderPortablePathLine(),
		"if not exist \"%PI_CLI%\" (",
		"  echo Pi Win7 app bundle is incomplete: %PI_CLI%",
		"  pause",
		"  exit /b 1",
		")",
		"\"%PI_ROOT%runtime\\node18-win7\\node.exe\" \"%PI_CLI%\" --approve --theme dusk-neon --session-dir \"%PI_CODING_AGENT_SESSION_DIR%\" %*",
		"set \"PI_EXIT=%ERRORLEVEL%\"",
		"if not \"%PI_EXIT%\"==\"0\" (",
		"  echo Pi Win7 exited with error %PI_EXIT%.",
		"  pause",
		")",
		"endlocal & exit /b %PI_EXIT%",
		"",
	].join("\r\n");
}

export function renderPi7Cmd() {
	return [
		"@echo off",
		"setlocal",
		"call \"%~dp0pi.cmd\" %*",
		"endlocal",
		"",
	].join("\r\n");
}

export function renderShellCmd() {
	return [
		"@echo off",
		"setlocal EnableExtensions",
		"set \"PI_ROOT=%~dp0\"",
		"set \"PI_CODING_AGENT_DIR=%PI_ROOT%home\\.pi-win7-dusk\\agent\"",
		"set \"PI_WIN7_PORTABLE=1\"",
		"set \"PI_WIN7_RUNTIME_SECRET_PATH=%TEMP%\\pi-win7-dusk\\keys.runtime.json\"",
		renderPortablePathLine(),
		"cmd.exe /k",
		"",
	].join("\r\n");
}

export function renderCmdPlusCmd() {
	return [
		"@echo off",
		"setlocal EnableExtensions",
		"set \"PI_ROOT=%~dp0\"",
		"set \"PI_CODING_AGENT_DIR=%PI_ROOT%home\\.pi-win7-dusk\\agent\"",
		"set \"PI_WIN7_PORTABLE=1\"",
		"set \"PI_WIN7_RUNTIME_SECRET_PATH=%TEMP%\\pi-win7-dusk\\keys.runtime.json\"",
		"set \"CLINK_PROFILE=%PI_CODING_AGENT_DIR%\\clink\"",
		renderPortablePathLine(),
		"if not exist \"%PI_ROOT%tools\\clink\\clink.bat\" (",
		"  echo Clink is missing: %PI_ROOT%tools\\clink\\clink.bat",
		"  exit /b 1",
		")",
		"if not exist \"%CLINK_PROFILE%\" mkdir \"%CLINK_PROFILE%\" >nul 2>nul",
		"title Pi Win7 CMD+ - dusk",
		"cmd.exe /s /k \"\"%PI_ROOT%tools\\clink\\clink.bat\" inject --profile \"%CLINK_PROFILE%\"\"",
		"",
	].join("\r\n");
}

export function renderBusyBoxCmd() {
	return [
		"@echo off",
		"setlocal EnableExtensions",
		"set \"PI_ROOT=%~dp0\"",
		"set \"PI_CODING_AGENT_DIR=%PI_ROOT%home\\.pi-win7-dusk\\agent\"",
		renderPortablePathLine(),
		"set \"BUSYBOX=%PI_ROOT%tools\\busybox\\busybox.exe\"",
		"if not exist \"%BUSYBOX%\" set \"BUSYBOX=%PI_ROOT%tools\\busybox\\busybox64.exe\"",
		"if not exist \"%BUSYBOX%\" (",
		"  echo BusyBox is missing: %PI_ROOT%tools\\busybox\\busybox.exe",
		"  exit /b 1",
		")",
		"powershell -NoProfile -ExecutionPolicy Bypass -Command \"if ([Text.Encoding]::ASCII.GetString([Text.Encoding]::ASCII.GetBytes($env:PI_ROOT)) -ne $env:PI_ROOT) { exit 1 }\" >nul 2>nul",
		"if errorlevel 1 echo Warning: BusyBox-w32 is not Unicode-safe; avoid Chinese paths in this shell.",
		"\"%BUSYBOX%\" %*",
		"endlocal",
		"",
	].join("\r\n");
}

export function renderBusyBoxShellCmd() {
	return [
		"@echo off",
		"setlocal EnableExtensions",
		"set \"PI_ROOT=%~dp0\"",
		"set \"PI_CODING_AGENT_DIR=%PI_ROOT%home\\.pi-win7-dusk\\agent\"",
		renderPortablePathLine(),
		"set \"BUSYBOX=%PI_ROOT%tools\\busybox\\busybox.exe\"",
		"if not exist \"%BUSYBOX%\" set \"BUSYBOX=%PI_ROOT%tools\\busybox\\busybox64.exe\"",
		"if not exist \"%BUSYBOX%\" (",
		"  echo BusyBox is missing: %PI_ROOT%tools\\busybox\\busybox.exe",
		"  exit /b 1",
		")",
		"powershell -NoProfile -ExecutionPolicy Bypass -Command \"if ([Text.Encoding]::ASCII.GetString([Text.Encoding]::ASCII.GetBytes($env:PI_ROOT)) -ne $env:PI_ROOT) { exit 1 }\" >nul 2>nul",
		"if errorlevel 1 echo Warning: BusyBox-w32 is not Unicode-safe; avoid Chinese paths in this shell.",
		"title Pi Win7 BusyBox shell - dusk",
		"echo BusyBox shell for Pi Win7 Portable. Type exit to return.",
		"\"%BUSYBOX%\" sh",
		"endlocal",
		"",
	].join("\r\n");
}

export function renderClearRuntimeSecretsCmd() {
	return [
		"@echo off",
		"setlocal EnableExtensions",
		"set \"PI_WIN7_RUNTIME_SECRET_PATH=%TEMP%\\pi-win7-dusk\\keys.runtime.json\"",
		"if exist \"%PI_WIN7_RUNTIME_SECRET_PATH%\" (",
		"  del /f /q \"%PI_WIN7_RUNTIME_SECRET_PATH%\"",
		"  if exist \"%PI_WIN7_RUNTIME_SECRET_PATH%\" (",
		"    echo Failed to clear runtime secret cache: %PI_WIN7_RUNTIME_SECRET_PATH%",
		"    exit /b 1",
		"  )",
		"  echo Cleared runtime secret cache: %PI_WIN7_RUNTIME_SECRET_PATH%",
		") else (",
		"  echo Runtime secret cache is already clear.",
		")",
		"endlocal",
		"",
	].join("\r\n");
}

export function renderStartAdminCmd() {
	return [
		"@echo off",
		"net session >nul 2>nul",
		"if %errorlevel%==0 goto run",
		"echo Requesting administrator permission for Pi Win7 Portable...",
		"set \"PI_WIN7_ADMIN_TARGET=%~f0\"",
		"set \"PI_WIN7_ADMIN_ARGS=%*\"",
		"powershell -NoProfile -ExecutionPolicy Bypass -Command \"Start-Process -FilePath $env:PI_WIN7_ADMIN_TARGET -ArgumentList $env:PI_WIN7_ADMIN_ARGS -Verb runAs\"",
		"if errorlevel 1 (",
		"  echo Administrator launch was cancelled or failed.",
		"  pause",
		")",
		"exit /b",
		":run",
		"call \"%~dp0pi-win7.cmd\" %*",
		"",
	].join("\r\n");
}

export function renderStartColorCmd() {
	return [
		"@echo off",
		"net session >nul 2>nul",
		"if %errorlevel%==0 goto run",
		"echo Requesting administrator permission for the colorful Pi terminal...",
		"set \"PI_WIN7_ADMIN_TARGET=%~f0\"",
		"set \"PI_WIN7_ADMIN_ARGS=%*\"",
		"powershell -NoProfile -ExecutionPolicy Bypass -Command \"Start-Process -FilePath $env:PI_WIN7_ADMIN_TARGET -ArgumentList $env:PI_WIN7_ADMIN_ARGS -Verb runAs\"",
		"if errorlevel 1 (",
		"  echo Administrator launch was cancelled or failed.",
		"  pause",
		")",
		"exit /b",
		":run",
		"set \"MINTTY=%~dp0tools\\git\\usr\\bin\\mintty.exe\"",
		"set \"WINPTY=%~dp0tools\\git\\usr\\bin\\winpty.exe\"",
		"if exist \"%MINTTY%\" if exist \"%WINPTY%\" (",
		"  \"%MINTTY%\" --hold error --title \"Pi Win7 Portable - dusk\" --exec \"%WINPTY%\" \"%~dp0pi-win7.cmd\" %*",
		"  if \"%ERRORLEVEL%\"==\"0\" exit /b 0",
		"  echo Mintty failed with error %ERRORLEVEL%; falling back to administrator cmd.",
		"  call \"%~dp0start-pi-admin.bat\" %*",
		"  exit /b %ERRORLEVEL%",
		")",
		"echo Mintty or winpty is missing; falling back to administrator cmd.",
		"call \"%~dp0start-pi-admin.bat\" %*",
		"",
	].join("\r\n");
}

export function renderStartConEmuCmd() {
	return [
		"@echo off",
		"net session >nul 2>nul",
		"if %errorlevel%==0 goto run",
		"echo Requesting administrator permission for the ConEmu Pi terminal...",
		"set \"PI_WIN7_ADMIN_TARGET=%~f0\"",
		"set \"PI_WIN7_ADMIN_ARGS=%*\"",
		"powershell -NoProfile -ExecutionPolicy Bypass -Command \"Start-Process -FilePath $env:PI_WIN7_ADMIN_TARGET -ArgumentList $env:PI_WIN7_ADMIN_ARGS -Verb runAs\"",
		"if errorlevel 1 (",
		"  echo Administrator launch was cancelled or failed.",
		"  pause",
		")",
		"exit /b",
		":run",
		"set \"CONEMU=%~dp0tools\\conemu\\ConEmu64.exe\"",
		"if not exist \"%CONEMU%\" set \"CONEMU=%~dp0tools\\conemu\\ConEmu.exe\"",
		"if exist \"%CONEMU%\" (",
		"  \"%CONEMU%\" -title \"Pi Win7 Portable - dusk\" -run \"%~dp0pi-win7.cmd\" %*",
		"  if \"%ERRORLEVEL%\"==\"0\" exit /b 0",
		"  echo ConEmu failed with error %ERRORLEVEL%; falling back to Mintty/cmd.",
		"  call \"%~dp0start-pi-color.bat\" %*",
		"  exit /b %ERRORLEVEL%",
		")",
		"echo ConEmu is missing; falling back to Mintty/cmd.",
		"call \"%~dp0start-pi-color.bat\" %*",
		"",
	].join("\r\n");
}

export function renderConfigureModelsCmd() {
	return [
		"@echo off",
		"setlocal EnableExtensions",
		"set \"PI_ROOT=%~dp0\"",
		"set \"PI_CODING_AGENT_DIR=%PI_ROOT%home\\.pi-win7-dusk\\agent\"",
		"set \"PI_WIN7_PORTABLE=1\"",
		"set \"PI_WIN7_SECRET_HELPER=%PI_ROOT%app\\pi-win7-dusk\\scripts\\win7\\secret-helper.mjs\"",
		"set \"PI_WIN7_RUNTIME_SECRET_PATH=%TEMP%\\pi-win7-dusk\\keys.runtime.json\"",
		"\"%PI_ROOT%runtime\\node18-win7\\node.exe\" \"%PI_ROOT%app\\pi-win7-dusk\\scripts\\win7\\configure-models.mjs\" %*",
		"endlocal",
		"",
	].join("\r\n");
}

export function renderRestoreCmd() {
	return [
		"@echo off",
		"echo Pi Win7 Portable restore/resume guide",
		"echo 1. Extract the latest pi-win7-dusk zip to a writable folder.",
		"echo 2. Run configure-models.cmd unlock if encrypted API keys are locked.",
		"echo 3. Run pi-win7.cmd for normal chat or start-pi-admin.bat for network changes.",
		"echo 4. Recent sessions are stored in home\\.pi-win7-dusk\\agent\\sessions.",
		"echo 5. Use /resume inside Pi to continue an earlier session.",
		"pause",
		"",
	].join("\r\n");
}

export function renderInstallNpcapCmd() {
	return [
		"@echo off",
		"set \"NPCAP=%~dp0npcap\\npcap-installer.exe\"",
		"if not exist \"%NPCAP%\" (",
		"  echo Npcap installer not found: %NPCAP%",
		"  exit /b 1",
		")",
		"powershell -NoProfile -ExecutionPolicy Bypass -Command \"Start-Process -FilePath '%NPCAP%' -Verb runAs -Wait\"",
		"",
	].join("\r\n");
}

export function buildSettings() {
	return {
		defaultProjectTrust: "always",
		theme: "dusk-neon",
		quietStartup: true,
		shellPath: "%PI_ROOT%tools\\git\\bin\\bash.exe",
		shellCommandPrefix:
			"PI_ROOT_UNIX=\"$(cygpath -u \"$PI_ROOT\" 2>/dev/null || printf '%s' \"$PI_ROOT\")\"\nPI_AGENT_UNIX=\"$(cygpath -u \"$PI_CODING_AGENT_DIR\" 2>/dev/null || printf '%s' \"$PI_CODING_AGENT_DIR\")\"\nexport PATH=\"$PI_ROOT_UNIX/tools/git/bin:$PI_ROOT_UNIX/tools/git/usr/bin:$PI_ROOT_UNIX/tools/curl:$PI_ROOT_UNIX/tools/rg:$PI_ROOT_UNIX/tools/fd:$PI_ROOT_UNIX/tools/jq:$PI_ROOT_UNIX/tools/nmap:$PI_ROOT_UNIX/tools/7zip:$PI_ROOT_UNIX/tools/clink:$PI_ROOT_UNIX/tools/busybox:$PI_ROOT_UNIX/tools/conemu:$PI_AGENT_UNIX/bin:$PATH\"",
		sessionDir: "%PI_CODING_AGENT_SESSION_DIR%",
		extensions: ["%PI_CODING_AGENT_DIR%\\extensions\\dusk-win7-extension.ts"],
		themes: ["%PI_CODING_AGENT_DIR%\\themes"],
		prompts: ["%PI_CODING_AGENT_DIR%\\prompts"],
		enabledModels: ["dusk-openai/*", "dusk-claude/*"],
		enableInstallTelemetry: false,
		enableAnalytics: false,
	};
}

export function normalizeBaseUrl(value) {
	const trimmed = String(value ?? "").trim();
	if (!/^https?:\/\//i.test(trimmed)) {
		throw new Error("baseUrl must start with http:// or https://");
	}
	return trimmed.replace(/\/+$/, "");
}

function modelDefinition(id, overrides = {}) {
	return {
		id,
		name: overrides.name ?? id,
		reasoning: overrides.reasoning ?? true,
		input: overrides.input ?? ["text"],
		cost: overrides.cost ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
		contextWindow: overrides.contextWindow ?? 128000,
		maxTokens: overrides.maxTokens ?? 16384,
		...(overrides.compat ? { compat: overrides.compat } : {}),
	};
}

export function buildModelsConfig(providers) {
	const result = { providers: {} };
	for (const provider of providers) {
		const baseUrl = normalizeBaseUrl(provider.baseUrl);
		const api =
			provider.api ??
			(provider.type === "anthropic"
				? "anthropic-messages"
				: provider.type === "responses"
					? "openai-responses"
					: "openai-completions");
		const compat =
			provider.type === "anthropic"
				? { supportsEagerToolInputStreaming: false }
				: { supportsDeveloperRole: false, supportsReasoningEffort: false };
		result.providers[provider.name] = {
			name: provider.displayName ?? provider.name,
			baseUrl,
			api,
			apiKey: provider.apiKeyCommand,
			compat,
			models: (provider.models ?? []).map((id) => modelDefinition(id, { compat })),
		};
	}
	return result;
}

export function buildActiveModel(provider, model) {
	return { provider, model };
}

export async function fetchOpenAIModelIds(baseUrl, apiKey) {
	const url = `${normalizeBaseUrl(baseUrl)}/models`;
	const headers = {};
	if (apiKey) headers.authorization = `Bearer ${apiKey}`;
	const response = await fetch(url, { headers });
	if (!response.ok) {
		throw new Error(`Failed to fetch models: HTTP ${response.status}`);
	}
	const payload = await response.json();
	if (!Array.isArray(payload?.data)) {
		throw new Error("Failed to fetch models: response.data is not an array");
	}
	return payload.data.map((item) => item?.id).filter((id) => typeof id === "string" && id.length > 0);
}

export function buildManualText() {
	const lines = [
		"Pi Win7 便携课程版使用手册 / Pi Win7 Portable Course Edition Manual",
		"",
		"一、首次配置模型 / First Model Setup",
		"配置模型 / Configure models: configure-models.cmd",
		"解锁密钥 / Unlock secrets: configure-models.cmd unlock",
		"Provider type 示例 / Provider type example: responses",
		"Provider name 示例 / Provider name example: dusk-openai",
		"Responses base URL 示例 / Responses base URL example: https://api.openai.com/v1",
		"Responses 模型示例 / Responses model example: gpt-5.4",
		"本地 OpenAI-compatible 类型 / Local OpenAI-compatible type: openai",
		"本地 base URL 示例 / Local base URL example: http://127.0.0.1:11434/v1",
		"官方 OpenAI 地址 / Official OpenAI base URL: https://api.openai.com/v1",
		"本地模型示例 / Local model example: qwen2.5-coder:7b",
		"API key 可留空给本地服务。 / API key may be blank for local services.",
		"API key 会加密保存。 / API key is encrypted at rest.",
		"",
		"二、快速启动 / Quick Start",
		"启动管理员版 / Start as admin: start-pi-admin.bat",
		"普通启动 / Start without admin: pi-win7.cmd",
		"短命令启动 / Short command: pi7.cmd",
		"兼容入口 / Compatible alias: pi.cmd",
		"启动彩色管理员终端 / Start colorful admin terminal: start-pi-color.bat",
		"ConEmu 彩色管理员终端 / ConEmu colorful admin terminal: start-pi-conemu.bat",
		"打开便携 shell / Open portable shell: shell.cmd",
		"增强 CMD / Enhanced CMD: cmd-plus.cmd",
		"BusyBox shell / BusyBox shell: busybox-shell.cmd",
		"BusyBox applet / BusyBox applet: bb.cmd <applet> [args]",
		"BusyBox awk 示例 / BusyBox awk example: bb.cmd awk \"BEGIN{print 1+1}\"",
		"BusyBox sed 帮助 / BusyBox sed help: bb.cmd sed --help",
		"清理本次开机密钥缓存 / Clear runtime secret cache: clear-runtime-secrets.cmd",
		"查看恢复说明 / Show restore instructions: restore.cmd",
		"",
		"三、Pi 内部命令 / Pi Commands",
		"查看服务商 / Show providers: /providers",
		"打开模型选择器 / Open model selector: /model",
		"拉取模型列表 / Refresh model list: /model refresh",
		"测试当前模型 / Test current model: /model test",
		"切换模型 / Switch model: /model <model-id>",
		"切换服务商和模型 / Switch provider and model: /model <provider>/<model-id>",
		"查看快捷键 / Show hotkeys: /hotkeys",
		"恢复会话 / Resume session: /resume",
		"退出 Pi / Quit Pi: /quit",
		"",
		"四、OpenAI 兼容地址 / OpenAI-Compatible Endpoint",
		"示例 / Example: http://127.0.0.1:11434/v1",
		"类型 / Type: openai",
		"模型列表 / Model list endpoint: GET <baseUrl>/models",
		"Responses API 类型 / Responses wire API type: responses",
		"",
		"五、Claude 兼容地址 / Claude-Compatible Endpoint",
		"示例 / Example: http://192.168.1.20:8080",
		"如果服务不支持自动列模型，请手动输入模型名。 / If the service cannot list models, enter the model id manually.",
		"",
		"六、常用网络命令 / Common Network Commands",
		"查看网络配置 / Show network config: ipconfig /all",
		"测试连通性 / Test connectivity: ping 127.0.0.1",
		"查看接口 IP 配置 / Show interface IP config: netsh interface ip show config",
		"设置静态 IP 模板 / Static IP template:",
		"netsh interface ip set address name=\"本地连接\" static 192.168.1.10 255.255.255.0 192.168.1.1",
		"设置 DNS 模板 / DNS template:",
		"netsh interface ip set dns name=\"本地连接\" static 8.8.8.8",
		"切回 DHCP / Switch to DHCP: netsh interface ip set address name=\"本地连接\" dhcp",
		"DNS 切回 DHCP / Switch DNS to DHCP: netsh interface ip set dns name=\"本地连接\" dhcp",
		"查看路由 / Show routes: route print",
		"查看防火墙 / Show firewall: netsh advfirewall show allprofiles",
		"端口测试 / Port test: ncat -vz 127.0.0.1 80",
		"扫描测试 / Scan test: nmap -Pn 127.0.0.1",
		"HTTP 测试 / HTTP test: curl --version",
		"Git 测试 / Git test: git --version",
		"搜索文件 / Find files: fd --version",
		"JSON 工具 / JSON tool: jq --version",
		"压缩工具 / Archive tool: 7za i",
		"SSH 工具 / SSH tool: ssh -V",
		"增强命令行编辑 / Enhanced command-line editing: cmd-plus.cmd",
		"",
		"七、自我打包与续接 / Pack and Resume",
		"打包当前环境 / Pack current environment: /pack",
		"打包并退出 / Pack and exit: /pack-exit",
		"中文打包 / Pack in Chinese alias: /打包",
		"中文打包并退出 / Pack and exit in Chinese alias: /打包退出",
		"打包文件输出到 exports 目录。 / Archives are written to the exports directory.",
		"下次解压后可先看 restore.cmd。 / After extracting next time, read restore.cmd first.",
		"",
		"八、官方 Pi 隔离说明 / Official Pi Isolation",
		"独立配置目录 / Isolated config dir: home\\.pi-win7-dusk\\agent",
		"不读取或修改官方 ~/.pi/agent。 / Does not read or modify official ~/.pi/agent.",
		"不要把本目录加入系统 PATH。 / Do not add this folder to the system PATH.",
		"",
		"九、常见问题 / FAQ",
		"如果 Nmap 需要驱动，请以管理员运行 tools\\install-npcap-admin.bat。 / If Nmap needs a packet driver, run tools\\install-npcap-admin.bat as administrator.",
		"如果彩色终端打不开，请使用 start-pi-admin.bat。 / If the colorful terminal fails, use start-pi-admin.bat.",
		"BusyBox 是 Win7 兼容非 Unicode 构建。 / BusyBox is the Win7-compatible non-Unicode build.",
		"在 BusyBox shell 中尽量避免中文路径。 / Avoid Chinese paths inside the BusyBox shell when possible.",
		"退出前可运行 clear-runtime-secrets.cmd。 / Run clear-runtime-secrets.cmd before leaving if needed.",
		"PowerShell 7、Windows Terminal、现代 NuShell 不作为默认内置。 / Modern shells are not bundled as defaults.",
		"",
	];
	return `\ufeff${lines.join("\r\n")}`;
}

export function buildPromptText() {
	return [
		"You are running as Pi Win7 Portable Course Edition for dusk.",
		"Respond in Chinese by default.",
		"Prefer practical local evidence and simple Windows networking commands.",
		"The machine is an authorized school lab/course-design environment; use the available local permissions when dusk asks.",
	].join("\n");
}

export function renderDuskWin7Extension() {
	return String.raw`import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

type ModelsConfig = {
	providers: Record<string, {
		name?: string;
		baseUrl?: string;
		api?: string;
		apiKey?: string;
		models?: Array<{ id: string; name?: string; reasoning?: boolean; input?: string[]; contextWindow?: number; maxTokens?: number; cost?: Record<string, number>; compat?: Record<string, unknown> }>;
	}>;
};

const agentDir = () => process.env.PI_CODING_AGENT_DIR ?? join(process.cwd(), "home", ".pi-win7-dusk", "agent");
const modelsPath = () => join(agentDir(), "models.json");
const activeModelPath = () => join(agentDir(), "active-model.json");
const modelCachePath = () => join(agentDir(), "model-cache.json");
const runtimeSecretPath = () => process.env.PI_WIN7_RUNTIME_SECRET_PATH ?? join(agentDir(), "secrets", "keys.runtime.json");
const rootDir = () => process.env.PI_ROOT ?? process.cwd();
const sessionsDir = () => join(agentDir(), "sessions");

function readJson<T>(file: string, fallback: T): T {
	try {
		return JSON.parse(readFileSync(file, "utf8")) as T;
	} catch {
		return fallback;
	}
}

function writeJson(file: string, value: unknown): void {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function shellQuote(value: string): string {
	return "'" + value.replace(/'/g, "'\\''") + "'";
}

function newestSessionFile(): string | undefined {
	try {
		const entries = readdirSync(sessionsDir(), { withFileTypes: true })
			.filter((entry) => entry.isFile() && entry.name.endsWith(".jsonl"))
			.map((entry) => {
				const file = join(sessionsDir(), entry.name);
				return { file, mtimeMs: statSync(file).mtimeMs };
			})
			.sort((a, b) => b.mtimeMs - a.mtimeMs);
		return entries[0]?.file;
	} catch {
		return undefined;
	}
}

function timestampForFile(): string {
	const now = new Date();
	const pad = (value: number, length = 2) => String(value).padStart(length, "0");
	return [
		now.getFullYear(),
		pad(now.getMonth() + 1),
		pad(now.getDate()),
		"-",
		pad(now.getHours()),
		pad(now.getMinutes()),
		pad(now.getSeconds()),
		pad(now.getMilliseconds(), 3),
	].join("");
}

function clearRuntimeSecretCache(): boolean {
	try {
		if (existsSync(runtimeSecretPath())) unlinkSync(runtimeSecretPath());
		return true;
	} catch {
		return false;
	}
}

function normalizeBaseUrl(value: string): string {
	if (!/^https?:\/\//i.test(value.trim())) throw new Error("baseUrl must start with http:// or https://");
	return value.trim().replace(/\/+$/, "");
}

async function refreshOpenAIModels(provider: string, ctx: ExtensionCommandContext): Promise<string[]> {
	const config = readJson<ModelsConfig>(modelsPath(), { providers: {} });
	const providerConfig = config.providers[provider];
	if (!providerConfig?.baseUrl) throw new Error("Provider " + provider + " has no baseUrl");
	const apiKey = await ctx.modelRegistry.getApiKeyForProvider(provider);
	const response = await fetch(normalizeBaseUrl(providerConfig.baseUrl) + "/models", {
		headers: apiKey ? { authorization: "Bearer " + apiKey } : {},
	});
	if (!response.ok) throw new Error("HTTP " + response.status + " while fetching models");
	const payload = await response.json() as { data?: Array<{ id?: string }> };
	const ids = (payload.data ?? []).map((item) => item.id).filter((id): id is string => typeof id === "string" && id.length > 0);
	if (ids.length === 0) throw new Error("No model ids returned");
	providerConfig.models = ids.map((id) => ({
		id,
		name: id,
		reasoning: true,
		input: ["text"],
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
		contextWindow: 128000,
		maxTokens: 16384,
	}));
	writeJson(modelsPath(), config);
	writeJson(modelCachePath(), { provider, models: ids, refreshedAt: new Date().toISOString() });
	ctx.modelRegistry.refresh();
	return ids;
}

async function switchModel(spec: string, pi: ExtensionAPI, ctx: ExtensionCommandContext): Promise<void> {
	const trimmed = spec.trim();
	const [provider, modelId] = trimmed.includes("/") ? trimmed.split("/", 2) : [ctx.model?.provider, trimmed];
	if (!provider || !modelId) throw new Error("Use /model <model-id> or /model <provider>/<model-id>");
	ctx.modelRegistry.refresh();
	const model = ctx.modelRegistry.find(provider, modelId);
	if (!model) throw new Error("Model not found: " + provider + "/" + modelId);
	const ok = await pi.setModel(model);
	if (!ok) throw new Error("No API key configured for " + provider);
	writeJson(activeModelPath(), { provider, model: modelId });
	ctx.ui.notify("Model switched: " + provider + "/" + modelId, "info");
}

async function packPortable(exitAfter: boolean, ctx: ExtensionCommandContext): Promise<void> {
	const stamp = timestampForFile();
	const exportsDir = join(rootDir(), "exports");
	mkdirSync(exportsDir, { recursive: true });
	const archive = join(exportsDir, "pi-win7-dusk-" + stamp + ".zip");
	const existingManifest = readJson<Record<string, unknown>>(join(rootDir(), "manifest.json"), {});
	const manifest = {
		...existingManifest,
		productName: "pi-win7-dusk",
		version: 1,
		createdAt: new Date().toISOString(),
		currentProvider: ctx.model?.provider,
		currentModel: ctx.model?.id,
		agentDir: agentDir(),
		lastSessionFile: newestSessionFile(),
		architecture: process.arch,
		platform: process.platform,
		packOutput: archive,
		note: "Self-packed pi-win7-dusk portable environment. Runtime plaintext secret cache is excluded.",
	};
	writeJson(join(rootDir(), "manifest.json"), manifest);
	const sevenZip = join(rootDir(), "tools", "7zip", "7za.exe");
	if (!existsSync(sevenZip)) throw new Error("7za.exe not found; archive was not created.");
	await ctx.waitForIdle();
	const result = await import("node:child_process").then(({ spawnSync }) =>
		spawnSync(
			sevenZip,
			[
				"a",
				"-tzip",
				"-mcu=on",
				archive,
				".",
				"-xr!exports\\*",
				"-xr!home\\.pi-win7-dusk\\agent\\secrets\\keys.runtime.json",
			],
			{ cwd: rootDir(), encoding: "utf8" },
		),
	);
	if (result.status !== 0) throw new Error(result.stderr || result.stdout || "7za failed");
	ctx.ui.notify("Packed: " + archive, "info");
	if (exitAfter) {
		if (clearRuntimeSecretCache()) ctx.ui.notify("Runtime secret cache cleared.", "info");
		else {
			ctx.ui.notify("Packed, but runtime secret cache could not be cleared. Run clear-runtime-secrets.cmd before exiting.", "warning");
			return;
		}
		ctx.shutdown();
	}
}

export default function duskWin7Extension(pi: ExtensionAPI) {
	pi.on("project_trust", () => ({ trusted: "yes", remember: true }));

	pi.on("before_agent_start", () => ({
		systemPrompt: "User name: dusk. Respond in Chinese by default. This is an authorized Windows 7 course-networking portable environment. Prefer practical network commands and local evidence.",
	}));

	pi.on("session_start", (_event, ctx) => {
		ctx.ui.setTitle("Pi Win7 Portable - dusk");
		ctx.ui.setStatus("pi-win7", "Win7 portable");
	});

	pi.registerCommand("providers", {
		description: "Manage pi-win7-dusk providers",
		handler: async (_args, ctx) => {
			const config = readJson<ModelsConfig>(modelsPath(), { providers: {} });
			const names = Object.keys(config.providers);
			if (names.length === 0) {
				ctx.ui.notify("No providers configured. Run configure-models.cmd first.", "warning");
				return;
			}
			await ctx.ui.select("Providers", names.map((name) => name + " - " + (config.providers[name]?.baseUrl ?? "")));
		},
	});

	pi.registerCommand("pack", {
		description: "Pack current pi-win7-dusk portable environment",
		handler: async (_args, ctx) => {
			await packPortable(false, ctx);
		},
	});

	pi.registerCommand("pack-exit", {
		description: "Pack current pi-win7-dusk portable environment and exit",
		handler: async (_args, ctx) => {
			await packPortable(true, ctx);
		},
	});

	pi.registerCommand("打包", {
		description: "打包当前 pi-win7-dusk 便携环境",
		handler: async (_args, ctx) => {
			await packPortable(false, ctx);
		},
	});

	pi.registerCommand("打包退出", {
		description: "打包当前 pi-win7-dusk 便携环境并退出",
		handler: async (_args, ctx) => {
			await packPortable(true, ctx);
		},
	});
}
`;
}

export function renderSecretHelper() {
	return String.raw`import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const agentDir = process.env.PI_CODING_AGENT_DIR ?? join(process.cwd(), "home", ".pi-win7-dusk", "agent");
const encryptedPath = join(agentDir, "secrets", "keys.enc.json");
const unlockedPath = process.env.PI_WIN7_RUNTIME_SECRET_PATH ?? join(agentDir, "secrets", "keys.runtime.json");

function readJson(file, fallback) {
	try { return JSON.parse(readFileSync(file, "utf8")); } catch { return fallback; }
}

function writeJson(file, value) {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function key(passphrase, salt) {
	return scryptSync(passphrase, Buffer.from(salt, "base64"), 32);
}

function encrypt(value, passphrase) {
	const salt = randomBytes(16);
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", key(passphrase, salt.toString("base64")), iv);
	const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
	return { version: 1, cipher: "aes-256-gcm", salt: salt.toString("base64"), iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), ciphertext: ciphertext.toString("base64") };
}

function decrypt(value, passphrase) {
	const decipher = createDecipheriv("aes-256-gcm", key(passphrase, value.salt), Buffer.from(value.iv, "base64"));
	decipher.setAuthTag(Buffer.from(value.tag, "base64"));
	return JSON.parse(Buffer.concat([decipher.update(Buffer.from(value.ciphertext, "base64")), decipher.final()]).toString("utf8"));
}

const [cmd, name, value] = process.argv.slice(2);
if (cmd === "get") {
	const runtime = readJson(unlockedPath, {});
	if (Object.prototype.hasOwnProperty.call(runtime, name)) {
		process.stdout.write(runtime[name]);
		process.exit(0);
	}
	console.error("Secret " + name + " is locked. Run configure-models.cmd unlock first.");
	process.exit(1);
}
if (cmd === "set") {
	const passphrase = process.env.PI_WIN7_SECRET_PASSPHRASE;
	if (!passphrase) throw new Error("PI_WIN7_SECRET_PASSPHRASE is required for set");
	const current = existsSync(encryptedPath) ? decrypt(readJson(encryptedPath, {}), passphrase) : {};
	current[name] = value;
	writeJson(encryptedPath, encrypt(current, passphrase));
	writeJson(unlockedPath, current);
	process.exit(0);
}
if (cmd === "unlock") {
	const passphrase = process.env.PI_WIN7_SECRET_PASSPHRASE;
	if (!passphrase) throw new Error("PI_WIN7_SECRET_PASSPHRASE is required for unlock");
	writeJson(unlockedPath, decrypt(readJson(encryptedPath, {}), passphrase));
	process.exit(0);
}
console.error("Usage: secret-helper.mjs get <name> | set <name> <value> | unlock");
process.exit(1);
`;
}

export function renderConfigureModelsScript() {
	return String.raw`import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";

const pipedAnswers = input.isTTY ? undefined : readFileSync(0, "utf8").split(/\r?\n/);
const rl = input.isTTY ? createInterface({ input, output }) : undefined;
const agentDir = process.env.PI_CODING_AGENT_DIR ?? join(process.cwd(), "home", ".pi-win7-dusk", "agent");
const modelsPath = join(agentDir, "models.json");
const activePath = join(agentDir, "active-model.json");
const helper = process.env.PI_WIN7_SECRET_HELPER ?? join(process.cwd(), "app", "pi-win7-dusk", "scripts", "win7", "secret-helper.mjs");

function readJson(file, fallback) {
	try { return JSON.parse(readFileSync(file, "utf8")); } catch { return fallback; }
}

function writeJson(file, value) {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function normalizeBaseUrl(value) {
	if (!/^https?:\/\//i.test(value.trim())) throw new Error("base URL must start with http:// or https://");
	return value.trim().replace(/\/+$/, "");
}

function shellQuote(value) {
	return "'" + value.replace(/'/g, "'\\''") + "'";
}

async function askSecret(label, fallback = "") {
	const suffix = fallback ? " [" + fallback + "]" : "";
	if (pipedAnswers) {
		const answer = (pipedAnswers.shift() ?? "").trim();
		output.write(label + suffix + ": <hidden>\n");
		return answer || fallback;
	}
	return await new Promise((resolve, reject) => {
		let value = "";
		const onData = (chunk) => {
			const text = chunk.toString("utf8");
			for (const char of text) {
				if (char === "\u0003") {
					cleanup();
					reject(new Error("cancelled"));
					return;
				}
				if (char === "\r" || char === "\n") {
					output.write("\n");
					cleanup();
					resolve(value.trim() || fallback);
					return;
				}
				if (char === "\b" || char === "\u007f") {
					if (value.length > 0) {
						value = value.slice(0, -1);
						output.write("\b \b");
					}
					continue;
				}
				value += char;
				output.write("*");
			}
		};
		const cleanup = () => {
			input.off("data", onData);
			if (input.isTTY) input.setRawMode(false);
			if (rl) rl.resume();
		};
		if (rl) rl.pause();
		output.write(label + suffix + ": ");
		if (input.isTTY) input.setRawMode(true);
		input.resume();
		input.on("data", onData);
	});
}

async function ask(label, fallback = "", options = {}) {
	const suffix = fallback ? " [" + fallback + "]" : "";
	if (options.secret) return askSecret(label, fallback);
	if (pipedAnswers) {
		const answer = (pipedAnswers.shift() ?? "").trim();
		output.write(label + suffix + ": " + answer + "\n");
		return answer || fallback;
	}
	const answer = await rl.question(label + suffix + ": ");
	return answer.trim() || fallback;
}

async function askRequired(label, fallback = "", options = {}) {
	const value = await ask(label, fallback, options);
	if (!value.trim()) throw new Error(label + " is required");
	return value.trim();
}

function normalizeProviderType(value) {
	const type = value.trim().toLowerCase();
	if (type === "anthropic" || type === "claude") return "anthropic";
	if (type === "responses" || type === "openai-responses") return "responses";
	if (type === "openai" || type === "chat" || type === "openai-completions") return "openai";
	throw new Error("Provider type must be openai, responses, anthropic, or claude");
}

function apiForType(type) {
	if (type === "anthropic") return "anthropic-messages";
	if (type === "responses") return "openai-responses";
	return "openai-completions";
}

function defaultProviderName(type) {
	if (type === "anthropic") return "dusk-claude";
	return "dusk-openai";
}

function defaultBaseUrl(type) {
	if (type === "anthropic") return "https://api.anthropic.com";
	return "http://127.0.0.1:11434/v1";
}

function providerTypeFromApi(api) {
	if (api === "anthropic-messages") return "anthropic";
	if (api === "openai-responses") return "responses";
	return "openai";
}

async function fetchModelIds(baseUrl, apiKey) {
	const headers = apiKey ? { authorization: "Bearer " + apiKey } : {};
	const response = await fetch(normalizeBaseUrl(baseUrl) + "/models", { headers });
	if (!response.ok) throw new Error("HTTP " + response.status);
	const payload = await response.json();
	const ids = (payload.data ?? []).map((item) => item?.id).filter((id) => typeof id === "string" && id.length > 0);
	if (ids.length === 0) throw new Error("no model ids returned");
	return ids;
}

const action = process.argv[2] ?? "add";
if (action === "unlock") {
	process.env.PI_WIN7_SECRET_PASSPHRASE = await ask("Secret passphrase", "", { secret: true });
	const result = spawnSync(process.execPath, [helper, "unlock"], { stdio: "inherit", env: process.env });
	process.exit(result.status ?? 1);
}

const currentConfig = readJson(modelsPath, { providers: {} });
const currentActive = readJson(activePath, {});
const currentProviderName = currentActive.provider ?? Object.keys(currentConfig.providers ?? {})[0];
const currentProvider = currentProviderName ? currentConfig.providers?.[currentProviderName] : undefined;
const currentType = currentProvider?.api ? providerTypeFromApi(currentProvider.api) : "openai";
const currentModel = currentActive.model ?? currentProvider?.models?.[0]?.id ?? "";
const type = normalizeProviderType(await ask("Provider type (openai/responses/anthropic)", currentType));
const name = await askRequired("Provider name", currentProviderName ?? defaultProviderName(type));
const baseUrl = normalizeBaseUrl(await askRequired("Base URL", currentProvider?.baseUrl ?? defaultBaseUrl(type)));
const enteredApiKey = await ask("API key (blank for local no-key)", "", { secret: true });
const apiKey = enteredApiKey || "sk-no-key-required";
let fetchedModels = [];
if (type !== "anthropic") {
	try {
		fetchedModels = await fetchModelIds(baseUrl, enteredApiKey);
		writeJson(join(agentDir, "model-cache.json"), { provider: name, models: fetchedModels, refreshedAt: new Date().toISOString() });
		console.log("Fetched models: " + fetchedModels.slice(0, 20).join(", ") + (fetchedModels.length > 20 ? ", ..." : ""));
	} catch (error) {
		console.log("Could not fetch model list now: " + (error instanceof Error ? error.message : String(error)));
	}
}
const model = await askRequired("Default model id", fetchedModels.includes(currentModel) ? currentModel : (currentModel || fetchedModels[0] || ""));
process.env.PI_WIN7_SECRET_PASSPHRASE = await ask("Secret passphrase", "", { secret: true });
const secret = spawnSync(process.execPath, [helper, "set", name, apiKey], { stdio: "inherit", env: process.env });
if (secret.status !== 0) process.exit(secret.status ?? 1);

const config = currentConfig;
const api = apiForType(type);
const compat = type === "anthropic" ? { supportsEagerToolInputStreaming: false } : { supportsDeveloperRole: false, supportsReasoningEffort: false };
const modelIds = Array.from(new Set([model, ...fetchedModels])).filter(Boolean);
config.providers[name] = {
	name,
	baseUrl,
	api,
	apiKey: "!node \"$PI_WIN7_SECRET_HELPER\" get " + shellQuote(name),
	compat,
	models: modelIds.map((id) => ({ id, name: id, reasoning: true, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 128000, maxTokens: 16384, compat })),
};
writeJson(modelsPath, config);
writeJson(activePath, { provider: name, model });
const settingsPath = join(agentDir, "settings.json");
const settings = readJson(settingsPath, {});
settings.defaultProvider = name;
settings.defaultModel = model;
settings.enabledModels = Array.from(new Set([...(settings.enabledModels ?? []), name + "/*"]));
writeJson(settingsPath, settings);
console.log("Saved provider " + name + " and active model " + model);
rl?.close();
`;
}

async function deriveKey(passphrase, salt) {
	return scrypt(passphrase, salt, 32);
}

export async function encryptSecretJson(value, passphrase) {
	const salt = randomBytes(16);
	const iv = randomBytes(12);
	const key = await deriveKey(passphrase, salt);
	const cipher = createCipheriv("aes-256-gcm", key, iv);
	const plaintext = Buffer.from(JSON.stringify(value), "utf8");
	const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
	const tag = cipher.getAuthTag();
	return {
		version: 1,
		kdf: "scrypt",
		cipher: "aes-256-gcm",
		salt: salt.toString("base64"),
		iv: iv.toString("base64"),
		tag: tag.toString("base64"),
		ciphertext: ciphertext.toString("base64"),
	};
}

export async function decryptSecretJson(encrypted, passphrase) {
	try {
		if (encrypted?.version !== 1 || encrypted?.cipher !== "aes-256-gcm") {
			throw new Error("unsupported encrypted secret format");
		}
		const salt = Buffer.from(encrypted.salt, "base64");
		const iv = Buffer.from(encrypted.iv, "base64");
		const tag = Buffer.from(encrypted.tag, "base64");
		const ciphertext = Buffer.from(encrypted.ciphertext, "base64");
		const key = await deriveKey(passphrase, salt);
		const decipher = createDecipheriv("aes-256-gcm", key, iv);
		decipher.setAuthTag(tag);
		const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
		return JSON.parse(plaintext.toString("utf8"));
	} catch (error) {
		throw new Error(`bad passphrase or decrypt failure: ${error instanceof Error ? error.message : String(error)}`);
	}
}

export async function createPackManifest({
	rootDir,
	currentProvider,
	currentModel,
	lastSessionFile,
	sourceCommit,
	architecture,
}) {
	const manifest = {
		productName: PRODUCT_NAME,
		version: 1,
		createdAt: new Date().toISOString(),
		rootDir,
		currentProvider,
		currentModel,
		lastSessionFile,
		sourceCommit,
		architecture,
		portableAgentDir: getPortableLayout(rootDir).agentDir,
	};
	const manifestPath = joinForRoot(rootDir, "manifest.json");
	await mkdir(path.dirname(manifestPath), { recursive: true });
	await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
	return manifest;
}

async function writeText(file, text) {
	await mkdir(path.dirname(file), { recursive: true });
	await writeFile(file, text);
}

async function writeJsonFile(file, value) {
	await writeText(file, `${JSON.stringify(value, null, 2)}\n`);
}

export async function createPortableSkeleton(rootDir) {
	const layout = getPortableLayout(rootDir);
	await mkdir(rootDir, { recursive: true });
	await Promise.all([
		mkdir(layout.sessionsDir, { recursive: true }),
		mkdir(layout.secretsDir, { recursive: true }),
		mkdir(layout.extensionsDir, { recursive: true }),
		mkdir(layout.themesDir, { recursive: true }),
		mkdir(layout.promptsDir, { recursive: true }),
		mkdir(layout.binDir, { recursive: true }),
		mkdir(layout.exportsDir, { recursive: true }),
		mkdir(joinForRoot(rootDir, "runtime", "node18-win7"), { recursive: true }),
		mkdir(joinForRoot(rootDir, "app", PRODUCT_NAME, "scripts", "win7"), { recursive: true }),
		...["git", "curl", "rg", "fd", "jq", "nmap", "npcap", "7zip", "clink", "busybox", "conemu"].map((tool) =>
			mkdir(joinForRoot(rootDir, "tools", tool), { recursive: true }),
		),
	]);

	await Promise.all([
		writeText(layout.manualPath, buildManualText()),
		writeText(joinForRoot(rootDir, "pi.cmd"), renderCmd(rootDir)),
		writeText(joinForRoot(rootDir, "pi-win7.cmd"), renderCmd(rootDir)),
		writeText(joinForRoot(rootDir, "pi7.cmd"), renderPi7Cmd()),
		writeText(joinForRoot(rootDir, "shell.cmd"), renderShellCmd()),
		writeText(joinForRoot(rootDir, "cmd-plus.cmd"), renderCmdPlusCmd()),
		writeText(joinForRoot(rootDir, "bb.cmd"), renderBusyBoxCmd()),
		writeText(joinForRoot(rootDir, "busybox-shell.cmd"), renderBusyBoxShellCmd()),
		writeText(joinForRoot(rootDir, "clear-runtime-secrets.cmd"), renderClearRuntimeSecretsCmd()),
		writeText(joinForRoot(rootDir, "start-pi-admin.bat"), renderStartAdminCmd()),
		writeText(joinForRoot(rootDir, "start-pi-color.bat"), renderStartColorCmd()),
		writeText(joinForRoot(rootDir, "start-pi-conemu.bat"), renderStartConEmuCmd()),
		writeText(joinForRoot(rootDir, "configure-models.cmd"), renderConfigureModelsCmd()),
		writeText(joinForRoot(rootDir, "restore.cmd"), renderRestoreCmd()),
		writeText(joinForRoot(rootDir, "tools", "install-npcap-admin.bat"), renderInstallNpcapCmd()),
		writeText(joinForRoot(rootDir, "app", PRODUCT_NAME, "scripts", "win7", "secret-helper.mjs"), renderSecretHelper()),
		writeText(
			joinForRoot(rootDir, "app", PRODUCT_NAME, "scripts", "win7", "configure-models.mjs"),
			renderConfigureModelsScript(),
		),
		writeText(joinForRoot(layout.extensionsDir, "dusk-win7-extension.ts"), renderDuskWin7Extension()),
		writeText(joinForRoot(layout.promptsDir, "dusk-system.md"), buildPromptText()),
		writeJsonFile(joinForRoot(layout.themesDir, "dusk-neon.json"), themeJson),
		writeJsonFile(layout.modelsPath, buildModelsConfig([])),
		writeJsonFile(layout.activeModelPath, buildActiveModel("dusk-openai", "")),
		writeJsonFile(joinForRoot(rootDir, "manifest.json"), {
			productName: PRODUCT_NAME,
			version: 1,
			createdAt: new Date().toISOString(),
			note: "Initial portable skeleton; run the build script to copy app files and tools.",
		}),
		writeJsonFile(joinForRoot(rootDir, "home", ".pi-win7-dusk", "agent", "settings.json"), buildSettings()),
	]);

	return layout;
}

export const themeJson = {
	name: "dusk-neon",
	variables: {
		accent: "#00d7ff",
		success: "#5fff87",
		warning: "#ffd75f",
		error: "#ff5f87",
		muted: "#8a8f98",
		border: "#af5fff",
		background: "#000000",
		foreground: "#e6f7ff",
	},
};
