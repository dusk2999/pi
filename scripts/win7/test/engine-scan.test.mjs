import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { scanNodeEngines } from "../lib/engine-scan.mjs";

async function writePackage(root, rel, pkg) {
	const file = path.join(root, rel, "package.json");
	await mkdir(path.dirname(file), { recursive: true });
	await writeFile(file, JSON.stringify(pkg, null, 2), "utf8");
}

test("scanNodeEngines reports dependencies that require Node above 18", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-engines-"));
	try {
		await writePackage(dir, "node_modules/ok", { name: "ok", engines: { node: ">=18" } });
		await writePackage(dir, "node_modules/bad", { name: "bad", engines: { node: ">=20" } });
		await writePackage(dir, "node_modules/nested/node_modules/worse", {
			name: "worse",
			engines: { node: ">=22.19.0" },
		});

		const result = await scanNodeEngines(path.join(dir, "node_modules"), { maxMajor: 18 });
		assert.equal(result.ok, false);
		assert.deepEqual(
			result.violations.map((item) => item.name).sort(),
			["bad", "worse"],
		);
		assert.equal(result.violations[0].path.includes("node_modules"), true);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("scanNodeEngines passes packages without strict engine requirements", async () => {
	const dir = await mkdtemp(path.join(tmpdir(), "pi-win7-engines-ok-"));
	try {
		await writePackage(dir, "node_modules/no-engines", { name: "no-engines" });
		await writePackage(dir, "node_modules/range", { name: "range", engines: { node: ">=16 || >=18" } });

		const result = await scanNodeEngines(path.join(dir, "node_modules"), { maxMajor: 18 });
		assert.equal(result.ok, true);
		assert.deepEqual(result.violations, []);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
