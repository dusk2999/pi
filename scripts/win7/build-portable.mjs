#!/usr/bin/env node
import { buildPortablePackage } from "./lib/build-portable-core.mjs";
import { parseBuildPortableArgs } from "./lib/build-portable-args.mjs";

const args = parseBuildPortableArgs(process.argv.slice(2));

const result = await buildPortablePackage(args);

console.log(`Built ${result.productName}: ${result.root}`);
for (const warning of result.warnings) {
	console.warn(`warning: ${warning}`);
}
