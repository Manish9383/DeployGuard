const test = require("node:test");
const assert = require("node:assert/strict");
const { impact, sample } = require("../public/impact");
test("checkout fixture includes exactly the five expected paths", () => {
  assert.deepEqual(impact(sample, "payment.ts"), [
    ["payment.ts","checkout.ts"], ["payment.ts","refund.ts"],
    ["payment.ts","checkout.ts","orders.ts"],
    ["payment.ts","checkout.ts","checkout.test.ts"],
    ["payment.ts","refund.ts","refund.test.ts"]
  ]);
});
test("cycles and duplicate imports", () =>
  assert.deepEqual(impact({a:["b"], b:["a","a"]},"a"), [["a","b"]]));
test("shortest path wins", () =>
  assert.deepEqual(impact({a:[],b:["a"],c:["b","a"]},"a"), [["a","b"],["a","c"]]));
test("isolated module", () => assert.deepEqual(impact(sample,"profile.ts"),[]));
test("unknown module", () => assert.throws(() => impact(sample,"constructor"),/Unknown/));
