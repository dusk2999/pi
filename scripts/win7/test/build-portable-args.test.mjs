import assert from "node:assert/strict";
import { test } from "node:test";

import { parseBuildPortableArgs } from "../lib/build-portable-args.mjs";

test("parseBuildPortableArgs supports full offline bundle inputs", () => {
	const args = parseBuildPortableArgs(
		[
			"--repo-root",
			"D:\\repo",
			"--out",
			"D:\\out",
			"--node-runtime",
			"D:\\node18",
			"--require-full-tools",
			"--strict-app",
			"--tool-dir",
			"PortableGit=D:\\tools\\git",
			"--tool-dir",
			"7zip=D:\\tools\\7zip",
		],
		{ repoRoot: "fallback" },
	);

	assert.equal(args.repoRoot, "D:\\repo");
	assert.equal(args.outputDir, "D:\\out");
	assert.equal(args.nodeRuntimeDir, "D:\\node18");
	assert.equal(args.requireFullToolBundle, true);
	assert.equal(args.strictAppBundle, true);
	assert.deepEqual(args.toolDirs, {
		PortableGit: "D:\\tools\\git",
		"7zip": "D:\\tools\\7zip",
	});
});

test("parseBuildPortableArgs rejects malformed tool directories", () => {
	assert.throws(() => parseBuildPortableArgs(["--tool-dir", "PortableGit"]), /id=path/);
});
