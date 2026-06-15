import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { PRODUCT_NAME, createPortableSkeleton, getPortableLayout } from "./portable-core.mjs";
import { scanNodeEngines } from "./engine-scan.mjs";
import { getRequiredToolIds, getToolCatalog } from "./tool-catalog.mjs";

const WIN7_NODE_ENGINE = ">=18.18.0";

const WIN7_WORKSPACE_PACKAGES = [
	{
		name: "@earendil-works/pi-coding-agent",
		sourceDir: ["packages", "coding-agent"],
		dependencies: [
			"@earendil-works/pi-agent-core",
			"@earendil-works/pi-ai",
			"@earendil-works/pi-tui",
			"@silvia-odwyer/photon-node",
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
		],
	},
	{
		name: "@earendil-works/pi-agent-core",
		sourceDir: ["packages", "agent"],
		dependencies: ["@earendil-works/pi-ai", "ignore", "typebox", "yaml"],
	},
	{
		name: "@earendil-works/pi-ai",
		sourceDir: ["packages", "ai"],
		dependencies: ["@anthropic-ai/sdk", "http-proxy-agent", "https-proxy-agent", "openai", "partial-json", "typebox"],
	},
	{
		name: "@earendil-works/pi-tui",
		sourceDir: ["packages", "tui"],
		dependencies: ["get-east-asian-width", "marked"],
	},
];

const WORKSPACE_PACKAGE_BY_NAME = new Map(WIN7_WORKSPACE_PACKAGES.map((pkg) => [pkg.name, pkg]));

async function exists(file) {
	try {
		await stat(file);
		return true;
	} catch {
		return false;
	}
}

async function copyIfExists(from, to, warnings, label) {
	if (!(await exists(from))) {
		warnings.push(`${label} not found: ${from}`);
		return false;
	}
	await mkdir(path.dirname(to), { recursive: true });
	await cp(from, to, { recursive: true, force: true });
	return true;
}

async function copyWin7Scripts(repoRoot, appDir, warnings) {
	const source = path.join(repoRoot, "scripts", "win7");
	const target = path.join(appDir, "scripts", "win7");
	const copied = await copyIfExists(source, target, warnings, "win7 scripts");
	if (!copied) return;
	await rm(path.join(target, "test"), { recursive: true, force: true });
}

async function cleanupPortableGitPostInstall(toolRoot) {
	await rm(path.join(toolRoot, "etc", "post-install"), { recursive: true, force: true });
	await rm(path.join(toolRoot, "post-install.bat"), { force: true });
}

function catalogTargetById() {
	return Object.fromEntries(getToolCatalog().map((tool) => [tool.id, tool.targetDir]));
}

async function readJson(file) {
	return JSON.parse(await readFile(file, "utf8"));
}

async function writeJson(file, value) {
	await mkdir(path.dirname(file), { recursive: true });
	await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function nodeModulePath(nodeModulesDir, packageName) {
	return path.join(nodeModulesDir, ...packageName.split("/"));
}

function filterDependencies(sourcePackageJson, allowedDependencies) {
	const dependencies = {};
	for (const name of allowedDependencies) {
		const version =
			sourcePackageJson.dependencies?.[name] ??
			sourcePackageJson.optionalDependencies?.[name] ??
			sourcePackageJson.peerDependencies?.[name] ??
			"*";
		dependencies[name] = version;
	}
	return dependencies;
}

function rewriteWorkspacePackageJson(sourcePackageJson, workspaceSpec) {
	const rewritten = {
		name: sourcePackageJson.name,
		version: sourcePackageJson.version,
		description: sourcePackageJson.description,
		type: sourcePackageJson.type,
		bin: sourcePackageJson.bin,
		main: sourcePackageJson.main,
		types: sourcePackageJson.types,
		exports: sourcePackageJson.exports,
		files: sourcePackageJson.files,
		keywords: sourcePackageJson.keywords,
		author: sourcePackageJson.author,
		license: sourcePackageJson.license,
		repository: sourcePackageJson.repository,
		piConfig: sourcePackageJson.piConfig,
		dependencies: filterDependencies(sourcePackageJson, workspaceSpec.dependencies),
		engines: { node: WIN7_NODE_ENGINE },
	};
	for (const [key, value] of Object.entries(rewritten)) {
		if (value === undefined) {
			delete rewritten[key];
		}
	}
	if (workspaceSpec.name === "@earendil-works/pi-coding-agent") {
		rewritten.piConfig = {
			...(typeof rewritten.piConfig === "object" && rewritten.piConfig ? rewritten.piConfig : {}),
			configDir: ".pi-win7-dusk",
		};
	}
	return rewritten;
}

async function copyOptionalPath(from, to) {
	if (!(await exists(from))) {
		return false;
	}
	await mkdir(path.dirname(to), { recursive: true });
	await cp(from, to, { recursive: true, force: true });
	return true;
}

async function copyWorkspacePackage(repoRoot, appNodeModulesDir, workspaceSpec, copiedWorkspace, warnings, strictAppBundle) {
	if (copiedWorkspace.has(workspaceSpec.name)) {
		return;
	}
	copiedWorkspace.add(workspaceSpec.name);

	const sourceDir = path.join(repoRoot, ...workspaceSpec.sourceDir);
	const sourcePackagePath = path.join(sourceDir, "package.json");
	if (!(await exists(sourcePackagePath))) {
		const message = `workspace package not found: ${workspaceSpec.name} at ${sourcePackagePath}`;
		if (strictAppBundle) throw new Error(message);
		warnings.push(message);
		return;
	}

	const sourcePackageJson = await readJson(sourcePackagePath);
	const destDir = nodeModulePath(appNodeModulesDir, workspaceSpec.name);
	await mkdir(destDir, { recursive: true });
	await writeJson(path.join(destDir, "package.json"), rewriteWorkspacePackageJson(sourcePackageJson, workspaceSpec));

	const distCopied = await copyOptionalPath(path.join(sourceDir, "dist"), path.join(destDir, "dist"));
	if (!distCopied) {
		const message = `workspace dist not found: ${workspaceSpec.name}; run the normal build first`;
		if (strictAppBundle) throw new Error(message);
		warnings.push(message);
	}
	for (const relativePath of ["README.md", "CHANGELOG.md", "containerization.md", "docs", "examples"]) {
		await copyOptionalPath(path.join(sourceDir, relativePath), path.join(destDir, relativePath));
	}
}

async function copyExternalPackageRecursive(repoRoot, appNodeModulesDir, packageName, copiedExternal, warnings, strictAppBundle) {
	if (WORKSPACE_PACKAGE_BY_NAME.has(packageName)) {
		return;
	}
	if (copiedExternal.has(packageName)) {
		return;
	}
	copiedExternal.add(packageName);

	const sourceDir = nodeModulePath(path.join(repoRoot, "node_modules"), packageName);
	const sourcePackagePath = path.join(sourceDir, "package.json");
	if (!(await exists(sourcePackagePath))) {
		const message = `external dependency not found: ${packageName} at ${sourceDir}`;
		if (strictAppBundle) throw new Error(message);
		warnings.push(message);
		return;
	}

	const destDir = nodeModulePath(appNodeModulesDir, packageName);
	await mkdir(path.dirname(destDir), { recursive: true });
	await cp(sourceDir, destDir, { recursive: true, force: true });

	const packageJson = await readJson(sourcePackagePath);
	for (const depName of Object.keys(packageJson.dependencies ?? {})) {
		await copyExternalPackageRecursive(repoRoot, appNodeModulesDir, depName, copiedExternal, warnings, strictAppBundle);
	}
}

async function copyWin7AppNodeModules(repoRoot, appDir, warnings, strictAppBundle) {
	const appNodeModulesDir = path.join(appDir, "node_modules");
	await mkdir(appNodeModulesDir, { recursive: true });

	const copiedWorkspace = new Set();
	for (const workspaceSpec of WIN7_WORKSPACE_PACKAGES) {
		await copyWorkspacePackage(repoRoot, appNodeModulesDir, workspaceSpec, copiedWorkspace, warnings, strictAppBundle);
	}

	const copiedExternal = new Set();
	for (const workspaceSpec of WIN7_WORKSPACE_PACKAGES) {
		for (const depName of workspaceSpec.dependencies) {
			await copyExternalPackageRecursive(repoRoot, appNodeModulesDir, depName, copiedExternal, warnings, strictAppBundle);
		}
	}

	const engineScan = await scanNodeEngines(appNodeModulesDir, { maxMajor: 18 });
	if (engineScan.violations.length > 0) {
		const details = engineScan.violations
			.slice(0, 10)
			.map((violation) => `${violation.name}@${violation.version} requires ${violation.engine}`)
			.join("; ");
		throw new Error(`Win7 app bundle contains Node >18 dependencies: ${details}`);
	}
	return appNodeModulesDir;
}

export async function buildPortablePackage({
	repoRoot,
	outputDir,
	nodeRuntimeDir,
	skipAppCopy = false,
	toolDirs = {},
	requireFullToolBundle = false,
	strictAppBundle = false,
}) {
	const nodeExe = path.join(nodeRuntimeDir, "node.exe");
	if (!(await exists(nodeExe))) {
		throw new Error(`Missing bundled Node runtime: expected ${nodeExe}`);
	}
	if (requireFullToolBundle) {
		const missingTools = [];
		for (const id of getRequiredToolIds()) {
			if (id === "node18-win7") continue;
			const source = toolDirs[id];
			if (!source || !(await exists(source))) {
				missingTools.push(id);
			}
		}
		if (missingTools.length > 0) {
			throw new Error(`Missing full bundle tool sources: ${missingTools.join(", ")}`);
		}
	}

	const root = path.join(outputDir, PRODUCT_NAME);
	const warnings = [];
	await rm(root, { recursive: true, force: true });
	await createPortableSkeleton(root);

	await cp(nodeRuntimeDir, path.join(root, "runtime", "node18-win7"), { recursive: true, force: true });

	if (skipAppCopy) {
		warnings.push("App copy skipped; package is a skeleton only.");
	} else {
		const appDir = path.join(root, "app", PRODUCT_NAME);
		await mkdir(appDir, { recursive: true });
		await copyWin7AppNodeModules(repoRoot, appDir, warnings, strictAppBundle);
		await copyWin7Scripts(repoRoot, appDir, warnings);
	}

	const toolTargets = catalogTargetById();
	for (const [id, sourceDir] of Object.entries(toolDirs)) {
		const target = toolTargets[id];
		if (!target) {
			warnings.push(`Unknown tool id ignored: ${id}`);
			continue;
		}
		const targetDir = path.join(root, target);
		const copied = await copyIfExists(sourceDir, targetDir, warnings, `tool ${id}`);
		if (copied && id === "PortableGit") {
			await cleanupPortableGitPostInstall(targetDir);
		}
	}

	const pkg = await readJson(path.join(repoRoot, "package.json"));
	const sourceCommitResult = spawnSync("git", ["-C", repoRoot, "rev-parse", "HEAD"], {
		encoding: "utf8",
		windowsHide: true,
	});
	const sourceCommit = sourceCommitResult.status === 0 ? sourceCommitResult.stdout.trim() : undefined;
	const sourceStatusResult = spawnSync("git", ["-C", repoRoot, "status", "--short"], {
		encoding: "utf8",
		windowsHide: true,
	});
	const sourceStatus =
		sourceStatusResult.status === 0
			? sourceStatusResult.stdout
					.trim()
					.split(/\r?\n/)
					.filter((line) => line && !/^\?\? (out|vendor)\//.test(line))
			: undefined;
	const manifestPath = path.join(root, "manifest.json");
	const existingManifest = await readJson(manifestPath);
	await writeJson(manifestPath, {
		...existingManifest,
		productName: PRODUCT_NAME,
		note: "Full pi-win7-dusk portable bundle for Windows 7 SP1 x64. Extract and run start-pi-admin.bat.",
		sourcePackage: pkg.name,
		sourceVersion: pkg.version,
		sourceCommit,
		sourceStatus,
		systemArchitecture: process.arch,
		nodeRuntime: "runtime/node18-win7/node.exe",
		containsBundledNode: true,
		containsBundledNodeModules: !skipAppCopy,
		officialPiIsolation: {
			configDir: "home/.pi-win7-dusk/agent",
			doesNotUse: "~/.pi/agent",
			globalPathMutation: false,
		},
		warnings,
	});

	return {
		productName: PRODUCT_NAME,
		root,
		layout: getPortableLayout(root),
		warnings,
	};
}
