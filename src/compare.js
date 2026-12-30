const ts = require("typescript");
const {analyze} = require("./analyze");
const {impact} = require("../public/impact");

function inspect(files) {
  const {graph,warnings}=analyze(files);
  const options={noLib:true,noEmit:true,allowJs:true,checkJs:true,types:[],target:ts.ScriptTarget.ESNext,moduleResolution:ts.ModuleResolutionKind.Node10};
  const host={
    getSourceFile:(id)=>files.has(id.slice(1))?ts.createSourceFile(id,files.get(id.slice(1)),options.target,true):undefined,
    fileExists:id=>files.has(id.slice(1)), readFile:id=>files.get(id.slice(1)),
    getDefaultLibFileName:()=>"",getCurrentDirectory:()=>"/",getCanonicalFileName:x=>x,
    useCaseSensitiveFileNames:()=>true,getNewLine:()=>"\n",writeFile:()=>{}
  };
  const program=ts.createProgram([...files.keys()].map(f=>"/"+f),options,host);
  const checker=program.getTypeChecker();
  const api=new Map(), issues=[];
  for(const source of program.getSourceFiles()){
    const file=source.fileName.slice(1);
    const mod=checker.getSymbolAtLocation(source);
    if(mod) for(const symbol of checker.getExportsOfModule(mod)){
      const name=symbol.getName();
      const type=checker.getTypeOfSymbolAtLocation(symbol,source);
      const signatures=type.getCallSignatures().map(s=>checker.signatureToString(s,source,ts.TypeFormatFlags.NoTruncation));
      api.set(JSON.stringify([file,name]),signatures.join(" | ") || "export");
    }
    for(const d of program.getSemanticDiagnostics(source)){
      if(![2305,2307,2554,2614,2724,1192,2345,2769,2555].includes(d.code)) continue;
      const message=ts.flattenDiagnosticMessageText(d.messageText," ");
      if(d.code===2307 && !/module ['"]\./.test(message)) continue;
      issues.push({file,line:source.getLineAndCharacterOfPosition(d.start).line+1,code:d.code,message});
    }
  }
  return {graph,warnings,api,issues};
}
function compare(before,after){
  const a=inspect(before), b=inspect(after);
  const rows=[];
  function add(kind,item,from,to){rows.push({kind,item,from,to})}
  for(const file of new Set([...before.keys(),...after.keys()])){
    const old=a.graph[file], next=b.graph[file];
    if(!old || !next) add("File",file,old?"Present":"—",next?"Present":"—");
    for(const dep of new Set([...(old||[]),...(next||[])])){
      if(!!old?.includes(dep)!==!!next?.includes(dep))
        add("Import",file+" → "+dep,old?.includes(dep)?"Resolved":"—",next?.includes(dep)?"Resolved":"—");
    }
    if(before.get(file)!==after.get(file)){
      const callers=g=>g[file]?impact(g,file).map(p=>p.at(-1)).sort().join(", ")||"None":"—";
      const left=callers(a.graph), right=callers(b.graph);
      if(left!==right) add("Callers",file,left,right);
    }
  }
  for(const key of new Set([...a.api.keys(),...b.api.keys()])){
    const from=a.api.get(key),to=b.api.get(key);
    if(from!==to)add(!from?"Added export":!to?"Removed export":"Signature",JSON.parse(key).join(" · "),from||"—",to||"—");
  }
  const prior=[...a.issues];
  const issues=b.issues.filter(i=>{
    const index=prior.findIndex(j=>i.file===j.file && i.code===j.code && i.message===j.message);
    if(index<0)return true;
    prior.splice(index,1);return false;
  });
  return {rows,issues,beforeWarnings:a.warnings.length,afterWarnings:b.warnings.length};
}
module.exports={compare};
