import { useEffect, useState } from 'react'

type ColorMap = Map<string, { rgba: Rgba; count: number }>
type SortBy = 'vibrance' | 'dominance'
type Format = 'hex' | 'rgb' | 'hsl' | 'hsv' | 'rgba'

type Rgba = [r: number, g: number, b: number, a: number]

interface Color {
  r: number
  g: number
  b: number
  a: number
}

interface Options {
  format: Format
  maxSize: number
  colorSimilarityThreshold: number
  sortBy: SortBy
}

interface UseExtractColorReturn {
  dominantColor: string | null
  loading: boolean
  error: Error | null
}

interface ExtractedColors {
  dominantColor: Color | null
}

const defaultOptions: Options = {
  format: 'rgba',
  maxSize: 18,
  colorSimilarityThreshold: 50,
  sortBy: 'dominance',
}

export const useGetDominantColor = (
  imageUrl: string,
  customOptions: Partial<Options> = {},
): UseExtractColorReturn => {
  const options: Options = { ...defaultOptions, ...customOptions }

  const [dominantColor, setDominantColor] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    let isMounted = true

    ;(async () => {
      try {
        if (isMounted) {
          const colors = await extractDominantColors(imageUrl, options)
          const dominantColor = formatToRgba(colors.dominantColor)

          setDominantColor(dominantColor)
        }
      } catch (error) {
        if (isMounted) {
          setError(error as Error)
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    })()

    return () => {
      isMounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl])

  return { dominantColor, loading, error }
}

async function extractDominantColors(
  imageUrl: string,
  options: Options,
): Promise<ExtractedColors> {
  const { maxSize, colorSimilarityThreshold, sortBy } = options

  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'Anonymous'

    img.onload = function () {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')

      if (!ctx) {
        reject(new Error('Failed to get canvas context'))
        return
      }

      const { width, height } = img
      const scaleFactor = Math.min(1, maxSize / Math.max(width, height))

      canvas.width = width * scaleFactor
      canvas.height = height * scaleFactor

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

      let imageData
      try {
        imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      } catch {
        // Canvas is tainted by cross-origin image - return null color
        resolve({ dominantColor: null })
        return
      }
      const pixels = imageData.data

      const colorMap: ColorMap = countColors(
        pixels,
        colorSimilarityThreshold,
        sortBy,
      )

      const colors = [...colorMap.values()]
        .map(({ rgba: [r, g, b, a], count }) => {
          const hsvToString = formatToHsv({ r, g, b, a })
          const { s, v } = parseHsvString(hsvToString)
          return { r, g, b, a, count, saturation: s * v }
        })
        .toSorted((a, b) =>
          sortBy === 'dominance'
            ? b.count - a.count
            : b.saturation - a.saturation,
        )

      resolve({ dominantColor: colors[0] ?? null })
    }

    img.onerror = function (error) {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
      reject(error as unknown as Error)
    }

    img.src = imageUrl
  })
}

const formatToHsv = (rgba: Color | null): string => {
  if (!rgba) return 'hsv(0,0%,0%)'

  const r = rgba.r / 255
  const g = rgba.g / 255
  const b = rgba.b / 255

  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min

  let h: number, s: number
  const v = max

  if (max !== 0) {
    s = d / max
  } else {
    s = 0
    h = 0
    return `hsv(${h}, ${s}%, ${v * 100}%)`
  }

  if (max === min) {
    h = 0
  } else {
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0)
        break
      case g:
        h = (b - r) / d + 2
        break
      case b:
        h = (r - g) / d + 4
        break
      default:
        h = 0
    }

    h /= 6
  }

  return `hsv(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(v * 100)}%)`
}

const formatToRgba = (color: Color | null): string => {
  if (!color) return 'rgba(0,0,0,0)'
  const { r, g, b, a } = color
  return `rgba(${r},${g},${b},${a})`
}

const colorDistance = (color1: Rgba, color2: Rgba): number => {
  const [r1, g1, b1] = color1
  const [r2, g2, b2] = color2
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2)
}

const parseHsvString = (
  hsvString: string,
): { h: number; s: number; v: number } => {
  const hsvRegex = /hsv\((\d+),\s*(\d+)%?,\s*(\d+)%?\)/
  const match = hsvString.match(hsvRegex)

  if (!match) {
    throw new Error('Invalid HSV string format')
  }

  const [, h = '', s = '', v = ''] = match

  return {
    h: parseInt(h, 10) / 360,
    s: parseInt(s, 10) / 100,
    v: parseInt(v, 10) / 100,
  }
}

function countColors(
  pixels: Uint8ClampedArray,
  colorSimilarityThreshold: number,
  sortBy: 'vibrance' | 'dominance',
): ColorMap {
  const colorMap: ColorMap = new Map()

  for (let i = 0; i < pixels.length; i += 4) {
    const [r = 0, g = 0, b = 0, a = 0] = pixels.subarray(i, i + 4)

    if (a >= 125) {
      const newColor: Rgba = [r, g, b, a]
      let foundSimilar = false

      for (const existing of colorMap.values()) {
        if (colorDistance(newColor, existing.rgba) < colorSimilarityThreshold) {
          if (sortBy === 'dominance') {
            existing.count++
          }
          foundSimilar = true
          break
        }
      }

      if (!foundSimilar) {
        colorMap.set(newColor.join(','), { rgba: newColor, count: 1 })
      }
    }
  }

  return colorMap
}
