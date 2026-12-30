import test from "node:test"
import assert from "node:assert/strict"
import {review,render} from "../src/review.mjs"
const old=new Map([["a.ts","export function pay(x:number){}"],["a.test.ts",'import {pay} from "./a"; pay(1)']])
test("new argument appears in report and suggests related test",()=>{
  const next=new Map(old).set("a.ts","export function pay(x:number,y:number){}")
  const report=review(old,next)
  assert.match(render(report),/a.test.ts:1 TS2554/)
  assert.deepEqual(report.tests,["a.test.ts"])
})
test("deletion-only preserves callers without inventing score",()=>{
  const next=new Map(old)
  next.delete("a.ts")
  const r=review(old,next)
  assert.equal(r.risk,null)
  assert.deepEqual(r.former[0].callers,["a.test.ts"])
  assert.deepEqual(r.tests,["a.test.ts"])
})
test("no source change produces explicit skip",()=>{
  assert.match(render(review(old,old)),/No supported source/)
})
test("changed module tests are included and Markdown cannot add headings",()=>{
  const file="bad`\n# heading.test.mjs"
  const report=review(new Map(),new Map([[file,"throw Error('never execute')"]]))
  assert.deepEqual(report.tests,[file])
  assert.doesNotMatch(render(report),/\n# heading/)
})

test("summary separates affected production callers from test suggestions",()=>{
  const base=new Map([...old,["billing.ts",'import {pay} from "./a"; pay(5)']])
  const report=review(base,new Map(base).set("a.ts","export function pay(x:number){return x}"))
  const summary=render(report)
  assert.deepEqual(report.risk.callers,["billing.ts"])
  assert.match(summary,/### Affected production callers\s+- `billing\.ts`\s+### Suggested tests\s+- `a\.test\.ts`/)
})
test("deleted modules keep former production callers separate from tests",()=>{
  const base=new Map([...old,["billing.ts",'import {pay} from "./a"; pay(5)']])
  const next=new Map(base)
  next.delete("a.ts")
  const summary=render(review(base,next))
  assert.match(summary,/Former production callers\s+- `billing\.ts → a\.ts`\s+### Suggested tests\s+- `a\.test\.ts`/)
})
test("a shared production caller appears once even with two changed roots",()=>{
  const base=new Map([["a.ts","export {}"],["b.ts","export {}"],["c.ts",'import "./a"; import "./b"']])
  const report=review(base,new Map(base).set("a.ts","export const a=1").set("b.ts","export const b=2"))
  assert.deepEqual(report.risk.callers,["c.ts"])
})
