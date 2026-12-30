let scanner:Worker|undefined
export type Mode="repository"|"pr"|"local"
export async function scanProject(data:{mode:"local",files:File[]}|{mode:"repository"|"pr",url:string}){
  return new Promise<any>((resolve,reject)=>{
    const worker=scanner??=new Worker(new URL("scanner.js",document.baseURI))
    function fail(message:string){
      clearTimeout(timer)
      worker.terminate()
      scanner=undefined
      reject(Error(message))
    }
    const timer=setTimeout(()=>fail("Analysis timed out. Try a smaller project."),65000)
    worker.onerror=()=>fail("Scanner unavailable. Reload the page or use Offline comparison.")
    worker.onmessage=({data})=>{
      clearTimeout(timer)
      if(data.error)reject(Error(data.error))
      else resolve(data.result)
    }
    worker.postMessage(data)
  })
}
