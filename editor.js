const steps = []
const picker = document.querySelector('input')
const save = document.querySelector('footer button')
const main = document.querySelector('main')
const alertText = document.querySelector('[role=alert]')

async function read(file) {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(bitmap, 0, 0)
  const src = canvas.toDataURL()
  if (src === 'data:,') throw Error()
  const size = canvas.width + ' × ' + canvas.height
  canvas.width = canvas.height = 160
  ctx.drawImage(bitmap, 0, 0, 160, 160)
  bitmap.close()
  const pixels = ctx.getImageData(0, 0, 160, 160).data
  return {src, size, pixels, label: ''}
}

document.querySelector('#add').onclick = () => picker.click()
picker.onchange = async () => {
  picker.disabled = true
  alertText.textContent = ''
  for (const file of picker.files) {
    try {
      if (!['image/png', 'image/jpeg'].includes(file.type)) throw Error()
      steps.push(await read(file))
    } catch {
      alertText.textContent += 'Could not read ' + file.name + '. '
    }
  }
  picker.value = ''
  picker.disabled = false
  render()
}

function compare(step, previous) {
  if (!previous) return 'Starting screen'
  if (step.size !== previous.size) return 'Different dimensions · comparison unavailable'
  if (step.src === previous.src) return 'Duplicate of previous screen'
  let left = 160, top = 160, right = 0, bottom = 0
  for (let i = 0; i < step.pixels.length; i += 4) {
    const changed = c => Math.abs(step.pixels[i+c] - previous.pixels[i+c]) > 32
    if (![0, 1, 2, 3].some(changed)) continue
    const x = i / 4 % 160
    const y = Math.floor(i / 640)
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x + 1)
    bottom = Math.max(bottom, y + 1)
  }
  if (!right) return 'No clear change detected'
  step.suggestion = [left, top, right - left, bottom - top]
  if ((right-left)*(bottom-top) > 12800) return 'Widespread differences · suggestion may be imprecise'
  return 'Suggested change · check for unrelated differences'
}

function paint(card, box) {
  const mark = card.querySelector('mark')
  mark.hidden = !box
  if (!box) return
  const [left, top, width, height] = box.map(n => n / 160 * 100 + '%')
  Object.assign(mark.style, {left, top, width, height})
}

function move(i, destination) {
  const [step] = steps.splice(i, 1)
  if (destination !== undefined) steps.splice(destination, 0, step)
  render()
}

function controls(card, step, i) {
  const [up, down, remove, clear, reset] = card.querySelectorAll('button')
  up.disabled = i === 0
  down.disabled = i === steps.length - 1
  up.onclick = () => move(i, i-1)
  down.onclick = () => move(i, i+1)
  remove.onclick = () => move(i)
  step.suggestion = null
  const message = compare(step, steps[i-1])
  const figure = card.querySelector('figure')
  function update(box) {
    step.manual = box
    const current = box === undefined ? step.suggestion : box
    paint(card, current)
    clear.disabled = !current
    reset.disabled = box === undefined
    const status = box === undefined ? '' : box ? 'Manual highlight · ' : 'Highlight hidden · '
    card.querySelector('small').textContent = status + message
  }
  update(step.manual)
  clear.onclick = () => update(null)
  reset.onclick = () => update(undefined)
  let start
  function point(event) {
    const rect = figure.getBoundingClientRect()
    const scale = n => Math.max(0, Math.min(160, n * 160))
    return [scale((event.clientX-rect.left)/rect.width), scale((event.clientY-rect.top)/rect.height)]
  }
  figure.onpointerdown = event => {
    if (event.button || !event.isPrimary) return
    event.preventDefault()
    figure.setPointerCapture(event.pointerId)
    start = point(event)
  }
  figure.onpointermove = event => {
    if (!start || !event.isPrimary) return
    const [x,y] = point(event)
    const [a,b] = start
    const width = Math.abs(x-a)
    const height = Math.abs(y-b)
    if (width > 1 && height > 1) update([Math.min(a,x), Math.min(b,y), width, height])
  }
  figure.onpointerup = figure.onpointercancel = () => start = null
}

function render() {
  main.replaceChildren()
  steps.forEach((step, i) => {
    const card = document.querySelector('template').content.firstElementChild.cloneNode(true)
    const label = card.querySelector('input')
    label.placeholder = 'Step ' + (i + 1)
    label.value = step.label
    label.oninput = () => step.label = label.value
    card.querySelector('img').src = step.src
    card.querySelector('strong').textContent = String(i+1).padStart(2,'0')
    controls(card, step, i)
    main.append(card)
  })
  save.disabled = steps.length < 2
}

save.onclick = () => {
  const guide = main.cloneNode(true)
  guide.querySelectorAll('article').forEach((card, i) => {
    const title = document.createElement('h2')
    title.textContent = (i + 1) + '. ' + (steps[i].label.trim() || 'Step ' + (i + 1))
    card.querySelector('nav').replaceWith(title)
    card.querySelector('nav').remove()
  })
  const heading = '<!doctype html><html lang="en">' + document.head.outerHTML
  const html = heading + '<body>' + guide.outerHTML + '</body></html>'
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([html], {type: 'text/html'}))
  link.download = 'Afterimage.html'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
