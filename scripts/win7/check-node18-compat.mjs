#!/usr/bin/env node
import path from "node:path";
import { scanNodeEngines } from "./lib/engine-scan.mjs";

const nodeModulesDir = process.argv[2] ?? path.join(process.cwd(), "node_modules");
const result = await scanNodeEngines(nodeModulesDir, { maxMajor: 18 });

if (!result.ok) {
	console.error(`Node 18 compatibility check failed for ${nodeModulesDir}`);
	for (const violation of result.violations) {
		console.error(`- ${violation.name}@${violation.version ?? "unknown"} requires node ${violation.engine}`);
		console.error(`  ${violation.path}`);
	}
	process.exit(1);
}

console.log(`Node 18 compatibility check passed for ${nodeModulesDir}`);
