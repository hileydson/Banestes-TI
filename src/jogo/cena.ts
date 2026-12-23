// Mapa em execução: movimento com colisão, câmera, portas, NPCs, bots vagando, outros jogadores
// online e o balão de interação. Tudo num único <canvas> com requestAnimationFrame.
import type { Entrada } from './entrada'
import { T, type Acao, type NpcDef, type Porta, type Sala } from './mundo'
import { desenharEtiqueta, desenharPersonagem, rr, type Direcao, type Visual } from './personagem'

export interface Alvo {
  chave: string
  tipo: 'npc' | 'ponto' | 'jogador'
  rotulo: string
  nome: string
  x: number
  y: number
  acao?: Acao
  uid?: string
}

export interface Outro {
  uid: string
  nick: string
  nivel: number
  visual: Visual
  x: number
  y: number
  tx: number
  ty: number
  dir: Direcao
  mov: boolean
  passo: number
  emBatalha: boolean
}

interface NpcVivo extends NpcDef {
  passo: number
  mov: boolean
  alvoX: number
  alvoY: number
  espera: number
}

interface Poeira {
  x: number
  y: number
  vida: number
  tam?: number // fumaça maior (NPC sumindo/aparecendo)
}

const VEL = 125 // px/s
const ALCANCE = 46

export class Cena {
  sala!: Sala
  private mapa: HTMLCanvasElement = document.createElement('canvas')
  private ctx: CanvasRenderingContext2D
  private raf = 0
  private ultimo = 0
  private t = 0
  private dpr = 1
  private cssW = 0
  private cssH = 0
  private ro: ResizeObserver
  private poeira: Poeira[] = []
  private npcs: NpcVivo[] = []
  private trocando = false
  pausado = false
  outros = new Map<string, Outro>()
  alvo: Alvo | null = null
  eu = { x: 0, y: 0, dir: 'cima' as Direcao, mov: false, passo: 0 }

  aoPorta?: (p: Porta) => void
  aoAlvo?: (a: Alvo | null) => void
  aoMover?: (x: number, y: number, dir: Direcao, mov: boolean) => void

  constructor(
    private canvas: HTMLCanvasElement,
    private entrada: Entrada,
    public meuVisual: Visual,
    public meuNome: string,
    public meuNivel: number
  ) {
    this.ctx = canvas.getContext('2d')!
    this.ro = new ResizeObserver(() => this.redimensionar())
    this.ro.observe(canvas)
    this.redimensionar()
    this.raf = requestAnimationFrame(this.quadro)
  }

  destruir() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
  }

  private redimensionar() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.cssW = this.canvas.clientWidth
    this.cssH = this.canvas.clientHeight
    this.canvas.width = Math.round(this.cssW * this.dpr)
    this.canvas.height = Math.round(this.cssH * this.dpr)
  }

  /** Zoom: ~11 blocos de altura e pelo menos 8 de largura visíveis */
  private zoom() {
    return Math.max(1, Math.min(2.6, this.cssH / (11 * T), this.cssW / (8 * T)))
  }

  entrar(sala: Sala, pos: { x: number; y: number }, npcsExtras: NpcDef[] = []) {
    this.sala = sala
    const k = 2
    this.mapa.width = sala.w * T * k
    this.mapa.height = sala.h * T * k
    const m = this.mapa.getContext('2d')!
    m.setTransform(k, 0, 0, k, 0, 0)
    m.clearRect(0, 0, sala.w * T, sala.h * T)
    sala.pintar(m)
    this.eu.x = pos.x
    this.eu.y = pos.y
    this.eu.dir = pos.y > (sala.h / 2) * T ? 'cima' : 'baixo'
    this.npcs = [...sala.npcs, ...npcsExtras].map((n) => ({ ...n, passo: 0, mov: false, alvoX: n.x, alvoY: n.y, espera: Math.random() * 2 }))
    this.poeira = []
    this.alvo = null
    this.aoAlvo?.(null)
    this.trocando = false
    this.aoMover?.(this.eu.x, this.eu.y, this.eu.dir, false)
  }

  /** Ids dos NPCs da sala (ex.: bots da Arena) */
  idsNpcs(): string[] {
    return this.npcs.map((n) => n.id)
  }

  /** Troca um NPC por outro: o antigo some numa nuvem de fumaça e o novo surge (em outro lugar, se der) */
  trocarNpc(id: string, novo: NpcDef | null) {
    const i = this.npcs.findIndex((n) => n.id === id)
    if (i < 0) return
    const fumaca = (x: number, y: number) => {
      for (let k = 0; k < 12; k++) this.poeira.push({ x: x + (Math.random() - 0.5) * 22, y: y - Math.random() * 22, vida: 1, tam: 2 + Math.random() * 1.5 })
    }
    const v = this.npcs[i]
    fumaca(v.x, v.y)
    if (!novo) {
      this.npcs.splice(i, 1)
      return
    }
    // não surge colado no jogador
    if (Math.hypot(novo.x - this.eu.x, novo.y - this.eu.y) < 2 * T) novo = { ...novo, x: v.x, y: v.y }
    this.npcs[i] = { ...novo, passo: 0, mov: false, alvoX: novo.x, alvoY: novo.y, espera: 1 + Math.random() * 2 }
    fumaca(novo.x, novo.y)
    if (this.alvo?.chave === 'npc:' + id) {
      this.alvo = null
      this.aoAlvo?.(null)
    }
  }

  /** Mostra outro jogador (ou atualiza a posição alvo, com movimento suave) */
  atualizarOutro(o: Omit<Outro, 'x' | 'y' | 'passo'> & { x: number; y: number }) {
    const atual = this.outros.get(o.uid)
    if (!atual || Math.hypot(atual.x - o.x, atual.y - o.y) > 260) this.outros.set(o.uid, { ...o, tx: o.x, ty: o.y, passo: 0 })
    else Object.assign(atual, { ...o, x: atual.x, y: atual.y, tx: o.x, ty: o.y })
  }

  removerOutro(uid: string) {
    this.outros.delete(uid)
  }

  /* ---------------- colisão ---------------- */
  private solido(px: number, py: number): boolean {
    const s = this.sala
    const i = Math.floor(px / T)
    const j = Math.floor(py / T)
    if (i < 0 || j < 0 || i >= s.w || j >= s.h) return true
    return s.solido[j * s.w + i] === 1
  }

  private colide(x: number, y: number, ignorar?: NpcVivo): boolean {
    if (this.solido(x - 8, y - 7) || this.solido(x + 8, y - 7) || this.solido(x - 8, y) || this.solido(x + 8, y)) return true
    for (const n of this.npcs) if (n !== ignorar && Math.hypot(n.x - x, (n.y - y) * 1.4) < 18 * (n.escala ?? 1)) return true
    return false
  }

  /* ---------------- quadro ---------------- */
  private quadro = (agora: number) => {
    this.raf = requestAnimationFrame(this.quadro)
    const dt = Math.min(0.05, (agora - (this.ultimo || agora)) / 1000)
    this.ultimo = agora
    this.t += dt
    if (!this.sala) return
    this.atualizar(dt)
    this.desenhar()
  }

  private atualizar(dt: number) {
    const e = this.eu
    const ax = this.pausado || this.trocando ? { x: 0, y: 0 } : this.entrada.eixo()
    const mov = Math.hypot(ax.x, ax.y) > 0.15
    if (mov) {
      const nx = e.x + ax.x * VEL * dt
      const ny = e.y + ax.y * VEL * dt
      if (!this.colide(nx, e.y)) e.x = nx
      if (!this.colide(e.x, ny)) e.y = ny
      e.dir = Math.abs(ax.x) > Math.abs(ax.y) ? (ax.x > 0 ? 'dir' : 'esq') : ax.y > 0 ? 'baixo' : 'cima'
      e.passo += dt * 11
      if (Math.random() < dt * 6) this.poeira.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y, vida: 1 })
      this.verPortas()
    }
    if (mov !== e.mov || mov) {
      e.mov = mov
      this.aoMover?.(e.x, e.y, e.dir, mov)
    }

    for (const p of this.poeira) p.vida -= dt * (p.tam ? 1.2 : 2)
    this.poeira = this.poeira.filter((p) => p.vida > 0)

    // bots vagando
    for (const n of this.npcs) {
      if (!n.vagar) continue
      if (n.espera > 0) {
        n.espera -= dt
        n.mov = false
        continue
      }
      const dx = n.alvoX - n.x
      const dy = n.alvoY - n.y
      const d = Math.hypot(dx, dy)
      // fica parado se o jogador estiver conversando perto
      const perto = Math.hypot(e.x - n.x, e.y - n.y) < ALCANCE + 10
      if (d < 4 || perto) {
        n.mov = false
        n.espera = perto ? 0.5 : 1 + Math.random() * 3
        if (!perto) this.novoDestino(n)
        continue
      }
      const vx = (dx / d) * 48 * dt
      const vy = (dy / d) * 48 * dt
      if (this.colide(n.x + vx, n.y + vy, n) || Math.hypot(e.x - n.x - vx, e.y - n.y - vy) < 20) {
        this.novoDestino(n)
        n.espera = 0.4
        continue
      }
      n.x += vx
      n.y += vy
      n.mov = true
      n.passo += dt * 8
      n.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'dir' : 'esq') : dy > 0 ? 'baixo' : 'cima'
    }

    // outros jogadores: movimento suave até a última posição recebida
    for (const o of this.outros.values()) {
      const k = Math.min(1, dt * 9)
      const dx = o.tx - o.x
      const dy = o.ty - o.y
      o.x += dx * k
      o.y += dy * k
      if (Math.hypot(dx, dy) > 1.5 || o.mov) o.passo += dt * 10
    }

    this.escolherAlvo()
  }

  private novoDestino(n: NpcVivo) {
    for (let k = 0; k < 12; k++) {
      const x = n.x + (Math.random() - 0.5) * 8 * T
      const y = n.y + (Math.random() - 0.5) * 6 * T
      if (!this.colide(x, y, n)) {
        n.alvoX = x
        n.alvoY = y
        return
      }
    }
  }

  private verPortas() {
    if (this.trocando) return
    const e = this.eu
    const s = this.sala
    for (const p of s.portas) {
      const dentroX = e.x > p.x * T + 2 && e.x < (p.x + p.w) * T - 2
      if (!dentroX) continue
      if ((p.lado === 'cima' && e.y < (s.topo - 1) * T + 12) || (p.lado === 'baixo' && e.y > (s.h - 1) * T + 6)) {
        this.trocando = true
        this.aoPorta?.(p)
        return
      }
    }
  }

  /** Libera a troca de sala (ex.: o jogador desistiu de sair) e afasta o personagem da porta */
  cancelarPorta() {
    this.trocando = false
    this.eu.y += this.eu.y > (this.sala.h / 2) * T ? -T * 0.8 : T * 0.8
  }

  private escolherAlvo() {
    const e = this.eu
    let melhor: Alvo | null = null
    let md = Infinity
    const testa = (a: Alvo, raio: number) => {
      const d = Math.hypot(a.x - e.x, (a.y - e.y) * 1.2)
      if (d < raio && d < md) {
        md = d
        melhor = a
      }
    }
    for (const n of this.npcs) testa({ chave: 'npc:' + n.id, tipo: 'npc', rotulo: n.rotulo, nome: n.nome, x: n.x, y: n.y, acao: n.acao }, n.alcance ?? ALCANCE * (n.escala ?? 1))
    for (const p of this.sala.pontos) testa({ chave: 'pt:' + p.id, tipo: 'ponto', rotulo: p.rotulo, nome: p.rotulo, x: p.x, y: p.y, acao: p.acao }, p.raio)
    for (const o of this.outros.values())
      testa({ chave: 'j:' + o.uid, tipo: 'jogador', rotulo: o.emBatalha ? 'Em batalha…' : 'Desafiar', nome: o.nick, x: o.x, y: o.y, uid: o.uid }, ALCANCE + 6)
    const a = melhor as Alvo | null
    if ((a?.chave ?? null) !== (this.alvo?.chave ?? null) || (a && this.alvo && a.rotulo !== this.alvo.rotulo)) {
      this.alvo = a
      this.aoAlvo?.(a)
    } else this.alvo = a
  }

  /* ---------------- desenho ---------------- */
  private desenhar() {
    const ctx = this.ctx
    const s = this.sala
    const z = this.zoom()
    const vw = this.cssW / z
    const vh = this.cssH / z
    const mw = s.w * T
    const mh = s.h * T
    let cx = this.eu.x - vw / 2
    let cy = this.eu.y - 20 - vh / 2
    cx = mw <= vw ? (mw - vw) / 2 : Math.max(0, Math.min(mw - vw, cx))
    cy = mh <= vh ? (mh - vh) / 2 : Math.max(0, Math.min(mh - vh, cy))

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#060b1a'
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)
    const k = this.dpr * z
    ctx.setTransform(k, 0, 0, k, -Math.round(cx * k), -Math.round(cy * k))
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(this.mapa, 0, 0, mw, mh)
    s.animar?.(ctx, this.t)

    for (const p of this.poeira) {
      ctx.fillStyle = `rgba(200,200,210,${p.vida * 0.4})`
      ctx.beginPath()
      ctx.arc(p.x, p.y - (1 - p.vida) * (p.tam ? 18 : 6), (2 + (1 - p.vida) * 3) * (p.tam ?? 1), 0, Math.PI * 2)
      ctx.fill()
    }

    // personagens em ordem de profundidade
    type Item = { y: number; d: () => void }
    const itens: Item[] = []
    for (const n of this.npcs)
      itens.push({ y: n.y, d: () => desenharPersonagem(ctx, n.x, n.y, n.visual, { dir: n.dir, passo: n.passo, mov: n.mov, t: this.t }, n.escala ?? 1) })
    for (const o of this.outros.values())
      itens.push({ y: o.y, d: () => desenharPersonagem(ctx, o.x, o.y, o.visual, { dir: o.dir, passo: o.passo, mov: o.mov, t: this.t }) })
    const e = this.eu
    itens.push({ y: e.y, d: () => desenharPersonagem(ctx, e.x, e.y, this.meuVisual, { dir: e.dir, passo: e.passo, mov: e.mov, t: this.t }) })
    itens.sort((a, b) => a.y - b.y).forEach((i) => i.d())

    // etiquetas
    for (const n of this.npcs) {
      const perto = Math.hypot(n.x - e.x, n.y - e.y) < 150
      const esc = n.escala ?? 1
      if (n.nivel) desenharEtiqueta(ctx, n.x, n.y - 56 * esc, n.nome, `${n.titulo ? n.titulo + ' · ' : ''}Nv ${n.nivel}`, n.visual.cor)
      else if (perto || n.titulo === 'Guardião') desenharEtiqueta(ctx, n.x, n.y - 56 * esc, n.nome, n.titulo ?? null, n.visual.cor)
    }
    for (const o of this.outros.values()) {
      desenharEtiqueta(ctx, o.x, o.y - 56, o.nick, `Nv ${o.nivel}`, o.visual.cor, true)
      if (o.emBatalha) {
        ctx.font = '14px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('⚔️', o.x, o.y - 76 + Math.sin(this.t * 6) * 2)
      }
    }
    desenharEtiqueta(ctx, e.x, e.y - 56, this.meuNome, `Nv ${this.meuNivel}`, this.meuVisual.cor)

    // balão de interação
    const a = this.alvo
    if (a && !this.pausado) {
      const by = a.tipo === 'ponto' ? a.y - 30 : a.y - 76 - (a.tipo === 'npc' ? 8 : 0)
      const bob = Math.sin(this.t * 5) * 2
      ctx.font = '700 10px Inter, system-ui, sans-serif'
      const w = ctx.measureText(a.rotulo).width + 30
      ctx.fillStyle = 'rgba(255,255,255,.96)'
      rr(ctx, a.x - w / 2, by - 18 + bob, w, 20, 10)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(a.x - 5, by + 2 + bob)
      ctx.lineTo(a.x + 5, by + 2 + bob)
      ctx.lineTo(a.x, by + 7 + bob)
      ctx.fill()
      ctx.fillStyle = '#16a34a'
      ctx.beginPath()
      ctx.arc(a.x - w / 2 + 11, by - 8 + bob, 7, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '900 9px Inter, system-ui, sans-serif'
      ctx.fillText('A', a.x - w / 2 + 11, by - 7.5 + bob)
      ctx.fillStyle = '#0b1530'
      ctx.font = '700 10px Inter, system-ui, sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(a.rotulo, a.x - w / 2 + 22, by - 7.5 + bob)
    }
  }
}
