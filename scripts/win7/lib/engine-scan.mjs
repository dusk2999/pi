import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

async function existsDir(dir) {
	try {
		return (await stat(dir)).isDirectory();
	} catch {
		return false;
	}
}

function minimumMajorForComparator(comparator) {
	const match = comparator.match(/(?:>=|\^|~|>|=)?\s*(\d+)(?:\.\d+)?(?:\.\d+)?/);
	return match ? Number(match[1]) : undefined;
}

export function engineRequiresAboveMajor(range, maxMajor) {
	if (!range || typeof range !== "string") return false;
	const alternatives = range.split("||").map((part) => part.trim()).filter(Boolean);
	if (alternatives.length === 0) return false;

	return alternatives.every((alternative) => {
		const majors = alternative
			.split(/\s+/)
			.map(minimumMajorForComparator)
			.filter((major) => major !== undefined);
		return majors.length > 0 && Math.min(...majors) > maxMajor;
	});
}

async function walkPackages(dir, packages = []) {
	if (!(await existsDir(dir))) return packages;
	const entries = await readdir(dir, { withFileTypes: true });
	for (const entry of entries) {
		if (!entry.isDirectory()) continue;
		const full = path.join(dir, entry.name);
		if (entry.name.startsWith(".")) continue;
		if (entry.name.startsWith("@")) {
			await walkPackages(full, packages);
			continue;
		}
		const packageJson = path.join(full, "package.json");
		try {
			const parsed = JSON.parse(await readFile(packageJson, "utf8"));
			packages.push({ path: packageJson, packageDir: full, packageJson: parsed });
		} catch {
			// Directory under node_modules without package.json; keep walking for nested packages.
		}
		await walkPackages(path.join(full, "node_modules"), packages);
	}
	return packages;
}

export async function scanNodeEngines(nodeModulesDir, { maxMajor = 18 } = {}) {
	const packages = await walkPackages(nodeModulesDir);
	const violations = [];
	for (const item of packages) {
		const engine = item.packageJson?.engines?.node;
		if (engineRequiresAboveMajor(engine, maxMajor)) {
			violations.push({
				name: item.packageJson.name ?? path.basename(item.packageDir),
				version: item.packageJson.version,
				engine,
				path: item.path,
			});
		}
	}
	return { ok: violations.length === 0, violations };
}
