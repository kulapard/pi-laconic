import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const script = join(__dirname, "..", "scripts", "check-changelog.mjs");

function checkStaged(paths) {
	const repo = mkdtempSync(join(tmpdir(), "changelog-check-"));
	try {
		execFileSync("git", ["init", "-q"], { cwd: repo });
		for (const path of paths) {
			mkdirSync(dirname(join(repo, path)), { recursive: true });
			writeFileSync(join(repo, path), "x\n");
		}
		execFileSync("git", ["add", "--", ...paths], { cwd: repo });
		return spawnSync(process.execPath, [script, "--staged"], {
			cwd: repo,
			encoding: "utf8",
		}).status;
	} finally {
		rmSync(repo, { recursive: true, force: true });
	}
}

const cases = [
	{ name: "lockfile only", paths: ["package-lock.json"], status: 0 },
	{ name: "workflow only", paths: [".github/workflows/ci.yml"], status: 0 },
	{ name: "manifest without changelog", paths: ["package.json"], status: 1 },
	{
		name: "lockfile and source without changelog",
		paths: ["package-lock.json", "extensions/laconic.ts"],
		status: 1,
	},
	{
		name: "nested lockfile without changelog",
		paths: ["skills/package-lock.json"],
		status: 1,
	},
	{
		name: "source with changelog",
		paths: ["extensions/laconic.ts", "CHANGELOG.md"],
		status: 0,
	},
];

for (const { name, paths, status } of cases) {
	test(`changelog check: ${name}`, () => {
		assert.equal(checkStaged(paths), status);
	});
}
