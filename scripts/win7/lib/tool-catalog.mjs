const TOOL_CATALOG = [
	{
		id: "node18-win7",
		label: "Node.js 18 for Windows 7",
		targetDir: String.raw`runtime\node18-win7`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support; x86 is unsupported for this bundled Node runtime.",
		verifyCommand: String.raw`runtime\node18-win7\node.exe --version`,
		architectureSupport: { x64: "full", x86: "unsupported" },
	},
	{
		id: "PortableGit",
		label: "PortableGit",
		targetDir: String.raw`tools\git`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support; x86 is detect-only when a matching portable build is supplied.",
		verifyCommand: String.raw`tools\git\bin\git.exe --version`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
	{
		id: "curl",
		label: "curl",
		targetDir: String.raw`tools\curl`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support; x86 is detect-only when a matching binary is supplied.",
		verifyCommand: String.raw`tools\curl\curl.exe --version`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
	{
		id: "ripgrep",
		label: "ripgrep",
		targetDir: String.raw`tools\rg`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support; x86 is detect-only when a matching binary is supplied.",
		verifyCommand: String.raw`tools\rg\rg.exe --version`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
	{
		id: "fd",
		label: "fd",
		targetDir: String.raw`tools\fd`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support; x86 is detect-only when a matching binary is supplied.",
		verifyCommand: String.raw`tools\fd\fd.exe --version`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
	{
		id: "jq",
		label: "jq",
		targetDir: String.raw`tools\jq`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support; x86 is detect-only when a matching binary is supplied.",
		verifyCommand: String.raw`tools\jq\jq.exe --version`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
	{
		id: "nmap",
		label: "Nmap",
		targetDir: String.raw`tools\nmap`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support; x86 is detect-only when a matching installer is supplied.",
		verifyCommand: String.raw`tools\nmap\nmap.exe --version`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
	{
		id: "npcap",
		label: "Npcap",
		targetDir: String.raw`tools\npcap`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support with administrator install; x86 is optional.",
		verifyCommand: String.raw`tools\npcap\npcap-installer.exe /?`,
		architectureSupport: { x64: "full", x86: "optional" },
	},
	{
		id: "7zip",
		label: "7-Zip",
		targetDir: String.raw`tools\7zip`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support; x86 is detect-only when a matching binary is supplied.",
		verifyCommand: String.raw`tools\7zip\7za.exe i`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
	{
		id: "clink",
		label: "Clink",
		targetDir: String.raw`tools\clink`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows 7 x64 full support via portable ZIP; x86 is detect-only when the bundled package includes it.",
		verifyCommand: String.raw`tools\clink\clink_x64.exe --version`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
	{
		id: "busybox",
		label: "BusyBox-w32",
		targetDir: String.raw`tools\busybox`,
		requiredForFullBundle: true,
		win7SupportNote:
			"Windows 7 x64 full support using the non-Unicode busybox-w64 build; x86 is detect-only when a matching binary is supplied.",
		verifyCommand: String.raw`tools\busybox\busybox.exe sh -c "echo busybox"`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
	{
		id: "conemu",
		label: "ConEmu",
		targetDir: String.raw`tools\conemu`,
		requiredForFullBundle: true,
		win7SupportNote: "Windows XP or above is supported by the portable 7-Zip distribution; x86 and x64 binaries are included.",
		verifyCommand: String.raw`tools\conemu\ConEmu\ConEmuC64.exe -ErrorLevel 0`,
		architectureSupport: { x64: "full", x86: "detect" },
	},
];

const ARCHITECTURE_ALIASES = {
	amd64: "x64",
	x64: "x64",
	x86_64: "x64",
	i386: "x86",
	ia32: "x86",
	x86: "x86",
};

export function getToolCatalog() {
	return TOOL_CATALOG.map((tool) => ({
		...tool,
		architectureSupport: { ...tool.architectureSupport },
	}));
}

export function getRequiredToolIds() {
	return TOOL_CATALOG.filter((tool) => tool.requiredForFullBundle).map((tool) => tool.id);
}

export function getVerifyCommands() {
	return Object.fromEntries(TOOL_CATALOG.map((tool) => [tool.id, tool.verifyCommand]));
}

export function getArchitectureSupport(arch) {
	const normalized = ARCHITECTURE_ALIASES[String(arch ?? "").toLowerCase()] ?? "unsupported";
	return Object.fromEntries(
		TOOL_CATALOG.map((tool) => [
			tool.id,
			normalized === "x64" || normalized === "x86" ? tool.architectureSupport[normalized] : "unsupported",
		]),
	);
}
