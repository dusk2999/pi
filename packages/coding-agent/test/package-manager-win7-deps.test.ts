import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("package manager Win7 dependency profile", () => {
	it("does not statically import glob's Node 20 transitive dependency chain", () => {
		const source = readFileSync(join(import.meta.dirname, "../src/core/package-manager.ts"), "utf8");

		expect(source).not.toContain('from "glob"');
		expect(source).not.toContain("from 'glob'");
	});

	it("can disable global .agents skill discovery for the portable Win7 build", () => {
		const source = readFileSync(join(import.meta.dirname, "../src/core/package-manager.ts"), "utf8");

		expect(source).toContain("PI_WIN7_PORTABLE");
		expect(source).toContain("disableGlobalAgentsSkills");
	});
});
