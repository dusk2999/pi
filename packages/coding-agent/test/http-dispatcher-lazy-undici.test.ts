import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("http-dispatcher", () => {
	it("does not statically import undici at module load time", () => {
		const source = readFileSync(join(import.meta.dirname, "../src/core/http-dispatcher.ts"), "utf8");

		expect(source).not.toContain('from "undici"');
		expect(source).not.toContain("from 'undici'");
	});

	it("can be imported for timeout helpers without eagerly loading undici", async () => {
		const mod = await import("../src/core/http-dispatcher.ts");

		expect(mod.parseHttpIdleTimeoutMs("disabled")).toBe(0);
		expect(mod.parseHttpIdleTimeoutMs("30000")).toBe(30000);
		expect(mod.formatHttpIdleTimeoutMs(30000)).toBe("30 sec");
	});

	it("can skip npm undici wiring for the Win7 portable runtime", async () => {
		const mod = await import("../src/core/http-dispatcher.ts");
		const previous = process.env.PI_WIN7_SKIP_UNDICI;
		process.env.PI_WIN7_SKIP_UNDICI = "1";
		try {
			expect(() => mod.configureHttpDispatcher()).not.toThrow();
		} finally {
			if (previous === undefined) {
				delete process.env.PI_WIN7_SKIP_UNDICI;
			} else {
				process.env.PI_WIN7_SKIP_UNDICI = previous;
			}
		}
	});
});
