function impact(graph, file) {
  if (!Object.hasOwn(graph, file)) throw new Error("Unknown module");
  const callers = new Map();
  for (const [name, imports] of Object.entries(graph)) {
    for (const dep of imports) {
      if (!callers.has(dep)) callers.set(dep, []);
      callers.get(dep).push(name);
    }
  }
  const seen = new Set([file]);
  const queue = [[file]];
  for (const path of queue) {
    for (const caller of callers.get(path.at(-1)) ?? []) {
      if (seen.has(caller)) continue;
      seen.add(caller);
      queue.push([...path, caller]);
    }
  }
  return queue.slice(1);
}

const sample = {
  "payment.ts": [],
  "checkout.ts": ["payment.ts"],
  "refund.ts": ["payment.ts"],
  "orders.ts": ["checkout.ts"],
  "checkout.test.ts": ["checkout.ts"],
  "refund.test.ts": ["refund.ts"],
  "profile.ts": []
};
if (typeof module !== "undefined") module.exports = { impact, sample };
if (typeof window !== "undefined") window.deployImpact = impact;
