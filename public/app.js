const file = document.querySelector("#file");
const stats = document.querySelector("#stats");
const paths = document.querySelector("#paths");
for (const name of Object.keys(sample)) file.add(new Option(name, name));
function render() {
  const rows = impact(sample, file.value);
  const counts = {"Direct callers":0, "Indirect callers":0, "Tests to run":0};
  paths.replaceChildren();
  for (const path of rows) {
    const group = path.at(-1).endsWith(".test.ts") ? "Tests to run" :
      path.length === 2 ? "Direct callers" : "Indirect callers";
    counts[group]++;
    const row = document.createElement("article");
    const code = document.createElement("code");
    code.textContent = path.join(" → ");
    const tag = document.createElement("span");
    tag.textContent = group === "Tests to run" ? "TEST" : group.split(" ")[0].toUpperCase();
    row.append(code, tag);
    paths.append(row);
  }
  if (!rows.length) paths.textContent = "No callers found in this sample.";
  stats.replaceChildren();
  for (const [label, count] of Object.entries(counts)) {
    const card = document.createElement("div");
    const value = document.createElement("b");
    value.textContent = count;
    card.append(value, label);
    stats.append(card);
  }
}
file.onchange = render;
render();
