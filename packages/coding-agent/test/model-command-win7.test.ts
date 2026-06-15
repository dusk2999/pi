import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("Win7 portable model command support", () => {
	const source = () => readFileSync(join(import.meta.dirname, "../src/modes/interactive/interactive-mode.ts"), "utf8");

	it("handles /model refresh and /model test in the built-in model command path", () => {
		const text = source();

		expect(text).toContain('if (searchTerm === "refresh")');
		expect(text).toContain("handleModelRefreshCommand");
		expect(text).toContain('if (searchTerm === "test")');
		expect(text).toContain("handleModelTestCommand");
		expect(text).not.toContain("this.ui.select");
	});

	it("persists active model cache after built-in model switching", () => {
		const text = source();

		expect(text).toContain("writeActiveModelCache");
		expect(text).toContain("active-model.json");
	});
});
