import { CanvasTexture, SRGBColorSpace } from 'three'

/** Draws a small picture in code instead of downloading an image. */
export function canvasTexture(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  const paint = () => {
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, width, height)
    draw(ctx, width, height)
    texture.needsUpdate = true
  }
  paint()
  return { texture, paint }
}
