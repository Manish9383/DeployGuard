const {analyze,isSource} = require("./analyze");

const {compare}=require("./compare");
const cache=new Map();
async function github(input, request=fetch, mode="pr") {
  const repository=mode==="repository";
  const match=(repository
    ? /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+?)\/?$/
    : /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+)\/pull\/([1-9]\d{0,9})\/?$/).exec(input);
  if (!match || /^\.+$/.test(match[2])) throw Error(repository
    ? "Enter a public repository URL like https://github.com/owner/repo."
    : "Enter a public https://github.com/owner/repo/pull/123 URL.");
  const repo = match[1]+"/"+match[2].replace(/\.git$/,"");
  if(!repo.split("/")[1] || /^\.+$/.test(repo.split("/")[1])) throw Error("Invalid repository name.");
  const pr = repository?"":"/pulls/"+match[3];
  const key=repo+pr;
  const last=cache.get(key);
  if(request===fetch && last && Date.now()-last.time<600000)
    return {...last.result,cached:true};
  let remaining=Infinity,reset="";
  const signal = AbortSignal.timeout(45000);
  async function get(path, limit=2000000) {
    const response = await request("https://api.github.com/repos/"+repo+path,{
      redirect:"error",credentials:"omit",signal,headers:{"Accept":"application/vnd.github+json"}
    });
    if(response.headers.has("x-ratelimit-remaining"))remaining=Number(response.headers.get("x-ratelimit-remaining"));
    if(response.headers.has("x-ratelimit-reset"))reset=new Date(Number(response.headers.get("x-ratelimit-reset"))*1000).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST";
    if (!response.ok) {
      if (response.status===429 || (response.status===403 && (remaining===0 || response.headers.has("retry-after"))))
        throw Error("GitHub API limit reached. "+(response.headers.has("retry-after")?"Retry in "+response.headers.get("retry-after")+" seconds.":reset?"Quota resets "+reset+".":"Try again later.")+" Use Offline comparison now.");
      if(response.status===403)throw Error("GitHub denied access (403). Check repository access. No confirmed quota limit.");
      if (response.status===404) throw Error("Source unavailable. Check that the repository or PR is public.");
      throw Error("GitHub returned HTTP "+response.status);
    }
    const chunks=[];
    let size=0;
    for await (const chunk of response.body) {
      size+=chunk.length;
      if(size>limit) throw Error("GitHub response too large for this demo.");
      chunks.push(chunk);
    }
    return JSON.parse(await new Blob(chunks).text());
  }
  async function sourcesAt(id){
    const tree=await get("/git/trees/"+id+"?recursive=1");
    if(tree.truncated) throw Error("Incomplete repository tree. Choose a smaller project.");
    const sources=tree.tree.filter(f=>f.type==="blob" && f.mode!=="120000" && isSource(f.path)
      && !/(^|\/)(node_modules|dist|build|coverage|\.next)\//.test(f.path));
    if(sources.length>40 || sources.some(f=>f.size>250000) || sources.reduce((n,f)=>n+f.size,0)>1500000)
      throw Error("Choose a smaller project (40 source files, 250 KB each, 1.5 MB total).");
    return sources;
  }
  let sha,ancestor,changed,skipped,old=[],sources;
  if(repository){
    const commits=await get("/commits?per_page=1");
    sha=commits[0]?.sha;
    if(!/^[a-f0-9]{40}$/.test(sha))throw Error("No default branch commit found.");
    sources=await sourcesAt(sha);
  }else{
    const info=await get(pr);
    sha=info.head.sha;
    if(!/^[a-f0-9]{40}$/.test(sha)) throw Error("Invalid commit.");
    if(info.changed_files>100) throw Error("Choose a PR with at most 100 changes.");
    const changes=await get(pr+"/files?per_page=100");
    if(changes.length!==info.changed_files) throw Error("Incomplete change list. Retry.");
    const base=info.base.sha;
    if(!/^[a-f0-9]{40}$/.test(base)) throw Error("Invalid base.");
    ancestor=(await get("/compare/"+base+"..."+sha+"?per_page=1")).merge_base_commit.sha;
    if(!/^[a-f0-9]{40}$/.test(ancestor)) throw Error("Invalid merge base.");
    old=await sourcesAt(ancestor); sources=await sourcesAt(sha);
    const names=new Set(sources.map(f=>f.path));
    changed=changes.filter(f=>f.status!=="removed" && names.has(f.filename)).map(f=>f.filename);
    skipped=changes.filter(f=>!changed.includes(f.filename)).map(f=>f.status+" · "+f.filename);
    const check=await get(pr);
    if(check.head.sha!==sha || check.base.sha!==base) throw Error("PR changed during scan. Retry.");
  }
  const ids=[...new Set([...old,...sources].map(f=>f.sha))];
  if(ids.length>remaining)throw Error("Scan needs "+ids.length+" more API calls, "+remaining+" remain. Reset "+reset+". Use Offline comparison.");
  const blobs=new Map();
  for(let i=0;i<ids.length;i+=4){
    await Promise.all(ids.slice(i,i+4).map(async id=>{
      if(!/^[a-f0-9]{40}$/.test(id)) throw Error("Invalid blob.");
      const blob=await get("/git/blobs/"+id,400000);
      if(blob.encoding!=="base64" || blob.sha!==id) throw Error("Invalid GitHub source.");
      blobs.set(id,new TextDecoder().decode(Uint8Array.from(atob(blob.content),c=>c.charCodeAt(0))));
    }));
  }
  const snapshot=list=>new Map(list.map(f=>[f.path,blobs.get(f.sha)]));
  const before=snapshot(old), after=snapshot(sources);
  if(!before.size&&!after.size)throw Error("No supported JS or TS files.");
  const result=repository ? {name:repo,sha,...analyze(after),scanned:new Date().toISOString()} : {name:repo+" #"+match[3],sha,ancestor,changed,skipped,...analyze(after),
    comparison:compare(before,after),scanned:new Date().toISOString()};
  if(request===fetch){
    if(cache.size>=8)cache.delete(cache.keys().next().value);
    cache.set(key,{result,time:Date.now()});
  }
  return result;
}
module.exports={github};
