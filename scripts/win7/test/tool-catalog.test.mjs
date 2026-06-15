import assert from "node:assert/strict";
import { test } from "node:test";

import {
	getArchitectureSupport,
	getRequiredToolIds,
	getToolCatalog,
	getVerifyCommands,
} from "../lib/tool-catalog.mjs";

const expectedToolIds = [
	"node18-win7",
	"PortableGit",
	"curl",
	"ripgrep",
	"fd",
	"jq",
	"nmap",
	"npcap",
	"7zip",
	"clink",
	"busybox",
	"conemu",
];

test("catalog lists every bundled Win7 portable tool with required metadata", () => {
	const catalog = getToolCatalog();

	assert.deepEqual(
		catalog.map((tool) => tool.id),
		expectedToolIds,
	);
	assert.equal(new Set(catalog.map((tool) => tool.id)).size, expectedToolIds.length);

	for (const tool of catalog) {
		assert.equal(typeof tool.id, "string");
		assert.equal(typeof tool.label, "string");
		assert.equal(typeof tool.targetDir, "string");
		assert.equal(typeof tool.requiredForFullBundle, "boolean");
		assert.equal(typeof tool.win7SupportNote, "string");
		assert.equal(typeof tool.verifyCommand, "string");
		assert.notEqual(tool.label.length, 0);
		assert.match(tool.targetDir, /^(runtime|tools)[\\/]/);
		assert.notEqual(tool.win7SupportNote.length, 0);
		assert.notEqual(tool.verifyCommand.length, 0);
	}
});

test("required tool ids match the full portable bundle", () => {
	assert.deepEqual(getRequiredToolIds(), expectedToolIds);
});

test("verify commands are keyed by tool id and point at bundled executables", () => {
	const commands = getVerifyCommands();

	assert.deepEqual(Object.keys(commands), expectedToolIds);
	assert.equal(commands["node18-win7"], String.raw`runtime\node18-win7\node.exe --version`);
	assert.equal(commands.PortableGit, String.raw`tools\git\bin\git.exe --version`);
	assert.equal(commands.curl, String.raw`tools\curl\curl.exe --version`);
	assert.equal(commands.ripgrep, String.raw`tools\rg\rg.exe --version`);
	assert.equal(commands.fd, String.raw`tools\fd\fd.exe --version`);
	assert.equal(commands.jq, String.raw`tools\jq\jq.exe --version`);
	assert.equal(commands.nmap, String.raw`tools\nmap\nmap.exe --version`);
	assert.equal(commands.npcap, String.raw`tools\npcap\npcap-installer.exe /?`);
	assert.equal(commands["7zip"], String.raw`tools\7zip\7za.exe i`);
	assert.equal(commands.clink, String.raw`tools\clink\clink_x64.exe --version`);
	assert.equal(commands.busybox, String.raw`tools\busybox\busybox.exe sh -c "echo busybox"`);
	assert.equal(commands.conemu, String.raw`tools\conemu\ConEmu\ConEmuC64.exe -ErrorLevel 0`);
});

test("architecture support marks x64 as full and x86 as detect, unsupported, or optional", () => {
	const x64 = getArchitectureSupport("x64");
	const x86 = getArchitectureSupport("x86");
	const allowedX86Support = new Set(["detect", "unsupported", "optional"]);

	assert.deepEqual(Object.keys(x64), expectedToolIds);
	assert.deepEqual(Object.keys(x86), expectedToolIds);

	for (const id of expectedToolIds) {
		assert.equal(x64[id], "full");
		assert.equal(allowedX86Support.has(x86[id]), true, `${id} has invalid x86 support: ${x86[id]}`);
	}

	assert.equal(getArchitectureSupport("amd64").curl, "full");
	assert.equal(getArchitectureSupport("ia32").curl, "detect");
	assert.equal(getArchitectureSupport("arm64").curl, "unsupported");
});
