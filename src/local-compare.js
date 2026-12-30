const {readSources}=require("./analyze");
const {compare}=require("./compare");
const [before,after]=process.argv.slice(2);
if(!before||!after) throw Error("Usage: npm run compare -- before-folder after-folder");
const a=readSources(before),b=readSources(after);
if(!a.size&&!b.size) throw Error("No supported files in either folder.");
console.log(JSON.stringify(compare(a,b),null,2));
