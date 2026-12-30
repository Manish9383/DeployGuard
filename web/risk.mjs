export const isTest = path => /(?:^|\/)(?:test|spec)\.(?:[jt]sx?|[cm][jt]s)$|\.(test|spec)\.(?:[jt]sx?|[cm][jt]s)$|(?:^|\/)__tests__\//i.test(path)
export const band = score => score >= 75 ? "Critical" : score >= 50 ? "High" : score >= 25 ? "Moderate" : "Low"

export function assess(graph, changes, warnings, skipped, impact) {
  const roots = [...new Set(changes)]
  const production = roots.filter(f => !isTest(f))
  const callers = new Set(), tests = new Set(), missing = []
  let depth = 0
  for (const root of production) {
    let found = false
    for (const path of impact(graph,root)) {
      const file = path.at(-1)
      if (isTest(file)) {
        tests.add(file)
        found = true
      } else if (!roots.includes(file)) {
        callers.add(file)
        depth = Math.max(depth,path.length-1)
      }
    }
    if (!found) missing.push(root)
  }
  const sensitive = [...production,...callers].filter(f =>
    /(^|[\/_.-])(auth|authentication|payments?|billing|permissions?|checkout|refunds?)(?=[\/_.-]|$)/i.test(f))
  const partial = warnings > 0 || skipped > 0
  const factors = [
    ["Production callers", Math.min(25, callers.size*5), callers.size+" unique · 5 each, max 25"],
    ["Import depth", Math.min(15, depth*5), depth+" hops · 5 each, max 15"],
    ["Change size", Math.min(15, Math.max(0,production.length-1)*5), production.length+" production files · 5 per extra, max 15"],
    ["Test gaps", Math.min(20,missing.length*10), missing.length+" without a linked test · 10 each, max 20"],
    ["Sensitive paths", sensitive.length?15:0, sensitive.length+" matches · 15 if any"],
    ["Incomplete scan", partial?10:0, warnings+" warnings, "+skipped+" skipped · 10 if any"]
  ].map(([label,points,detail])=>({label,points,detail}))
  const score = factors.reduce((sum,f)=>sum+f.points,0)
  const actions=[]
  if(partial) actions.push("Check skipped changes and resolve scan warnings before relying on this score.")
  if(sensitive.length) actions.push("Request a domain review for "+sensitive.join(", ")+".")
  if(missing.length) actions.push("Verify test coverage for "+missing.join(", ")+".")
  if(tests.size) actions.push("Run "+[...tests].join(", ")+".")
  if(!production.length) actions.push("Only test files were scored. Run the changed tests.")
  return {version:1,score,level:band(score),partial,factors,actions,roots,callers:[...callers],depth,missing,sensitive,tests:[...tests]}
}
