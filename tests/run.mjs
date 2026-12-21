import {spawn} from 'node:child_process'
import {writeFileSync, mkdirSync, mkdtempSync, existsSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'

const dir = mkdtempSync(join(tmpdir(), 'afterimage-'))
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = spawn(chrome, ['--headless', '--remote-debugging-pipe', '--no-first-run',
  '--disable-background-networking', '--user-data-dir=' + dir, 'about:blank'],
  {stdio: ['ignore','ignore','ignore','pipe','pipe']})
let buffer = '', id = 0, sessionId
const dialogs = []
const pending = new Map()
browser.stdio[4].setEncoding('utf8').on('data', chunk => {
  const messages = (buffer + chunk).split('\0')
  buffer = messages.pop()
  for (const message of messages) {
    const reply = JSON.parse(message)
    if (reply.method === 'Page.javascriptDialogOpening') {
      dialogs.push(reply.params.type)
      void send('Page.handleJavaScriptDialog', {accept:true})
    }
    pending.get(reply.id)?.(reply)
    pending.delete(reply.id)
  }
})
async function send(method, params = {}) {
  const response = new Promise(resolve => pending.set(++id, resolve))
  browser.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0')
  const reply = await response
  if (reply.error) throw Error(reply.error.message)
  return reply.result
}
async function evaluate(expression) {
  const reply = await send('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true})
  if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception.description)
  return reply.result.value
}
async function until(check) {
  for (let i=0; i<100; i++) {
    if (await check()) return
    await delay(50)
  }
  throw Error('Timed out ' + check)
}
async function open(path) {
  const url = pathToFileURL(path).href
  await send('Page.navigate', {url})
  await until(() => evaluate(`location.href === "${url}" && document.readyState === "complete"`))
}
async function fixtures(count, names = [], resized = false) {
  const batch = new DataTransfer()
  for (let i=0; i<count; i++) {
    const canvas = document.createElement('canvas')
    canvas.width = i >= 6 ? 640 : 800
    canvas.height = 480
    const scale = resized && i === count-1 ? 0.5 : 1
    canvas.width *= scale
    canvas.height *= scale
    const ctx = canvas.getContext('2d')
    ctx.scale(scale, scale)
    ctx.fillStyle = '#eef2f6'
    ctx.fillRect(0,0,800,480)
    ctx.fillStyle = '#203448'
    ctx.font = 'bold 32px sans-serif'
    ctx.fillText('Notification settings',60,80)
    for (const [row,name] of ['Messages','Reminders','Weekly digest'].entries()) {
      ctx.fillStyle = '#203448'
      ctx.fillText(name,60,180+row*100)
      ctx.fillStyle = i >= [1,4,5][row] ? '#008363' : '#bbc5cd'
      ctx.fillRect(540,150+row*100,80,36)
    }
    if (i>=3) ctx.fillText('12:01',650,60)
    if (i===7) {
      ctx.fillStyle = '#edf2f6'
      ctx.fillRect(0,0,20,20)
    }
    if (i===8) {
      ctx.fillStyle = '#203448'
      ctx.fillRect(0,0,640,480)
      ctx.fillStyle = 'white'
      ctx.fillText('Inbox',40,70)
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve))
    batch.items.add(new File([blob], (names[i] ?? i+'.png'),{type:'image/png'}))
  }
  batch.items.add(new File(['broken'],'bad.png',{type:'image/png'}))
  const input = document.querySelector('input[type=file]')
  input.files = batch.files
  await input.onchange()
}
const timeout = setTimeout(() => browser.kill(),30000)
try {
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir})
  const {targetId} = await send('Target.createTarget',{url:'about:blank'})
  sessionId = (await send('Target.attachToTarget',{targetId,flatten:true})).sessionId
  await send('Page.enable')
  await send('Network.enable')
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await open('index.html')
  const canLeave = () => evaluate("window.dispatchEvent(new Event('beforeunload',{cancelable:true}))")
  assert.equal(await canLeave(),true)
  await evaluate('('+fixtures+')(2)')
  assert.equal(await canLeave(),false)
  assert.match(await evaluate('alertText.textContent'),/bad.png/)
  assert.equal(await evaluate('document.querySelectorAll("mark:not([hidden])").length'),1)
  async function clickAt(selector) {
    const [x,y] = await evaluate(`(() => {
      const el = document.querySelector("${selector}")
      el.scrollIntoView({block:'center'})
      const rect = el.getBoundingClientRect()
      return [rect.left+rect.width/2,rect.top+rect.height/2]
    })()`)
    for (const type of ['mousePressed','mouseReleased']) {
      await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
    }
  }
  await clickAt('figure')
  assert.equal(await evaluate('document.querySelector("mark.pin").textContent'),'1')
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter'})
  assert.ok(await evaluate('document.activeElement===main.children[1].querySelector("input")'))
  const label = 'A & "B" <script>alert(1)</script> 🍀'
  await evaluate(`const field = document.querySelector('article input')
    field.value = ${JSON.stringify(label)}
    field.dispatchEvent(new Event('input'))
    save.click()`)
  const file = join(dir,'Afterimage.html')
  await until(() => existsSync(file))
  await open(file)
  assert.deepEqual(dialogs,['beforeunload'])
  assert.equal(await canLeave(),true)
  console.log('Empty editor, populated editor navigation warning and script-free guide passed')
  assert.equal(await evaluate('document.querySelector("h2").textContent'),'1. '+label)
  assert.equal(await evaluate('document.querySelectorAll("script,input,button").length'),0)
  assert.equal(await evaluate('document.images.length'),2)
  assert.ok(await evaluate('[...document.images].every(img=>img.src.startsWith("data:") && img.naturalWidth===800)'))
  assert.equal(await evaluate('document.querySelectorAll("mark:not([hidden])").length'),2)
  const visible = () => evaluate('[...document.querySelectorAll("article")].filter(a=>a.offsetWidth).map(a=>a.id)')
  assert.deepEqual(await visible(),['step-1'])
  await clickAt('mark.pin')
  await until(() => evaluate('location.hash==="#step-2"'))
  assert.deepEqual(await visible(),['step-2'])
  await clickAt('#step-2 nav a')
  await until(() => evaluate('location.hash==="#step-1"'))
  assert.deepEqual(await visible(),['step-1'])
  await clickAt('#step-1 nav a')
  await until(() => evaluate('location.hash==="#step-2"'))
  assert.ok(await evaluate('[...document.links].every(a=>a.getAttribute("href").startsWith("#step-"))'))
  console.log('Offline download and reopen passed')
  rmSync(file)
  await open('index.html')
  await evaluate('('+fixtures+')(4, ["10.png", "2.png", "1.png", "11.png"])')
  assert.match(await evaluate('steps[1].message'), /Duplicate/)
  assert.match(await evaluate('steps[2].message'), /Suggested/)
  assert.ok(await evaluate('main.children[2].querySelector("mark").classList.contains("result")'))
  assert.ok(await evaluate('main.children[0].querySelector("details").hidden'))
  assert.ok(await evaluate('!main.children[2].querySelector("details").hidden'))
  await clickAt('article:nth-child(3) summary')
  assert.ok(await evaluate('main.children[2].querySelector("details").open'))
  assert.ok(await evaluate('main.children[2].querySelector("details img").src === steps[1].src'))
  assert.ok(await evaluate('main.children[2].querySelector("figure img").src === steps[2].src'))
  // A manual pin on a suggested result replaces its meaning; Reset must restore a non-action.
  await clickAt('article:nth-child(3) figure')
  assert.ok(await evaluate('main.children[2].querySelector("mark.pin:not(.result)")'))
  await evaluate('main.children[2].querySelectorAll("button")[4].click()')
  assert.ok(await evaluate('main.children[2].querySelector("mark.result:not(.pin)")'))
  await clickAt('article:nth-child(2) figure')
  // A drawn manual box should navigate just like a pin.
  const [boxX,boxY] = await evaluate(`(() => {
    const figure = main.children[0].querySelector('figure')
    figure.scrollIntoView({block:'center'})
    const rect = figure.getBoundingClientRect()
    return [rect.left+20,rect.top+20]
  })()`)
  for (const [type,offset] of [['mousePressed',0],['mouseMoved',50],['mouseReleased',50]]) {
    await send('Input.dispatchMouseEvent',{type,x:boxX+offset,y:boxY+offset,button:'left',clickCount:1})
  }
  assert.equal(await evaluate('steps[0].manual.length'),4)
  await evaluate('save.click()')
  await until(() => existsSync(file))
  await open(file)
  assert.equal(await evaluate('document.images.length'),4)
  assert.equal(await evaluate('document.querySelectorAll("details,summary").length'),0)
  assert.ok(await evaluate('document.querySelector("#step-1 figure a mark:not(.pin):not(.result)")'))
  await clickAt('#step-1 figure mark')
  await until(() => evaluate('location.hash==="#step-2"'))
  assert.ok(await evaluate('document.querySelector("#step-2 a mark.pin")'))
  assert.ok(await evaluate('document.querySelector("#step-3 figure > mark.result:not([hidden])")'))
  assert.equal(await evaluate('document.querySelector("#step-3 figure a")'),null)
  console.log('Natural import order, comparison peek, and action/result export passed')
  await open('index.html')
  await evaluate('('+fixtures+')(4, ["10.png", "2.png", "1.png", "11.png"])')
  await evaluate('window.imported = steps.map(s => s.src)')
  await clickAt('article:nth-child(4) figure')
  await evaluate('('+fixtures+')(2, ["1.png", "1.png"])')
  assert.ok(await evaluate('steps.slice(0,4).every((s,i)=>s.src===imported[i])'))
  assert.ok(await evaluate('steps[4].src===imported[2] && steps[5].src===imported[1]'))
  assert.match(await evaluate('main.children[3].querySelector("small").textContent'), /destination changed/)
  console.log('Additional batch preserves prior order and equal filenames stay stable; former last action flagged')
  await open('index.html')
  await evaluate('('+fixtures+')(2, [], true)')
  assert.equal(await evaluate('steps[1].size'), '400 × 240')
  assert.match(await evaluate('steps[1].message'), /Suggested/)
  assert.ok(await evaluate('steps[1].suggestion'))
  console.log('Resized screenshots with equal aspect ratio compare successfully')

  rmSync(file)
  await open('index.html')
  await evaluate('('+fixtures+')(4)')
  await clickAt('article:nth-child(1) figure')
  await evaluate('main.children[1].querySelectorAll("button")[1].click()')
  assert.match(await evaluate('main.children[0].querySelector("small").textContent'), /destination changed/)
  await evaluate('save.click()')
  await until(() => existsSync(file))
  await open(file)
  assert.equal(await evaluate('document.querySelector("#step-1 figure a")'),null)
  assert.ok(await evaluate('document.querySelector("#step-1 mark").hidden'))
  rmSync(file)
  await open('index.html')
  await evaluate('('+fixtures+')(4)')
  await clickAt('article:nth-child(1) figure')
  await evaluate('main.children[1].querySelectorAll("button")[2].click()')
  assert.match(await evaluate('main.children[0].querySelector("small").textContent'), /destination changed/)
  await clickAt('article:nth-child(1) figure')
  assert.doesNotMatch(await evaluate('main.children[0].querySelector("small").textContent'), /destination changed/)
  await evaluate('save.click()')
  await until(() => existsSync(file))
  await open(file)
  await clickAt('#step-1 figure mark.pin')
  await until(() => evaluate('location.hash==="#step-2"'))
  console.log('Reordered and removed action destinations require re-confirmation')
  await open('index.html')
  await evaluate('('+fixtures+')(8)')
  if (process.argv.includes('--examples')) {
    mkdirSync('examples', {recursive:true})
    const images = await evaluate('steps.map(step=>step.src.split(",")[1])')
    images.forEach((data,i) => writeFileSync('examples/0'+(i+1)+'.png',Buffer.from(data,'base64')))
  }
  const messages = await evaluate('[...document.querySelectorAll("small")].map(s=>s.textContent)')
  assert.match(messages[2], /Duplicate/)
  assert.match(messages[3], /Suggested/)
  assert.match(messages[6], /Different aspect ratios/)
  assert.ok(await evaluate('!main.children[6].querySelector("details").hidden'))
  assert.ok(await evaluate('main.children[6].querySelector("details img").src === steps[5].src'))
  assert.match(messages[7], /No clear change/)
  assert.deepEqual(await evaluate('steps.slice(6).map(s=>s.suggestion)'),[null,null])
  await evaluate('window.action = (i,j) => main.children[i].querySelectorAll("button")[j].click()')
  await evaluate('action(1,3)')
  assert.ok(await evaluate('main.children[1].querySelector("mark").hidden'))
  await evaluate('action(1,4)')
  assert.ok(await evaluate('!main.children[1].querySelector("mark").hidden'))
  const [x,y] = await evaluate(`(() => {
    const rect = document.querySelector('figure').getBoundingClientRect()
    return [rect.left+10,rect.top+10]
  })()`)
  for (const [type,offset] of [['mousePressed',0],['mouseMoved',50],['mouseReleased',50]]) {
    await send('Input.dispatchMouseEvent',{type,x:x+offset,y:y+offset,button:'left',clickCount:1})
  }
  assert.ok(await evaluate('steps[0].manual?.[2] > 0'))
  await evaluate('action(0,1)')
  assert.ok(await evaluate('steps[1].manual && !steps[0].suggestion'))
  assert.ok(await evaluate('main.children[1].querySelector("details img").src === steps[0].src'))
  await evaluate('action(1,0); action(2,2)')
  assert.equal(await evaluate('steps.length'),7)
  assert.match(await evaluate('main.children[2].querySelector("small").textContent'),/Suggested/)
  await open('index.html')
  await evaluate('('+fixtures+')(9)')
  assert.ok(await evaluate('steps[7].transition && !steps[8].suggestion'))
  assert.ok(await evaluate('!main.children[7].querySelector("b").hidden'))
  await clickAt('article:nth-child(8) figure')
  assert.equal(await evaluate('document.querySelector("mark.pin").textContent'),'8')
  assert.ok(await evaluate('main.children[7].querySelector("b").hidden'))
  console.log('Transition prompt, numbered marker, Enter, hotspot and navigation passed')
  console.log('Duplicate, incidental, size, low contrast, drag, reset, reorder and removal passed')
} finally {
  clearTimeout(timeout)
  browser.kill()
  await new Promise(resolve => browser.once('exit',resolve))
  rmSync(dir,{recursive:true,force:true,maxRetries:3})
}
