const steps = []
const picker = document.querySelector('input')
const save = document.querySelector('button')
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
  step.box = [left, top, right - left, bottom - top]
  return 'Suggested change · check for unrelated differences'
}

function paint(card, box) {
  const mark = card.querySelector('mark')
  mark.hidden = !box
  if (!box) return
  const [left, top, width, height] = box.map(n => n / 160 * 100 + '%')
  Object.assign(mark.style, {left, top, width, height})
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
    card.querySelector('small').textContent = compare(step, steps[i-1])
    paint(card, step.box)
    main.append(card)
  })
  save.disabled = steps.length < 2
}

save.onclick = () => {
  const guide = main.cloneNode(true)
  guide.querySelectorAll('article').forEach((card, i) => {
    const title = document.createElement('h2')
    title.textContent = (i + 1) + '. ' + (steps[i].label.trim() || 'Step ' + (i + 1))
    card.querySelector('input').replaceWith(title)
    card.querySelector('small').remove()
  })
  const html = '<!doctype html><html lang="en">' + document.head.outerHTML + guide.outerHTML + '</html>'
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([html], {type: 'text/html'}))
  link.download = 'Afterimage.html'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
