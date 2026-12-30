const {analyze} = require("./analyze");

async function github(input, request = fetch) {
  const match = /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+)\/pull\/([1-9]\d{0,9})\/?$/.exec(input);
  if (!match || /^\.+$/.test(match[2])) throw Error("Enter a public https://github.com/owner/repo/pull/123 URL.");
  const repo = match[1]+"/"+match[2];
  const pr = "/pulls/"+match[3];
  const signal = AbortSignal.timeout(45000);
  async function get(path, limit=2000000) {
    const response = await request("https://api.github.com/repos/"+repo+path,{
      redirect:"error",signal,headers:{"User-Agent":"DeployGuard","Accept":"application/vnd.github+json"}
    });
    if (!response.ok) {
      if ([403,429].includes(response.status)) throw Error("GitHub denied access or the API limit was reached. Try again later.");
      if (response.status===404) throw Error("PR or source unavailable. Check that the PR is public.");
      throw Error("GitHub returned HTTP "+response.status);
    }
    const chunks=[];
    let size=0;
    for await (const chunk of response.body) {
      size+=chunk.length;
      if(size>limit) throw Error("GitHub response too large for this demo.");
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString());
  }
  const info=await get(pr);
  const sha=info.head.sha;
  if(!/^[a-f0-9]{40}$/.test(sha)) throw Error("Invalid commit.");
  if(info.changed_files>100) throw Error("Choose a PR with at most 100 changes.");
  const changes=await get(pr+"/files?per_page=100");
  if(changes.length!==info.changed_files) throw Error("Incomplete change list. Retry.");
  const tree=await get("/git/trees/"+sha+"?recursive=1");
  if(tree.truncated) throw Error("Incomplete repository tree. Choose a smaller project.");
  const sources=tree.tree.filter(f=>f.type==="blob" && f.mode!=="120000" && /\.[jt]sx?$/.test(f.path)
    && !/(^|\/)(node_modules|dist|build|coverage|\.next)\//.test(f.path));
  if(sources.length>40 || sources.some(f=>f.size>250000) || sources.reduce((n,f)=>n+f.size,0)>1500000)
    throw Error("Choose a smaller project (40 source files, 250 KB each, 1.5 MB total).");
  const names=new Set(sources.map(f=>f.path));
  const changed=changes.filter(f=>f.status!=="removed" && names.has(f.filename)).map(f=>f.filename);
  const skipped=changes.filter(f=>!changed.includes(f.filename)).map(f=>f.status+" · "+f.filename);
  if(!changed.length) throw Error("No supported changed JS or TS files remain at the PR head.");
  if((await get(pr)).head.sha!==sha) throw Error("PR changed during scan. Retry.");
  const files=new Map();
  for(let i=0;i<sources.length;i+=4){
    await Promise.all(sources.slice(i,i+4).map(async f=>{
      if(!/^[a-f0-9]{40}$/.test(f.sha)) throw Error("Invalid blob.");
      const blob=await get("/git/blobs/"+f.sha,400000);
      if(blob.encoding!=="base64" || blob.sha!==f.sha) throw Error("Invalid GitHub source.");
      files.set(f.path,Buffer.from(blob.content,"base64").toString("utf8"));
    }));
  }
  return {name:repo+" #"+match[3],sha,changed,skipped,...analyze(new Map([...files].sort(([a],[b])=>a.localeCompare(b))))};
}
module.exports={github};
