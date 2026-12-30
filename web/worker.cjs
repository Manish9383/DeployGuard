const {github}=require("../src/github")
const {folder}=require("../src/folder")
self.onmessage=async ({data})=>{
  try {
    const result=data.mode==="local"?await folder(data.files):await github(data.url,fetch,data.mode)
    self.postMessage({result})
  }catch(error){ self.postMessage({error:error.message}) }
}
