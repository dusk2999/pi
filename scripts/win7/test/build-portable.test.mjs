import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { buildPortablePackage } from "../lib/build-portable-core.mjs";
import { getRequiredToolIds } from "../lib/tool-catalog.mjs";

async function writePackage(dir, pkg, files = {}) {
	await mkdir(dir, { recursive: true });
	await writeFile(path.join(dir, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
	for (const [relativePath, content] of Object.entries(files)) {
		const file = path.join(dir, relativePath);
		await mkdir(path.dirname(file), { recursive: true });
		await writeFile(file, content, "utf8");
	}
}

async function writeExternalPackage(repoRoot, name, dependencies = {}) {
	const packageDir = path.join(repoRoot, "node_modules", ...name.split("/"));
	await writePackage(
		packageDir,
		{
			name,
			version: "1.0.0",
			type: "module",
			main: "index.js",
			engines: { node: ">=18" },
			dependencies,
		},
		{ "index.js": "export default {};\n" },
	);
}

test("buildPortablePackage refuses to build without a bundled Node runtime", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-build-no-node-"));
	try {
		await assert.rejects(
			() =>
				buildPortablePackage({
					repoRoot: process.cwd(),
					outputDir: path.join(dir, "out"),
					nodeRuntimeDir: path.join(dir, "missing-node18-win7"),
					skipAppCopy: true,
				}),
			/bundled Node runtime/i,
		);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("buildPortablePackage creates portable root with runtime and app placeholders", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-build-"));
	try {
		const runtime = path.join(dir, "node18-win7");
		await writeFile(path.join(runtime, "node.exe"), "fake-node", { encoding: "utf8" }).catch(async () => {
			await import("node:fs/promises").then(({ mkdir }) => mkdir(runtime, { recursive: true }));
			await writeFile(path.join(runtime, "node.exe"), "fake-node", "utf8");
		});

		const outputDir = path.join(dir, "out");
		const result = await buildPortablePackage({
			repoRoot: process.cwd(),
			outputDir,
			nodeRuntimeDir: runtime,
			skipAppCopy: true,
		});

		assert.equal(result.productName, "pi-win7-dusk");
		assert.equal(result.warnings.includes("App copy skipped; package is a skeleton only."), true);
		assert.match(await readFile(path.join(outputDir, "pi-win7-dusk", "使用手册-中英对照.txt"), "utf8"), /Pi Win7/);
		assert.match(await readFile(path.join(outputDir, "pi-win7-dusk", "runtime", "node18-win7", "node.exe"), "utf8"), /fake-node/);
		assert.match(await readFile(path.join(outputDir, "pi-win7-dusk", "manifest.json"), "utf8"), /node18-win7/);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("buildPortablePackage full mode requires every bundled tool source", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-build-tools-"));
	try {
		const runtime = path.join(dir, "node18-win7");
		await import("node:fs/promises").then(({ mkdir }) => mkdir(runtime, { recursive: true }));
		await writeFile(path.join(runtime, "node.exe"), "fake-node", "utf8");

		await assert.rejects(
			() =>
				buildPortablePackage({
					repoRoot: process.cwd(),
					outputDir: path.join(dir, "out"),
					nodeRuntimeDir: runtime,
					skipAppCopy: true,
					requireFullToolBundle: true,
					toolDirs: {},
				}),
			/missing full bundle tool sources/i,
		);

		const required = getRequiredToolIds().filter((id) => id !== "node18-win7");
		const toolDirs = {};
		for (const id of required) {
			const toolDir = path.join(dir, "tools-src", id);
			await import("node:fs/promises").then(({ mkdir }) => mkdir(toolDir, { recursive: true }));
			await writeFile(path.join(toolDir, "placeholder.txt"), id, "utf8");
			toolDirs[id] = toolDir;
		}

		const result = await buildPortablePackage({
			repoRoot: process.cwd(),
			outputDir: path.join(dir, "out-ok"),
			nodeRuntimeDir: runtime,
			skipAppCopy: true,
			requireFullToolBundle: true,
			toolDirs,
		});
		assert.equal(result.warnings.includes("App copy skipped; package is a skeleton only."), true);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("buildPortablePackage copies tools to their catalog target directories", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-build-tool-targets-"));
	try {
		const runtime = path.join(dir, "node18-win7");
		await import("node:fs/promises").then(({ mkdir }) => mkdir(runtime, { recursive: true }));
		await writeFile(path.join(runtime, "node.exe"), "fake-node", "utf8");

		const gitSource = path.join(dir, "portable-git-source");
		await import("node:fs/promises").then(({ mkdir }) =>
			mkdir(path.join(gitSource, "etc", "post-install"), { recursive: true }),
		);
		await writeFile(path.join(gitSource, "git-marker.txt"), "git", "utf8");
		await writeFile(path.join(gitSource, "post-install.bat"), "echo noisy\n", "utf8");
		await writeFile(path.join(gitSource, "etc", "post-install", "git.post"), "echo noisy\n", "utf8");

		const result = await buildPortablePackage({
			repoRoot: process.cwd(),
			outputDir: path.join(dir, "out"),
			nodeRuntimeDir: runtime,
			skipAppCopy: true,
			toolDirs: {
				PortableGit: gitSource,
			},
		});

		await stat(path.join(result.root, "tools", "git", "git-marker.txt"));
		await assert.rejects(() => stat(path.join(result.root, "tools", "git", "post-install.bat")));
		await assert.rejects(() => stat(path.join(result.root, "tools", "git", "etc", "post-install", "git.post")));
		await assert.rejects(() => stat(path.join(result.root, "tools", "PortableGit", "git-marker.txt")));
		const manifest = JSON.parse(await readFile(path.join(result.root, "manifest.json"), "utf8"));
		assert.match(manifest.note, /Full pi-win7-dusk portable bundle/);
		assert.equal(manifest.systemArchitecture, process.arch);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("buildPortablePackage writes a Node 18 compatible app node_modules bundle", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-build-app-bundle-"));
	try {
		const repoRoot = path.join(dir, "repo");
		const runtime = path.join(dir, "node18-win7");
		await mkdir(runtime, { recursive: true });
		await writeFile(path.join(runtime, "node.exe"), "fake-node", "utf8");

		await writePackage(
			path.join(repoRoot, "packages", "coding-agent"),
			{
				name: "@earendil-works/pi-coding-agent",
				version: "0.79.3",
				type: "module",
				main: "./dist/index.js",
				bin: { pi: "dist/cli.js" },
				piConfig: { configDir: ".pi" },
				engines: { node: ">=22.19.0" },
				dependencies: {
					"@earendil-works/pi-agent-core": "^0.79.3",
					"@earendil-works/pi-ai": "^0.79.3",
					"@earendil-works/pi-tui": "^0.79.3",
					"@silvia-odwyer/photon-node": "0.3.4",
					chalk: "1.0.0",
					"hosted-git-info": "9.0.3",
					undici: "8.3.0",
				},
			},
			{
				"dist/cli.js": "console.log('pi');\n",
				"dist/index.js": "export {};\n",
				"README.md": "readme\n",
			},
		);
		await writePackage(
			path.join(repoRoot, "packages", "agent"),
			{
				name: "@earendil-works/pi-agent-core",
				version: "0.79.3",
				type: "module",
				main: "./dist/index.js",
				engines: { node: ">=22.19.0" },
				dependencies: { "@earendil-works/pi-ai": "^0.79.3", yaml: "1.0.0" },
			},
			{ "dist/index.js": "export {};\n" },
		);
		await writePackage(
			path.join(repoRoot, "packages", "ai"),
			{
				name: "@earendil-works/pi-ai",
				version: "0.79.3",
				type: "module",
				main: "./dist/index.js",
				engines: { node: ">=22.19.0" },
				dependencies: {
					"@anthropic-ai/sdk": "1.0.0",
					"@aws-sdk/client-bedrock-runtime": "1.0.0",
					"@google/genai": "1.0.0",
					openai: "1.0.0",
					typebox: "1.0.0",
				},
			},
			{ "dist/index.js": "export {};\n" },
		);
		await writePackage(
			path.join(repoRoot, "packages", "tui"),
			{
				name: "@earendil-works/pi-tui",
				version: "0.79.3",
				type: "module",
				main: "./dist/index.js",
				engines: { node: ">=22.19.0" },
				dependencies: { marked: "1.0.0" },
			},
			{ "dist/index.js": "export {};\n" },
		);
		await writePackage(
			repoRoot,
			{
				name: "pi-monorepo",
				version: "0.0.3",
				type: "module",
			},
		);

		for (const name of [
			"chalk",
			"cross-spawn",
			"diff",
			"highlight.js",
			"ignore",
			"jiti",
			"minimatch",
			"proper-lockfile",
			"semver",
			"typebox",
			"yaml",
			"openai",
			"http-proxy-agent",
			"https-proxy-agent",
			"partial-json",
			"get-east-asian-width",
			"marked",
			"@silvia-odwyer/photon-node",
		]) {
			await writeExternalPackage(repoRoot, name);
		}
		await writeExternalPackage(repoRoot, "@anthropic-ai/sdk", { "json-schema-to-ts": "1.0.0" });
		await writeExternalPackage(repoRoot, "json-schema-to-ts");
		await mkdir(path.join(repoRoot, "scripts", "win7", "test"), { recursive: true });
		await writeFile(path.join(repoRoot, "scripts", "win7", "runtime-helper.mjs"), "export {};\n", "utf8");
		await writeFile(path.join(repoRoot, "scripts", "win7", "test", "fixture.test.mjs"), "sk-test-secret\n", "utf8");

		const result = await buildPortablePackage({
			repoRoot,
			outputDir: path.join(dir, "out"),
			nodeRuntimeDir: runtime,
		});
		const appNodeModules = path.join(result.root, "app", "pi-win7-dusk", "node_modules");
		const codingPackage = JSON.parse(
			await readFile(
				path.join(appNodeModules, "@earendil-works", "pi-coding-agent", "package.json"),
				"utf8",
			),
		);

		await stat(path.join(appNodeModules, "@earendil-works", "pi-coding-agent", "dist", "cli.js"));
		await stat(path.join(appNodeModules, "@silvia-odwyer", "photon-node", "index.js"));
		await stat(path.join(appNodeModules, "@anthropic-ai", "sdk", "index.js"));
		await stat(path.join(appNodeModules, "json-schema-to-ts", "index.js"));
		assert.equal(codingPackage.engines.node, ">=18.18.0");
		assert.equal(codingPackage.piConfig.configDir, ".pi-win7-dusk");
		assert.equal(codingPackage.dependencies.undici, undefined);
		assert.equal(codingPackage.dependencies["hosted-git-info"], undefined);
		assert.equal(codingPackage.dependencies.glob, undefined);
		await stat(path.join(result.root, "app", "pi-win7-dusk", "scripts", "win7", "runtime-helper.mjs"));
		await assert.rejects(() =>
			stat(path.join(result.root, "app", "pi-win7-dusk", "scripts", "win7", "test", "fixture.test.mjs")),
		);

		await assert.rejects(() => stat(path.join(appNodeModules, "@google", "genai")));
		await assert.rejects(() => stat(path.join(appNodeModules, "@aws-sdk", "client-bedrock-runtime")));
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
