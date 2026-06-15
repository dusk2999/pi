import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

test("utils.ts avoids RegExp v flag so Node 18 can parse the TUI package", () => {
	const source = readFileSync(join(import.meta.dirname, "../src/utils.ts"), "utf8");

	assert.doesNotMatch(source, /\/[a-z]*v[a-z]*;/);
	assert.doesNotMatch(source, /RGI_Emoji/);
});
