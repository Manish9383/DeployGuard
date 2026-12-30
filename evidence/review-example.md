# DeployGuard · Pull request review

Merge base `b8a1ce2e349d6739d28d4ff192d62394c67736d4` → head `60be416a42a71305cf5348dcf3162cf9c8956b29`

**Moderate · 45/100** · head review priority

Changed sources | Removed | New diagnostics | Suggested tests
---:|---:|---:|---:
8 | 0 | 0 | 2

Advisory only. Diagnostics are separate from the score. Review warnings and removed files manually.

### Changes

- `checks/browser.cjs`
- `src/compare.js`
- `src/github.js`
- `src/local-compare.js`
- `src/report.js`
- `test/compare.test.js`
- `test/github.test.js`
- `web/main.tsx`

### Suggested tests

- `test/compare.test.js`
- `test/github.test.js`

### Score breakdown

- `Production callers +0 · 0 unique · 5 each, max 25`
- `Import depth +0 · 0 hops · 5 each, max 15`
- `Change size +15 · 6 production files · 5 per extra, max 15`
- `Test gaps +20 · 4 without a linked test · 10 each, max 20`
- `Sensitive paths +0 · 0 matches · 15 if any`
- `Incomplete scan +10 · 3 warnings, 0 skipped · 10 if any`

### Review actions

- `Check skipped changes and resolve scan warnings before relying on this score.`
- `Verify test coverage for checks/browser.cjs, src/local-compare.js, src/report.js, web/main.tsx.`
- `Run test/compare.test.js, test/github.test.js.`

### Scan warnings

- `web/main.tsx:6 Unresolved: ./style.css`
- `web/main.tsx:8 Unresolved: ./sample.json`
- `web/main.tsx:27 Unresolved: ./demo.json`

### Structural changes

- `Import src/github.js → src/compare.js | — → Resolved`
- `Import src/report.js → src/compare.js | — → Resolved`
- `File src/compare.js | — → Present`
- `Import src/compare.js → src/analyze.js | — → Resolved`
- `Import src/compare.js → public/impact.js | — → Resolved`
- `Callers src/compare.js | — → src/github.js, src/local-compare.js, src/report.js, test/compare.test.js, test/github.test.js`
- `File src/local-compare.js | — → Present`
- `Import src/local-compare.js → src/analyze.js | — → Resolved`
- `Import src/local-compare.js → src/compare.js | — → Resolved`
- `Callers src/local-compare.js | — → None`
- `File test/compare.test.js | — → Present`
- `Import test/compare.test.js → src/compare.js | — → Resolved`
- `Callers test/compare.test.js | — → None`
