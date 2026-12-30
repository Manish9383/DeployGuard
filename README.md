# DeployGuard

Which callers and tests should I check if I change payment.ts? A reviewer needs the chain of imports behind each suggestion.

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

Open public/index.html directly in a browser. No install or credentials required. Choose payment.ts (2 direct production callers, 1 indirect production caller and 2 tests), then profile.ts (empty). Counts separate test files from production callers. Run npm test from this directory with Node 22. Only the bundled fixture is supported today.
