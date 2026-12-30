let scanner:Worker|undefined
export async function scanPR(url:string){
  if(import.meta.env.DEV){
    const response=await fetch("/api/pr?url="+encodeURIComponent(url),{headers:{"X-DeployGuard":"1"}})
    const data=await response.json()
    if(!response.ok)throw Error(data.error)
    return data
  }
  return new Promise<any>((resolve,reject)=>{
    const worker=scanner??=new Worker(new URL("scanner.js",document.baseURI))
    function fail(message:string){
      clearTimeout(timer)
      worker.terminate()
      scanner=undefined
      reject(Error(message))
    }
    const timer=setTimeout(()=>fail("Analysis timed out. Try a smaller PR."),65000)
    worker.onerror=()=>fail("Scanner unavailable. Reload the page or use Offline comparison.")
    worker.onmessage=({data})=>{
      clearTimeout(timer)
      if(data.error)reject(Error(data.error))
      else resolve(data.result)
    }
    worker.postMessage(url)
  })
}
