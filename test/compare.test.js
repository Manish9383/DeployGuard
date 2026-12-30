const {compare}=require("../src/compare");
const test=require("node:test");
const assert=require("node:assert/strict");
const scan=(a,b)=>compare(new Map(Object.entries(a)),new Map(Object.entries(b)));
const caller='import {pay} from "./pay";pay(1)';
const first={"a.ts":caller,"pay.ts":"export function pay(x:number){}"};
test("changed signature identifies unchanged caller",()=>{
 const d=scan(first,{...first,"pay.ts":"export function pay(x:number,y:string){}"});
 assert.equal(d.issues[0].code,2554);
 assert.equal(d.issues[0].file,"a.ts");
 assert.ok(d.rows.some(r=>r.kind==="Signature"));
});
test("removed file preserves prior caller path",()=>{
 const d=scan(first,{"a.ts":caller});
 assert.ok(d.rows.some(r=>r.kind==="Callers"&&r.from==="a.ts"));
 assert.equal(d.afterWarnings,1);
 assert.equal(d.issues[0].code,2307);
});
test("unchanged broken imports are not new",()=>{
 const broken={"a.ts":caller};
 assert.deepEqual(scan(broken,broken).issues,[]);
});
test("added export and new dependency",()=>{
 const d=scan({},first);
 assert.ok(d.rows.some(r=>r.kind==="Added export"));
 assert.ok(d.rows.some(r=>r.kind==="Import"&&r.to==="Resolved"));
});
test("removed export leaves stale named import",()=>{
 const d=scan(first,{...first,"pay.ts":"export const other = 1"});
 assert.ok(d.rows.some(r=>r.kind==="Removed export"));
 assert.equal(d.issues[0].code,2305);
});
