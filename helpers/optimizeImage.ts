const MAX_WIDTH = 800
const QUALITY = 0.9

const readPhoto = async (photo: Blob) => {
  const canvas = document.createElement('canvas')
  const img = document.createElement('img')

  // create img element from File object
  img.src = await new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target?.result as string)
    reader.readAsDataURL(photo)
  })
  await new Promise((resolve) => {
    img.onload = resolve
  })

  // draw image in canvas element
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Failed to get canvas context')
  }
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

  return canvas
}

/**
 * This function also uses the readPhoto function
 * which adds a white background canvas to ensure transparent images get a white background instead of a black one
 */
const optimizeImage = async (photo: Blob): Promise<Blob> => {
  let canvas = await readPhoto(photo)

  while (canvas.width >= 2 * MAX_WIDTH) {
    canvas = scaleCanvas(canvas, 0.5)
  }

  if (canvas.width > MAX_WIDTH) {
    canvas = scaleCanvas(canvas, MAX_WIDTH / canvas.width)
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error('Unable to encode image')),
      'image/jpeg',
      QUALITY,
    )
  })
}

const scaleCanvas = (canvas: HTMLCanvasElement, scale: number) => {
  const scaledCanvas = document.createElement('canvas')
  scaledCanvas.width = canvas.width * scale
  scaledCanvas.height = canvas.height * scale

  scaledCanvas
    .getContext('2d')
    ?.drawImage(canvas, 0, 0, scaledCanvas.width, scaledCanvas.height)

  return scaledCanvas
}

export default optimizeImage
