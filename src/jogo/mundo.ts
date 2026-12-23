// Cenários do jogo, desenhados por código (nenhuma imagem para baixar):
// Hall da agência, Biblioteca (Jogo do Estudo), salas de cada matéria e a Arena (Jogo das Questões).
import type { Cargo, MateriaCargo } from '../lib/cargos'
import { semente } from './nivel'
import { rr, sombra, type Direcao, type Visual } from './personagem'
import type { Faixa } from './som'

export const T = 32 // tamanho do bloco (px do mundo)

export type SalaId = string // 'hall' | 'biblioteca' | 'arena' | 'sala:<id da matéria>'

export type Acao =
  | { tipo: 'falar'; nome: string; falas: string[] }
  | { tipo: 'mural' }
  | { tipo: 'caixa' }
  | { tipo: 'totem' }
  | { tipo: 'mentor'; materia: string }
  | { tipo: 'guardiao'; materia: string }
  | { tipo: 'quadro'; materia: string }
  | { tipo: 'bot'; botId: string }
  | { tipo: 'saida' }

export interface Porta {
  x: number
  w: number
  lado: 'cima' | 'baixo'
  para: SalaId
  rotulo: string
  icone: string
  cor: string
  chegada: { x: number; y: number } // em blocos, na sala de destino
}

export interface Ponto {
  id: string
  x: number // px
  y: number
  raio: number
  rotulo: string
  acao: Acao
}

export interface NpcDef {
  id: string
  nome: string
  titulo?: string
  x: number // px (pés)
  y: number
  dir: Direcao
  visual: Visual
  acao: Acao
  vagar?: boolean
  nivel?: number
  rotulo: string
  escala?: number
  alcance?: number // distância para conversar (ex.: atrás de um balcão)
}

export interface Sala {
  id: SalaId
  nome: string
  subtitulo: string
  w: number
  h: number
  topo: number // altura (em blocos) da parede de cima
  musica: Faixa
  solido: Uint8Array
  portas: Porta[]
  pontos: Ponto[]
  npcs: NpcDef[]
  spawn: { x: number; y: number } // blocos
  pintar(ctx: CanvasRenderingContext2D): void
  animar?(ctx: CanvasRenderingContext2D, t: number): void
}

/* ------------------------------------------------------------------ */
/* Construção                                                          */
/* ------------------------------------------------------------------ */
class Grade {
  solido: Uint8Array
  constructor(
    public w: number,
    public h: number
  ) {
    this.solido = new Uint8Array(w * h)
  }
  bloco(x: number, y: number, w = 1, h = 1) {
    for (let j = Math.floor(y); j < Math.ceil(y + h); j++)
      for (let i = Math.floor(x); i < Math.ceil(x + w); i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.solido[j * this.w + i] = 1
  }
  livre(x: number, y: number, w = 1, h = 1) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.solido[j * this.w + i] = 0
  }
  /** paredes: face de cima com `topo` blocos de altura, laterais e base */
  paredes(topo: number, portas: Porta[]) {
    this.bloco(0, 0, this.w, topo)
    this.bloco(0, 0, 1, this.h)
    this.bloco(this.w - 1, 0, 1, this.h)
    this.bloco(0, this.h - 1, this.w, 1)
    for (const p of portas) {
      if (p.lado === 'cima') this.livre(p.x, topo - 2, p.w, 2)
      else this.livre(p.x, this.h - 1, p.w, 1)
    }
  }
}

export const centro = (x: number, y: number) => ({ x: (x + 0.5) * T, y: (y + 0.5) * T })

/* ------------------------------------------------------------------ */
/* Pincéis                                                             */
/* ------------------------------------------------------------------ */
function texto(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, tam: number, cor: string, peso = 700, fonte = 'Inter', alinhar: CanvasTextAlign = 'center') {
  ctx.font = `${peso} ${tam}px "${fonte}", Inter, system-ui, sans-serif`
  ctx.fillStyle = cor
  ctx.textAlign = alinhar
  ctx.textBaseline = 'middle'
  ctx.fillText(s, x, y)
}

function pisoAgencia(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number) {
  for (let j = y0; j < y0 + h; j++)
    for (let i = x0; i < x0 + w; i++) {
      ctx.fillStyle = (i + j) % 2 ? '#e3e9f3' : '#edf1f8'
      ctx.fillRect(i * T, j * T, T, T)
      ctx.fillStyle = 'rgba(255,255,255,.5)'
      ctx.fillRect(i * T + 3, j * T + 3, 8, 2)
      ctx.strokeStyle = 'rgba(120,140,180,.25)'
      ctx.strokeRect(i * T + 0.5, j * T + 0.5, T - 1, T - 1)
    }
}

function pisoMadeira(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, base = '#8a5a35') {
  const rnd = semente(77)
  for (let j = y0; j < y0 + h; j++)
    for (let k = 0; k < 2; k++) {
      let x = x0 * T - Math.floor(rnd() * 40)
      while (x < (x0 + w) * T) {
        const len = 40 + Math.floor(rnd() * 50)
        const l = 0.85 + rnd() * 0.3
        ctx.fillStyle = sombra(base, l)
        ctx.fillRect(Math.max(x, x0 * T), j * T + k * 16, Math.min(len, (x0 + w) * T - x), 16)
        ctx.fillStyle = 'rgba(0,0,0,.18)'
        ctx.fillRect(x, j * T + k * 16, 1, 16)
        x += len
      }
      ctx.fillStyle = 'rgba(0,0,0,.15)'
      ctx.fillRect(x0 * T, j * T + k * 16 + 15, w * T, 1)
    }
}

function pisoCarpete(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, cor: string) {
  ctx.fillStyle = sombra(cor, 0.35)
  ctx.fillRect(x0 * T, y0 * T, w * T, h * T)
  ctx.fillStyle = sombra(cor, 0.42)
  for (let j = y0; j < y0 + h; j++) for (let i = x0; i < x0 + w; i++) if ((i + j) % 2 === 0) ctx.fillRect(i * T + 12, j * T + 12, 8, 8)
}

function pisoGrama(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const rnd = semente(5)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      ctx.fillStyle = (i * 7 + j * 3) % 5 === 0 ? '#3f9a4a' : '#44a650'
      ctx.fillRect(i * T, j * T, T, T)
      ctx.fillStyle = 'rgba(20,80,30,.35)'
      for (let k = 0; k < 4; k++) ctx.fillRect(i * T + rnd() * 30, j * T + rnd() * 30, 2, 4)
    }
}

function paredeFace(ctx: CanvasRenderingContext2D, w: number, topo: number, c1: string, c2: string, rodape = '#0a1a3a') {
  const g = ctx.createLinearGradient(0, 0, 0, topo * T)
  g.addColorStop(0, c1)
  g.addColorStop(1, c2)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w * T, topo * T)
  ctx.fillStyle = 'rgba(255,255,255,.08)'
  ctx.fillRect(0, 6, w * T, 3)
  ctx.fillStyle = rodape
  ctx.fillRect(0, topo * T - 6, w * T, 6)
}

function paredesLaterais(ctx: CanvasRenderingContext2D, w: number, h: number, topo: number, cor: string, portas: Porta[]) {
  ctx.fillStyle = cor
  ctx.fillRect(0, topo * T, T, (h - topo) * T)
  ctx.fillRect((w - 1) * T, topo * T, T, (h - topo) * T)
  ctx.fillRect(0, (h - 1) * T, w * T, T)
  ctx.fillStyle = 'rgba(255,255,255,.1)'
  ctx.fillRect(T - 3, topo * T, 3, (h - topo - 1) * T)
  ctx.fillRect((w - 1) * T, topo * T, 3, (h - topo - 1) * T)
  ctx.fillRect(T, (h - 1) * T, (w - 2) * T, 3)
  for (const p of portas.filter((q) => q.lado === 'baixo')) {
    ctx.fillStyle = '#0b1530'
    ctx.fillRect(p.x * T, (h - 1) * T, p.w * T, T)
    const g = ctx.createLinearGradient(0, (h - 1) * T, 0, h * T)
    g.addColorStop(0, 'rgba(255,255,255,.12)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(p.x * T, (h - 1) * T, p.w * T, T)
    ctx.fillStyle = p.cor
    ctx.fillRect(p.x * T - 4, (h - 1) * T, 4, T)
    ctx.fillRect((p.x + p.w) * T, (h - 1) * T, 4, T)
    // tapete e placa no chão
    ctx.fillStyle = sombra(p.cor, 0.6)
    rr(ctx, p.x * T + 4, (h - 2) * T + 8, p.w * T - 8, 20, 4)
    ctx.fill()
    texto(ctx, `${p.icone} ${p.rotulo}`, (p.x + p.w / 2) * T, (h - 2) * T + 18, 9, '#fff', 700)
  }
}

function portaCima(ctx: CanvasRenderingContext2D, p: Porta, topo: number) {
  const x = p.x * T
  const y = (topo - 2) * T + 4
  const w = p.w * T
  const h = 2 * T - 4
  ctx.fillStyle = sombra(p.cor, 0.45)
  rr(ctx, x - 6, y - 10, w + 12, h + 10, 10)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#050a18')
  g.addColorStop(1, sombra(p.cor, 0.35))
  ctx.fillStyle = g
  rr(ctx, x, y - 4, w, h + 4, 8)
  ctx.fill()
  ctx.strokeStyle = p.cor
  ctx.lineWidth = 3
  ctx.stroke()
  // brilho de passagem
  const g2 = ctx.createRadialGradient(x + w / 2, y + h, 2, x + w / 2, y + h, w)
  g2.addColorStop(0, p.cor + 'aa')
  g2.addColorStop(1, 'transparent')
  ctx.fillStyle = g2
  ctx.fillRect(x, y, w, h)
  // placa acima da porta
  ctx.font = '800 10px Inter, system-ui, sans-serif'
  const label = `${p.icone} ${p.rotulo}`
  const lw = Math.max(w + 8, ctx.measureText(label).width + 16)
  ctx.fillStyle = '#0b1530'
  rr(ctx, x + w / 2 - lw / 2, y - 26, lw, 17, 6)
  ctx.fill()
  ctx.strokeStyle = p.cor
  ctx.lineWidth = 1.5
  ctx.stroke()
  texto(ctx, label, x + w / 2, y - 17, 10, '#fff', 800)
  // capacho
  ctx.fillStyle = sombra(p.cor, 0.7)
  rr(ctx, x + 2, topo * T + 2, w - 4, 10, 3)
  ctx.fill()
}

function planta(ctx: CanvasRenderingContext2D, i: number, j: number) {
  const x = (i + 0.5) * T
  const y = (j + 0.5) * T
  ctx.fillStyle = 'rgba(0,0,0,.2)'
  ctx.beginPath()
  ctx.ellipse(x, y + 12, 11, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#b45309'
  rr(ctx, x - 8, y + 1, 16, 12, 3)
  ctx.fill()
  ctx.fillStyle = '#92400e'
  ctx.fillRect(x - 8, y + 1, 16, 3)
  const folhas = ['#15803d', '#16a34a', '#22c55e']
  ;[
    [-7, -6, 8],
    [7, -6, 8],
    [0, -12, 9],
    [-3, -2, 7],
    [4, -1, 7]
  ].forEach(([dx, dy, r], k) => {
    ctx.fillStyle = folhas[k % 3]
    ctx.beginPath()
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2)
    ctx.fill()
  })
}

function estante(ctx: CanvasRenderingContext2D, i: number, j: number, w: number, h: number, seed: number) {
  const rnd = semente(seed)
  const x = i * T
  const y = j * T
  ctx.fillStyle = '#5b3a1e'
  rr(ctx, x + 1, y - 10, w * T - 2, h * T + 8, 3)
  ctx.fill()
  ctx.fillStyle = '#3b2412'
  const prateleiras = Math.max(2, Math.round((h * T + 8) / 14))
  const ph = (h * T + 2) / prateleiras
  const cores = ['#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#db2777', '#f8fafc', '#65a30d']
  for (let k = 0; k < prateleiras; k++) {
    const py = y - 8 + k * ph
    ctx.fillStyle = '#3b2412'
    ctx.fillRect(x + 4, py, w * T - 8, ph - 2)
    let bx = x + 5
    while (bx < x + w * T - 8) {
      const bw = 3 + Math.floor(rnd() * 4)
      const bh = ph - 4 - Math.floor(rnd() * 4)
      ctx.fillStyle = cores[Math.floor(rnd() * cores.length)]
      ctx.fillRect(bx, py + ph - 2 - bh, bw, bh)
      ctx.fillStyle = 'rgba(255,255,255,.25)'
      ctx.fillRect(bx, py + ph - 2 - bh + 2, bw, 1)
      bx += bw + 1
    }
    ctx.fillStyle = '#7a4f2b'
    ctx.fillRect(x + 2, py + ph - 2, w * T - 4, 2)
  }
}

function caixaEletronico(ctx: CanvasRenderingContext2D, i: number, j: number) {
  const x = i * T + 3
  const y = j * T - 14
  ctx.fillStyle = 'rgba(0,0,0,.2)'
  ctx.fillRect(x + 2, j * T + T - 4, T - 6, 4)
  ctx.fillStyle = '#cbd5e1'
  rr(ctx, x, y, T - 6, T + 12, 4)
  ctx.fill()
  ctx.fillStyle = '#1e5bb8'
  ctx.fillRect(x, y, T - 6, 6)
  ctx.fillStyle = '#0b2a5c'
  rr(ctx, x + 4, y + 9, T - 14, 12, 2)
  ctx.fill()
  ctx.fillStyle = '#5eead4'
  texto(ctx, '📖', x + (T - 6) / 2, y + 15, 8, '#fff')
  ctx.fillStyle = '#64748b'
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) ctx.fillRect(x + 6 + a * 5, y + 25 + b * 3, 3, 2)
  ctx.fillStyle = '#111'
  ctx.fillRect(x + 4, y + 36, T - 14, 2)
}

function cadeiraFila(ctx: CanvasRenderingContext2D, i: number, j: number, n: number) {
  for (let k = 0; k < n; k++) {
    const x = (i + k) * T + 3
    const y = j * T + 4
    ctx.fillStyle = '#334155'
    ctx.fillRect(x + 2, y + 20, 3, 6)
    ctx.fillRect(x + T - 11, y + 20, 3, 6)
    ctx.fillStyle = '#1e5bb8'
    rr(ctx, x, y + 8, T - 6, 13, 4)
    ctx.fill()
    ctx.fillStyle = '#2563eb'
    rr(ctx, x, y, T - 6, 10, 4)
    ctx.fill()
  }
}

function sofa(ctx: CanvasRenderingContext2D, i: number, j: number, w: number, cor = '#0f766e') {
  const x = i * T
  const y = j * T
  ctx.fillStyle = 'rgba(0,0,0,.2)'
  rr(ctx, x + 2, y + 24, w * T - 4, 8, 4)
  ctx.fill()
  ctx.fillStyle = sombra(cor, 0.8)
  rr(ctx, x, y - 4, w * T, 30, 8)
  ctx.fill()
  ctx.fillStyle = cor
  for (let k = 0; k < w; k++) {
    rr(ctx, x + k * T + 4, y + 8, T - 8, 16, 5)
    ctx.fill()
  }
  ctx.fillStyle = sombra(cor, 0.65)
  rr(ctx, x - 2, y + 2, 8, 24, 4)
  ctx.fill()
  rr(ctx, x + w * T - 6, y + 2, 8, 24, 4)
  ctx.fill()
}

function mesa(ctx: CanvasRenderingContext2D, i: number, j: number, w: number, h: number, cor = '#a16207', comLivro = true, comLuminaria = false) {
  const x = i * T + 2
  const y = j * T + 2
  ctx.fillStyle = 'rgba(0,0,0,.22)'
  rr(ctx, x + 3, y + 6, w * T - 4, h * T - 2, 5)
  ctx.fill()
  ctx.fillStyle = sombra(cor, 0.75)
  rr(ctx, x, y + 4, w * T - 4, h * T - 4, 5)
  ctx.fill()
  ctx.fillStyle = cor
  rr(ctx, x, y, w * T - 4, h * T - 8, 5)
  ctx.fill()
  if (comLivro) {
    const bx = x + 8
    const by = y + 6
    ctx.fillStyle = '#f8f5ea'
    ctx.beginPath()
    ctx.moveTo(bx, by + 2)
    ctx.lineTo(bx + 10, by)
    ctx.lineTo(bx + 10, by + 12)
    ctx.lineTo(bx, by + 14)
    ctx.closePath()
    ctx.moveTo(bx + 10, by)
    ctx.lineTo(bx + 20, by + 2)
    ctx.lineTo(bx + 20, by + 14)
    ctx.lineTo(bx + 10, by + 12)
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,60,90,.5)'
    ctx.lineWidth = 0.6
    for (let k = 0; k < 4; k++) {
      ctx.beginPath()
      ctx.moveTo(bx + 2, by + 4 + k * 2.5)
      ctx.lineTo(bx + 8, by + 3 + k * 2.5)
      ctx.moveTo(bx + 12, by + 3 + k * 2.5)
      ctx.lineTo(bx + 18, by + 4 + k * 2.5)
      ctx.stroke()
    }
    // lápis
    ctx.save()
    ctx.translate(bx + 28, by + 8)
    ctx.rotate(-0.5)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(0, 0, 14, 3)
    ctx.fillStyle = '#f472b6'
    ctx.fillRect(-3, 0, 3, 3)
    ctx.fillStyle = '#fde68a'
    ctx.beginPath()
    ctx.moveTo(14, 0)
    ctx.lineTo(18, 1.5)
    ctx.lineTo(14, 3)
    ctx.fill()
    ctx.restore()
  }
  if (comLuminaria) {
    const lx = x + w * T - 16
    const ly = y + 8
    const g = ctx.createRadialGradient(lx, ly + 4, 2, lx, ly + 4, 28)
    g.addColorStop(0, 'rgba(253,230,138,.55)')
    g.addColorStop(1, 'rgba(253,230,138,0)')
    ctx.fillStyle = g
    ctx.fillRect(lx - 30, ly - 24, 60, 56)
    ctx.fillStyle = '#065f46'
    ctx.beginPath()
    ctx.moveTo(lx - 7, ly + 2)
    ctx.lineTo(lx + 7, ly + 2)
    ctx.lineTo(lx + 4, ly - 6)
    ctx.lineTo(lx - 4, ly - 6)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ca8a04'
    ctx.fillRect(lx - 1, ly + 2, 2, 6)
  }
}

function pilar(ctx: CanvasRenderingContext2D, i: number, j: number) {
  const x = (i + 0.5) * T
  const y = (j + 0.5) * T
  ctx.fillStyle = 'rgba(0,0,0,.2)'
  ctx.beginPath()
  ctx.ellipse(x, y + 12, 14, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  const g = ctx.createLinearGradient(x - 12, 0, x + 12, 0)
  g.addColorStop(0, '#cbd5e1')
  g.addColorStop(0.5, '#f8fafc')
  g.addColorStop(1, '#94a3b8')
  ctx.fillStyle = g
  ctx.fillRect(x - 11, y - 34, 22, 46)
  ctx.fillStyle = '#1e5bb8'
  ctx.fillRect(x - 13, y - 36, 26, 5)
  ctx.fillRect(x - 13, y + 8, 26, 5)
}

function totem(ctx: CanvasRenderingContext2D, i: number, j: number) {
  const x = (i + 0.5) * T
  const y = (j + 0.5) * T
  ctx.fillStyle = 'rgba(0,0,0,.2)'
  ctx.beginPath()
  ctx.ellipse(x, y + 12, 10, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#0d3b8c'
  rr(ctx, x - 9, y - 26, 18, 38, 4)
  ctx.fill()
  ctx.fillStyle = '#38bdf8'
  rr(ctx, x - 6, y - 22, 12, 16, 2)
  ctx.fill()
  texto(ctx, '?', x, y - 14, 12, '#0b1530', 900)
  ctx.fillStyle = '#10b981'
  ctx.fillRect(x - 9, y + 6, 18, 3)
}

function quadroNegro(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, linhas: string[], cor = '#14532d') {
  ctx.fillStyle = '#7c4a1f'
  rr(ctx, x - 5, y - 5, w + 10, h + 10, 4)
  ctx.fill()
  ctx.fillStyle = cor
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = 'rgba(255,255,255,.05)'
  ctx.fillRect(x + 6, y + 6, w * 0.4, 3)
  linhas.forEach((l, k) => texto(ctx, l, x + w / 2, y + 14 + k * 16, k === 0 ? 13 : 9, k === 0 ? '#fefce8' : 'rgba(254,252,232,.85)', k === 0 ? 700 : 500, 'Caveat'))
  ctx.fillStyle = '#f5f5f4'
  ctx.fillRect(x + w - 26, y + h + 1, 10, 3)
  ctx.fillStyle = '#fca5a5'
  ctx.fillRect(x + w - 14, y + h + 1, 8, 3)
}

function arvore(ctx: CanvasRenderingContext2D, i: number, j: number, s = 1) {
  const x = (i + 0.5) * T
  const y = (j + 0.5) * T
  ctx.fillStyle = 'rgba(0,0,0,.25)'
  ctx.beginPath()
  ctx.ellipse(x, y + 12, 16 * s, 6 * s, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#78350f'
  ctx.fillRect(x - 3, y - 4, 6, 16)
  ;[
    ['#166534', 0, -20, 16],
    ['#15803d', -9, -12, 12],
    ['#15803d', 9, -12, 12],
    ['#22c55e', -2, -24, 8]
  ].forEach(([c, dx, dy, r]) => {
    ctx.fillStyle = c as string
    ctx.beginPath()
    ctx.arc(x + (dx as number) * s, y + (dy as number) * s, (r as number) * s, 0, Math.PI * 2)
    ctx.fill()
  })
}

function lapisGigante(ctx: CanvasRenderingContext2D, i: number, j: number, cor = '#facc15') {
  const x = (i + 0.5) * T
  const y = (j + 0.5) * T
  ctx.fillStyle = 'rgba(0,0,0,.25)'
  ctx.beginPath()
  ctx.ellipse(x, y + 12, 12, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#f472b6'
  rr(ctx, x - 8, y + 2, 16, 10, 2)
  ctx.fill()
  ctx.fillStyle = '#cbd5e1'
  ctx.fillRect(x - 8, y - 2, 16, 5)
  const g = ctx.createLinearGradient(x - 8, 0, x + 8, 0)
  g.addColorStop(0, sombra(cor, 0.8))
  g.addColorStop(0.5, cor)
  g.addColorStop(1, sombra(cor, 0.7))
  ctx.fillStyle = g
  ctx.fillRect(x - 8, y - 46, 16, 44)
  ctx.fillStyle = '#fde68a'
  ctx.beginPath()
  ctx.moveTo(x - 8, y - 46)
  ctx.lineTo(x, y - 62)
  ctx.lineTo(x + 8, y - 46)
  ctx.fill()
  ctx.fillStyle = '#1f2937'
  ctx.beginPath()
  ctx.moveTo(x - 3, y - 56)
  ctx.lineTo(x, y - 62)
  ctx.lineTo(x + 3, y - 56)
  ctx.fill()
}

function livroGigante(ctx: CanvasRenderingContext2D, i: number, j: number, cor: string, titulo: string) {
  const x = i * T
  const y = j * T
  ctx.fillStyle = 'rgba(0,0,0,.25)'
  rr(ctx, x + 4, y + 22, 2 * T - 4, 12, 4)
  ctx.fill()
  ctx.fillStyle = '#f8f5ea'
  rr(ctx, x + 2, y - 10, 2 * T - 4, 34, 3)
  ctx.fill()
  ctx.fillStyle = cor
  rr(ctx, x, y - 14, 2 * T, 34, 4)
  ctx.fill()
  ctx.fillStyle = sombra(cor, 0.7)
  ctx.fillRect(x, y - 14, 8, 34)
  texto(ctx, titulo, x + T + 4, y + 2, 8, '#fff', 800)
}

function fonteTinteiro(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.fillStyle = 'rgba(0,0,0,.25)'
  ctx.beginPath()
  ctx.ellipse(cx, cy + 22, 44, 14, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#94a3b8'
  ctx.beginPath()
  ctx.ellipse(cx, cy + 10, 44, 22, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1e3a8a'
  ctx.beginPath()
  ctx.ellipse(cx, cy + 8, 38, 17, 0, 0, Math.PI * 2)
  ctx.fill()
  // tinteiro no centro
  ctx.fillStyle = '#0f172a'
  rr(ctx, cx - 12, cy - 22, 24, 26, 6)
  ctx.fill()
  ctx.fillStyle = '#334155'
  ctx.fillRect(cx - 6, cy - 28, 12, 7)
  // pena
  ctx.save()
  ctx.translate(cx + 3, cy - 26)
  ctx.rotate(0.35)
  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  ctx.ellipse(0, -18, 5, 18, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#94a3b8'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0, -34)
  ctx.stroke()
  ctx.restore()
}

function banco(ctx: CanvasRenderingContext2D, i: number, j: number) {
  const x = i * T + 2
  const y = j * T + 8
  ctx.fillStyle = 'rgba(0,0,0,.22)'
  ctx.fillRect(x + 2, y + 16, 2 * T - 6, 5)
  ctx.fillStyle = '#78350f'
  ctx.fillRect(x + 4, y + 10, 3, 9)
  ctx.fillRect(x + 2 * T - 12, y + 10, 3, 9)
  ctx.fillStyle = '#b45309'
  for (let k = 0; k < 3; k++) ctx.fillRect(x, y + k * 4, 2 * T - 4, 3)
}

function carteira(ctx: CanvasRenderingContext2D, i: number, j: number) {
  const x = i * T + 2
  const y = j * T + 2
  ctx.fillStyle = 'rgba(0,0,0,.22)'
  rr(ctx, x + 2, y + 18, 2 * T - 4, 10, 3)
  ctx.fill()
  ctx.fillStyle = '#d6b88c'
  rr(ctx, x, y, 2 * T - 4, 18, 3)
  ctx.fill()
  ctx.fillStyle = '#94a3b8'
  ctx.fillRect(x + 4, y + 18, 3, 8)
  ctx.fillRect(x + 2 * T - 11, y + 18, 3, 8)
  // caderno aberto
  ctx.fillStyle = '#fff'
  ctx.fillRect(x + 10, y + 4, 22, 10)
  ctx.strokeStyle = '#93c5fd'
  ctx.lineWidth = 0.6
  for (let k = 0; k < 3; k++) {
    ctx.beginPath()
    ctx.moveTo(x + 11, y + 7 + k * 3)
    ctx.lineTo(x + 31, y + 7 + k * 3)
    ctx.stroke()
  }
  ctx.fillStyle = '#ef4444'
  ctx.fillRect(x + 20.5, y + 4, 1, 10)
}

function globo(ctx: CanvasRenderingContext2D, i: number, j: number) {
  const x = (i + 0.5) * T
  const y = (j + 0.5) * T
  ctx.fillStyle = '#78350f'
  ctx.fillRect(x - 8, y + 8, 16, 4)
  ctx.fillRect(x - 1, y - 2, 2, 10)
  ctx.fillStyle = '#2563eb'
  ctx.beginPath()
  ctx.arc(x, y - 10, 11, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#22c55e'
  ctx.beginPath()
  ctx.ellipse(x - 3, y - 13, 5, 3, 0.4, 0, Math.PI * 2)
  ctx.ellipse(x + 4, y - 6, 4, 3, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ca8a04'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(x, y - 10, 13, -2.2, 1.2)
  ctx.stroke()
}

function podio(ctx: CanvasRenderingContext2D, cx: number, cy: number, cor: string) {
  ctx.fillStyle = 'rgba(0,0,0,.25)'
  ctx.beginPath()
  ctx.ellipse(cx, cy + 8, 30, 10, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = sombra(cor, 0.55)
  ctx.beginPath()
  ctx.ellipse(cx, cy + 4, 28, 10, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = sombra(cor, 0.8)
  ctx.beginPath()
  ctx.ellipse(cx, cy, 28, 10, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = cor
  ctx.lineWidth = 2
  ctx.stroke()
}

function logoBanestes(ctx: CanvasRenderingContext2D, cx: number, cy: number, tam: number, cor = '#fff') {
  // símbolo simples (não é o logotipo oficial): três barras crescentes + o nome
  const s = tam / 24
  ctx.font = `800 ${tam}px "Space Grotesk", Inter, sans-serif`
  const w = ctx.measureText('banestes').width
  const x0 = cx - (w + 22 * s) / 2
  ;[8, 13, 18].forEach((h, k) => {
    ctx.fillStyle = k === 2 ? '#34d399' : cor
    rr(ctx, x0 + k * 6 * s, cy + (9 - h) * s, 4.5 * s, h * s, 1.5 * s)
    ctx.fill()
  })
  texto(ctx, 'banestes', x0 + 22 * s + w / 2, cy, tam, cor, 800, 'Space Grotesk')
}

/* ------------------------------------------------------------------ */
/* HALL — Agência Banestes                                             */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* Pódio do hall: os 3 primeiros do ranking, com o rosto, igual ao app   */
/* ------------------------------------------------------------------ */
export interface Destaque {
  nick: string
  pontos: number
  rosto: HTMLImageElement | null
  inicial: string
  cor: string
}
let destaques: Destaque[] = []
/** Atualiza quem aparece no pódio do hall (o desenho é feito a cada quadro) */
export function definirPodio(l: Destaque[]) {
  destaques = l
}

const PODIO_CHAO = 5.5 * T // encostado na parede do fundo: a Bia e o nome dela ficam na frente, sem cobrir
const PODIO_COLUNAS = [
  { pos: 1, x: 12.15 * T, h: 24, c1: '#cbd5e1', c2: '#64748b', medalha: '🥈' },
  { pos: 0, x: 14 * T, h: 34, c1: '#fbbf24', c2: '#b45309', medalha: '👑' },
  { pos: 2, x: 15.85 * T, h: 17, c1: '#fb923c', c2: '#9a3412', medalha: '🥉' }
]
const PODIO_LARG = 54

function etiquetaPodio(ctx: CanvasRenderingContext2D, d: Destaque, x: number, y: number) {
  ctx.font = '800 9px Inter, system-ui, sans-serif'
  const nome = d.nick.length > 12 ? d.nick.slice(0, 11) + '…' : d.nick
  const w = Math.max(ctx.measureText(nome).width, 34) + 12
  ctx.fillStyle = 'rgba(11, 21, 48, .82)'
  rr(ctx, x - w / 2, y, w, 22, 6)
  ctx.fill()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.fillText(nome, x, y + 7.5)
  ctx.font = '700 7.5px Inter, system-ui, sans-serif'
  ctx.fillStyle = '#fde68a'
  ctx.fillText(`${d.pontos} pts`, x, y + 16.5)
}

function desenharPodio(ctx: CanvasRenderingContext2D, t: number) {
  // palco com tapete vermelho
  ctx.fillStyle = 'rgba(0,0,0,.25)'
  ctx.beginPath()
  ctx.ellipse(14 * T, PODIO_CHAO + 2, 3.3 * T, 9, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#b91c1c'
  rr(ctx, 13.55 * T, PODIO_CHAO - 2, 0.9 * T, 0.75 * T, 3)
  ctx.fill()
  for (const c of PODIO_COLUNAS) {
    const x0 = c.x - PODIO_LARG / 2
    const topo = PODIO_CHAO - c.h
    // base com brilho correndo (como no app)
    const g = ctx.createLinearGradient(0, topo, 0, PODIO_CHAO)
    g.addColorStop(0, c.c1)
    g.addColorStop(1, c.c2)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(x0, topo, PODIO_LARG, c.h, [8, 8, 0, 0])
    ctx.fill()
    ctx.save()
    ctx.clip()
    const fase = ((t / 2.6 + c.pos * 0.15) % 1) / 0.6
    if (fase < 1) {
      const bx = x0 - PODIO_LARG * 0.6 + fase * PODIO_LARG * 1.9
      const gb = ctx.createLinearGradient(bx, 0, bx + 24, 0)
      gb.addColorStop(0, 'rgba(255,255,255,0)')
      gb.addColorStop(0.5, 'rgba(255,255,255,.55)')
      gb.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = gb
      ctx.beginPath()
      ctx.moveTo(bx + 8, topo)
      ctx.lineTo(bx + 32, topo)
      ctx.lineTo(bx + 24, PODIO_CHAO)
      ctx.lineTo(bx, PODIO_CHAO)
      ctx.fill()
    }
    ctx.restore()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '900 15px Inter, system-ui, sans-serif'
    ctx.fillStyle = 'rgba(0,0,0,.25)'
    ctx.fillText(`${c.pos + 1}º`, c.x + 1, topo + c.h / 2 + 2)
    ctx.fillStyle = '#fff'
    ctx.fillText(`${c.pos + 1}º`, c.x, topo + c.h / 2 + 1)

    const d = destaques[c.pos]
    const placa = topo - 25
    if (!d) {
      ctx.font = '700 8px Inter, system-ui, sans-serif'
      ctx.fillStyle = 'rgba(255,255,255,.7)'
      ctx.fillText('vago', c.x, placa + 11)
      continue
    }
    etiquetaPodio(ctx, d, c.x, placa)
    // rosto flutuando e balançando a cabeça
    const flutua = Math.sin(t * 2.6 + c.pos * 0.9) * 3
    const balanca = Math.sin((t / 3.2) * Math.PI * 2 + c.pos * 2.1) * 0.087
    const alt = c.pos === 0 ? 38 : 32
    const pe = placa - 2 + flutua
    ctx.save()
    ctx.translate(c.x, pe)
    ctx.rotate(balanca)
    if (c.pos === 0) {
      ctx.shadowColor = `rgba(251, 191, 36, ${0.6 + 0.3 * Math.sin(t * 3.5)})`
      ctx.shadowBlur = 12
    } else {
      ctx.shadowColor = 'rgba(0,0,0,.45)'
      ctx.shadowBlur = 6
      ctx.shadowOffsetY = 3
    }
    const im = d.rosto
    if (im && im.complete && im.naturalWidth) {
      const w = (alt * im.naturalWidth) / im.naturalHeight
      ctx.drawImage(im, -w / 2, -alt, w, alt)
    } else {
      const r = alt * 0.42
      ctx.fillStyle = d.cor
      ctx.beginPath()
      ctx.arc(0, -r - 2, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowColor = 'transparent'
      if (c.pos === 0) {
        ctx.strokeStyle = '#fbbf24'
        ctx.lineWidth = 3
        ctx.stroke()
      }
      ctx.fillStyle = '#fff'
      ctx.font = `900 ${Math.round(r)}px Inter, system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(d.inicial.toUpperCase(), 0, -r - 1)
    }
    ctx.restore()
    // medalha girando sobre a cabeça
    ctx.save()
    ctx.translate(c.x, pe - alt - 6)
    ctx.scale(Math.cos((t / 3) * Math.PI * 2 + c.pos) || 0.01, 1)
    ctx.font = '13px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(c.medalha, 0, 0)
    ctx.restore()
  }
  // estrelinhas em volta do 1º lugar
  for (let k = 0; k < 5; k++) {
    const a = t * 0.8 + (k * Math.PI * 2) / 5
    const brilho = 0.5 + 0.5 * Math.sin(t * 4 + k * 1.7)
    const sx = 14 * T + Math.cos(a) * 34
    const sy = PODIO_CHAO - 34 - 46 + Math.sin(a) * 14
    ctx.fillStyle = `rgba(253, 230, 138, ${0.25 + brilho * 0.7})`
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const rr2 = i % 2 ? 1.2 : 3 + brilho * 1.5
      const ang = (i * Math.PI) / 4
      ctx.lineTo(sx + Math.cos(ang) * rr2, sy + Math.sin(ang) * rr2)
    }
    ctx.fill()
  }
}

export function criarHall(): Sala {
  const w = 28
  const h = 18
  const topo = 3
  const portas: Porta[] = [
    { x: 3, w: 2, lado: 'cima', para: 'biblioteca', rotulo: 'Biblioteca · Jogo do Estudo', icone: '📚', cor: '#a78bfa', chegada: { x: 0, y: 0 } },
    { x: 23, w: 2, lado: 'cima', para: 'arena', rotulo: 'Arena · Jogo das Questões', icone: '⚔️', cor: '#f97316', chegada: { x: 20, y: 24 } },
    { x: 13, w: 2, lado: 'baixo', para: 'saida', rotulo: 'Sair do jogo', icone: '🚪', cor: '#94a3b8', chegada: { x: 0, y: 0 } },
    { x: 8, w: 2, lado: 'baixo', para: 'sbb', rotulo: 'Super Banestes Bros', icone: '🕹️', cor: '#ef4444', chegada: { x: 0, y: 0 } }
  ]
  const g = new Grade(w, h)
  g.paredes(topo, portas)
  // objetos sólidos
  g.bloco(6, 3, 4, 1) // estante
  g.bloco(18, 3, 3, 1) // caixas do saber
  g.bloco(10, 8, 8, 1) // balcão
  g.bloco(11, 3, 6, 3) // pódio do ranking
  g.bloco(5, 9) // pilares
  g.bloco(22, 9)
  g.bloco(2, 12, 6, 1) // cadeiras
  g.bloco(2, 14, 6, 1)
  g.bloco(20, 15, 5, 1) // sofá
  g.bloco(21, 13, 3, 1) // mesinha
  g.bloco(19, 11) // totem
  for (const [i, j] of [
    [1, 3],
    [26, 3],
    [1, 16],
    [26, 16],
    [11, 16],
    [16, 16]
  ])
    g.bloco(i, j)

  const recep: NpcDef = {
    id: 'recepcionista',
    nome: 'Bia',
    titulo: 'Recepcionista',
    x: 14 * T,
    y: 7.7 * T,
    dir: 'baixo',
    rotulo: 'Conversar',
    alcance: 84,
    visual: { inicial: 'B', cor: '#1e5bb8', pele: '#e0ac69', cabelo: '#1f1300', chapeu: 'tiara', bot: true },
    acao: {
      tipo: 'falar',
      nome: 'Bia · Recepcionista',
      falas: [
        'Bem-vindo(a) à Agência Banestes do Conhecimento! Aqui cada resposta certa vale pontos de verdade no ranking.',
        'Pela porta da esquerda fica a Biblioteca: escolha uma matéria, estude com o mentor e enfrente o guardião dela.',
        'Pela porta da direita fica a Arena: batalhe com bots ou com quem estiver online. Chegue perto de alguém e aperte o botão de ação para desafiar.',
        'E a porta piscando lá embaixo, à esquerda, é o Super Banestes Bros: escolha uma matéria e atravesse 10 fases pulando, fugindo dos monstros e enfrentando um chefe no fim de cada uma!',
        'Nas batalhas são 3 questões. Errou, a explicação aparece na hora. Tudo o que você responder aqui conta nos seus resultados!',
        'Aqui atrás de mim fica o pódio com os 3 primeiros do ranking. Dê a volta no balcão para ver o ranking completo; o caderno (botão de menu) tem os seus números. Bons estudos!'
      ]
    }
  }

  const pontos: Ponto[] = [
    { id: 'mural', ...centro(10, 4.5), raio: 40, rotulo: 'Ver ranking', acao: { tipo: 'mural' } },
    { id: 'mural2', ...centro(17, 4.5), raio: 40, rotulo: 'Ver ranking', acao: { tipo: 'mural' } },
    ...[18, 19, 20].map((i) => ({ id: 'caixa' + i, ...centro(i, 4), raio: 30, rotulo: 'Sacar uma dica', acao: { tipo: 'caixa' } as Acao })),
    { id: 'totem', ...centro(19, 12), raio: 34, rotulo: 'Como jogar', acao: { tipo: 'totem' } },
    { id: 'estante', ...centro(7.5, 4), raio: 40, rotulo: 'Ler', acao: { tipo: 'falar', nome: 'Estante', falas: ['Livros para empréstimo: “Crase sem medo”, “SQL para quem tem pressa”, “Juros compostos explicados ao seu gerente”…', 'Para estudar de verdade, a Biblioteca fica pela porta da esquerda.'] } }
  ]

  return {
    id: 'hall',
    nome: 'Agência Banestes',
    subtitulo: 'Hall principal',
    w,
    h,
    topo,
    musica: 'hall',
    solido: g.solido,
    portas,
    pontos,
    npcs: [recep],
    spawn: { x: 14, y: 13 },
    pintar(ctx) {
      pisoAgencia(ctx, 0, 0, w, h)
      // tapete central com as cores da agência
      ctx.fillStyle = '#0d3b8c'
      rr(ctx, 10 * T, 10 * T, 8 * T, 5 * T, 10)
      ctx.fill()
      ctx.strokeStyle = '#34d399'
      ctx.lineWidth = 3
      rr(ctx, 10 * T + 6, 10 * T + 6, 8 * T - 12, 5 * T - 12, 8)
      ctx.stroke()
      logoBanestes(ctx, 14 * T, 12.5 * T, 26)
      texto(ctx, 'Agência do Conhecimento', 14 * T, 13.6 * T, 10, '#a7f3d0', 600)
      // faixa no piso até as portas
      ctx.fillStyle = 'rgba(30, 91, 184, .12)'
      ctx.fillRect(3 * T, 3 * T, 2 * T, 5 * T)
      ctx.fillRect(23 * T, 3 * T, 2 * T, 5 * T)

      paredeFace(ctx, w, topo, '#1e5bb8', '#0d3b8c')
      // janelas
      for (const i of [1, 9, 17, 25]) {
        if (i === 9 || i === 17) continue
        ctx.fillStyle = '#7dd3fc'
        rr(ctx, i * T + 6, 14, T * 1.4, 34, 3)
        ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,.5)'
        ctx.fillRect(i * T + 10, 18, 4, 26)
      }
      // letreiro
      ctx.fillStyle = 'rgba(0,0,0,.2)'
      rr(ctx, 9.5 * T, 6, 9 * T, 30, 8)
      ctx.fill()
      logoBanestes(ctx, 14 * T, 21, 22)
      // faixa do pódio do ranking
      ctx.fillStyle = '#7c4a1f'
      rr(ctx, 10.9 * T, 40, 6.2 * T, 28, 4)
      ctx.fill()
      ctx.fillStyle = '#fef3c7'
      ctx.fillRect(10.9 * T + 3, 43, 6.2 * T - 6, 22)
      texto(ctx, '🏆 TOP 3 DO RANKING', 14 * T, 54, 10, '#7c2d12', 800)
      // cortina vermelha atrás do pódio
      ctx.fillStyle = '#7f1d1d'
      rr(ctx, 11 * T, 70, 6 * T, 26, 3)
      ctx.fill()
      ctx.fillStyle = '#991b1b'
      for (let i = 0; i < 12; i++) ctx.fillRect(11 * T + 4 + i * 16, 72, 7, 24)
      // painel de senha
      ctx.fillStyle = '#0b1220'
      rr(ctx, 18 * T, 40, 3 * T, 30, 4)
      ctx.fill()
      texto(ctx, 'SENHA 042', 19.5 * T, 50, 10, '#f87171', 800, 'JetBrains Mono')
      texto(ctx, 'GUICHÊ 3', 19.5 * T, 62, 8, '#fca5a5', 600, 'JetBrains Mono')
      // relógio
      ctx.fillStyle = '#f8fafc'
      ctx.beginPath()
      ctx.arc(8 * T, 30, 13, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#0b1530'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(8 * T, 30)
      ctx.lineTo(8 * T, 21)
      ctx.moveTo(8 * T, 30)
      ctx.lineTo(8 * T + 6, 32)
      ctx.stroke()
      for (const p of portas) if (p.lado === 'cima') portaCima(ctx, p, topo)
      paredesLaterais(ctx, w, h, topo, '#0d3b8c', portas)

      estante(ctx, 6, 3, 4, 1, 11)
      for (const i of [18, 19, 20]) caixaEletronico(ctx, i, 3)
      texto(ctx, 'Caixas do Saber', 19.5 * T, 3 * T - 2, 7, '#fff', 700)
      // balcão de atendimento
      ctx.fillStyle = 'rgba(0,0,0,.18)'
      rr(ctx, 10 * T + 4, 8 * T + 10, 8 * T, 26, 6)
      ctx.fill()
      ctx.fillStyle = '#e2e8f0'
      rr(ctx, 10 * T, 8 * T - 6, 8 * T, 14, 5)
      ctx.fill()
      ctx.fillStyle = '#1e5bb8'
      rr(ctx, 10 * T, 8 * T + 6, 8 * T, 24, 5)
      ctx.fill()
      ctx.fillStyle = '#34d399'
      ctx.fillRect(10 * T, 8 * T + 12, 8 * T, 3)
      texto(ctx, 'ATENDIMENTO', 14 * T, 8 * T + 22, 9, '#fff', 800)
      // monitores
      for (const i of [11, 16]) {
        ctx.fillStyle = '#0f172a'
        rr(ctx, i * T, 8 * T - 18, 22, 14, 2)
        ctx.fill()
        ctx.fillStyle = '#38bdf8'
        ctx.fillRect(i * T + 2, 8 * T - 16, 18, 10)
      }
      pilar(ctx, 5, 9)
      pilar(ctx, 22, 9)
      cadeiraFila(ctx, 2, 12, 6)
      cadeiraFila(ctx, 2, 14, 6)
      sofa(ctx, 20, 15, 5)
      mesa(ctx, 21, 13, 3, 1, '#78716c', true)
      totem(ctx, 19, 11)
      for (const [i, j] of [
        [1, 3],
        [26, 3],
        [1, 16],
        [26, 16],
        [11, 16],
        [16, 16]
      ])
        planta(ctx, i, j)
    },
    animar(ctx, t) {
      desenharPodio(ctx, t)
      // porta do Super Banestes Bros: arco de luzes piscando
      {
        const px = 8 * T
        const py = (h - 1) * T
        const g = ctx.createRadialGradient(px + T, py, 4, px + T, py, 70)
        g.addColorStop(0, `rgba(239,68,68,${0.35 + 0.2 * Math.sin(t * 4)})`)
        g.addColorStop(1, 'rgba(239,68,68,0)')
        ctx.fillStyle = g
        ctx.fillRect(px - 50, py - 70, 2 * T + 100, 90)
        const cores = ['#fde047', '#f472b6', '#34d399', '#60a5fa']
        for (let k = 0; k < 9; k++) {
          const x = px - 4 + (k * (2 * T + 8)) / 8
          ctx.fillStyle = cores[(k + Math.floor(t * 6)) % cores.length]
          ctx.beginPath()
          ctx.arc(x, py - 2, 2.6, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.font = '13px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('⭐', px + T + Math.sin(t * 2) * 18, py - 44 + Math.cos(t * 3) * 4)
      }
      // telas dos caixas piscando
      for (const i of [18, 19, 20]) {
        ctx.fillStyle = `rgba(94,234,212,${0.15 + 0.15 * Math.sin(t * 3 + i)})`
        ctx.fillRect(i * T + 7, 3 * T - 5, T - 14, 12)
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* BIBLIOTECA — portas para as matérias do perfil                       */
/* ------------------------------------------------------------------ */
export function criarBiblioteca(cargo: Cargo): Sala {
  const n = cargo.materias.length
  const w = Math.max(26, 4 + n * 4)
  const h = 16
  const topo = 3
  const off = Math.floor((w - (n * 4 - 2)) / 2)
  const meio = Math.floor(w / 2) - 1
  const portas: Porta[] = cargo.materias.map((m, k) => ({
    x: off + k * 4,
    w: 2,
    lado: 'cima' as const,
    para: 'sala:' + m.id,
    rotulo: m.curto,
    icone: '📘',
    cor: m.cor,
    chegada: { x: 10, y: 11 }
  }))
  portas.push({ x: meio, w: 2, lado: 'baixo', para: 'hall', rotulo: 'Hall', icone: '🏦', cor: '#60a5fa', chegada: { x: 4, y: 4 } })
  const g = new Grade(w, h)
  g.paredes(topo, portas)
  g.bloco(1, 6, 1, 7) // estantes laterais
  g.bloco(w - 2, 6, 1, 7)
  const mesas: [number, number][] = []
  for (let i = 4; i + 3 < w - 3; i += 6) {
    if (i <= meio + 1 && i + 3 >= meio) continue
    mesas.push([i, 8], [i, 11])
  }
  for (const [i, j] of mesas) g.bloco(i, j, 3, 1)
  g.bloco(meio - 3, 13) // globo

  const bibliotecaria: NpcDef = {
    id: 'bibliotecaria',
    nome: 'Dona Lurdes',
    titulo: 'Bibliotecária',
    x: (meio + 3.5) * T,
    y: 13.6 * T,
    dir: 'baixo',
    rotulo: 'Conversar',
    visual: { inicial: 'L', cor: '#7c3aed', pele: '#f1c7a0', cabelo: '#9ca3af', chapeu: 'oculos', bot: true, livro: true },
    acao: {
      tipo: 'falar',
      nome: 'Dona Lurdes · Bibliotecária',
      falas: [
        'Psiu… aqui é o Jogo do Estudo. Cada porta lá em cima é uma matéria do seu cargo.',
        'Em cada sala há um mentor, que mostra os resumos, e um guardião, que batalha com questões daquela matéria.',
        'Nas matérias com vários assuntos, você escolhe o caminho: pode treinar um assunto só ou todos juntos.',
        'Derrote os guardiões para ganhar troféus. E não esqueça: cada acerto conta no ranking!'
      ]
    }
  }
  return {
    id: 'biblioteca',
    nome: 'Biblioteca',
    subtitulo: 'Jogo do Estudo',
    w,
    h,
    topo,
    musica: 'biblioteca',
    solido: g.solido,
    portas,
    pontos: [],
    npcs: [bibliotecaria],
    spawn: { x: meio + 1, y: 13 },
    pintar(ctx) {
      pisoMadeira(ctx, 0, 0, w, h)
      // tapete do corredor
      ctx.fillStyle = '#7f1d1d'
      ctx.fillRect(3 * T, 4 * T, (w - 6) * T, 2 * T)
      ctx.fillStyle = '#991b1b'
      ctx.fillRect(3 * T + 4, 4 * T + 4, (w - 6) * T - 8, 2 * T - 8)
      ctx.fillStyle = '#7f1d1d'
      ctx.fillRect(meio * T, 6 * T, 2 * T, (h - 7) * T)
      ctx.fillStyle = '#991b1b'
      ctx.fillRect(meio * T + 4, 6 * T, 2 * T - 8, (h - 7) * T)
      paredeFace(ctx, w, topo, '#6b3f1d', '#4a2a12', '#2b170a')
      // estantes entre as portas, na parede
      for (let k = -1; k < n; k++) {
        const x0 = k < 0 ? 1 : off + k * 4 + 2
        const x1 = k + 1 < n ? off + (k + 1) * 4 : w - 1
        if (x1 - x0 >= 1) estante(ctx, x0 + 0.15, 0.6, x1 - x0 - 0.3, 2, 100 + k)
      }
      for (const p of portas) if (p.lado === 'cima') portaCima(ctx, p, topo)
      paredesLaterais(ctx, w, h, topo, '#4a2a12', portas)
      estante(ctx, 1, 6, 1, 7, 7)
      estante(ctx, w - 2, 6, 1, 7, 8)
      for (const [i, j] of mesas) mesa(ctx, i, j, 3, 1, '#92400e', true, true)
      globo(ctx, meio - 3, 13)
      texto(ctx, '📚 BIBLIOTECA · Jogo do Estudo', (meio + 1) * T, 7 * T + 4, 11, '#fef3c7', 800)
      texto(ctx, 'Escolha uma matéria lá em cima', (meio + 1) * T, 7 * T + 18, 9, 'rgba(254,243,199,.8)', 600)
    }
  }
}

/* ------------------------------------------------------------------ */
/* SALA de uma matéria: mentor, guardião e quadro de progresso          */
/* ------------------------------------------------------------------ */
const VISUAL_GUARDIAO: Record<string, Partial<Visual>> = {
  POR: { pele: '#f1c7a0', cabelo: '#111827', chapeu: 'boina' },
  RLE: { pele: '#c68642', cabelo: '#1f2937', chapeu: 'oculos' },
  RLQ: { pele: '#c68642', cabelo: '#1f2937', chapeu: 'oculos' },
  ATU: { pele: '#f1c7a0', cabelo: '#b45309', chapeu: 'bone' },
  ETI: { pele: '#8d5524', cabelo: '#111', chapeu: 'tiara' },
  ESP: { pele: '#e0ac69', cabelo: '#4b5563', chapeu: 'capacete' },
  BAN: { pele: '#f1c7a0', cabelo: '#78350f', chapeu: 'coroa' },
  VEN: { pele: '#e0ac69', cabelo: '#111827', chapeu: 'bone' },
  MFI: { pele: '#c68642', cabelo: '#374151', chapeu: 'oculos' },
  PES: { pele: '#f1c7a0', cabelo: '#9a3412', chapeu: 'boina' },
  INF: { pele: '#8d5524', cabelo: '#111', chapeu: 'capacete' }
}

const NOME_GUARDIAO: Record<string, string> = {
  POR: 'Monstro da Crase',
  RLE: 'Esfinge dos Silogismos',
  RLQ: 'Esfinge dos Silogismos',
  ATU: 'Repórter do Pix',
  ETI: 'Dama do Compliance',
  ESP: 'Robô do Código',
  BAN: 'Barão do Sistema Financeiro',
  VEN: 'Rei da Negociação',
  MFI: 'Senhor Juros Compostos',
  PES: 'Mago das Probabilidades',
  INF: 'Hacker do Phishing'
}
export const nomeGuardiao = (id: string) => NOME_GUARDIAO[id] ?? 'Guardião'

export function criarSalaMateria(mc: MateriaCargo): Sala {
  const w = 20
  const h = 14
  const topo = 3
  const portas: Porta[] = [{ x: 9, w: 2, lado: 'baixo', para: 'biblioteca', rotulo: 'Biblioteca', icone: '📚', cor: '#a78bfa', chegada: { x: 0, y: 0 } }]
  const g = new Grade(w, h)
  g.paredes(topo, portas)
  g.bloco(1, 4, 1, 7)
  g.bloco(w - 2, 4, 1, 7)
  const carteiras: [number, number][] = [
    [3, 8],
    [6, 8],
    [12, 8],
    [15, 8],
    [3, 10],
    [6, 10],
    [12, 10],
    [15, 10]
  ]
  for (const [i, j] of carteiras) g.bloco(i, j, 2, 1)
  g.bloco(14.5, 4.5, 2, 1) // pódio do guardião
  const mentor: NpcDef = {
    id: 'mentor',
    nome: 'Prof. Sábio',
    titulo: 'Mentor',
    x: 4.5 * T,
    y: 5.6 * T,
    dir: 'baixo',
    rotulo: 'Estudar',
    visual: { inicial: 'S', cor: '#334155', pele: '#f1c7a0', cabelo: '#e5e7eb', chapeu: 'formatura', bot: true, livro: true },
    acao: { tipo: 'mentor', materia: mc.id }
  }
  const gv = VISUAL_GUARDIAO[mc.id] ?? {}
  const guardiao: NpcDef = {
    id: 'guardiao',
    nome: nomeGuardiao(mc.id),
    titulo: 'Guardião',
    x: 15.5 * T,
    y: 5.4 * T,
    dir: 'baixo',
    rotulo: 'Batalhar',
    escala: 1.25,
    visual: { inicial: 'G', cor: mc.cor, calca: '#111827', bot: true, ...gv },
    acao: { tipo: 'guardiao', materia: mc.id }
  }
  return {
    id: 'sala:' + mc.id,
    nome: mc.nome,
    subtitulo: 'Sala de estudo',
    w,
    h,
    topo,
    musica: 'sala',
    solido: g.solido,
    portas,
    pontos: [{ id: 'quadro', ...centro(9.5, 3.2), raio: 56, rotulo: 'Ver progresso', acao: { tipo: 'quadro', materia: mc.id } }],
    npcs: [mentor, guardiao],
    spawn: { x: 10, y: 11 },
    pintar(ctx) {
      pisoMadeira(ctx, 0, 0, w, h, '#7c5a3c')
      pisoCarpete(ctx, 3, 4, 14, 3, mc.cor)
      paredeFace(ctx, w, topo, sombra(mc.cor, 0.55), sombra(mc.cor, 0.35), '#111827')
      quadroNegro(ctx, 5.5 * T, 10, 8 * T, 70, [mc.curto, 'Estude com o mentor ←', '→ Desafie o guardião'])
      paredesLaterais(ctx, w, h, topo, sombra(mc.cor, 0.3), portas)
      estante(ctx, 1, 4, 1, 7, 31)
      estante(ctx, w - 2, 4, 1, 7, 32)
      for (const [i, j] of carteiras) carteira(ctx, i, j)
      podio(ctx, 15.5 * T, 5.2 * T, mc.cor)
      // cartazes
      ctx.fillStyle = '#fef3c7'
      rr(ctx, 1.4 * T, 22, 2.6 * T, 44, 3)
      ctx.fill()
      texto(ctx, 'ESTUDE', 2.7 * T, 36, 10, '#7c2d12', 800)
      texto(ctx, 'TODO DIA ✏️', 2.7 * T, 52, 8, '#7c2d12', 700)
      ctx.fillStyle = '#dbeafe'
      rr(ctx, 16 * T, 22, 2.6 * T, 44, 3)
      ctx.fill()
      texto(ctx, 'FOCO NA', 17.3 * T, 36, 9, '#1e3a8a', 800)
      texto(ctx, 'APROVAÇÃO', 17.3 * T, 52, 9, '#1e3a8a', 800)
    },
    animar(ctx, t) {
      // brilho do pódio do guardião
      const a = 0.25 + 0.15 * Math.sin(t * 2.5)
      const gr = ctx.createRadialGradient(15.5 * T, 5.2 * T, 4, 15.5 * T, 5.2 * T, 46)
      gr.addColorStop(0, hexA(mc.cor, a))
      gr.addColorStop(1, hexA(mc.cor, 0))
      ctx.fillStyle = gr
      ctx.fillRect(15.5 * T - 46, 5.2 * T - 46, 92, 92)
    }
  }
}

/* ------------------------------------------------------------------ */
/* ARENA — Pátio do Saber                                              */
/* ------------------------------------------------------------------ */
export function criarArena(): Sala {
  const w = 40
  const h = 28
  const topo = 2
  const portas: Porta[] = [{ x: 19, w: 2, lado: 'baixo', para: 'hall', rotulo: 'Hall', icone: '🏦', cor: '#60a5fa', chegada: { x: 24, y: 4 } }]
  const g = new Grade(w, h)
  g.paredes(topo, portas)
  const cx = 20
  const cy = 13
  g.bloco(cx - 1.5, cy - 0.5, 3, 2) // fonte
  const lapis: [number, number, string][] = [
    [cx - 6, cy - 5, '#facc15'],
    [cx + 5, cy - 5, '#f97316'],
    [cx - 6, cy + 5, '#22c55e'],
    [cx + 5, cy + 5, '#3b82f6']
  ]
  for (const [i, j] of lapis) g.bloco(i, j)
  const livros: [number, number, string, string][] = [
    [5, 5, '#dc2626', 'PORT'],
    [33, 5, '#7c3aed', 'TI'],
    [5, 21, '#0891b2', 'R.L.'],
    [33, 21, '#16a34a', 'ESG'],
    [11, 24, '#db2777', 'BANC'],
    [27, 24, '#ca8a04', 'MAT']
  ]
  for (const [i, j] of livros) g.bloco(i, j, 2, 1)
  const rnd = semente(2026)
  const arvores: [number, number][] = []
  while (arvores.length < 18) {
    const i = 2 + Math.floor(rnd() * (w - 4))
    const j = 3 + Math.floor(rnd() * (h - 5))
    const d = Math.hypot(i - cx, j - cy)
    if (d < 9 || Math.abs(i - cx) < 2 || Math.abs(j - cy) < 2) continue
    if (arvores.some(([a, b]) => Math.abs(a - i) < 3 && Math.abs(b - j) < 3)) continue
    if (livros.some(([a, b]) => Math.abs(a - i) < 3 && Math.abs(b - j) < 2)) continue
    if (j > h - 5 && Math.abs(i - cx) < 4) continue
    arvores.push([i, j])
    g.bloco(i, j)
  }
  const bancos: [number, number][] = [
    [cx - 9, cy - 1],
    [cx + 8, cy - 1],
    [cx - 1, cy - 9]
  ]
  for (const [i, j] of bancos) g.bloco(i, j, 2, 1)
  return {
    id: 'arena',
    nome: 'Arena',
    subtitulo: 'Jogo das Questões · Pátio do Saber',
    w,
    h,
    topo,
    musica: 'arena',
    solido: g.solido,
    portas,
    pontos: [],
    npcs: [],
    spawn: { x: 20, y: 24 },
    pintar(ctx) {
      pisoGrama(ctx, w, h)
      // caminhos de pedra
      ctx.fillStyle = '#d6d3d1'
      ctx.fillRect((cx - 1) * T, 2 * T, 2 * T, (h - 2) * T)
      ctx.fillRect(1 * T, (cy - 0) * T, (w - 2) * T, 2 * T)
      ctx.fillStyle = 'rgba(120,113,108,.35)'
      for (let j = 2; j < h; j++) ctx.fillRect((cx - 1) * T, j * T, 2 * T, 1)
      for (let i = 1; i < w - 1; i++) ctx.fillRect(i * T, cy * T, 1, 2 * T)
      // círculo de batalha
      ctx.fillStyle = '#e7e5e4'
      ctx.beginPath()
      ctx.arc((cx + 0) * T, (cy + 1) * T, 7.5 * T, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#f97316'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(cx * T, (cy + 1) * T, 7.2 * T, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(249,115,22,.35)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(cx * T, (cy + 1) * T, 4.5 * T, 0, Math.PI * 2)
      ctx.stroke()
      texto(ctx, '⚔️ ARENA DO SABER', cx * T, (cy + 5.6) * T, 14, '#9a3412', 900, 'Space Grotesk')
      // cerca viva (topo e laterais)
      ctx.fillStyle = '#166534'
      ctx.fillRect(0, 0, w * T, topo * T)
      ctx.fillRect(0, 0, T, h * T)
      ctx.fillRect((w - 1) * T, 0, T, h * T)
      ctx.fillRect(0, (h - 1) * T, w * T, T)
      ctx.fillStyle = '#15803d'
      for (let i = 0; i < w; i++) {
        ctx.beginPath()
        ctx.arc(i * T + 16, topo * T - 6, 14, Math.PI, 0)
        ctx.fill()
      }
      // faixas penduradas na cerca
      ;[
        [6, '📚 Estude', '#2563eb'],
        [14, '✏️ Pratique', '#db2777'],
        [26, '🏆 Vença', '#f59e0b'],
        [34, '🎯 Passe!', '#10b981']
      ].forEach(([i, s, c]) => {
        ctx.fillStyle = c as string
        rr(ctx, (i as number) * T - 10, 10, 3 * T, 26, 4)
        ctx.fill()
        texto(ctx, s as string, (i as number) * T + 1.5 * T - 10, 23, 11, '#fff', 800)
      })
      for (const p of portas) {
        ctx.fillStyle = '#0b1530'
        ctx.fillRect(p.x * T, (h - 1) * T, p.w * T, T)
        ctx.fillStyle = p.cor
        ctx.fillRect(p.x * T - 4, (h - 1) * T, 4, T)
        ctx.fillRect((p.x + p.w) * T, (h - 1) * T, 4, T)
        texto(ctx, `${p.icone} ${p.rotulo}`, (p.x + p.w / 2) * T, (h - 1.4) * T, 10, '#fff', 800)
      }
      fonteTinteiro(ctx, cx * T, (cy + 0.6) * T)
      for (const [i, j, c] of lapis) lapisGigante(ctx, i, j, c)
      for (const [i, j, c, s] of livros) livroGigante(ctx, i, j, c, s)
      for (const [i, j] of bancos) banco(ctx, i, j)
      for (const [i, j] of arvores) arvore(ctx, i, j, 1)
    },
    animar(ctx, t) {
      // ondas de tinta na fonte
      for (let k = 0; k < 3; k++) {
        const f = (t * 0.5 + k / 3) % 1
        ctx.strokeStyle = `rgba(147,197,253,${0.5 * (1 - f)})`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.ellipse(cx * T, (cy + 0.85) * T, 14 + f * 22, 6 + f * 9, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }
}

/** Cor com transparência (aceita #rrggbb, hsl(h s% l%) e rgb(r,g,b)) */
export function hexA(cor: string, a: number): string {
  // #rgb vira #rrggbb (sem isso '#fff' voltava opaco e o clarão pintava a tela toda de branco)
  if (/^#[0-9a-f]{3}$/i.test(cor)) cor = '#' + [...cor.slice(1)].map((c) => c + c).join('')
  if (cor.startsWith('#') && cor.length === 7) {
    const n = parseInt(cor.slice(1), 16)
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
  }
  const hsl = /^hsla?\(([^/)]+?)(?:\s*\/\s*[\d.]+)?\)$/.exec(cor)
  if (hsl) return `hsl(${hsl[1].trim()} / ${a})`
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(cor)
  if (rgb) return `rgba(${rgb[1]},${rgb[2]},${rgb[3]},${a})`
  return cor
}

/** Monta todas as salas do perfil */
export function criarMundo(cargo: Cargo): Map<SalaId, Sala> {
  const m = new Map<SalaId, Sala>()
  const hall = criarHall()
  const bib = criarBiblioteca(cargo)
  // chegada no hall vindo da biblioteca e a da biblioteca vindo do hall / das salas
  hall.portas[0].chegada = { x: bib.spawn.x, y: bib.spawn.y }
  m.set('hall', hall)
  m.set('biblioteca', bib)
  m.set('arena', criarArena())
  for (const mc of cargo.materias) {
    const s = criarSalaMateria(mc)
    const pb = bib.portas.find((p) => p.para === s.id)!
    s.portas[0].chegada = { x: pb.x + 1, y: 4 }
    m.set(s.id, s)
  }
  return m
}
