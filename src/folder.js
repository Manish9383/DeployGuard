const {isSource,analyze}=require("./analyze")
async function folder(files){
  const chosen=[]
  let bytes=0
  for(const file of files){
    const parts=(file.webkitRelativePath||file.name).split("/")
    const path=parts.length>1?parts.slice(1).join("/"):file.name
    if(!isSource(path)||/(^|\/)(node_modules|dist|build|coverage|\.next|\.git|out|vendor)\//.test(path))continue
    bytes+=file.size
    if(chosen.length>=500||file.size>500000||bytes>5000000)
      throw Error("Choose a smaller source folder (500 modules, 500 KB each, 5 MB total).")
    chosen.push([path,file])
  }
  if(!chosen.length)throw Error("No JavaScript or TypeScript files found. Choose a source folder.")
  const sources=new Map()
  for(const [path,file] of chosen)sources.set(path,await file.text())
  return {name:chosen[0][1].webkitRelativePath?.split("/")[0]||"Local project",...analyze(sources)}
}
module.exports={folder}
