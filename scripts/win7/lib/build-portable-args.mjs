export function parseBuildPortableArgs(argv, defaults = {}) {
	const args = {
		repoRoot: defaults.repoRoot ?? process.cwd(),
		outputDir: defaults.outputDir ?? "out/win7",
		nodeRuntimeDir: defaults.nodeRuntimeDir ?? "vendor/node18-win7",
		skipAppCopy: false,
		requireFullToolBundle: false,
		strictAppBundle: false,
		toolDirs: {},
	};

	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index];
		if (arg === "--repo-root") {
			args.repoRoot = argv[++index];
		} else if (arg === "--out") {
			args.outputDir = argv[++index];
		} else if (arg === "--node-runtime") {
			args.nodeRuntimeDir = argv[++index];
		} else if (arg === "--skeleton-only") {
			args.skipAppCopy = true;
		} else if (arg === "--require-full-tools") {
			args.requireFullToolBundle = true;
		} else if (arg === "--strict-app") {
			args.strictAppBundle = true;
		} else if (arg === "--tool-dir") {
			const spec = argv[++index];
			const separator = spec?.indexOf("=");
			if (!spec || separator === undefined || separator <= 0) {
				throw new Error("--tool-dir expects id=path");
			}
			args.toolDirs[spec.slice(0, separator)] = spec.slice(separator + 1);
		} else {
			throw new Error(`Unknown argument: ${arg}`);
		}
	}

	for (const [name, value] of Object.entries(args)) {
		if (name === "toolDirs") continue;
		if (value === undefined) {
			throw new Error(`Missing value for ${name}`);
		}
	}

	return args;
}
