// Monstros do Super Banestes Bros (e de quem mais quiser usar): 12 formas desenhadas por código,
// com cor, olhos, chapéu e nome sorteados, para nunca aparecerem sempre os mesmos. Os chefes são
// versões grandes, com coroa e aura. O desenho usa a mesma assinatura dos personagens (pés em 0,0),
// então funciona no mapa, no palco da batalha e nos retratos.
import type { Chapeu, Pose } from '../personagem'

export type Forma = 'boleto' | 'bug' | 'virus' | 'moeda' | 'calculadora' | 'livro' | 'carimbo' | 'fantasma' | 'cofre' | 'relogio' | 'cartao' | 'gosma'

export interface MonstroVisual {
  forma: Forma
  cor: string
  cor2: string
  olhos: 0 | 1 | 2 // redondos, bravos, sonolentos
  chapeu?: Chapeu
  tam?: number // 1 normal; chefes ~1.7
  coroa?: boolean
}

export type Comportamento = 'andarilho' | 'perseguidor' | 'saltador' | 'voador'

interface DefForma {
  nome: string
  fem: boolean
  comp: Comportamento[]
  cores: [string, string][]
}

export const FORMAS: Record<Forma, DefForma> = {
  boleto: { nome: 'Boleto', fem: false, comp: ['andarilho', 'perseguidor'], cores: [['#f8fafc', '#334155'], ['#fef9c3', '#78350f'], ['#e0f2fe', '#0c4a6e']] },
  bug: { nome: 'Bug', fem: false, comp: ['andarilho', 'perseguidor'], cores: [['#dc2626', '#111827'], ['#16a34a', '#052e16'], ['#7c3aed', '#1e1b4b']] },
  virus: { nome: 'Vírus', fem: false, comp: ['voador'], cores: [['#84cc16', '#365314'], ['#ec4899', '#831843'], ['#06b6d4', '#164e63']] },
  moeda: { nome: 'Moeda', fem: true, comp: ['saltador'], cores: [['#fbbf24', '#92400e'], ['#d1d5db', '#4b5563'], ['#fb923c', '#7c2d12']] },
  calculadora: { nome: 'Calculadora', fem: true, comp: ['perseguidor', 'andarilho'], cores: [['#475569', '#a7f3d0'], ['#1e3a8a', '#bae6fd'], ['#831843', '#fbcfe8']] },
  livro: { nome: 'Livro', fem: false, comp: ['voador'], cores: [['#2563eb', '#f5f0e1'], ['#b91c1c', '#fef3c7'], ['#15803d', '#ecfccb']] },
  carimbo: { nome: 'Carimbo', fem: false, comp: ['saltador'], cores: [['#7c2d12', '#ef4444'], ['#1f2937', '#3b82f6'], ['#713f12', '#a855f7']] },
  fantasma: { nome: 'Fantasma do Prazo', fem: false, comp: ['voador', 'perseguidor'], cores: [['#e2e8f0', '#6366f1'], ['#ddd6fe', '#7c3aed'], ['#ccfbf1', '#0d9488']] },
  cofre: { nome: 'Cofre', fem: false, comp: ['andarilho'], cores: [['#64748b', '#fbbf24'], ['#166534', '#facc15'], ['#7f1d1d', '#fde68a']] },
  relogio: { nome: 'Relógio', fem: false, comp: ['perseguidor', 'andarilho'], cores: [['#ef4444', '#fef2f2'], ['#0ea5e9', '#f0f9ff'], ['#f59e0b', '#fffbeb']] },
  cartao: { nome: 'Cartão', fem: false, comp: ['andarilho', 'perseguidor'], cores: [['#1e5bb8', '#34d399'], ['#111827', '#fbbf24'], ['#be185d', '#f9a8d4']] },
  gosma: { nome: 'Gosma da Dúvida', fem: true, comp: ['saltador', 'andarilho'], cores: [['#22c55e', '#14532d'], ['#a855f7', '#3b0764'], ['#f97316', '#7c2d12']] }
}

const ADJ: [string, string][] = [
  ['Furioso', 'Furiosa'],
  ['Sonolento', 'Sonolenta'],
  ['Vencido', 'Vencida'],
  ['Mal-humorado', 'Mal-humorada'],
  ['Saltitante', 'Saltitante'],
  ['Atrevido', 'Atrevida'],
  ['Confuso', 'Confusa'],
  ['Sorrateiro', 'Sorrateira'],
  ['Faminto', 'Faminta'],
  ['Elétrico', 'Elétrica'],
  ['Ranzinza', 'Ranzinza'],
  ['Distraído', 'Distraída'],
  ['Implacável', 'Implacável'],
  ['Turbo', 'Turbo'],
  ['Pegadinha', 'Pegadinha'],
  ['Desconfiado', 'Desconfiada'],
  ['Barulhento', 'Barulhenta'],
  ['Teimoso', 'Teimosa'],
  ['Ninja', 'Ninja'],
  ['Gigante', 'Gigante'],
  ['Mirim', 'Mirim'],
  ['Atrasado', 'Atrasada'],
  ['Rabugento', 'Rabugenta'],
  ['Caprichoso', 'Caprichosa']
]

const CHAPEUS: Chapeu[] = [null, null, null, 'bone', 'oculos', 'boina', 'tiara', 'capacete', 'formatura']

export interface DefInimigo {
  nome: string
  visual: MonstroVisual
  comp: Comportamento
}

const pick = <T,>(l: T[], r: () => number) => l[Math.floor(r() * l.length) % l.length]

/** Inimigo novo, sempre com outra combinação de forma, cor, chapéu e nome */
export function sortearInimigo(r: () => number = Math.random, formas?: Forma[]): DefInimigo {
  const forma = pick(formas ?? (Object.keys(FORMAS) as Forma[]), r)
  const d = FORMAS[forma]
  const [cor, cor2] = pick(d.cores, r)
  const adj = pick(ADJ, r)[d.fem ? 1 : 0]
  return {
    nome: `${d.nome} ${adj}`,
    visual: { forma, cor: variar(cor, r), cor2, olhos: Math.floor(r() * 3) as 0 | 1 | 2, chapeu: pick(CHAPEUS, r) },
    comp: pick(d.comp, r)
  }
}

/** Os chefes das 10 fases (a dificuldade sobe a cada fase) */
export const CHEFES: { nome: string; forma: Forma; cor: string; cor2: string; comp: Comportamento }[] = [
  { nome: 'Boletão Vencido', forma: 'boleto', cor: '#fef08a', cor2: '#7c2d12', comp: 'andarilho' },
  { nome: 'Rei Bug', forma: 'bug', cor: '#b91c1c', cor2: '#111827', comp: 'perseguidor' },
  { nome: 'Cofre Mordedor', forma: 'cofre', cor: '#475569', cor2: '#fbbf24', comp: 'andarilho' },
  { nome: 'Moedona Saltadora', forma: 'moeda', cor: '#f59e0b', cor2: '#78350f', comp: 'saltador' },
  { nome: 'Vírus Supremo', forma: 'virus', cor: '#a3e635', cor2: '#14532d', comp: 'voador' },
  { nome: 'Calculadora Implacável', forma: 'calculadora', cor: '#1e293b', cor2: '#4ade80', comp: 'perseguidor' },
  { nome: 'Gosma da Inflação', forma: 'gosma', cor: '#9333ea', cor2: '#3b0764', comp: 'saltador' },
  { nome: 'Relógio do Prazo Final', forma: 'relogio', cor: '#dc2626', cor2: '#fff7ed', comp: 'perseguidor' },
  { nome: 'Fantasma da Prova', forma: 'fantasma', cor: '#e0e7ff', cor2: '#4338ca', comp: 'voador' },
  { nome: 'Livro Proibido do Edital', forma: 'livro', cor: '#450a0a', cor2: '#fde68a', comp: 'voador' }
]

function variar(cor: string, r: () => number): string {
  if (!cor.startsWith('#') || cor.length !== 7) return cor
  const n = parseInt(cor.slice(1), 16)
  const f = 0.85 + r() * 0.3
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)))
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`
}

/* ------------------------------------------------------------------ */
/* Desenho                                                             */
/* ------------------------------------------------------------------ */
function olhos(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, s: number, m: MonstroVisual, t: number) {
  const pisca = Math.sin(t * 1.7 + dx) > 0.985
  for (const lado of [-1, 1]) {
    const ox = x + lado * dx
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    if (m.olhos === 2) ctx.ellipse(ox, y, s, s * 0.55, 0, 0, Math.PI * 2)
    else ctx.ellipse(ox, y, s, s * 1.15, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,.55)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    if (pisca) {
      ctx.fillStyle = '#111'
      ctx.fillRect(ox - s, y - 0.6, s * 2, 1.2)
      continue
    }
    ctx.fillStyle = '#111'
    ctx.beginPath()
    ctx.arc(ox + s * 0.3, y + (m.olhos === 2 ? s * 0.1 : 0), s * 0.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.fillRect(ox + s * 0.15, y - s * 0.35, s * 0.3, s * 0.3)
    if (m.olhos === 1) {
      // sobrancelha brava
      ctx.strokeStyle = '#111'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(ox - s * 1.1 * lado * -1, y - s * 1.5)
      ctx.lineTo(ox + s * 1.1 * lado * -1, y - s * 0.9)
      ctx.stroke()
    }
    if (m.olhos === 2) {
      ctx.fillStyle = m.cor
      ctx.fillRect(ox - s - 0.5, y - s * 0.7, s * 2 + 1, s * 0.55)
    }
  }
}

function boca(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, m: MonstroVisual, dentes = false) {
  ctx.fillStyle = '#3f0d12'
  ctx.beginPath()
  if (m.olhos === 1 || dentes) {
    ctx.moveTo(x - w, y)
    ctx.quadraticCurveTo(x, y + w * 0.9, x + w, y)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#fff'
    for (let k = -1; k <= 1; k += 2) {
      ctx.beginPath()
      ctx.moveTo(x + k * w * 0.5 - 1.4, y)
      ctx.lineTo(x + k * w * 0.5, y + 2.4)
      ctx.lineTo(x + k * w * 0.5 + 1.4, y)
      ctx.fill()
    }
  } else {
    ctx.arc(x, y, w * 0.45, 0.1 * Math.PI, 0.9 * Math.PI)
    ctx.fill()
  }
}

function pes(ctx: CanvasRenderingContext2D, p: Pose, cor: string, larg: number) {
  const b = p.mov ? Math.sin(p.passo) * 3 : 0
  ctx.fillStyle = cor
  ctx.beginPath()
  ctx.ellipse(-larg + b, -2, 5, 3, 0, 0, Math.PI * 2)
  ctx.ellipse(larg - b, -2, 5, 3, 0, 0, Math.PI * 2)
  ctx.fill()
}

/** Desenha o monstro com os pés em (x, y) */
/** Texto que não fica espelhado quando o monstro olha para a esquerda */
function textoReto(ctx: CanvasRenderingContext2D, s: string, x: number, y: number) {
  if (ctx.getTransform().a >= 0) return ctx.fillText(s, x, y)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(-1, 1)
  ctx.fillText(s, 0, 0)
  ctx.restore()
}

export function desenharMonstro(ctx: CanvasRenderingContext2D, x: number, y: number, m: MonstroVisual, p: Pose, escala = 1) {
  const tam = (m.tam ?? 1) * escala
  ctx.save()
  ctx.translate(x, y)
  // sombra
  ctx.fillStyle = 'rgba(0,0,0,.25)'
  ctx.beginPath()
  ctx.ellipse(0, 0, 13 * tam, 4 * tam, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.scale(tam, tam)
  if (p.dir === 'esq') ctx.scale(-1, 1)
  const t = p.t
  const resp = Math.sin(t * 4) * 0.8
  ctx.lineJoin = 'round'
  if (m.coroa) {
    // aura do chefe
    const g = ctx.createRadialGradient(0, -20, 4, 0, -20, 34)
    g.addColorStop(0, 'rgba(255,80,80,.0)')
    g.addColorStop(0.6, `rgba(255,60,60,${0.12 + 0.08 * Math.sin(t * 5)})`)
    g.addColorStop(1, 'rgba(255,60,60,0)')
    ctx.fillStyle = g
    ctx.fillRect(-36, -56, 72, 60)
  }
  let topo = -36
  switch (m.forma) {
    case 'boleto': {
      pes(ctx, p, '#1f2937', 6)
      ctx.save()
      ctx.rotate(p.mov ? Math.sin(p.passo) * 0.06 : 0)
      ctx.fillStyle = m.cor
      ctx.beginPath()
      ctx.moveTo(-13, -4)
      ctx.lineTo(-13, -38 + resp)
      ctx.lineTo(7, -38 + resp)
      ctx.lineTo(13, -32 + resp)
      ctx.lineTo(13, -4)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,.35)'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.fillStyle = 'rgba(0,0,0,.12)'
      ctx.beginPath()
      ctx.moveTo(7, -38 + resp)
      ctx.lineTo(7, -32 + resp)
      ctx.lineTo(13, -32 + resp)
      ctx.fill()
      // código de barras
      ctx.fillStyle = m.cor2
      for (let k = 0; k < 11; k++) ctx.fillRect(-11 + k * 2, -13, k % 3 === 0 ? 1.4 : 0.8, 7)
      olhos(ctx, 0, -26 + resp, 5, 3.6, m, t)
      boca(ctx, 0, -19 + resp, 4, m)
      ctx.restore()
      topo = -38
      break
    }
    case 'bug': {
      ctx.strokeStyle = '#111'
      ctx.lineWidth = 1.6
      const b = p.mov ? Math.sin(p.passo * 1.5) * 2 : 0
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath()
        ctx.moveTo(k * 7, -10)
        ctx.lineTo(k * 9 - 4 + (k === 0 ? b : -b), 0)
        ctx.moveTo(k * 7, -10)
        ctx.lineTo(k * 9 + 4 + (k === 0 ? -b : b), 0)
        ctx.stroke()
      }
      ctx.fillStyle = m.cor
      ctx.beginPath()
      ctx.ellipse(0, -15 + resp * 0.5, 16, 12, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,.5)'
      ctx.beginPath()
      ctx.moveTo(-2, -27)
      ctx.lineTo(-2, -4)
      ctx.stroke()
      ctx.fillStyle = m.cor2
      for (const [sx, sy] of [
        [-9, -18],
        [-6, -10],
        [5, -20],
        [8, -11]
      ]) {
        ctx.beginPath()
        ctx.arc(sx, sy + resp * 0.5, 2.4, 0, Math.PI * 2)
        ctx.fill()
      }
      // cabeça
      ctx.fillStyle = '#1f2937'
      ctx.beginPath()
      ctx.arc(14, -16, 7, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#1f2937'
      ctx.beginPath()
      ctx.moveTo(15, -22)
      ctx.quadraticCurveTo(18, -32, 22, -30 + Math.sin(t * 6))
      ctx.moveTo(12, -22)
      ctx.quadraticCurveTo(12, -33, 16, -34 + Math.cos(t * 6))
      ctx.stroke()
      olhos(ctx, 15, -17, 2.6, 2.2, m, t)
      topo = -30
      break
    }
    case 'virus': {
      const cy = -20 + Math.sin(t * 3) * 3
      ctx.save()
      ctx.translate(0, cy)
      ctx.rotate(t * 0.8)
      ctx.strokeStyle = m.cor2
      ctx.fillStyle = m.cor2
      ctx.lineWidth = 2.2
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12)
        ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(Math.cos(a) * 19, Math.sin(a) * 19, 2.4, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
      const g = ctx.createRadialGradient(-4, cy - 4, 2, 0, cy, 14)
      g.addColorStop(0, '#fff')
      g.addColorStop(0.25, m.cor)
      g.addColorStop(1, m.cor2)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, cy, 13, 0, Math.PI * 2)
      ctx.fill()
      olhos(ctx, 0, cy - 2, 4.5, 3.2, m, t)
      boca(ctx, 0, cy + 5, 4, m, true)
      topo = cy - 19
      break
    }
    case 'moeda': {
      const sq = p.mov ? 1 : 1 + Math.sin(t * 6) * 0.04
      ctx.save()
      ctx.translate(0, -16)
      ctx.scale(1 / sq, sq)
      ctx.fillStyle = m.cor2
      ctx.beginPath()
      ctx.ellipse(2, 0, 15, 16, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = m.cor
      ctx.beginPath()
      ctx.ellipse(0, 0, 15, 16, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,.25)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.ellipse(0, 0, 11.5, 12.5, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,.35)'
      ctx.beginPath()
      ctx.ellipse(-6, -7, 3, 5, -0.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      ctx.fillStyle = 'rgba(0,0,0,.35)'
      ctx.font = 'bold 9px Inter, sans-serif'
      ctx.textAlign = 'center'
      textoReto(ctx, '$', 0, -5)
      olhos(ctx, 0, -19, 4.5, 3.2, m, t)
      topo = -33
      break
    }
    case 'calculadora': {
      pes(ctx, p, '#111827', 7)
      ctx.fillStyle = m.cor
      ctx.beginPath()
      ctx.roundRect(-12, -40 + resp, 24, 36, 4)
      ctx.fill()
      ctx.fillStyle = m.cor2
      ctx.beginPath()
      ctx.roundRect(-9, -37 + resp, 18, 10, 2)
      ctx.fill()
      ctx.fillStyle = '#064e3b'
      ctx.font = 'bold 7px "JetBrains Mono", monospace'
      ctx.textAlign = 'right'
      textoReto(ctx, String(Math.floor(t * 3) % 2 ? '3,14' : 'ERR'), 8, -29.5 + resp)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++) {
          ctx.fillStyle = i === 2 && j === 1 ? '#f97316' : 'rgba(255,255,255,.55)'
          ctx.fillRect(-8 + i * 6, -12 + j * 4 + resp, 4, 2.6)
        }
      olhos(ctx, 0, -21 + resp, 4.5, 3, m, t)
      topo = -40
      break
    }
    case 'livro': {
      const cy = -22 + Math.sin(t * 3.4) * 3
      const bate = Math.sin(t * 12) * 0.55
      ctx.save()
      ctx.translate(0, cy)
      for (const lado of [-1, 1]) {
        ctx.save()
        ctx.scale(lado, 1)
        ctx.rotate(-0.25 - bate * 0.5)
        ctx.fillStyle = m.cor
        ctx.beginPath()
        ctx.roundRect(0, -11, 17, 20, 2)
        ctx.fill()
        ctx.fillStyle = m.cor2
        ctx.fillRect(1.5, -9.5, 13, 17)
        ctx.strokeStyle = 'rgba(0,0,0,.15)'
        ctx.lineWidth = 0.7
        for (let k = 0; k < 4; k++) {
          ctx.beginPath()
          ctx.moveTo(3.5, -6 + k * 3.6)
          ctx.lineTo(12.5, -6 + k * 3.6)
          ctx.stroke()
        }
        ctx.restore()
      }
      ctx.fillStyle = m.cor
      ctx.fillRect(-2, -12, 4, 22)
      ctx.restore()
      olhos(ctx, 0, cy - 3, 5, 3.2, m, t)
      boca(ctx, 0, cy + 5, 3.5, m, true)
      topo = cy - 14
      break
    }
    case 'carimbo': {
      const sq = 1 + Math.sin(t * 5) * 0.05
      ctx.save()
      ctx.scale(1, sq)
      ctx.fillStyle = m.cor2
      ctx.beginPath()
      ctx.roundRect(-15, -9, 30, 9, 2)
      ctx.fill()
      ctx.fillStyle = '#1f2937'
      ctx.fillRect(-13, -12, 26, 4)
      ctx.fillStyle = m.cor
      ctx.beginPath()
      ctx.roundRect(-6, -30, 12, 19, 3)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(0, -34, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      olhos(ctx, 0, -22, 3.6, 2.6, m, t)
      ctx.fillStyle = 'rgba(255,255,255,.75)'
      ctx.font = 'bold 5px Inter, sans-serif'
      ctx.textAlign = 'center'
      textoReto(ctx, 'APROVADO', 0, -2.5)
      topo = -42
      break
    }
    case 'fantasma': {
      const cy = -20 + Math.sin(t * 2.6) * 4
      ctx.globalAlpha = 0.92
      ctx.fillStyle = m.cor
      ctx.beginPath()
      ctx.arc(0, cy - 6, 14, Math.PI, 0)
      ctx.lineTo(14, cy + 12)
      for (let k = 0; k < 4; k++) {
        const x0 = 14 - k * 7
        ctx.quadraticCurveTo(x0 - 3.5, cy + 12 + (k % 2 ? -5 : 5) * Math.sin(t * 6 + k), x0 - 7, cy + 12)
      }
      ctx.closePath()
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.fillStyle = m.cor2
      ctx.beginPath()
      ctx.ellipse(-5, cy - 6, 3.2, 4.4, 0, 0, Math.PI * 2)
      ctx.ellipse(5, cy - 6, 3.2, 4.4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.fillRect(-4.5, cy - 9, 1.4, 1.4)
      ctx.fillRect(5.5, cy - 9, 1.4, 1.4)
      ctx.fillStyle = m.cor2
      ctx.beginPath()
      ctx.ellipse(0, cy + 3, 3, 4 + Math.sin(t * 4), 0, 0, Math.PI * 2)
      ctx.fill()
      topo = cy - 20
      break
    }
    case 'cofre': {
      pes(ctx, p, '#111827', 8)
      ctx.fillStyle = m.cor
      ctx.beginPath()
      ctx.roundRect(-15, -38 + resp, 30, 34, 4)
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,.4)'
      ctx.lineWidth = 1.4
      ctx.strokeRect(-12, -35 + resp, 24, 28)
      ctx.fillStyle = m.cor2
      ctx.beginPath()
      ctx.arc(7, -14 + resp, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#111'
      ctx.beginPath()
      ctx.moveTo(7, -14 + resp)
      ctx.lineTo(7 + Math.cos(t * 2) * 3.5, -14 + resp + Math.sin(t * 2) * 3.5)
      ctx.stroke()
      olhos(ctx, -1, -27 + resp, 5, 3.4, m, t)
      // boca de dentes
      ctx.fillStyle = '#3f0d12'
      ctx.fillRect(-9, -18 + resp, 12, 5 + Math.abs(Math.sin(t * 4)) * 2)
      ctx.fillStyle = '#fff'
      for (let k = 0; k < 4; k++) ctx.fillRect(-8.5 + k * 3, -18 + resp, 2, 2)
      topo = -38
      break
    }
    case 'relogio': {
      pes(ctx, p, '#111827', 7)
      ctx.strokeStyle = m.cor
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(-6, -6)
      ctx.lineTo(-9, -1)
      ctx.moveTo(6, -6)
      ctx.lineTo(9, -1)
      ctx.stroke()
      const tr = Math.sin(t * 30) * (p.mov ? 1 : 0.3)
      ctx.fillStyle = m.cor
      for (const lado of [-1, 1]) {
        ctx.beginPath()
        ctx.arc(lado * 10 + tr, -36, 6, Math.PI, 0)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(0, -21, 15, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = m.cor2
      ctx.beginPath()
      ctx.arc(0, -21, 11.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#111'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(0, -21)
      ctx.lineTo(Math.cos(t * 3) * 8, -21 + Math.sin(t * 3) * 8)
      ctx.stroke()
      olhos(ctx, 0, -24, 4.4, 2.8, m, t)
      boca(ctx, 0, -15, 3.5, m)
      topo = -42
      break
    }
    case 'cartao': {
      pes(ctx, p, '#111827', 9)
      ctx.save()
      ctx.rotate(p.mov ? Math.sin(p.passo) * 0.05 : 0)
      ctx.fillStyle = m.cor
      ctx.beginPath()
      ctx.roundRect(-17, -30 + resp, 34, 24, 4)
      ctx.fill()
      ctx.fillStyle = m.cor2
      ctx.fillRect(-17, -24 + resp, 34, 3)
      ctx.fillStyle = '#facc15'
      ctx.beginPath()
      ctx.roundRect(-13, -18 + resp, 7, 6, 1.4)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,.7)'
      ctx.font = 'bold 4.5px "JetBrains Mono", monospace'
      ctx.textAlign = 'left'
      textoReto(ctx, '**** 4242', -3, -11 + resp)
      olhos(ctx, 2, -17 + resp, 4, 2.6, m, t)
      ctx.restore()
      topo = -30
      break
    }
    case 'gosma': {
      const sq = 1 + Math.sin(t * 5) * 0.08
      ctx.fillStyle = m.cor
      ctx.beginPath()
      ctx.moveTo(-17 * sq, 0)
      ctx.quadraticCurveTo(-18 * sq, (-30 / sq) * 1, 0, -30 / sq)
      ctx.quadraticCurveTo(18 * sq, -30 / sq, 17 * sq, 0)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,.35)'
      ctx.beginPath()
      ctx.ellipse(-7, -22 / sq, 3, 5, -0.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = m.cor2
      ctx.font = 'bold 11px Inter, sans-serif'
      ctx.textAlign = 'center'
      textoReto(ctx, '?', 9, -20 / sq)
      olhos(ctx, -1, -15 / sq, 4.4, 3, m, t)
      boca(ctx, -1, -7, 3.5, m)
      topo = -30
      break
    }
  }
  // chapéu (reaproveita a ideia dos personagens, em versão simples)
  if (m.coroa) coroa(ctx, topo, t)
  else if (m.chapeu) chapeu(ctx, topo, m.chapeu)
  ctx.restore()
}

function coroa(ctx: CanvasRenderingContext2D, y: number, t: number) {
  ctx.save()
  ctx.translate(0, y - 2 + Math.sin(t * 3) * 1)
  ctx.fillStyle = '#fbbf24'
  ctx.strokeStyle = '#92400e'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(-9, 2)
  ctx.lineTo(-9, -6)
  ctx.lineTo(-4.5, -2)
  ctx.lineTo(0, -9)
  ctx.lineTo(4.5, -2)
  ctx.lineTo(9, -6)
  ctx.lineTo(9, 2)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#ef4444'
  ctx.beginPath()
  ctx.arc(0, -1, 1.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function chapeu(ctx: CanvasRenderingContext2D, y: number, c: Chapeu) {
  ctx.save()
  ctx.translate(0, y)
  switch (c) {
    case 'bone':
      ctx.fillStyle = '#1e5bb8'
      ctx.beginPath()
      ctx.arc(0, 1, 8, Math.PI, 0)
      ctx.fill()
      ctx.fillRect(2, -1, 11, 3)
      break
    case 'boina':
      ctx.fillStyle = '#b91c1c'
      ctx.beginPath()
      ctx.ellipse(1, -1, 10, 4, -0.15, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'tiara':
      ctx.strokeStyle = '#ec4899'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.arc(0, 6, 8, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
      ctx.fillStyle = '#ec4899'
      ctx.beginPath()
      ctx.arc(5, -1, 2.6, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'capacete':
      ctx.fillStyle = '#facc15'
      ctx.beginPath()
      ctx.arc(0, 2, 9, Math.PI, 0)
      ctx.fill()
      ctx.fillRect(-11, 1, 22, 2.4)
      break
    case 'formatura':
      ctx.fillStyle = '#111827'
      ctx.beginPath()
      ctx.moveTo(-11, -1)
      ctx.lineTo(0, -6)
      ctx.lineTo(11, -1)
      ctx.lineTo(0, 4)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, -2)
      ctx.lineTo(9, 1)
      ctx.lineTo(9, 7)
      ctx.stroke()
      break
    case 'oculos':
      // óculos escuros na testa
      ctx.fillStyle = '#111'
      ctx.beginPath()
      ctx.roundRect(-9, 2, 7, 4, 1.5)
      ctx.roundRect(2, 2, 7, 4, 1.5)
      ctx.fill()
      ctx.fillRect(-2, 3, 4, 1)
      break
  }
  ctx.restore()
}
