import { type RefObject, memo, useState, useEffect, useRef } from 'react'
import ForceGraph2D, {
  type ForceGraphMethods,
  type LinkObject,
} from 'react-force-graph-2d'
import { BsArrowsFullscreen } from 'react-icons/bs'
import Head from 'next/head'
import { useRouter } from 'next/navigation'
import { forceRadial } from 'd3-force'
import { useResizeObserver } from 'usehooks-ts'
import { trackListingEvent } from '@helpers/analytics'
import { getWebUrl } from '@helpers/config'
import { getIconImage } from '@helpers/icon-render'
import ListingDialog from '@components/main-list/listing-dialog'
import { Button } from '@components/ui/button'
import useCanFullScreen from '@hooks/application/useCanFullScreen'
import styles from './Network.module.css'

type NodeType = {
  id: string | number
  label: string
  color: string
  group?: string
  category?: {
    color: string
    label: string
    icon?: string
  }
  val?: number
  x?: number
  y?: number
  fx?: number
  fy?: number
  [key: string]: any
}

type LinkType = {
  dashes?: boolean
}

type GraphData = {
  nodes: NodeType[]
  links: LinkObject<NodeType, LinkType>[]
}

// Central node pill dimensions (used for drawing and pointer area)
const CENTRAL_LABEL_FONT = 'bold 14px Inter, sans-serif'
const CENTRAL_PADDING_X = 16
const CENTRAL_PADDING_Y = 10
const CENTRAL_RADIUS = 8

function getCentralNodeSize(
  node: NodeType,
  ctx: CanvasRenderingContext2D,
): { w: number; h: number; label: string } {
  const label =
    node.label.length > 30 ? node.label.slice(0, 30) + '...' : node.label
  ctx.font = CENTRAL_LABEL_FONT
  const textWidth = ctx.measureText(label).width
  return {
    w: textWidth + CENTRAL_PADDING_X * 2,
    h: 14 + CENTRAL_PADDING_Y * 2,
    label,
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  if (typeof (ctx as any).roundRect === 'function') {
    ;(ctx as any).roundRect(x, y, w, h, r)
  } else {
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    ctx.lineTo(x + w, y + h - r)
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    ctx.lineTo(x + r, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
  }
  ctx.closePath()
}

const RELATED_WEB_RADIUS = 12

/** Wrap label into lines that fit within maxWidth (px). */
function wrapLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font = '12px Inter, sans-serif',
): string[] {
  const words = text.trim().split(/\s+/)
  if (words.length === 0) return []
  const lines: string[] = []
  let current = words[0] ?? ''
  ctx.save()
  ctx.font = font
  for (let i = 1; i < words.length; i++) {
    const next = current + ' ' + (words[i] ?? '')
    if (ctx.measureText(next).width <= maxWidth) {
      current = next
    } else {
      lines.push(current)
      current = words[i] ?? ''
    }
  }
  lines.push(current)
  ctx.restore()
  return lines
}

type NetworkProps = {
  data?: {
    nodes: NodeType[]
    edges: {
      from: string | number
      to: string | number
      dashes?: boolean
    }[]
  }
  selectedId: string | number | null
  setSelectedId: (id: string | number | null) => void
  webId: number
  webSlug: string
}

const Network = ({
  data,
  selectedId,
  setSelectedId,
  webId,
  webSlug,
}: NetworkProps) => {
  const router = useRouter()
  const [isFullScreen, setIsFullScreen] = useState(false)
  const canFullScreen = useCanFullScreen()
  const [hoveredNode, setHoveredNode] = useState<NodeType | null>(null)
  const graphRef = useRef<HTMLDivElement>(null)
  const fgRef = useRef<ForceGraphMethods<NodeType, LinkType>>(undefined)
  const logoImageRef = useRef<HTMLImageElement | null>(null)
  const [_logoLoaded, setLogoLoaded] = useState(false)
  const dragStartPosRef = useRef<{ x: number; y: number } | null>(null)
  // Tracks the start of a single-finger touch so we can detect taps on mobile,
  // and dedupes against the library's own onNodeClick to avoid double-handling.
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(
    null,
  )
  const lastHandledRef = useRef<{ id: string | number; time: number } | null>(
    null,
  )

  const { width = 0, height = 0 } = useResizeObserver({
    // Its types predate React 19's nullable refs; it waits for the element.
    ref: graphRef as RefObject<HTMLDivElement>,
  })

  // Derive isOpen from selectedId to avoid useEffect/setState pattern
  const isOpen = Boolean(selectedId)

  const graphData: GraphData = (() => {
    if (!data) return { nodes: [], links: [] }

    // Transform nodes with appropriate sizing based on group
    const nodes: NodeType[] = data.nodes.map((node) => {
      let val = 8 // Default size for listings

      if (node.group === 'central-node') {
        val = 40
      } else if (node.group === 'category') {
        val = 15
      } else if (node.group === 'related-web') {
        // Larger radius so logo + label fit (nodeRadius = 24)
        val = (RELATED_WEB_RADIUS / 2) ** 2
      }

      return {
        ...node,
        val,
      }
    })

    // Create a set of valid node IDs for quick lookup
    const nodeIds = new Set(nodes.map((n) => n.id))

    // Transform edges to links (react-force-graph uses source/target instead of from/to)
    // Filter out links that reference non-existent nodes
    const links: GraphData['links'] = data.edges
      .filter((edge) => {
        const sourceExists = nodeIds.has(edge.from)
        const targetExists = nodeIds.has(edge.to)
        if (!sourceExists || !targetExists) {
          // Silent filter - these are typically relation edges with mismatched IDs
          return false
        }
        return true
      })
      .map((edge) => ({
        source: edge.from,
        target: edge.to,
        dashes: edge.dashes || false,
      }))

    return { nodes, links }
  })()

  const handleNodeClick = (node: NodeType) => {
    // Guard against the same node being handled twice in quick succession
    // (e.g. our touch handler firing alongside the library's onNodeClick).
    const now = Date.now()
    if (
      lastHandledRef.current &&
      lastHandledRef.current.id === node.id &&
      now - lastHandledRef.current.time < 500
    ) {
      return
    }
    lastHandledRef.current = { id: node.id, time: now }

    if (typeof node.id === 'string' && node.id.includes('related-web')) {
      const webSlug = node.id.match(/related-web-(.*)/)?.[1] || ''
      router.push(getWebUrl(webSlug))
    } else if (
      node.group !== 'category' &&
      node.group !== 'central-node' &&
      node.group !== 'related-web'
    ) {
      // The dialog covers the canvas, so no hover event will fire to reset
      // the pointer cursor set by handleNodeHover — reset it here.
      setHoveredNode(null)
      document.body.style.cursor = 'default'
      setSelectedId(node.id)
      const listingId =
        typeof node.id === 'string'
          ? Number(node.id.replace('listing-', ''))
          : node.id
      if (!Number.isNaN(listingId) && webId) {
        trackListingEvent(listingId, webId, 'view')
      }
    }
  }

  const handleNodeHover = (node: NodeType | null) => {
    if (node && (node.group === 'category' || node.group === 'central-node')) {
      setHoveredNode(null)
      document.body.style.cursor = 'default'
      return
    } else {
      setHoveredNode(node)
      document.body.style.cursor = node ? 'pointer' : 'default'
    }
  }

  // Track drag start position for tap detection on mobile
  const handleNodeDrag = (node: NodeType) => {
    // Record position on first drag event
    if (!dragStartPosRef.current) {
      dragStartPosRef.current = { x: node.x || 0, y: node.y || 0 }
    }
  }

  // Detect taps on mobile (minimal movement during drag)
  const handleNodeDragEnd = (node: NodeType) => {
    if (dragStartPosRef.current) {
      const dx = (node.x || 0) - dragStartPosRef.current.x
      const dy = (node.y || 0) - dragStartPosRef.current.y
      const distance = Math.sqrt(dx * dx + dy * dy)
      // If node moved less than 5 units, treat as a tap
      if (distance < 5) {
        handleNodeClick(node)
      }
      dragStartPosRef.current = null
    }
  }

  // On touch devices the library's onNodeClick is unreliable: a single-finger
  // touch is often interpreted as a pan, which suppresses the click. We detect
  // taps ourselves and hit-test the tapped node against the graph coordinates.
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0]
    if (!touch || e.touches.length !== 1) {
      touchStartRef.current = null
      return
    }
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start || !fgRef.current || !graphRef.current) return

    const touch = e.changedTouches[0]
    if (!touch) return

    // Ignore pans (moved too far) and long presses.
    const movedX = touch.clientX - start.x
    const movedY = touch.clientY - start.y
    const moved = Math.sqrt(movedX * movedX + movedY * movedY)
    if (moved > 10 || Date.now() - start.time > 500) return

    const rect = graphRef.current.getBoundingClientRect()
    const { x, y } = fgRef.current.screen2GraphCoords(
      touch.clientX - rect.left,
      touch.clientY - rect.top,
    )

    // Find the closest node whose visual radius contains the tap. This mirrors
    // the radius used in nodePointerAreaPaint (Math.sqrt(val) * 2).
    let closest: NodeType | null = null
    let closestDist = Infinity
    for (const node of graphData.nodes) {
      const nx = node.x ?? 0
      const ny = node.y ?? 0
      const radius = Math.sqrt(node.val || 8) * 2
      const dist = Math.sqrt((nx - x) ** 2 + (ny - y) ** 2)
      if (dist <= radius && dist < closestDist) {
        closest = node
        closestDist = dist
      }
    }

    if (closest) {
      handleNodeClick(closest)
    }
  }

  const selectedItem = data?.nodes.find((node) => node.id === selectedId)

  const onCloseDialog = () => {
    setSelectedId(null)
  }

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      graphRef.current
        ?.requestFullscreen()
        .then(() => setIsFullScreen(true))
        .catch((err) => {
          console.error(
            `Error attempting to enable full-screen mode: ${err.message} (${err.name})`,
          )
        })
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullScreen(false))
        .catch((err) => {
          console.error(
            `Error attempting to exit full-screen mode: ${err.message} (${err.name})`,
          )
        })
    }
  }

  // The hover handler sets the cursor on document.body, which outlives this
  // component — reset it on unmount (e.g. switching to the List/Map view).
  useEffect(() => {
    return () => {
      document.body.style.cursor = 'default'
    }
  }, [])

  useEffect(() => {
    const handleFullScreenChange = () => {
      setIsFullScreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullScreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullScreenChange)
    }
  }, [])

  // Load logo for related-web nodes (client-side; public path)
  useEffect(() => {
    const img = new Image()
    img.onload = () => {
      logoImageRef.current = img
      setLogoLoaded(true)
    }
    img.src = '/logo-circle.png'
  }, [])

  // Icon images load asynchronously; preload them and bump state as each one
  // becomes ready so the canvas repaints even after the simulation has cooled.
  const [_iconsReady, setIconsReady] = useState(0)
  useEffect(() => {
    if (!data) return
    const repaint = () => setIconsReady((count) => count + 1)
    data.nodes.forEach((node) => {
      if (node.group === 'category') {
        if (node.icon) getIconImage(node.icon, '#666', { onLoad: repaint })
      } else if (node.category?.icon && node.category.icon !== 'default') {
        getIconImage(node.category.icon, '#fff', {
          monochrome: true,
          onLoad: repaint,
        })
      }
    })
  }, [data])

  const nodeCanvasObject = (
    node: NodeType,
    ctx: CanvasRenderingContext2D,
    globalScale: number,
  ) => {
    const label = node.label
    const fontSize = 3.5

    if (node.group === 'central-node') {
      const { w, h, label: displayLabel } = getCentralNodeSize(node, ctx)
      const x = (node.x || 0) - w / 2
      const y = (node.y || 0) - h / 2

      ctx.save()

      ctx.shadowColor = 'rgba(0, 0, 0, 0.14)'
      ctx.shadowBlur = 8
      ctx.shadowOffsetY = 2
      ctx.shadowOffsetX = 0

      roundRect(ctx, x, y, w, h, CENTRAL_RADIUS)
      ctx.fillStyle = '#93c5e9'
      ctx.fill()

      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      ctx.shadowOffsetY = 0
      ctx.shadowOffsetX = 0

      ctx.strokeStyle =
        hoveredNode?.id === node.id ? '#1e3a5f' : 'rgba(0, 0, 0, 0.08)'
      ctx.lineWidth = hoveredNode?.id === node.id ? 2 / globalScale : 1
      roundRect(ctx, x, y, w, h, CENTRAL_RADIUS)
      ctx.stroke()

      ctx.font = CENTRAL_LABEL_FONT
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#2c3e50'
      ctx.fillText(displayLabel, node.x || 0, node.y || 0)

      ctx.restore()
      return
    }

    if (node.group === 'related-web') {
      const cx = node.x || 0
      const cy = node.y || 0
      const r = RELATED_WEB_RADIUS

      ctx.save()

      ctx.shadowColor = 'rgba(0, 0, 0, 0.12)'
      ctx.shadowBlur = 4
      ctx.shadowOffsetY = 1
      ctx.shadowOffsetX = 0

      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, 2 * Math.PI)
      ctx.fillStyle = '#ffffff'
      ctx.fill()

      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      ctx.shadowOffsetY = 0
      ctx.shadowOffsetX = 0

      ctx.strokeStyle =
        hoveredNode?.id === node.id ? '#1e3a5f' : 'rgba(0, 0, 0, 0.12)'
      ctx.lineWidth = hoveredNode?.id === node.id ? 2 / globalScale : 1
      ctx.stroke()

      const img = logoImageRef.current
      if (img?.complete && img.naturalWidth) {
        const inset = 2
        const iconR = r - inset
        ctx.save()
        ctx.beginPath()
        ctx.arc(cx, cy, iconR, 0, 2 * Math.PI)
        ctx.clip()
        ctx.drawImage(
          img,
          0,
          0,
          img.naturalWidth,
          img.naturalHeight,
          cx - iconR,
          cy - iconR,
          iconR * 2,
          iconR * 2,
        )
        ctx.restore()
      }

      const labelLines = wrapLabel(ctx, label, 50, '7px Inter, sans-serif')
      const lineHeight = 10
      const labelTop = cy + r + 4
      ctx.font = '7px Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillStyle = '#333'
      labelLines.forEach((line, i) => {
        ctx.fillText(line, cx, labelTop + i * lineHeight)
      })

      ctx.restore()
      return
    }

    // Calculate node radius based on val
    const nodeRadius = Math.sqrt(node.val || 8) * 2

    // Draw node circle
    ctx.beginPath()
    ctx.arc(node.x || 0, node.y || 0, nodeRadius, 0, 2 * Math.PI, false)

    // Fill color based on group or category
    if (node.group === 'category') {
      ctx.fillStyle = '#ffffff'
      ctx.strokeStyle = '#c3c4c7'
      ctx.lineWidth = 2 / globalScale
    } else {
      ctx.fillStyle = node.color || '#999'
    }

    ctx.fill()

    // Add subtle border
    ctx.strokeStyle =
      hoveredNode?.id === node.id ? '#000' : 'rgba(0, 0, 0, 0.2)'
    ctx.lineWidth = hoveredNode?.id === node.id ? 2 / globalScale : 0.5

    // Override border to be thicker for categories
    if (node.group === 'category') {
      ctx.strokeStyle = '#999'
      ctx.lineWidth = 1.5 / globalScale
    }

    ctx.stroke()

    // Draw icon inside the circle. Category nodes carry the icon name
    // directly; listing nodes use their category's icon.
    const iconName =
      node.group === 'category'
        ? node.icon
        : node.category?.icon !== 'default'
          ? node.category?.icon
          : null

    if (iconName) {
      // Listing nodes are filled with the category colour, which an icon in
      // its own colours can share and vanish into, so paint those white.
      const iconImage =
        node.group === 'category'
          ? getIconImage(iconName, '#666')
          : getIconImage(iconName, '#fff', { monochrome: true })
      if (iconImage) {
        const iconSize = nodeRadius
        ctx.drawImage(
          iconImage,
          (node.x || 0) - iconSize / 2,
          (node.y || 0) - iconSize / 2,
          iconSize,
          iconSize,
        )
      }
    }

    // Draw label underneath the circle
    ctx.textAlign = 'center'

    // Truncate label if too long
    const maxLabelLength = node.group === 'central-node' ? 30 : 28
    const displayLabel =
      label.length > maxLabelLength
        ? label.slice(0, maxLabelLength) + '...'
        : label

    // Position label below the node
    const labelY = (node.y || 0) + nodeRadius + 3

    // Text styling based on group
    if (node.group === 'category') {
      ctx.textBaseline = 'top'
      ctx.font = `600 ${fontSize * 1.2}px Inter, sans-serif`
      ctx.fillStyle = '#333'
    } else {
      ctx.textBaseline = 'middle'
      // Listing nodes - draw text with background for readability
      ctx.font = `${fontSize}px Inter, sans-serif`
      const textMetrics = ctx.measureText(displayLabel)
      const textWidth = textMetrics.width
      const textHeight = fontSize * 1.2 // Account for actual text height with some spacing

      // Draw background rectangle
      ctx.fillStyle = 'rgba(50, 50, 50, 0.8)'
      const padding = 2
      const borderRadius = 3
      const rectX = (node.x || 0) - textWidth / 2 - padding
      const rectY = labelY - textHeight / 2 - padding / 2
      const rectWidth = textWidth + padding * 2
      const rectHeight = textHeight + padding

      // Rounded rectangle
      ctx.beginPath()
      ctx.moveTo(rectX + borderRadius, rectY)
      ctx.lineTo(rectX + rectWidth - borderRadius, rectY)
      ctx.quadraticCurveTo(
        rectX + rectWidth,
        rectY,
        rectX + rectWidth,
        rectY + borderRadius,
      )
      ctx.lineTo(rectX + rectWidth, rectY + rectHeight - borderRadius)
      ctx.quadraticCurveTo(
        rectX + rectWidth,
        rectY + rectHeight,
        rectX + rectWidth - borderRadius,
        rectY + rectHeight,
      )
      ctx.lineTo(rectX + borderRadius, rectY + rectHeight)
      ctx.quadraticCurveTo(
        rectX,
        rectY + rectHeight,
        rectX,
        rectY + rectHeight - borderRadius,
      )
      ctx.lineTo(rectX, rectY + borderRadius)
      ctx.quadraticCurveTo(rectX, rectY, rectX + borderRadius, rectY)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#fff'
    }

    ctx.fillText(displayLabel, node.x || 0, labelY)
  }

  // Custom link rendering for dashed lines
  const linkCanvasObject = (
    link: LinkObject<NodeType, LinkType>,
    ctx: CanvasRenderingContext2D,
  ) => {
    const start = link.source
    const end = link.target

    // The layout swaps the ids for the nodes themselves once it has run.
    if (typeof start !== 'object' || typeof end !== 'object') return
    if (!start.x || !start.y || !end.x || !end.y) return

    ctx.beginPath()
    ctx.moveTo(start.x, start.y)
    ctx.lineTo(end.x, end.y)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)'
    ctx.lineWidth = 1

    if (link.dashes) {
      ctx.setLineDash([5, 5])
    } else {
      ctx.setLineDash([])
    }

    ctx.stroke()
    ctx.setLineDash([]) // Reset dash
  }

  // Configure forces for better spacing
  useEffect(() => {
    if (fgRef.current && graphData.nodes.length > 0) {
      // Moderate repulsion between nodes
      fgRef.current.d3Force('charge')?.strength(-110)
      // Variable link distance based on node types
      fgRef.current.d3Force('link')?.distance((link: any) => {
        const source = link.source
        const target = link.target
        // Shorter distance for central-to-category links
        if (
          source.group === 'central-node' ||
          target.group === 'central-node'
        ) {
          return 60
        }
        // Normal distance for category-to-listing links
        return 50
      })
      // Listing-to-listing relation links (dashed) are decorative: keep their
      // pull weak so they don't drag related listings out of their categories.
      // Non-dashed links keep d3's default strength (1 / min degree of ends).
      const degree: Record<string | number, number> = {}
      graphData.links.forEach((link: any) => {
        const sourceId = link.source?.id ?? link.source
        const targetId = link.target?.id ?? link.target
        degree[sourceId] = (degree[sourceId] || 0) + 1
        degree[targetId] = (degree[targetId] || 0) + 1
      })
      fgRef.current.d3Force('link')?.strength((link: any) => {
        if (link.dashes) {
          return 0.05
        }
        const sourceId = link.source?.id ?? link.source
        const targetId = link.target?.id ?? link.target
        return 1 / Math.min(degree[sourceId] || 1, degree[targetId] || 1)
      })
      // Add radial force to keep categories at consistent distance from center
      const radial = forceRadial(120, 0, 0).strength((node: any) => {
        // Only apply to category nodes
        return node.group === 'category' ? 0.3 : 0
      })
      fgRef.current.d3Force('radial', radial)
      // Reheat simulation to apply new forces
      fgRef.current.d3ReheatSimulation()
    }
  }, [graphData])

  // Zoom to fit after initial render
  useEffect(() => {
    const timer = setTimeout(() => {
      if (fgRef.current) {
        fgRef.current.zoomToFit(400, 50)
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [graphData])

  return (
    <>
      <Head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />
      </Head>
      <div
        className={styles.graph}
        ref={graphRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {canFullScreen && (
          <Button
            variant="outline"
            onClick={toggleFullScreen}
            style={{
              position: 'absolute',
              top: '10px',
              right: '10px',
              zIndex: 1000,
            }}
          >
            <BsArrowsFullscreen />
            {isFullScreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          </Button>
        )}
        <ForceGraph2D<NodeType, LinkType>
          ref={fgRef}
          graphData={graphData}
          width={width}
          height={height}
          nodeCanvasObject={nodeCanvasObject}
          nodePointerAreaPaint={(node, color, ctx) => {
            if (node.group === 'central-node') {
              const { w, h } = getCentralNodeSize(node, ctx)
              const x = (node.x || 0) - w / 2
              const y = (node.y || 0) - h / 2
              roundRect(ctx, x, y, w, h, CENTRAL_RADIUS)
              ctx.fillStyle = color
              ctx.fill()
            } else {
              const nodeRadius = Math.sqrt(node.val || 8) * 2
              ctx.beginPath()
              ctx.arc(node.x || 0, node.y || 0, nodeRadius, 0, 2 * Math.PI)
              ctx.fillStyle = color
              ctx.fill()
            }
          }}
          linkCanvasObject={linkCanvasObject}
          onNodeClick={handleNodeClick}
          onNodeHover={handleNodeHover}
          onNodeDrag={handleNodeDrag}
          onNodeDragEnd={handleNodeDragEnd}
          nodeId="id"
          nodeLabel=""
          enableNodeDrag={true}
          enableZoomInteraction={true}
          enablePanInteraction={true}
          cooldownTicks={100}
          d3AlphaDecay={0.02}
          d3VelocityDecay={0.3}
          backgroundColor="#ffffff"
        />
        {Boolean(selectedId) &&
          selectedItem?.group !== 'category' &&
          selectedItem?.group !== 'related-web' &&
          selectedItem?.group !== 'central-node' && (
            <ListingDialog
              webSlug={webSlug}
              isOpen={isOpen}
              item={selectedItem}
              onClose={onCloseDialog}
              isFullScreen={isFullScreen}
            />
          )}
      </div>
    </>
  )
}

export default memo(Network)
