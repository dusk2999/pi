import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

import {
	buildActiveModel,
	buildManualText,
	buildModelsConfig,
	buildSettings,
	createPortableSkeleton,
	createPackManifest,
	decryptSecretJson,
	encryptSecretJson,
	fetchOpenAIModelIds,
	getPortableLayout,
	normalizeBaseUrl,
	renderConfigureModelsCmd,
	renderCmd,
	renderCmdPlusCmd,
	renderBusyBoxCmd,
	renderBusyBoxShellCmd,
	renderClearRuntimeSecretsCmd,
	renderStartConEmuCmd,
	renderConfigureModelsScript,
	renderSecretHelper,
	renderStartAdminCmd,
	renderStartColorCmd,
} from "../lib/portable-core.mjs";

test("portable layout stays isolated from official pi config", () => {
	const root = String.raw`C:\course tools\pi-win7-dusk`;
	const layout = getPortableLayout(root);

	assert.equal(layout.productName, "pi-win7-dusk");
	assert.equal(layout.agentDir, String.raw`C:\course tools\pi-win7-dusk\home\.pi-win7-dusk\agent`);
	assert.equal(layout.sessionsDir, String.raw`C:\course tools\pi-win7-dusk\home\.pi-win7-dusk\agent\sessions`);
	assert.equal(layout.modelsPath, String.raw`C:\course tools\pi-win7-dusk\home\.pi-win7-dusk\agent\models.json`);
	assert.equal(layout.activeModelPath, String.raw`C:\course tools\pi-win7-dusk\home\.pi-win7-dusk\agent\active-model.json`);
	assert.ok(!layout.agentDir.includes(String.raw`\.pi\agent`));
});

test("rendered launcher commands pin pi-win7 environment without touching system PATH", () => {
	const root = String.raw`C:\pi-win7-dusk`;
	const cmd = renderCmd(root);

	assert.match(cmd, /set "PI_CODING_AGENT_DIR=%PI_ROOT%home\\\.pi-win7-dusk\\agent"/);
	assert.match(cmd, /set "PI_CODING_AGENT_SESSION_DIR=%PI_ROOT%home\\\.pi-win7-dusk\\agent\\sessions"/);
	assert.match(cmd, /set "PI_APP_DIR=%PI_ROOT%app\\pi-win7-dusk"/);
	assert.match(cmd, /set "PI_PACKAGE_DIR=%PI_APP_DIR%\\node_modules\\@earendil-works\\pi-coding-agent"/);
	assert.match(cmd, /node_modules\\@earendil-works\\pi-coding-agent/);
	assert.match(cmd, /set "PI_CLI=%PI_PACKAGE_DIR%\\dist\\cli\.js"/);
	assert.match(cmd, /set "PI_WIN7_PORTABLE=1"/);
	assert.match(cmd, /PI_WIN7_RUNTIME_SECRET_PATH=%TEMP%\\pi-win7-dusk\\keys\.runtime\.json/);
	assert.match(cmd, /tools\\busybox/);
	assert.match(cmd, /tools\\clink/);
	assert.match(cmd, /--approve/);
	assert.match(cmd, /--theme dusk-neon/);
	assert.doesNotMatch(cmd, /setx\s+PATH/i);
	assert.doesNotMatch(cmd, /%USERPROFILE%\\\.pi\\agent/i);
});

test("administrator and color launchers preserve arguments when elevating", () => {
	const admin = renderStartAdminCmd();
	const color = renderStartColorCmd();

	assert.match(admin, /PI_WIN7_ADMIN_ARGS=%\*/);
	assert.match(admin, /-ArgumentList \$env:PI_WIN7_ADMIN_ARGS/);
	assert.match(color, /net session/);
	assert.match(color, /PI_WIN7_ADMIN_ARGS=%\*/);
	assert.match(color, /winpty\.exe/);
	assert.match(color, /--hold error/);
	assert.match(color, /--exec "%WINPTY%" "%~dp0pi-win7\.cmd" %\*/);
});

test("configure-models launcher shares the temporary runtime secret cache", () => {
	const cmd = renderConfigureModelsCmd();

	assert.match(cmd, /PI_WIN7_SECRET_HELPER=%PI_ROOT%app\\pi-win7-dusk\\scripts\\win7\\secret-helper\.mjs/);
	assert.match(cmd, /PI_WIN7_RUNTIME_SECRET_PATH=%TEMP%\\pi-win7-dusk\\keys\.runtime\.json/);
});

test("settings template enables trusted high-permission course mode", () => {
	const settings = buildSettings();

	assert.equal(settings.defaultProjectTrust, "always");
	assert.equal(settings.theme, "dusk-neon");
	assert.equal(settings.quietStartup, true);
	assert.deepEqual(settings.enabledModels, ["dusk-openai/*", "dusk-claude/*"]);
	assert.match(settings.shellPath, /tools[\\/]git[\\/]bin[\\/]bash\.exe$/);
	assert.match(settings.shellCommandPrefix, /cygpath -u "\$PI_ROOT"/);
	assert.match(settings.shellCommandPrefix, /PI_ROOT_UNIX\/tools\/git\/bin/);
	assert.match(settings.shellCommandPrefix, /PI_ROOT_UNIX\/tools\/busybox/);
	assert.match(settings.shellCommandPrefix, /PI_ROOT_UNIX\/tools\/7zip/);
});

test("advanced shell launchers stay portable and isolated", () => {
	const cmdPlus = renderCmdPlusCmd();
	const busybox = renderBusyBoxCmd();
	const busyboxShell = renderBusyBoxShellCmd();
	const conemu = renderStartConEmuCmd();

	assert.match(cmdPlus, /CLINK_PROFILE=%PI_CODING_AGENT_DIR%\\clink/);
	assert.match(cmdPlus, /tools\\clink\\clink\.bat/);
	assert.match(cmdPlus, /tools\\busybox/);
	assert.doesNotMatch(cmdPlus, /setx\s+PATH/i);

	assert.match(busybox, /tools\\busybox\\busybox\.exe/);
	assert.match(busybox, /busybox64\.exe/);
	assert.match(busybox, /%PI_ROOT%tools\\busybox/);
	assert.doesNotMatch(busybox, /setx\s+PATH/i);

	assert.match(busyboxShell, /"%BUSYBOX%" sh/);
	assert.match(busyboxShell, /BusyBox shell/);

	assert.match(conemu, /tools\\conemu\\ConEmu64\.exe/);
	assert.match(conemu, /tools\\conemu\\ConEmu\.exe/);
	assert.match(conemu, /start-pi-color\.bat/);
	assert.match(conemu, /-run/);

	const clearSecrets = renderClearRuntimeSecretsCmd();
	assert.match(clearSecrets, /%TEMP%\\pi-win7-dusk\\keys\.runtime\.json/);
	assert.match(clearSecrets, /del \/f \/q/);
	assert.match(clearSecrets, /Failed to clear runtime secret cache/);
	assert.doesNotMatch(clearSecrets, /home\\\.pi-win7-dusk\\agent\\secrets\\keys\.enc\.json/);
});

test("model config supports http and https provider base urls", () => {
	assert.equal(normalizeBaseUrl("http://127.0.0.1:11434/v1/"), "http://127.0.0.1:11434/v1");
	assert.equal(normalizeBaseUrl("https://api.example.test/v1"), "https://api.example.test/v1");

	const config = buildModelsConfig([
		{
			name: "dusk-openai",
			type: "openai",
			baseUrl: "http://127.0.0.1:11434/v1/",
			apiKeyCommand: "!node \"$PI_WIN7_SECRET_HELPER\" get 'dusk-openai'",
			models: ["qwen2.5-coder:7b"],
		},
		{
			name: "dusk-claude",
			type: "anthropic",
			baseUrl: "http://192.168.1.20:8080",
			apiKeyCommand: "!node \"$PI_WIN7_SECRET_HELPER\" get 'dusk-claude'",
			models: ["claude-sonnet-4-local"],
		},
		{
			name: "dusk-responses",
			type: "responses",
			baseUrl: "http://192.0.2.10/v1",
			apiKeyCommand: "!node \"$PI_WIN7_SECRET_HELPER\" get 'dusk-responses'",
			models: ["gpt-5.4"],
		},
	]);

	assert.equal(config.providers["dusk-openai"].api, "openai-completions");
	assert.equal(config.providers["dusk-openai"].baseUrl, "http://127.0.0.1:11434/v1");
	assert.equal(config.providers["dusk-openai"].models[0].id, "qwen2.5-coder:7b");
	assert.equal(config.providers["dusk-claude"].api, "anthropic-messages");
	assert.equal(config.providers["dusk-claude"].baseUrl, "http://192.168.1.20:8080");
	assert.equal(config.providers["dusk-responses"].api, "openai-responses");
	assert.equal(config.providers["dusk-responses"].baseUrl, "http://192.0.2.10/v1");
});

test("active model records provider/model separately for slash command switching", () => {
	assert.deepEqual(buildActiveModel("dusk-openai", "qwen2.5-coder:7b"), {
		provider: "dusk-openai",
		model: "qwen2.5-coder:7b",
	});
});

test("OpenAI model refresh reads /models payloads", async () => {
	const server = await import("node:http").then(({ createServer }) =>
		createServer((req, res) => {
			assert.equal(req.url, "/v1/models");
			assert.equal(req.headers.authorization, "Bearer test-key");
			res.setHeader("content-type", "application/json");
			res.end(JSON.stringify({ data: [{ id: "alpha" }, { id: "beta" }] }));
		}),
	);

	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	try {
		const address = server.address();
		const ids = await fetchOpenAIModelIds(`http://127.0.0.1:${address.port}/v1`, "test-key");
		assert.deepEqual(ids, ["alpha", "beta"]);
	} finally {
		await new Promise((resolve) => server.close(resolve));
	}
});

test("manual text is Win7 Notepad friendly and bilingual", () => {
	const manual = buildManualText();
	const buffer = Buffer.from(manual, "utf8");

	assert.equal(buffer[0], 0xef);
	assert.equal(buffer[1], 0xbb);
	assert.equal(buffer[2], 0xbf);
	assert.match(manual, /\r\n/);
	assert.match(manual, /配置模型 \/ Configure models: configure-models\.cmd/);
	assert.match(manual, /解锁密钥 \/ Unlock secrets: configure-models\.cmd unlock/);
	assert.match(manual, /Responses base URL 示例 \/ Responses base URL example: https:\/\/api\.openai\.com\/v1/);
	assert.match(manual, /Responses 模型示例 \/ Responses model example: gpt-5\.4/);
	assert.match(manual, /启动管理员版 \/ Start as admin: start-pi-admin\.bat/);
	assert.match(manual, /普通启动 \/ Start without admin: pi-win7\.cmd/);
	assert.match(manual, /短命令启动 \/ Short command: pi7\.cmd/);
	assert.match(manual, /兼容入口 \/ Compatible alias: pi\.cmd/);
	assert.match(manual, /增强 CMD \/ Enhanced CMD: cmd-plus\.cmd/);
	assert.match(manual, /BusyBox shell \/ BusyBox shell: busybox-shell\.cmd/);
	assert.match(manual, /BusyBox awk 示例 \/ BusyBox awk example: bb\.cmd awk/);
	assert.doesNotMatch(manual, /awk\|sed/);
	assert.match(manual, /清理本次开机密钥缓存 \/ Clear runtime secret cache: clear-runtime-secrets\.cmd/);
	assert.match(manual, /查看恢复说明 \/ Show restore instructions: restore\.cmd/);
	assert.match(manual, /ConEmu 彩色管理员终端 \/ ConEmu colorful admin terminal: start-pi-conemu\.bat/);
	assert.match(manual, /查看服务商 \/ Show providers: \/providers/);
	assert.match(manual, /查看快捷键 \/ Show hotkeys: \/hotkeys/);
	assert.match(manual, /恢复会话 \/ Resume session: \/resume/);
	assert.match(manual, /切回 DHCP \/ Switch to DHCP:/);
	assert.match(manual, /DNS 切回 DHCP \/ Switch DNS to DHCP:/);
	assert.match(manual, /端口测试 \/ Port test: ncat -vz 127\.0\.0\.1 80/);
	assert.match(manual, /打包并退出 \/ Pack and exit: \/pack-exit/);
	assert.match(manual, /中文打包并退出 \/ Pack and exit in Chinese alias: \/打包退出/);
	assert.ok(Math.max(...manual.split("\r\n").map((line) => line.length)) <= 140);
});

test("secret encryption round trips without plaintext in ciphertext", async () => {
	const encrypted = await encryptSecretJson({ "dusk-openai": "sk-test-secret" }, "passphrase");

	assert.equal(encrypted.version, 1);
	assert.notEqual(encrypted.ciphertext.includes("sk-test-secret"), true);
	assert.deepEqual(await decryptSecretJson(encrypted, "passphrase"), { "dusk-openai": "sk-test-secret" });
	await assert.rejects(() => decryptSecretJson(encrypted, "wrong"), /decrypt|authenticate|bad/i);
});

test("pack manifest records only portable state paths", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-test-"));
	try {
		const manifest = await createPackManifest({
			rootDir: dir,
			currentProvider: "dusk-openai",
			currentModel: "qwen2.5-coder:7b",
			lastSessionFile: path.join(dir, "home", ".pi-win7-dusk", "agent", "sessions", "latest.jsonl"),
			sourceCommit: "abc123",
			architecture: "x64",
		});

		assert.equal(manifest.productName, "pi-win7-dusk");
		assert.equal(manifest.currentProvider, "dusk-openai");
		assert.equal(manifest.currentModel, "qwen2.5-coder:7b");
		assert.match(manifest.lastSessionFile, /home[\\/]\.pi-win7-dusk[\\/]agent[\\/]sessions/);
		assert.doesNotMatch(JSON.stringify(manifest), /\\\.pi\\agent/);

		const saved = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
		assert.equal(saved.productName, "pi-win7-dusk");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("portable skeleton writes launchers, isolated config, extension, and manual", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-skeleton-"));
	try {
		await createPortableSkeleton(dir);

		const manual = await readFile(path.join(dir, "使用手册-中英对照.txt"));
		assert.equal(manual[0], 0xef);
		assert.match(manual.toString("utf8"), /启动管理员版 \/ Start as admin/);

		const launcher = await readFile(path.join(dir, "pi-win7.cmd"), "utf8");
		assert.match(launcher, /PI_CODING_AGENT_DIR=%PI_ROOT%home\\\.pi-win7-dusk\\agent/);
		assert.match(await readFile(path.join(dir, "cmd-plus.cmd"), "utf8"), /clink\.bat/);
		assert.match(await readFile(path.join(dir, "bb.cmd"), "utf8"), /busybox\.exe/);
		assert.match(await readFile(path.join(dir, "busybox-shell.cmd"), "utf8"), /"%BUSYBOX%" sh/);
		assert.match(await readFile(path.join(dir, "start-pi-conemu.bat"), "utf8"), /ConEmu64\.exe/);
		assert.match(await readFile(path.join(dir, "clear-runtime-secrets.cmd"), "utf8"), /keys\.runtime\.json/);

		const settings = JSON.parse(
			await readFile(path.join(dir, "home", ".pi-win7-dusk", "agent", "settings.json"), "utf8"),
		);
		assert.equal(settings.defaultProjectTrust, "always");
		assert.equal(settings.theme, "dusk-neon");

		const extension = await readFile(
			path.join(dir, "home", ".pi-win7-dusk", "agent", "extensions", "dusk-win7-extension.ts"),
			"utf8",
		);
		assert.match(extension, /registerCommand\("providers"/);
		assert.doesNotMatch(extension, /registerCommand\("model"/);
		assert.match(extension, /registerCommand\("pack"/);
		assert.match(extension, /registerCommand\("pack-exit"/);
		assert.match(extension, /registerCommand\("打包"/);
		assert.match(extension, /registerCommand\("打包退出"/);
		assert.equal(extension.includes('"-mcu=on"'), true);
		assert.equal(extension.includes('"-xr!exports\\\\*"'), true);
		assert.match(extension, /keys\.runtime\.json/);
		assert.match(extension, /Runtime plaintext secret cache is excluded/);
		assert.match(extension, /clearRuntimeSecretCache/);
		assert.match(extension, /Runtime secret cache cleared/);
		assert.match(extension, /return;/);
		assert.doesNotMatch(extension, /~\/\.pi\/agent/);

		const activeModel = JSON.parse(
			await readFile(path.join(dir, "home", ".pi-win7-dusk", "agent", "active-model.json"), "utf8"),
		);
		assert.equal(activeModel.provider, "dusk-openai");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("configure-models defaults to existing provider settings when re-run", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-config-existing-"));
	try {
		const helper = path.join(dir, "secret-helper.mjs");
		const configure = path.join(dir, "configure-models.mjs");
		const runtimeSecret = path.join(tmpdir(), `pi-win7-runtime-existing-${Date.now()}.json`);
		await writeFile(helper, renderSecretHelper(), "utf8");
		await writeFile(configure, renderConfigureModelsScript(), "utf8");
		await writeFile(
			path.join(dir, "models.json"),
			JSON.stringify({
				providers: {
					"dusk-openai": {
						name: "dusk-openai",
						baseUrl: "http://192.0.2.10/v1",
						api: "openai-responses",
						apiKey: "!node \"$PI_WIN7_SECRET_HELPER\" get 'dusk-openai'",
						models: [{ id: "gpt-5.4", name: "gpt-5.4" }],
					},
				},
			}),
			"utf8",
		);
		await writeFile(path.join(dir, "active-model.json"), JSON.stringify({ provider: "dusk-openai", model: "gpt-5.4" }), "utf8");

		const result = spawnSync(process.execPath, [configure], {
			input: ["", "", "", "sk-test-secret", "", "pass123"].join("\n"),
			encoding: "utf8",
			env: {
				...process.env,
				PI_CODING_AGENT_DIR: dir,
				PI_WIN7_SECRET_HELPER: helper,
				PI_WIN7_RUNTIME_SECRET_PATH: runtimeSecret,
			},
		});

		assert.equal(result.status, 0, result.stderr || result.stdout);
		const models = JSON.parse(await readFile(path.join(dir, "models.json"), "utf8"));
		assert.equal(models.providers["dusk-openai"].api, "openai-responses");
		assert.equal(models.providers["dusk-openai"].baseUrl, "http://192.0.2.10/v1");
		assert.equal(models.providers["dusk-openai"].models[0].id, "gpt-5.4");
		await rm(runtimeSecret, { force: true });
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("configure-models script supports redirected input for repeatable setup", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-config-"));
	try {
		const helper = path.join(dir, "secret-helper.mjs");
		const configure = path.join(dir, "configure-models.mjs");
		const runtimeSecret = path.join(tmpdir(), `pi-win7-runtime-${Date.now()}.json`);
		await writeFile(helper, renderSecretHelper(), "utf8");
		await writeFile(configure, renderConfigureModelsScript(), "utf8");

		const result = spawnSync(
			process.execPath,
			[configure],
			{
				input: [
					"openai",
					"dusk-openai-test",
					"http://127.0.0.1:11434/v1",
					"sk-test-secret",
					"test-model",
					"pass123",
					"",
				].join("\n"),
				encoding: "utf8",
				env: {
					...process.env,
					PI_CODING_AGENT_DIR: dir,
					PI_WIN7_SECRET_HELPER: helper,
					PI_WIN7_RUNTIME_SECRET_PATH: runtimeSecret,
				},
			},
		);

		assert.equal(result.status, 0, result.stderr || result.stdout);
		assert.equal(result.stdout.includes("sk-test-secret"), false);
		assert.equal(result.stdout.includes("pass123"), false);
		const models = JSON.parse(await readFile(path.join(dir, "models.json"), "utf8"));
		assert.equal(models.providers["dusk-openai-test"].baseUrl, "http://127.0.0.1:11434/v1");
		assert.equal(models.providers["dusk-openai-test"].apiKey, "!node \"$PI_WIN7_SECRET_HELPER\" get 'dusk-openai-test'");
		const active = JSON.parse(await readFile(path.join(dir, "active-model.json"), "utf8"));
		assert.deepEqual(active, { provider: "dusk-openai-test", model: "test-model" });
		const settings = JSON.parse(await readFile(path.join(dir, "settings.json"), "utf8"));
		assert.equal(settings.defaultProvider, "dusk-openai-test");
		assert.equal(settings.defaultModel, "test-model");
		assert.ok(settings.enabledModels.includes("dusk-openai-test/*"));
		const encrypted = await readFile(path.join(dir, "secrets", "keys.enc.json"), "utf8");
		assert.equal(encrypted.includes("sk-test-secret"), false);
		await assert.rejects(() => readFile(path.join(dir, "secrets", "keys.runtime.json"), "utf8"));
		assert.match(await readFile(runtimeSecret, "utf8"), /sk-test-secret/);
		await rm(runtimeSecret, { force: true });
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("configure-models rejects an empty model id", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-empty-model-"));
	try {
		const helper = path.join(dir, "secret-helper.mjs");
		const configure = path.join(dir, "configure-models.mjs");
		await writeFile(helper, renderSecretHelper(), "utf8");
		await writeFile(configure, renderConfigureModelsScript(), "utf8");

		const result = spawnSync(process.execPath, [configure], {
			input: ["anthropic", "dusk-claude-test", "http://127.0.0.1:8080", "sk-test-secret", "", "pass123"].join(
				"\n",
			),
			encoding: "utf8",
			env: {
				...process.env,
				PI_CODING_AGENT_DIR: dir,
				PI_WIN7_SECRET_HELPER: helper,
			},
		});

		assert.notEqual(result.status, 0);
		assert.match(result.stderr || result.stdout, /Default model id is required/);
		await assert.rejects(() => readFile(path.join(dir, "models.json"), "utf8"));
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
