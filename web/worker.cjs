const {github}=require("../src/github")
self.onmessage=async ({data})=>{
  try { self.postMessage({result:await github(data)}) }
  catch(error){ self.postMessage({error:error.message}) }
}
