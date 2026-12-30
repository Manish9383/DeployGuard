# DeployGuard

[Open the live dashboard](https://manish9383.github.io/DeployGuard/)

DeployGuard traces JavaScript and TypeScript dependencies, compares revisions and suggests tests for code review. Inspect the graph in the browser or read the [sample Actions report](evidence/review-example.md). Scores are advisory.

![DeployGuard showing payment dependencies and a 40-point review score](evidence/dashboard.png)

Use the sun or moon button to switch themes. Expand the graph to inspect a dependency chain, then press Escape to return. Open Scoring rules for the calculation behind each factor.

## Quick start

With Node.js 22 and Git installed, run these commands in the repository root.

    npm ci --ignore-scripts
    npm test
    npm run dev

Open the printed local URL and choose **Offline comparison** to see two callers that still use an older payment signature. No GitHub login is needed for the example.

[Reviewer workflow](.github/workflows/review.yml) · [Project evidence](evidence/log.md) · [Agent instructions](AGENTS.md)

## Choose an analysis mode

| Mode | Input | What you see |
| --- | --- | --- |
| Repository | https://github.com/sindresorhus/is | Latest default-branch snapshot, commit ID, import map and simulated impact for the focus file |
| Pull request | https://github.com/sindresorhus/is/pull/217 | Merge-base comparison, changed files, potential incompatibilities and combined review priority |
| Local project | Choose examples/checkout or a source folder | In-browser import map and hypothetical impact without a GitHub account |

For a snapshot, open **Explore all modules** and filter by path. Choose a filename to trace its callers. The initial focus favors non-test files with the most direct callers, breaking ties by production callers and then path. Export report includes the graph and paths, so treat local reports as private. Choosing a different input mode leaves the previous analysis visible until a new scan succeeds.

Local folder scans use a browser directory picker. The app loads its worker as a site asset and reads JS, JSX, TS, TSX, CJS, MJS, CTS and MTS files as text without uploading or executing them. Excludes node_modules, dist, build, coverage, .next, .git, out and vendor directories. Choose a smaller source folder for projects above 500 supported modules, 500 KB per file or 5 MB total. Public repository scans need two metadata requests plus one per distinct source blob and support 40 source files, 250 KB each and 1.5 MB total. Private repositories and arbitrary branch URLs are unsupported.

## Day 1 scope

Start with a synthetic checkout module graph. Select one changed module and show a shortest path to every direct and indirect caller, including tests. Exclude unrelated modules and the original file even in cycles. A path is a review lead, never proof of failure or test coverage.

## Roadmap (three hours daily, local dates)

- Dec 30 — Establish baseline, test traversal and try the sample.
- Dec 31–Jan 4 — Extract relative imports with the TypeScript parser. Validate against a manually mapped fixture. Report unresolved imports.
- Jan 5–10 — Compare public GitHub revisions with input limits and clear errors. Never execute repository code.
- Jan 11–15 — Add multiple changes, visual paths, transparent risk factors and export.
- Jan 16–20 — Test real workflows, review false positives, fix defects and check accessibility.
- Jan 21–24 — Deploy, verify from a clean checkout, record demo and package evidence. Reserve Jan 25–26 for issues.

## Decisions

Use Node 22, browser modules and the built-in test runner for the first slice. Reverse imports once and search breadth-first for shortest explanations. Keep analysis independent of rendering so a parser can replace the fixture. Defer accounts, storage and AI summaries until reviewers can trust the paths.

## Run locally

Open public/index.html directly in a browser. No install or credentials required. Choose payment.ts (2 direct production callers, 1 indirect production caller and 2 tests), then profile.ts (empty). Counts separate test files from production callers. Run npm test from this directory with Node 22. The browser still uses the original manual fixture as a reference.

## Scan a local folder (Node 22)

After a fresh checkout run `npm ci --ignore-scripts`. From the repository root:

    npm run analyze -- examples/checkout
    npm run analyze -- examples/checkout payment.ts
    npm run analyze -- examples/checkout profile.ts

The first prints the import map. The second traces five affected files including two tests. The third finds zero. Substitute a small public or synthetic project folder and a path relative to it. Run `npm test` for regression checks.

The parser reads JS, JSX, TS and TSX as text. It follows relative static imports and re-exports, including type-only relationships. It tries exact files, JS-to-TS fallbacks, extensions and directory indexes. This is an approximation. Direct require calls with literal relative paths are included. Shadowed require names may produce false matches. Package imports, aliases, computed paths and dynamic imports are ignored. Test detection uses filename and directory conventions. Exit 2 means incomplete results due to parse errors or missing relative targets. Exit 1 means input or scan failure. No resource limits yet. Avoid large folders.

## React dashboard

After npm ci --ignore-scripts run npm run dev and open the printed URL. The standalone public/index.html remains the old demo. The new dashboard regenerates the graph before development and production builds.

1. Switch payment.ts to profile.ts to compare five affected files with zero. Click a node or row to change focus.
2. Run npm run scan -- examples/checkout with a small public or synthetic folder. Load scan.json with Load scan. Supply a different output filename as the second argument if the default already exists. Keep reports private because they contain paths.
3. Export report downloads impact.json for the selection. This differs from a full input scan.
4. Run npm test and npm run build. With Microsoft Edge installed, npm run smoke checks the production build.

Inputs limited to 500 files and 2 MB. Graph limited to 40 affected files along shortest paths. Lists and export retain all results. No GitHub connection yet.

## Public GitHub pull requests

Run npm run dev or npm run build followed by npm run preview. Open the local URL, paste a canonical https://github.com/owner/repository/pull/123 link and choose Analyze PR. The example is https://github.com/sindresorhus/is/pull/217. Choose one changed file at a time. Other nodes can be explored as hypothetical changes. Export includes the head SHA and excluded paths.

The deployed dashboard uses a browser worker to request public metadata and blobs directly from api.github.com. GitHub receives the requested repository paths and visitor IP address. Development mode builds the same worker at startup. Restart after editing worker dependencies. A fresh PR scan uses six metadata requests plus one per distinct source blob across both snapshots. GitHub rate limits apply. Limits include 100 changed paths, 40 JS/TS sources, 250 KB per file, 1.5 MB total, 2 MB tree response and 45 seconds for requests. The risk graph is head-only. The comparison also reports former callers for deleted files. Skipped paths are listed if at least one change is supported. The graph follows the focused file while scoring combines supported changes.

Run npm test for offline fixtures. Set LIVE_PR=1 for the optional live example check with npm run smoke after building (Edge and network required).

## Deployment review score v1

The local score covers one selection. For a PR, the score covers supported changes together while paths in the graph remain per focus. In impact.json use risk.roots for the scope. Each production root is traversed independently. Count each downstream production caller once, excluding changed files. Depth is the largest shortest distance from any root to an unchanged production caller.

| Signal | Points | Cap |
|---|---|---|
| Unique production callers | 5 each | 25 |
| Depth | 5 per hop | 15 |
| Production changes beyond the first | 5 each | 15 |
| Production roots without a reachable test | 10 each | 20 |
| Sensitive changed or affected production path | 15 once | 15 |
| Any scan warning or skipped change | 10 once | 10 |

Low 0–24, Moderate 25–49, High 50–74, Critical 75–100. These are initial design choices for review prioritization. They have no statistical calibration. Zero means no rule fired. It does not authorize release. Inspect excluded paths manually. A missing edge or misclassified test can hide risk. Static reachability cannot establish assertions or coverage.

Tests include test/spec basenames or suffixes and __tests__ directories. Sensitive tokens include auth, authentication, payment(s), billing, permission(s), checkout and refund(s) delimited by slash, underscore, dot or hyphen. Review these defaults against the project domain before use.

## Compare revisions

Choose Offline comparison for a synthetic checkout example. Currency becomes mandatory and checkout.ts and refund.ts still supply one argument. Export report includes the comparison. For small local projects run npm run compare -- path/to/before path/to/after to print JSON in the terminal. This command reads source as text. Do not include private data in shared reports.

Analyze PR compares the GitHub merge base with the head SHA. The browser worker keeps up to eight successful reports for ten minutes. Cached scans may lag a pushed commit. Source limits apply per snapshot. Anonymous quota can be insufficient for both snapshots. When usage is exhausted, wait for the reset displayed in IST. Checking the quota does not restore it.

The table compares resolved imports, module exports, callable signatures and transitive callers of modified or removed files. Renames appear as removal and addition. TypeScript checks virtual files without project configuration, installed packages or standard libraries. Selected missing imports, argument count and type errors are matched by file, diagnostic code and message against the prior snapshot. Findings can miss changes and produce false positives. Internal function bodies are not compared. The score remains a separate head-only heuristic. Deletion-only PRs show comparison results without a score.

## Automated PR review

Install the workflow and reviewer on the base branch before opening a review PR. The DeployGuard review workflow runs on open, new commits, reopen and ready for review. Look under Actions → DeployGuard review → run summary for findings and the seven-day JSON artifact. The job uses read-only contents access. It posts no comments and does not gate on severity. A failed analysis fails the job. The separate Test workflow still runs project tests.

The job checks out full history, switches to the base SHA for the reviewer and dependencies, and reads merge-base and head blobs as data. No REST quota or API key is needed. Only committed regular JS/TS sources are compared, including JSX, TSX, CJS, MJS, CTS and MTS. Generated and vendor directories are excluded. Maximum 500 sources per revision, 500 KB each, 5 MB combined per revision. CommonJS matching is syntactic. Non-code imports may appear as warnings.

After npm ci --ignore-scripts, run npm run review -- 55093b0 a9752ca to reproduce the [local example](evidence/review-example.md). Replace those refs with a target and proposed revision. Defaults are HEAD~1 and HEAD. The command prints Markdown and replaces deployguard-review.json. Under Actions it appends Markdown to GITHUB_STEP_SUMMARY. The JSON includes full findings. Recommendations do not mean tests ran.

## Deployment

The Publish dashboard workflow tests main, builds the site, verifies it in Chrome and publishes only dist to GitHub Pages. Run npm run build and npm run preview locally. To roll back, revert the relevant change through a checked PR. Sample and Offline comparison work without GitHub API access after loading the site. The compiler worker loads on the first interactive scan. Public API quotas apply.
