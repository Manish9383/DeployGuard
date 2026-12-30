import {createRequire} from "node:module"
const service=createRequire(import.meta.url)("./src/github.js")
function install(server) {
  let busy=false
  server.middlewares.use("/api/pr",async (req,res)=>{
    res.setHeader("Content-Type","application/json")
    res.setHeader("Cache-Control","no-store")
    if(req.method!=="GET" || req.headers["x-deployguard"]!=="1" || req.headers["sec-fetch-site"]!=="same-origin" || busy){
      res.statusCode=403
      return res.end(JSON.stringify({error:"Scan unavailable or busy. Retry."}))
    }
    busy=true
    try {
      const url=new URL(req.url,"http://localhost").searchParams.get("url")
      res.end(JSON.stringify(await service.github(url)))
    } catch(e) {
      res.statusCode=400
      res.end(JSON.stringify({error:e.message}))
    } finally { busy=false }
  })
}
export default {base:"./",publicDir:false,server:{host:"127.0.0.1"},plugins:[{name:"github",configureServer:install,configurePreviewServer:install}]}
