const {chromium}=require("playwright-core")
const assert=require("node:assert/strict")
async function run(){
 const {preview}=await import("vite")
 const server=await preview({preview:{host:"127.0.0.1",port:4174,open:false}})
 let browser
 try{
  browser=await chromium.launch({channel:process.env.SMOKE_BROWSER || "msedge"})
  const page=await browser.newPage()
  page.setDefaultTimeout(6000)
  const errors=[]
  page.on("pageerror",e=>errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector(".react-flow__edge")
  const counts=async()=>page.locator(".stats b").allTextContents()
  assert.deepEqual(await counts(),["5","3","2"])
  assert.equal(await page.locator(".react-flow__node").count(),6)
  await page.getByRole("button",{name:"Use light theme"}).click()
  await page.reload()
  await page.getByRole("button",{name:"Use dark theme"}).click()
  await page.getByRole("button",{name:"Expand graph"}).click()
  assert.equal(await page.locator(".wide").count(),1)
  await page.keyboard.press("Escape")
  await page.locator(".wide").waitFor({state:"detached"})
  await page.getByText("Scoring rules").click()
  assert.ok(await page.getByText(/Low 0/).isVisible())
  const pending=page.waitForEvent("download")
  await page.getByText("Export report").click()
  const report=JSON.parse(require("fs").readFileSync(await (await pending).path()))
  const points=()=>page.locator("[data-score]").innerText()
  assert.equal(await points(),"40")
  assert.equal(report.risk.score,40)
  assert.equal(report.paths.length,5)
  assert.equal(report.changed,"payment.ts")
  await page.locator("select").selectOption("profile.ts")
  assert.deepEqual(await counts(),["0","0","0"]);assert.equal(await points(),"10")
  await page.setViewportSize({width:375,height:800})
  await page.getByText("Sample",{exact:true}).click()
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)
  await page.locator(".react-flow__edge").first().waitFor()
  const overlaps=await page.locator(".react-flow__node").evaluateAll(nodes=>{
    const boxes=nodes.map(n=>n.getBoundingClientRect())
    return boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.right>b.left&&b.right>a.left&&a.bottom>b.top&&b.bottom>a.top))
  })
  assert.equal(overlaps,false)
  await page.locator(".row").first().click()
  assert.equal(await page.locator("select").inputValue(),"checkout.ts")
  if(process.env.LIVE_PR){
    await page.getByText("Analyze PR").click()
    await page.locator(".changes").waitFor({timeout:50000})
    console.log(await page.locator(".changes").innerText())
    const total=await points()
    console.log("PR points",total)
    await page.locator(".changes button").last().click()
    assert.equal(await points(),total)
    assert.equal(await page.locator("select").inputValue(),"test/test.ts")
    await page.locator("#pr").fill("invalid")
    await page.getByText("Analyze PR").click()
    await page.getByRole("alert").waitFor()
    assert.equal(await page.locator("select").inputValue(),"test/test.ts")
  }
  await page.getByText("Offline comparison").click()
  assert.equal(await page.locator(".finding").count(),2)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)
  const diffDownload=page.waitForEvent("download")
  await page.getByText("Export report").click()
  const diff=JSON.parse(require("fs").readFileSync(await (await diffDownload).path()))
  assert.equal(diff.comparison.issues[0].code,2554)
  const base="a".repeat(40),head="b".repeat(40),caller="c".repeat(40)
  let quota=false
  await page.context().route("https://api.github.com/**",async route=>{
    const url=route.request().url()
    const headers={"access-control-allow-origin":"*","access-control-expose-headers":"Retry-After","Retry-After":"20"}
    if(quota)return route.fulfill({status:429,headers,json:{}})
    let json={base:{sha:base},head:{sha:head},changed_files:1}
    if(url.includes("/commits?"))json=[{sha:head}]
    if(url.includes("/files?"))json=[{filename:"pay.ts",status:"modified"}]
    if(url.includes("/compare/"))json={merge_base_commit:{sha:base}}
    if(url.includes("/trees/"))json={tree:[
      {type:"blob",path:"pay.ts",size:45,sha:url.includes(base)?base:head},
      {type:"blob",path:"use.ts",size:45,sha:caller}]}
    if(url.includes("/blobs/")){
      const sha=url.split("/").pop()
      const text=sha===caller?'import {pay} from "./pay"; pay(1)':sha===head?"export function pay(x:number,y:number){}":"export function pay(x:number){}"
      json={sha,encoding:"base64",content:Buffer.from(text).toString("base64")}
    }
    await route.fulfill({headers,json})
  })
  await page.locator("#pr").fill("https://github.com/demo/checkout/pull/2")
  await page.getByText("Analyze PR").click()
  await page.locator(".changes").waitFor({timeout:15000}).catch(async e=>{console.log(await page.locator("body").innerText());throw e})
  assert.match(await page.locator(".finding").innerText(),/TS2554/)
  quota=true
  await page.locator("#pr").fill("https://github.com/demo/checkout/pull/3")
  await page.getByText("Analyze PR").click()
  await page.getByText(/Retry in 20 seconds/).waitFor()
  assert.equal(await page.locator(".finding").count(),1)
  quota=false
  await page.getByRole("button",{name:"Repository",exact:true}).click()
  await page.locator("#repository").fill("https://github.com/demo/checkout")
  await page.getByText("Analyze repository").click()
  await page.getByText(/Default branch/).waitFor()
  assert.equal(await page.locator("select").inputValue(),"pay.ts")
  assert.equal(await page.locator(".finding").count(),0)
  await page.getByText("Explore all modules").click()
  await page.getByLabel("Filter modules").fill("use")
  await page.locator(".inventory button").click()
  assert.equal(await page.locator("select").inputValue(),"use.ts")
  await page.getByRole("button",{name:"Local project"}).click()
  const requests=[]
  page.context().on("request",r=>requests.push(r.url()))
  const choosing=page.waitForEvent("filechooser")
  await page.getByRole("button",{name:"Choose folder"}).click()
  const chooser=await choosing
  if(process.platform==="linux"){
    // Hosted Chrome stalls when Playwright enumerates directories. Supply the same
    // browser File objects after confirming the visible button opens the chooser.
    const fs=require("node:fs")
    const entries=fs.readdirSync("examples/checkout").map(name=>[name,fs.readFileSync("examples/checkout/"+name,"utf8")])
    await chooser.element().evaluate((input,entries)=>{
      const items=new DataTransfer()
      for(const [name,text] of entries){
        const file=new File([text],name)
        Object.defineProperty(file,"webkitRelativePath",{value:"checkout/"+name})
        items.items.add(file)
      }
      input.files=items.files
      input.dispatchEvent(new Event("change",{bubbles:true}))
    },entries)
  }else{
    await chooser.setFiles(require("path").resolve("examples/checkout"),{timeout:20000})
  }
  await page.getByText(/Local folder/).waitFor()
  assert.deepEqual(await counts(),["5","3","2"])
  assert.deepEqual(requests,[])
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)
  const downloadLocal=page.waitForEvent("download")
  await page.getByText("Export report").click()
  const local=JSON.parse(require("fs").readFileSync(await (await downloadLocal).path()))
  assert.equal(local.mode,"local")
  assert.equal(local.focus,"payment.ts")
  assert.deepEqual(local.graph["checkout.ts"],["payment.ts"])
  const upload=data=>page.locator("input[accept='.json']").setInputFiles({name:"scan.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))})
  await upload({name:"example",graph:{"a.ts":[]},warnings:[{file:"a.ts",line:1,reason:"Unresolved: ./x"}]})
  await page.getByText(/Partial results/).waitFor()
  assert.equal(await points(),"20");await upload({})
  await page.getByRole("alert").waitFor()
  assert.equal(await page.locator("select").inputValue(),"a.ts")
  assert.deepEqual(errors,[])
  console.log("PASS graph, export, isolated file, mobile width, navigation, warnings and invalid scan")
 }finally{await browser?.close();server.httpServer.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
