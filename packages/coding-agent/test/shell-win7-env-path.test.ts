import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getShellConfig } from "../src/utils/shell.ts";

let tempDir: string | undefined;

afterEach(() => {
	if (tempDir) {
		rmSync(tempDir, { recursive: true, force: true });
		tempDir = undefined;
	}
});

describe("getShellConfig portable paths", () => {
	it("expands Windows-style environment variables before checking custom shellPath", () => {
		tempDir = mkdtempSync(join(tmpdir(), "pi-win7-shell-"));
		const binDir = join(tempDir, "tools", "git", "bin");
		mkdirSync(binDir, { recursive: true });
		const bashPath = join(binDir, "bash.exe");
		writeFileSync(bashPath, "");

		const previous = process.env.PI_WIN7_TEST_ROOT;
		process.env.PI_WIN7_TEST_ROOT = tempDir;
		try {
			expect(getShellConfig(String.raw`%PI_WIN7_TEST_ROOT%\tools\git\bin\bash.exe`)).toEqual({
				shell: bashPath,
				args: ["-c"],
			});
		} finally {
			if (previous === undefined) delete process.env.PI_WIN7_TEST_ROOT;
			else process.env.PI_WIN7_TEST_ROOT = previous;
		}
	});
});
