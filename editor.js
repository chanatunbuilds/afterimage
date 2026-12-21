const steps = []
const picker = document.querySelector('input')
const save = document.querySelector('footer button')
const main = document.querySelector('main')
const alertText = document.querySelector('[role=alert]')

window.onbeforeunload = event => {
  if (!steps.length) return
  event.preventDefault()
}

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
  const aspect = canvas.width / canvas.height
  // Downsample to 160px so pixel diffs stay cheap and small rendering noise is smoothed out.
  canvas.width = canvas.height = 160
  ctx.drawImage(bitmap, 0, 0, 160, 160)
  bitmap.close()
  const pixels = ctx.getImageData(0, 0, 160, 160).data
  return {src, size, aspect, pixels, label: '', id: Symbol()}
}

document.querySelector('#add').onclick = () => picker.click()
picker.onchange = async () => {
  picker.disabled = true
  alertText.textContent = ''
  const files = [...picker.files].sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true}))
  for (const file of files) {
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
  if (step.aspect !== previous.aspect) return 'Different aspect ratios · comparison unavailable'
  if (step.src === previous.src) return 'Duplicate of previous screen'
  let count = 0
  let left = 160, top = 160, right = 0, bottom = 0
  for (let i = 0; i < step.pixels.length; i += 4) {
    // A threshold of 32 filters small variations but can miss subtle changes.
    const changed = c => Math.abs(step.pixels[i+c] - previous.pixels[i+c]) > 32
    if (![0, 1, 2, 3].some(changed)) continue
    count++
    const x = i / 4 % 160
    const y = Math.floor(i / 640)
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x + 1)
    bottom = Math.max(bottom, y + 1)
  }
  if (!right) return 'No clear change detected'
  // Dense or widely scattered changes can make a single suggested box misleading.
  if (count > 6400 || (right-left)*(bottom-top) > 12800) {
    previous.transition = true
    return 'Possible screen transition · check the preceding step'
  }
  // The bounding box is only a suggestion: unrelated differences can widen it, so the user must verify.
  step.suggestion = [left, top, right - left, bottom - top]
  return 'Suggested change · check for unrelated differences'
}

function paint(card, box, result) {
  const mark = card.querySelector('mark')
  mark.hidden = !box
  if (!box) return
  const pin = box.length === 2
  mark.classList.toggle('pin', pin)
  mark.classList.toggle('result', result)
  mark.textContent = pin ? Number(card.querySelector('strong').textContent) : ''
  const [left, top, width = '', height = ''] = box.map(n => n / 160 * 100 + '%')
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
  const prompt = card.querySelector('b')
  prompt.textContent = 'Next screen looks different. Mark the action here if you know it.'
  const figure = card.querySelector('figure')
  function update(box) {
    if (box && box !== step.manual) step.target = steps[i+1]?.id
    step.manual = box
    const current = box === undefined ? step.suggestion : box
    prompt.hidden = !step.transition || !!box
    paint(card, current, box === undefined)
    clear.disabled = !current
    reset.disabled = box === undefined
    const status = box === undefined ? '' : box ? 'Manual highlight · ' : 'Highlight hidden · '
    const warning = box && step.target !== steps[i+1]?.id ? ' · Redraw action: destination changed' : ''
    card.querySelector('small').textContent = status + step.message + warning
  }
  const peek = card.querySelector('details')
  peek.hidden = !i
  if (i) peek.querySelector('img').src = steps[i-1].src
  update(step.manual)
  clear.onclick = () => update(null)
  reset.onclick = () => update(undefined)
  let start, dragged
  function point(event) {
    const rect = figure.getBoundingClientRect()
    const scale = n => Math.max(0, Math.min(160, n * 160))
    return [scale((event.clientX-rect.left)/rect.width), scale((event.clientY-rect.top)/rect.height)]
  }
  figure.onpointerdown = event => {
    if (event.button || !event.isPrimary) return
    event.preventDefault()
    figure.setPointerCapture(event.pointerId)
    dragged = false
    start = point(event)
  }
  figure.onpointermove = event => {
    if (!start || !event.isPrimary) return
    const [x,y] = point(event)
    const [a,b] = start
    const width = Math.abs(x-a)
    const height = Math.abs(y-b)
    if (width <= 1 || height <= 1) return
    dragged = true
    update([Math.min(a,x), Math.min(b,y), width, height])
  }
  figure.onpointercancel = () => start = null
  figure.onpointerup = event => {
    if (!start || !event.isPrimary) return
    if (!dragged) update(start)
    start = null
    card.querySelector('input').focus({preventScroll: true})
  }
}

function render() {
  main.replaceChildren()
  steps.forEach((step, i) => {
    step.transition = false
    step.suggestion = null
    step.message = compare(step, steps[i-1])
  })
  steps.forEach((step, i) => {
    const card = document.querySelector('template').content.firstElementChild.cloneNode(true)
    const label = card.querySelector('input')
    label.onkeydown = event => {
      if (event.key !== 'Enter' || event.isComposing) return
      const next = card.nextElementSibling
      if (next) next.scrollIntoView()
      const target = next ? next.querySelector('input') : save
      target.focus()
    }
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
  guide.className = 'guide'
  guide.querySelectorAll('article').forEach((card, i) => {
    const title = document.createElement('h2')
    title.textContent = (i + 1) + '. ' + (steps[i].label.trim() || 'Step ' + (i + 1))
    card.querySelector('nav').replaceWith(title)
    card.querySelector('b').remove()
    card.querySelector('details').remove()
    card.id = 'step-' + (i + 1)
    const nav = card.querySelector('nav')
    nav.replaceChildren()
    function link(number, text) {
      const anchor = document.createElement('a')
      anchor.href = '#step-' + number
      anchor.textContent = text
      nav.append(anchor)
      return anchor
    }
    if (i) link(i, '← Back')
    const counter = document.createElement('span')
    counter.textContent = (i + 1) + ' of ' + steps.length
    nav.append(counter)
    nav.style.setProperty('--done', (i + 1) / steps.length * 100 + '%')
    const [width, height] = steps[i].size.split(' × ')
    card.style.setProperty('--fit', Math.max(32, 64 * width / height) + 'vh')
    const mark = card.querySelector('mark')
    if (steps[i].manual && steps[i].target !== steps[i+1]?.id) mark.hidden = true
    if (i + 1 < steps.length) {
      // Step navigation uses fragment links, so exported guides work without JavaScript.

      const next = link(i + 2, 'Next →')
      next.rel = 'next'
      if (!mark.hidden && steps[i].manual) {
        const hotspot = next.cloneNode()
        hotspot.setAttribute('aria-label', 'Next step')
        mark.replaceWith(hotspot)
        hotspot.append(mark)
      }
    }
  })
  const heading = '<!doctype html><html lang="en">' + document.head.outerHTML
  const html = heading + '<body>' + guide.outerHTML + '</body></html>'
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([html], {type: 'text/html'}))
  link.download = 'Afterimage.html'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
