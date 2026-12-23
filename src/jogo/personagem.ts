// Personagens desenhados por código (sem imagens para baixar): corpo pequeno e cabeça grande
// no estilo chibi. Quem tem foto (src/assets/rostos) aparece com o próprio rosto no lugar da cabeça.
import { desenharMonstro, type MonstroVisual } from './sbb/monstros'

export type Direcao = 'baixo' | 'cima' | 'esq' | 'dir'
export type Chapeu = 'formatura' | 'bone' | 'coroa' | 'oculos' | 'boina' | 'tiara' | 'capacete' | null

export interface Visual {
  rosto?: HTMLImageElement | null
  inicial: string
  cor: string // camisa
  pele?: string
  cabelo?: string
  chapeu?: Chapeu
  calca?: string
  bot?: boolean // rosto desenhado (personagens do jogo)
  livro?: boolean // segura um livro (mentores e guardiões)
  monstro?: MonstroVisual // desenhado como monstro (sem corpo de gente), ver sbb/monstros.ts
}

export interface Pose {
  dir: Direcao
  passo: number // fase da caminhada
  mov: boolean
  t: number // tempo (s), para respirar/flutuar
}

const imgs = new Map<string, HTMLImageElement>()
/** Carrega (uma vez) a foto do rosto */
export function imagem(src: string): HTMLImageElement {
  let i = imgs.get(src)
  if (!i) {
    i = new Image()
    i.src = src
    imgs.set(src, i)
  }
  return i
}

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Desenha o personagem com os pés em (x, y). Escala 1 ≈ 46 px de altura. */
export function desenharPersonagem(ctx: CanvasRenderingContext2D, x: number, y: number, v: Visual, p: Pose, escala = 1) {
  if (v.monstro) return desenharMonstro(ctx, x, y, v.monstro, p, escala)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(escala, escala)
  const respira = Math.sin(p.t * 3) * 0.6
  const balanco = p.mov ? Math.sin(p.passo) : 0
  const pulo = p.mov ? Math.abs(Math.sin(p.passo)) * 1.5 : 0

  // sombra
  ctx.fillStyle = 'rgba(0,0,0,.28)'
  ctx.beginPath()
  ctx.ellipse(0, 0, 12, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.translate(0, -pulo)
  const calca = v.calca ?? '#1f2a4d'
  // pernas
  ctx.fillStyle = calca
  const lado = p.dir === 'esq' || p.dir === 'dir'
  if (lado) {
    ctx.save()
    ctx.translate(0, -12)
    ctx.rotate(balanco * 0.5)
    rr(ctx, -3, 0, 6, 12, 2)
    ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.translate(0, -12)
    ctx.rotate(-balanco * 0.5)
    rr(ctx, -3, 0, 6, 12, 2)
    ctx.fill()
    ctx.restore()
  } else {
    rr(ctx, -7, -12 + Math.max(0, balanco) * 2, 6, 12 - Math.max(0, balanco) * 2, 2)
    ctx.fill()
    rr(ctx, 1, -12 + Math.max(0, -balanco) * 2, 6, 12 - Math.max(0, -balanco) * 2, 2)
    ctx.fill()
  }
  // sapatos
  ctx.fillStyle = '#111'
  if (!lado) {
    rr(ctx, -8, -2, 7, 3, 1.5)
    ctx.fill()
    rr(ctx, 1, -2, 7, 3, 1.5)
    ctx.fill()
  }

  // tronco
  const ty = -26 + respira * 0.3
  const g = ctx.createLinearGradient(0, ty, 0, ty + 16)
  g.addColorStop(0, v.cor)
  g.addColorStop(1, sombra(v.cor))
  ctx.fillStyle = g
  rr(ctx, -9, ty, 18, 16, 6)
  ctx.fill()
  // gola e crachá (toque de agência bancária)
  ctx.fillStyle = 'rgba(255,255,255,.85)'
  if (p.dir !== 'cima') {
    ctx.beginPath()
    ctx.moveTo(-4, ty)
    ctx.lineTo(0, ty + 4)
    ctx.lineTo(4, ty)
    ctx.fill()
    if (!v.bot) {
      ctx.fillStyle = '#e8f1ff'
      rr(ctx, 2, ty + 6, 5, 6, 1)
      ctx.fill()
      ctx.fillStyle = '#1e5bb8'
      ctx.fillRect(2, ty + 6, 5, 2)
    }
  }
  // braços
  ctx.fillStyle = sombra(v.cor)
  const ba = p.mov ? balanco * 3 : 0
  rr(ctx, -12, ty + 2 + ba, 4, 11, 2)
  ctx.fill()
  rr(ctx, 8, ty + 2 - ba, 4, 11, 2)
  ctx.fill()
  ctx.fillStyle = v.pele ?? '#f1c7a0'
  ctx.beginPath()
  ctx.arc(-10, ty + 13 + ba, 2.3, 0, Math.PI * 2)
  ctx.arc(10, ty + 13 - ba, 2.3, 0, Math.PI * 2)
  ctx.fill()
  if (v.livro && p.dir !== 'cima') {
    ctx.fillStyle = '#7c3aed'
    rr(ctx, 6, ty + 6, 9, 11, 1.5)
    ctx.fill()
    ctx.fillStyle = '#f5f0e1'
    ctx.fillRect(7, ty + 7, 1.5, 9)
  }

  // cabeça
  const hy = -38 + respira * 0.5
  const R = 13
  if (v.rosto && v.rosto.complete && v.rosto.naturalWidth) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(0, hy, R, 0, Math.PI * 2)
    ctx.clip()
    const im = v.rosto
    const s = Math.max((R * 2) / im.naturalWidth, (R * 2) / im.naturalHeight)
    const w = im.naturalWidth * s
    const h = im.naturalHeight * s
    ctx.drawImage(im, -w / 2, hy - h / 2, w, h)
    if (p.dir === 'cima') {
      ctx.fillStyle = 'rgba(10,20,40,.45)'
      ctx.fillRect(-R, hy - R, R * 2, R * 2)
    }
    ctx.restore()
    ctx.strokeStyle = v.cor
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.arc(0, hy, R, 0, Math.PI * 2)
    ctx.stroke()
  } else if (v.bot) {
    desenharRostoBot(ctx, hy, R, v, p)
  } else {
    // sem foto: círculo com a inicial, como no site
    const gg = ctx.createLinearGradient(-R, hy - R, R, hy + R)
    gg.addColorStop(0, v.cor)
    gg.addColorStop(1, sombra(v.cor, 0.55))
    ctx.fillStyle = gg
    ctx.beginPath()
    ctx.arc(0, hy, R, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,.9)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 15px "Space Grotesk", Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(v.inicial.toUpperCase(), 0, hy + 1)
  }
  desenharChapeu(ctx, hy, R, v.chapeu ?? null)
  ctx.restore()
}

function desenharRostoBot(ctx: CanvasRenderingContext2D, hy: number, R: number, v: Visual, p: Pose) {
  ctx.fillStyle = v.pele ?? '#f1c7a0'
  ctx.beginPath()
  ctx.arc(0, hy, R, 0, Math.PI * 2)
  ctx.fill()
  // cabelo
  ctx.fillStyle = v.cabelo ?? '#3b2a1a'
  ctx.beginPath()
  if (p.dir === 'cima') ctx.arc(0, hy, R, 0, Math.PI * 2)
  else ctx.arc(0, hy - 1, R + 0.5, Math.PI * 1.05, Math.PI * 1.95)
  ctx.fill()
  if (p.dir === 'cima') return
  const ox = p.dir === 'esq' ? -4 : p.dir === 'dir' ? 4 : 0
  const piscar = Math.sin(p.t * 1.3 + v.inicial.charCodeAt(0)) > 0.97
  ctx.fillStyle = '#1b1b2a'
  if (piscar) {
    ctx.fillRect(-6 + ox, hy + 1, 4, 1.4)
    ctx.fillRect(2 + ox, hy + 1, 4, 1.4)
  } else {
    ctx.beginPath()
    ctx.ellipse(-4 + ox, hy + 1, 2, 2.6, 0, 0, Math.PI * 2)
    ctx.ellipse(4 + ox, hy + 1, 2, 2.6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.fillRect(-4.6 + ox, hy - 0.6, 1, 1)
    ctx.fillRect(3.4 + ox, hy - 0.6, 1, 1)
  }
  ctx.fillStyle = 'rgba(255,120,120,.35)'
  ctx.beginPath()
  ctx.arc(-7 + ox, hy + 5, 2, 0, Math.PI * 2)
  ctx.arc(7 + ox, hy + 5, 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#7a3b2e'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(ox, hy + 5, 2.5, 0.15 * Math.PI, 0.85 * Math.PI)
  ctx.stroke()
}

function desenharChapeu(ctx: CanvasRenderingContext2D, hy: number, R: number, c: Chapeu) {
  if (!c) return
  if (c === 'formatura') {
    ctx.fillStyle = '#111827'
    ctx.beginPath()
    ctx.moveTo(-15, hy - R + 1)
    ctx.lineTo(0, hy - R - 6)
    ctx.lineTo(15, hy - R + 1)
    ctx.lineTo(0, hy - R + 7)
    ctx.closePath()
    ctx.fill()
    rr(ctx, -7, hy - R + 1, 14, 5, 1)
    ctx.fill()
    ctx.strokeStyle = '#fbbf24'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(0, hy - R)
    ctx.lineTo(12, hy - R + 3)
    ctx.lineTo(12, hy - R + 10)
    ctx.stroke()
  } else if (c === 'bone') {
    ctx.fillStyle = '#1e5bb8'
    ctx.beginPath()
    ctx.arc(0, hy - 3, R + 0.5, Math.PI, 0)
    ctx.fill()
    rr(ctx, -2, hy - 5, 17, 4, 2)
    ctx.fill()
  } else if (c === 'coroa') {
    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.moveTo(-10, hy - R + 2)
    ctx.lineTo(-10, hy - R - 7)
    ctx.lineTo(-5, hy - R - 2)
    ctx.lineTo(0, hy - R - 9)
    ctx.lineTo(5, hy - R - 2)
    ctx.lineTo(10, hy - R - 7)
    ctx.lineTo(10, hy - R + 2)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ef4444'
    ctx.beginPath()
    ctx.arc(0, hy - R - 1, 1.8, 0, Math.PI * 2)
    ctx.fill()
  } else if (c === 'oculos') {
    ctx.strokeStyle = '#111'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(-4.5, hy + 1, 3.6, 0, Math.PI * 2)
    ctx.moveTo(8.1, hy + 1)
    ctx.arc(4.5, hy + 1, 3.6, 0, Math.PI * 2)
    ctx.moveTo(-1, hy + 1)
    ctx.lineTo(1, hy + 1)
    ctx.stroke()
  } else if (c === 'boina') {
    ctx.fillStyle = '#b91c1c'
    ctx.beginPath()
    ctx.ellipse(2, hy - R + 2, R + 2, 6, -0.15, 0, Math.PI * 2)
    ctx.fill()
  } else if (c === 'tiara') {
    ctx.strokeStyle = '#ec4899'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, hy, R - 1, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()
  } else if (c === 'capacete') {
    ctx.fillStyle = '#9ca3af'
    ctx.beginPath()
    ctx.arc(0, hy - 2, R + 1.5, Math.PI, 0)
    ctx.fill()
    ctx.fillStyle = '#ef4444'
    rr(ctx, -2, hy - R - 9, 4, 9, 2)
    ctx.fill()
  }
}

/** Plaquinha com nome e nível acima da cabeça */
export function desenharEtiqueta(ctx: CanvasRenderingContext2D, x: number, y: number, nome: string, sub: string | null, cor: string, destaque = false) {
  ctx.save()
  ctx.font = '600 10px Inter, system-ui, sans-serif'
  const w1 = ctx.measureText(nome).width
  ctx.font = '700 9px Inter, system-ui, sans-serif'
  const w2 = sub ? ctx.measureText(sub).width + 8 : 0
  const w = w1 + w2 + 12
  const h = 15
  ctx.fillStyle = destaque ? 'rgba(17, 94, 89, .92)' : 'rgba(8, 15, 35, .78)'
  rr(ctx, x - w / 2, y - h, w, h, 7)
  ctx.fill()
  ctx.strokeStyle = cor
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#fff'
  ctx.font = '600 10px Inter, system-ui, sans-serif'
  ctx.fillText(nome, x - w / 2 + 6, y - h / 2 + 0.5)
  if (sub) {
    ctx.fillStyle = '#fbbf24'
    ctx.font = '700 9px Inter, system-ui, sans-serif'
    ctx.fillText(sub, x - w / 2 + 6 + w1 + 6, y - h / 2 + 0.5)
  }
  ctx.restore()
}

/** Escurece uma cor (hex ou hsl) */
export function sombra(cor: string, f = 0.72): string {
  if (cor.startsWith('#') && cor.length === 7) {
    const n = parseInt(cor.slice(1), 16)
    const r = Math.round(((n >> 16) & 255) * f)
    const g = Math.round(((n >> 8) & 255) * f)
    const b = Math.round((n & 255) * f)
    return `rgb(${r},${g},${b})`
  }
  const m = /hsl\((\d+)\s+(\d+)%\s+(\d+)%\)/.exec(cor)
  if (m) return `hsl(${m[1]} ${m[2]}% ${Math.round(+m[3] * f)}%)`
  return cor
}

/** Retrato (close no rosto) de um personagem desenhado, para placas e cortes da batalha */
const retratos = new Map<string, string>()
export function retrato(v: Visual): string {
  const chave = JSON.stringify({ ...v, rosto: v.rosto?.src ?? null })
  let url = retratos.get(chave)
  if (!url) {
    const c = document.createElement('canvas')
    c.width = c.height = 120
    const ctx = c.getContext('2d')!
    const esc = 3
    ctx.fillStyle = sombra(v.cor, 0.45)
    ctx.fillRect(0, 0, 120, 120)
    if (v.monstro) {
      // monstro inteiro no quadro (não só a cabeça)
      const e = 2.3 / (v.monstro.tam ?? 1)
      desenharMonstro(ctx, 60, 60 + 21 * 2.3, v.monstro, { dir: 'dir', passo: 0, mov: false, t: 0 }, e)
    } else desenharPersonagem(ctx, 60, 68 + 38 * esc, v, { dir: 'baixo', passo: 0, mov: false, t: 0 }, esc)
    url = c.toDataURL()
    retratos.set(chave, url)
  }
  return url
}
