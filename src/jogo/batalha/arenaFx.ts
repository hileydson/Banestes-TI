// Palco da batalha em canvas: sala de aula ao fundo, os dois lutadores, auras, esfera de energia,
// raio de giz com a câmera seguindo a ponta, impacto em câmera lenta com tremor, ondas de choque
// e o material escolar do atingido voando (livros, folhas, lápis). Estilo anime.
import { desenharPersonagem, rr, type Visual } from '../personagem'
import { hexA } from '../mundo'
import type { Lado } from './tipos'

type TipoParticula = 'faisca' | 'livro' | 'giz' | 'estrela' | 'pagina' | 'lapis' | 'brilho'

interface Particula {
  x: number
  y: number
  vx: number
  vy: number
  vida: number
  cor: string
  tam: number
  tipo: TipoParticula
  rot: number
  vr: number
  fase: number
}

interface Onda {
  x: number
  y: number
  r: number
  vel: number
  vida: number
  cor: string
  larg: number
}

interface Texto {
  x: number
  y: number
  txt: string
  vida: number
  cor: string
  rot: number
  esc: number
}

interface Golpe {
  de: Lado
  t: number // segundos (no tempo do jogo, que desacelera no impacto)
  ok: boolean
  bateu: boolean
  disparou: boolean
  terminou: boolean
  cb: CallbacksGolpe
}

export interface CallbacksGolpe {
  aoDisparar?(): void
  aoImpacto?(): void
  aoFim?(): void
}

const CARGA = 0.95 // s
const VIAGEM = 0.5 // s
const DEPOIS = 1.5 // s

const CORES_LIVRO = ['#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#db2777']
const ONOMATOPEIAS_OK = ['POW!', 'BOOM!', 'CRÍTICO!', 'KABOOM!', 'NA MOSCA!']
const ONOMATOPEIAS_ERRO = ['CONTRA-ATAQUE!', 'TOMA!', 'CRASH!', 'BAM!']

export class ArenaFx {
  private ctx: CanvasRenderingContext2D
  private raf = 0
  private t = 0
  private ult = 0
  private w = 0
  private h = 0
  private dpr = 1
  private ro: ResizeObserver
  private parts: Particula[] = []
  private ondas: Onda[] = []
  private textos: Texto[] = []
  private tremor = 0
  private tremorBase = 0
  private flash = 0
  private flashCor = '#fff'
  private cam = { x: 0.5, y: 0.55, z: 1 }
  private camAlvo = { x: 0.5, y: 0.55, z: 1 }
  private camVel = 4
  private golpe: Golpe | null = null
  private aura: Record<Lado, number> = { eu: 0.3, op: 0.3 }
  private recuo: Record<Lado, number> = { eu: 0, op: 0 }
  private tontura: Record<Lado, number> = { eu: 0, op: 0 }
  private lentidao = 1
  private linhasVel = 0
  private girando = 0 // sorteio da matéria: redemoinho no centro
  private corSorteio = '#fbbf24'
  tensao = 0
  focoBaixo = false // quando a questão ocupa a tela, os lutadores sobem

  constructor(
    private canvas: HTMLCanvasElement,
    private eu: Visual,
    private op: Visual,
    private corEu: string,
    private corOp: string
  ) {
    this.ctx = canvas.getContext('2d')!
    this.ro = new ResizeObserver(() => this.redim())
    this.ro.observe(canvas)
    this.redim()
    this.raf = requestAnimationFrame(this.quadro)
  }

  destruir() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
  }

  private redim() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1)
    this.w = this.canvas.clientWidth
    this.h = this.canvas.clientHeight
    this.canvas.width = Math.round(this.w * this.dpr)
    this.canvas.height = Math.round(this.h * this.dpr)
  }

  private pos(l: Lado) {
    const baseY = this.focoBaixo ? 0.36 : 0.62
    return { x: this.w * (l === 'eu' ? 0.24 : 0.76), y: this.h * baseY }
  }

  private escala() {
    return Math.max(1.6, Math.min(3.4, Math.min(this.w, this.h * 1.6) / 260))
  }

  private cor(l: Lado) {
    return l === 'eu' ? this.corEu : this.corOp
  }

  /** Ponto de onde sai o poder (na frente do peito) */
  private mao(l: Lado) {
    const p = this.pos(l)
    const esc = this.escala()
    return { x: p.x + (l === 'eu' ? 1 : -1) * 16 * esc, y: p.y - 20 * esc }
  }

  private mirar(x: number, y: number, z: number, vel = 4) {
    this.camAlvo = { x: x / this.w, y: y / this.h, z }
    this.camVel = vel
  }

  /** Entrada: linhas de velocidade e flash */
  intro() {
    this.linhasVel = 1
    this.flash = 1
    this.flashCor = '#fff'
    this.tremor = 0.6
    for (const l of ['eu', 'op'] as Lado[]) {
      const p = this.pos(l)
      this.explodir(p.x, p.y - 40, this.cor(l), 40, 'estrela')
      this.onda(p.x, p.y - 30, this.cor(l), 1.2)
    }
  }

  /** Sorteio da matéria: câmera mergulha no centro e um redemoinho de energia gira */
  sortear() {
    this.girando = 1
    this.mirar(this.w / 2, this.h * 0.42, 1.7, 3)
    this.linhasVel = 0.9
    this.tremorBase = 0.08
  }

  /** Matéria escolhida: explosão da cor dela no centro */
  sorteado(cor: string) {
    this.girando = 0
    this.tremorBase = 0
    this.corSorteio = cor
    const x = this.w / 2
    const y = this.h * 0.42
    this.flash = 0.8
    this.flashCor = cor
    this.tremor = 0.7
    this.onda(x, y, cor, 2)
    this.onda(x, y, '#fff', 1.4)
    this.explodir(x, y, cor, 60, 'estrela')
    this.explodir(x, y, '#fff', 30, 'brilho')
    this.mirar(this.w / 2, this.h * 0.5, 1.15, 2.5)
  }

  /** Golpe de quem marcou o ponto (ok = acertou; senão, o erro do outro vira contra-ataque) */
  atacar(de: Lado, ok: boolean, cb: CallbacksGolpe = {}) {
    this.golpe = { de, t: 0, ok, bateu: false, disparou: false, terminou: false, cb }
    this.aura[de] = 1.6
    const m = this.mao(de)
    this.mirar(m.x, m.y + 10, 1.95, 5)
    this.lentidao = 1
    this.girando = 0
  }

  /** Tempo esgotado: os dois ficam atordoados */
  atordoar() {
    this.tremor = 0.5
    this.flash = 0.5
    this.flashCor = '#94a3b8'
    for (const l of ['eu', 'op'] as Lado[]) {
      this.tontura[l] = 1
      const p = this.pos(l)
      this.texto(p.x, p.y - 70 * (this.escala() / 2.2), '???', '#cbd5e1', 0.8)
    }
    this.mirar(this.w / 2, this.h * 0.5, 1.2, 3)
    setTimeout(() => this.centralizar(), 1400)
  }

  vitoria(l: Lado | 'empate') {
    if (l === 'empate') return this.centralizar()
    const p = this.pos(l)
    this.mirar(p.x, p.y - 30, 1.5, 2.5)
    this.aura[l] = 1.8
    const perdedor: Lado = l === 'eu' ? 'op' : 'eu'
    this.tontura[perdedor] = 3
    for (let k = 0; k < 5; k++)
      setTimeout(() => {
        this.explodir(p.x, p.y - 60, this.cor(l), 30, 'estrela')
        this.onda(p.x, p.y - 40, this.cor(l), 1)
      }, k * 260)
  }

  /** Número de dano saltando de quem levou o golpe (batalha por sangue) */
  dano(l: Lado, n: number) {
    const p = this.pos(l)
    this.texto(p.x, p.y - 80 * (this.escala() / 2.2), `−${n}`, '#f87171', 1.3)
  }

  centralizar() {
    this.mirar(this.w / 2, this.h * 0.55, 1, 3)
  }

  private onda(x: number, y: number, cor: string, forca = 1) {
    this.ondas.push({ x, y, r: 6, vel: 420 * forca, vida: 1, cor, larg: 10 * forca })
  }

  private texto(x: number, y: number, txt: string, cor: string, esc = 1) {
    this.textos.push({ x, y, txt, vida: 1.3, cor, rot: (Math.random() - 0.5) * 0.4, esc })
  }

  private particula(x: number, y: number, tipo: TipoParticula, cor: string, v: number, ang?: number): Particula {
    const a = ang ?? Math.random() * Math.PI * 2
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, vida: 1, cor, tam: 2 + Math.random() * 4, tipo, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, fase: Math.random() * 6 }
  }

  private explodir(x: number, y: number, cor: string, n: number, tipo: TipoParticula) {
    for (let k = 0; k < n; k++) this.parts.push(this.particula(x, y, tipo, cor, 80 + Math.random() * 320))
  }

  /** O material do atingido voa para trás (para longe de quem atacou) */
  private materialVoando(x: number, y: number, paraDireita: boolean) {
    const base = paraDireita ? -0.35 : Math.PI + 0.35
    const esc = this.escala() / 2.2
    for (let k = 0; k < 9; k++) {
      const p = this.particula(x, y, 'livro', CORES_LIVRO[k % CORES_LIVRO.length], (260 + Math.random() * 380) * esc, base + (Math.random() - 0.5) * 1.8 - (paraDireita ? 0.4 : -0.4))
      p.vy -= 260 * esc
      p.tam = 1
      this.parts.push(p)
    }
    for (let k = 0; k < 16; k++) {
      const p = this.particula(x, y, 'pagina', '#f8fafc', (160 + Math.random() * 340) * esc, base + (Math.random() - 0.5) * 2.4)
      p.vy -= 200 * esc
      this.parts.push(p)
    }
    for (let k = 0; k < 6; k++) {
      const p = this.particula(x, y, 'lapis', '#facc15', (300 + Math.random() * 300) * esc, base + (Math.random() - 0.5) * 1.6)
      p.vy -= 220 * esc
      this.parts.push(p)
    }
  }

  private quadro = (agora: number) => {
    this.raf = requestAnimationFrame(this.quadro)
    const dtReal = Math.min(0.05, (agora - (this.ult || agora)) / 1000)
    this.ult = agora
    const dt = dtReal * this.lentidao
    this.t += dt
    this.atualizar(dt, dtReal)
    this.desenhar()
  }

  private atualizar(dt: number, dtReal: number) {
    const k = Math.min(1, dtReal * this.camVel)
    this.cam.x += (this.camAlvo.x - this.cam.x) * k
    this.cam.y += (this.camAlvo.y - this.cam.y) * k
    this.cam.z += (this.camAlvo.z - this.cam.z) * k
    this.tremor = Math.max(this.tremorBase, this.tremor - dtReal * 1.4)
    this.flash = Math.max(0, this.flash - dtReal * 2.5)
    this.linhasVel = Math.max(this.girando ? 0.7 : 0, this.linhasVel - dtReal * 0.5)
    this.lentidao += (1 - this.lentidao) * Math.min(1, dtReal * 2.2)
    for (const l of ['eu', 'op'] as Lado[]) {
      this.aura[l] += (0.3 + this.tensao * 0.4 - this.aura[l]) * Math.min(1, dtReal * 1.2)
      this.recuo[l] *= Math.pow(0.03, dt)
      this.tontura[l] = Math.max(0, this.tontura[l] - dt)
    }

    // redemoinho do sorteio
    if (this.girando) {
      const cx = this.w / 2
      const cy = this.h * 0.42
      for (let n = 0; n < 3; n++) {
        const a = Math.random() * Math.PI * 2
        const r = Math.min(this.w, this.h) * (0.25 + Math.random() * 0.15)
        const p = this.particula(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6, Math.random() < 0.3 ? 'estrela' : 'faisca', CORES_LIVRO[Math.floor(Math.random() * CORES_LIVRO.length)], 0)
        // velocidade tangencial + para dentro
        p.vx = -Math.sin(a) * 260 - Math.cos(a) * 120
        p.vy = Math.cos(a) * 160 - Math.sin(a) * 80
        p.vida = 0.8
        this.parts.push(p)
      }
    }

    const g = this.golpe
    if (g) this.atualizarGolpe(g, dt)

    for (const p of this.parts) {
      if (p.tipo === 'pagina') {
        p.vx *= Math.pow(0.15, dt)
        p.vy = Math.min(p.vy + 140 * dt, 90)
        p.x += Math.sin(this.t * 5 + p.fase) * 40 * dt
      } else {
        const grav = p.tipo === 'livro' || p.tipo === 'lapis' ? 900 : p.tipo === 'brilho' ? 0 : 220
        p.vy += grav * dt
        p.vx *= Math.pow(p.tipo === 'livro' || p.tipo === 'lapis' ? 0.7 : 0.4, dt)
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      // livros e lápis quicam no chão
      const chao = this.h * (this.focoBaixo ? 0.38 : 0.66)
      if ((p.tipo === 'livro' || p.tipo === 'lapis') && p.y > chao && p.vy > 0) {
        p.y = chao
        p.vy *= -0.35
        p.vx *= 0.6
        p.vr *= 0.5
      }
      p.vida -= dt * (p.tipo === 'livro' || p.tipo === 'lapis' ? 0.45 : p.tipo === 'pagina' ? 0.4 : p.tipo === 'brilho' ? 1.6 : 1.1)
      p.rot += dt * p.vr
    }
    this.parts = this.parts.filter((p) => p.vida > 0)
    if (this.parts.length > 600) this.parts.splice(0, this.parts.length - 600)
    for (const o of this.ondas) {
      o.r += o.vel * dt
      o.vel *= Math.pow(0.2, dt)
      o.vida -= dt * 1.6
    }
    this.ondas = this.ondas.filter((o) => o.vida > 0)
    for (const tx of this.textos) tx.vida -= dtReal * 0.9
    this.textos = this.textos.filter((tx) => tx.vida > 0)
  }

  private pontaDoRaio(g: Golpe) {
    const alvo: Lado = g.de === 'eu' ? 'op' : 'eu'
    const m = this.mao(g.de)
    const pb = this.pos(alvo)
    const f = Math.max(0, Math.min(1, (g.t - CARGA) / VIAGEM))
    const e = f * f * (3 - 2 * f) // acelera e chega com tudo
    const bx = pb.x
    const by = pb.y - 22 * this.escala()
    // leve arco no caminho
    return { x: m.x + (bx - m.x) * e, y: m.y + (by - m.y) * e - Math.sin(e * Math.PI) * 30, f }
  }

  private atualizarGolpe(g: Golpe, dt: number) {
    g.t += dt
    const alvo: Lado = g.de === 'eu' ? 'op' : 'eu'
    const m = this.mao(g.de)
    const pb = this.pos(alvo)
    const cor = this.cor(g.de)
    const esc = this.escala()

    if (g.t < CARGA) {
      // carga: energia convergindo para a mão, tremor crescendo
      const f = g.t / CARGA
      this.tremorBase = 0.05 + f * 0.25
      for (let n = 0; n < 3; n++) {
        const a = Math.random() * Math.PI * 2
        const r = (50 + Math.random() * 60) * (esc / 2.2)
        const p = this.particula(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r, Math.random() < 0.25 ? 'brilho' : 'faisca', Math.random() < 0.5 ? cor : '#fff', 0)
        p.vx = -Math.cos(a) * r * 3
        p.vy = -Math.sin(a) * r * 3
        p.vida = 0.35
        this.parts.push(p)
      }
      if (Math.random() < dt * 6) this.onda(m.x, m.y, cor, 0.35)
    } else if (!g.disparou) {
      g.disparou = true
      this.tremorBase = 0
      this.tremor = 0.6
      this.flash = 0.35
      this.flashCor = cor
      this.linhasVel = 1
      this.onda(m.x, m.y, '#fff', 0.8)
      g.cb.aoDisparar?.()
    }

    if (g.t >= CARGA && !g.bateu) {
      // a câmera vai colada na ponta do poder
      const p = this.pontaDoRaio(g)
      this.mirar(p.x, p.y, 2.15, 14)
      for (let n = 0; n < 4; n++) {
        const q = this.particula(p.x, p.y, Math.random() < 0.5 ? 'giz' : 'faisca', Math.random() < 0.5 ? cor : '#fff', 60 + Math.random() * 120)
        q.vida = 0.6
        this.parts.push(q)
      }
      if (p.f >= 1) this.impacto(g, alvo, pb, cor, esc)
    }

    if (g.bateu && !g.terminou && g.t > CARGA + VIAGEM + DEPOIS) {
      g.terminou = true
      this.golpe = null
      this.centralizar()
      g.cb.aoFim?.()
    } else if (g.bateu && g.t > CARGA + VIAGEM + DEPOIS * 0.55) {
      this.mirar(this.w / 2, this.h * 0.55, 1.08, 2.5)
    }
  }

  private impacto(g: Golpe, alvo: Lado, pb: { x: number; y: number }, cor: string, esc: number) {
    g.bateu = true
    const hx = pb.x
    const hy = pb.y - 22 * esc
    this.lentidao = 0.06 // "hit stop" e câmera lenta
    this.tremor = 1.6
    this.flash = 1
    this.flashCor = g.ok ? '#fff' : '#fecaca'
    this.recuo[alvo] = 1
    this.tontura[alvo] = 2.2
    this.onda(hx, hy, '#fff', 1.6)
    this.onda(hx, hy, cor, 2.4)
    this.onda(hx, pb.y, hexA(cor, 0.8), 3)
    this.explodir(hx, hy, '#fef9c3', 50, 'faisca')
    this.explodir(hx, hy, cor, 30, 'giz')
    this.explodir(hx, hy, '#fff', 14, 'brilho')
    this.materialVoando(hx, hy, alvo === 'op')
    const lista = g.ok ? ONOMATOPEIAS_OK : ONOMATOPEIAS_ERRO
    this.texto(hx + (alvo === 'op' ? -1 : 1) * 30 * esc, hy - 30 * esc, lista[Math.floor(Math.random() * lista.length)], cor, 1.2)
    this.mirar(hx, hy, 2.3, 9)
    g.cb.aoImpacto?.()
  }

  private desenhar() {
    const ctx = this.ctx
    const { w, h } = this
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    // câmera: zoom em direção ao foco, trazendo-o para o centro da tela conforme aproxima
    const z = this.cam.z
    const s = Math.max(0, Math.min(1, (z - 1) / 0.45))
    const fx = this.cam.x * w
    const fy = this.cam.y * h
    const tx = fx - (fx + (w / 2 - fx) * s) / z
    const ty = fy - (fy + (h / 2 - fy) * s) / z
    const tr = this.tremor * 16
    ctx.save()
    ctx.translate((Math.random() - 0.5) * tr, (Math.random() - 0.5) * tr)
    ctx.rotate((Math.random() - 0.5) * this.tremor * 0.012)
    ctx.scale(z, z)
    ctx.translate(-tx, -ty)
    this.fundo()
    const esc = this.escala()

    // ondas de choque no chão e no ar
    for (const o of this.ondas) {
      ctx.strokeStyle = hexA(o.cor, Math.max(0, o.vida) * 0.8)
      ctx.lineWidth = o.larg * Math.max(0.2, o.vida)
      ctx.beginPath()
      ctx.ellipse(o.x, o.y, o.r, o.r * 0.55, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    // redemoinho do sorteio
    if (this.girando) this.redemoinho()

    // auras
    for (const l of ['eu', 'op'] as Lado[]) {
      const p = this.pos(l)
      const cor = this.cor(l)
      const a = this.aura[l]
      const pul = 1 + Math.sin(this.t * (6 + this.tensao * 8)) * 0.08
      const g = ctx.createRadialGradient(p.x, p.y - 20 * esc, 4, p.x, p.y - 20 * esc, 60 * esc * pul * Math.max(0.6, a))
      g.addColorStop(0, hexA(cor, 0.55 * Math.min(1, a)))
      g.addColorStop(1, hexA(cor, 0))
      ctx.fillStyle = g
      ctx.fillRect(p.x - 90 * esc, p.y - 110 * esc, 180 * esc, 140 * esc)
      if (a > 0.5) {
        const n = a > 1.2 ? 12 : 7
        for (let k = 0; k < n; k++) {
          const alt = 70 * esc * Math.min(1.4, a)
          const fase = (this.t * 110 + k * 37) % alt
          const fx2 = p.x + Math.sin(this.t * 7 + k * 1.7) * 18 * esc
          const fy2 = p.y - fase
          ctx.fillStyle = hexA(k % 3 === 0 ? '#fff' : cor, 0.4 * (1 - fase / alt))
          ctx.beginPath()
          ctx.ellipse(fx2, fy2, 2.2 * esc, 5 * esc, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    // esfera de energia + raio
    const g = this.golpe
    if (g) this.desenharGolpe(g, esc)

    // lutadores (o atingido recua, inclina e fica tonto)
    for (const l of ['eu', 'op'] as Lado[]) {
      const p = this.pos(l)
      const dirFora = l === 'eu' ? -1 : 1
      const rec = this.recuo[l] * 46 * dirFora
      const flutua = Math.sin(this.t * 2 + (l === 'eu' ? 0 : 1.5)) * 3
      ctx.save()
      ctx.translate(p.x + rec, p.y + flutua)
      ctx.rotate(this.recuo[l] * 0.45 * dirFora + (this.tontura[l] > 0 ? Math.sin(this.t * 9) * 0.06 * Math.min(1, this.tontura[l]) : 0))
      desenharPersonagem(ctx, 0, 0, l === 'eu' ? this.eu : this.op, { dir: l === 'eu' ? 'dir' : 'esq', passo: 0, mov: false, t: this.t }, esc)
      ctx.restore()
      if (this.tontura[l] > 0) this.estrelinhas(p.x + rec, p.y - 50 * esc, esc, Math.min(1, this.tontura[l]))
    }
    this.particulas(esc)
    this.onomatopeias(esc)
    ctx.restore()

    // linhas de velocidade (tela toda)
    const linhas = Math.max(this.linhasVel, g && g.t > CARGA * 0.6 && !g.bateu ? 0.8 : 0)
    if (linhas > 0) {
      ctx.save()
      ctx.strokeStyle = `rgba(255,255,255,${0.35 * linhas})`
      ctx.lineWidth = 2
      const cx = w / 2
      const cy = h / 2
      for (let k = 0; k < 56; k++) {
        const ang = (k / 56) * Math.PI * 2 + this.t * 0.4
        const r0 = Math.max(w, h) * (0.32 + ((k * 37) % 10) / 40)
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0)
        ctx.lineTo(cx + Math.cos(ang) * r0 * 2, cy + Math.sin(ang) * r0 * 2)
        ctx.stroke()
      }
      ctx.restore()
    }
    // faixas de cinema na câmera lenta
    if (this.lentidao < 0.7) {
      const a = (0.7 - this.lentidao) / 0.7
      ctx.fillStyle = `rgba(0,0,0,${0.85 * a})`
      ctx.fillRect(0, 0, w, h * 0.09 * a)
      ctx.fillRect(0, h - h * 0.09 * a, w, h * 0.09 * a)
    }
    // vinheta de tensão
    if (this.tensao > 0.6) {
      const a = (this.tensao - 0.6) * (0.5 + 0.5 * Math.sin(this.t * 8))
      const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75)
      vg.addColorStop(0, 'rgba(220,38,38,0)')
      vg.addColorStop(1, `rgba(220,38,38,${a * 0.6})`)
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, w, h)
    }
    if (this.flash > 0) {
      ctx.fillStyle = hexA(this.flashCor, this.flash * 0.7)
      ctx.fillRect(0, 0, w, h)
    }
  }

  private desenharGolpe(g: Golpe, esc: number) {
    const ctx = this.ctx
    const cor = this.cor(g.de)
    const m = this.mao(g.de)
    const k = esc / 2.2
    // esfera crescendo na carga (some depois que o raio sai)
    if (!g.bateu) {
      const f = Math.min(1, g.t / CARGA)
      const r = (6 + f * 18) * k * (1 + Math.sin(this.t * 40) * 0.08)
      const gr = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, r * 3)
      gr.addColorStop(0, '#fff')
      gr.addColorStop(0.3, hexA(cor, 0.9))
      gr.addColorStop(1, hexA(cor, 0))
      ctx.fillStyle = gr
      ctx.beginPath()
      ctx.arc(m.x, m.y, r * 3, 0, Math.PI * 2)
      ctx.fill()
      // raios elétricos em volta
      if (g.t < CARGA) {
        ctx.strokeStyle = hexA('#fff', 0.9)
        ctx.lineWidth = 1.6
        for (let n = 0; n < 3; n++) {
          const a0 = Math.random() * Math.PI * 2
          ctx.beginPath()
          let x = m.x
          let y = m.y
          ctx.moveTo(x, y)
          for (let s = 0; s < 5; s++) {
            x += Math.cos(a0 + (Math.random() - 0.5) * 1.6) * r * 0.7
            y += Math.sin(a0 + (Math.random() - 0.5) * 1.6) * r * 0.7
            ctx.lineTo(x, y)
          }
          ctx.stroke()
        }
      }
    }
    // raio de giz até a ponta
    if (g.t >= CARGA && (!g.bateu || g.t < CARGA + VIAGEM + 0.25)) {
      const p = this.pontaDoRaio(g)
      const larg = (16 + Math.sin(this.t * 60) * 4) * k
      const some = g.bateu ? Math.max(0, 1 - (g.t - CARGA - VIAGEM) / 0.25) : 1
      ctx.save()
      ctx.globalAlpha = some
      ctx.lineCap = 'round'
      ctx.strokeStyle = hexA(cor, 0.45)
      ctx.lineWidth = larg * 3
      ctx.beginPath()
      ctx.moveTo(m.x, m.y)
      ctx.quadraticCurveTo((m.x + p.x) / 2, Math.min(m.y, p.y) - 30 * p.f, p.x, p.y)
      ctx.stroke()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = larg
      ctx.stroke()
      // cabeça do raio
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, larg * 3)
      gr.addColorStop(0, '#fff')
      gr.addColorStop(0.4, hexA(cor, 0.9))
      gr.addColorStop(1, hexA(cor, 0))
      ctx.fillStyle = gr
      ctx.beginPath()
      ctx.arc(p.x, p.y, larg * 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  private redemoinho() {
    const ctx = this.ctx
    const cx = this.w / 2
    const cy = this.h * 0.42
    const R = Math.min(this.w, this.h) * 0.32
    ctx.save()
    ctx.translate(cx, cy)
    for (let k = 0; k < 3; k++) {
      ctx.rotate(this.t * (2 + k) * (k % 2 ? -1 : 1) * 0.6)
      ctx.strokeStyle = hexA(CORES_LIVRO[(k * 2) % CORES_LIVRO.length], 0.35)
      ctx.lineWidth = 6 - k
      ctx.beginPath()
      ctx.ellipse(0, 0, R * (0.6 + k * 0.18), R * (0.6 + k * 0.18) * 0.55, 0, 0, Math.PI * 1.4)
      ctx.stroke()
    }
    ctx.restore()
    const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, R)
    gr.addColorStop(0, 'rgba(255,255,255,.35)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gr
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, Math.PI * 2)
    ctx.fill()
  }

  private estrelinhas(x: number, y: number, esc: number, a: number) {
    const ctx = this.ctx
    ctx.save()
    ctx.globalAlpha = a
    for (let k = 0; k < 3; k++) {
      const ang = this.t * 5 + (k * Math.PI * 2) / 3
      const sx = x + Math.cos(ang) * 14 * esc * 0.6
      const sy = y + Math.sin(ang) * 4 * esc * 0.6
      ctx.fillStyle = '#fde047'
      ctx.beginPath()
      for (let p = 0; p < 5; p++) {
        const b = (p / 5) * Math.PI * 2 + this.t * 3
        ctx.lineTo(sx + Math.cos(b) * 4 * esc * 0.6, sy + Math.sin(b) * 4 * esc * 0.6)
        ctx.lineTo(sx + Math.cos(b + 0.6) * 1.6 * esc * 0.6, sy + Math.sin(b + 0.6) * 1.6 * esc * 0.6)
      }
      ctx.fill()
    }
    ctx.restore()
  }

  private onomatopeias(esc: number) {
    const ctx = this.ctx
    for (const t of this.textos) {
      const entra = Math.min(1, (1.3 - t.vida) * 6)
      // tamanho estável na tela, mesmo com a câmera em zoom
      const s = ((0.4 + entra * 0.6 + Math.max(0, 0.3 - (1.3 - t.vida)) * 1.5) * t.esc * Math.min(1.4, esc / 2.2) * 1.3) / Math.max(1, this.cam.z)
      ctx.save()
      ctx.translate(t.x, t.y - (1.3 - t.vida) * 20)
      ctx.rotate(t.rot)
      ctx.scale(s, s)
      ctx.globalAlpha = Math.min(1, t.vida * 1.6)
      ctx.font = '900 34px "Space Grotesk", Inter, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 9
      ctx.strokeStyle = '#0b1020'
      ctx.strokeText(t.txt, 0, 0)
      ctx.fillStyle = '#fde047'
      ctx.fillText(t.txt, 0, 0)
      ctx.lineWidth = 2
      ctx.strokeStyle = t.cor
      ctx.strokeText(t.txt, 0, 0)
      ctx.restore()
    }
  }

  private fundo() {
    const ctx = this.ctx
    const { w, h } = this
    // parede da sala de aula
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#13234f')
    g.addColorStop(0.55, '#1c2f66')
    g.addColorStop(0.551, '#3b2a1e')
    g.addColorStop(1, '#22170f')
    ctx.fillStyle = g
    ctx.fillRect(-w, -h, w * 3, h * 3)
    // tábuas do chão
    ctx.strokeStyle = 'rgba(0,0,0,.25)'
    ctx.lineWidth = 1
    for (let k = -10; k < 30; k++) {
      ctx.beginPath()
      ctx.moveTo(w / 2 + k * 60 - 600, h)
      ctx.lineTo(w / 2 + (k - 10) * 20, h * 0.55)
      ctx.stroke()
    }
    // quadro-negro
    const qw = Math.min(w * 0.6, 640)
    const qx = w / 2 - qw / 2
    const qy = h * 0.08
    const qh = h * 0.3
    ctx.fillStyle = '#6b3f1d'
    rr(ctx, qx - 8, qy - 8, qw + 16, qh + 16, 6)
    ctx.fill()
    ctx.fillStyle = '#123b2a'
    ctx.fillRect(qx, qy, qw, qh)
    ctx.fillStyle = 'rgba(255,255,255,.07)'
    ctx.font = `600 ${Math.max(14, qh * 0.14)}px Caveat, cursive`
    ctx.textAlign = 'left'
    ;['a² + b² = c²', 'SELECT * FROM saber;', 'J = C·i·t', 'crase: a + a = à', 'H₀: μ = 0'].forEach((s, k) => {
      ctx.fillText(s, qx + 20 + (k % 2) * qw * 0.5, qy + qh * 0.25 + Math.floor(k / 2) * qh * 0.28)
    })
    // estantes laterais
    for (const lado of [0, 1]) {
      const x = lado ? w * 0.86 : w * 0.02
      const ew = w * 0.12
      ctx.fillStyle = '#4a2a12'
      ctx.fillRect(x, h * 0.12, ew, h * 0.43)
      for (let s = 0; s < 4; s++) {
        const sy = h * 0.14 + s * h * 0.1
        for (let b = 0; b < 8; b++) {
          ctx.fillStyle = CORES_LIVRO[(b * 7 + s * 3 + lado) % 6]
          ctx.fillRect(x + 4 + (b * (ew - 8)) / 8, sy + (b % 3) * 2, (ew - 8) / 8 - 1, h * 0.08 - (b % 3) * 2)
        }
      }
    }
    // livros flutuando (fundo)
    for (let k = 0; k < 6; k++) {
      const bx = ((k * 173 + this.t * 12) % (w + 100)) - 50
      const by = h * 0.42 + Math.sin(this.t + k) * 14 - (k % 3) * 22
      ctx.save()
      ctx.translate(bx, by)
      ctx.rotate(Math.sin(this.t * 0.8 + k) * 0.3)
      ctx.globalAlpha = 0.35
      ctx.fillStyle = ['#f59e0b', '#60a5fa', '#f472b6', '#34d399'][k % 4]
      ctx.fillRect(-10, -7, 20, 14)
      ctx.fillStyle = '#fff'
      ctx.fillRect(-1, -7, 2, 14)
      ctx.restore()
    }
    // círculo da arena no chão
    ctx.strokeStyle = 'rgba(251,191,36,.35)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(w / 2, h * (this.focoBaixo ? 0.38 : 0.64), w * 0.42, h * 0.07, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  private particulas(esc: number) {
    const ctx = this.ctx
    const k = esc / 2.2
    for (const p of this.parts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.vida * 1.5))
      if (p.tipo === 'livro') {
        // livro aberto batendo as capas
        const abre = Math.abs(Math.sin(this.t * 10 + p.fase))
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.scale(k * 1.4, k * 1.4)
        ctx.fillStyle = p.cor
        ctx.fillRect(-9 - abre * 3, -6, 9, 12)
        ctx.fillRect(0, -6, 9 + abre * 3, 12)
        ctx.fillStyle = '#fff'
        ctx.fillRect(-7 - abre * 2, -4.5, 7, 9)
        ctx.fillRect(0, -4.5, 7 + abre * 2, 9)
        ctx.strokeStyle = 'rgba(0,0,0,.25)'
        ctx.lineWidth = 0.6
        for (let l = -2; l <= 2; l += 2) {
          ctx.beginPath()
          ctx.moveTo(-6, l)
          ctx.lineTo(-1, l)
          ctx.moveTo(1, l)
          ctx.lineTo(6, l)
          ctx.stroke()
        }
        ctx.restore()
      } else if (p.tipo === 'pagina') {
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot * 0.3)
        ctx.scale(Math.sin(this.t * 6 + p.fase) * k * 1.2, k * 1.2)
        ctx.fillStyle = '#f8fafc'
        ctx.fillRect(-6, -8, 12, 16)
        ctx.fillStyle = 'rgba(96,165,250,.6)'
        for (let l = -5; l <= 5; l += 3) ctx.fillRect(-4.5, l, 9, 0.8)
        ctx.restore()
      } else if (p.tipo === 'lapis') {
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.scale(k * 1.3, k * 1.3)
        ctx.fillStyle = '#facc15'
        ctx.fillRect(-10, -2, 16, 4)
        ctx.fillStyle = '#f472b6'
        ctx.fillRect(-13, -2, 3, 4)
        ctx.fillStyle = '#fde68a'
        ctx.beginPath()
        ctx.moveTo(6, -2)
        ctx.lineTo(11, 0)
        ctx.lineTo(6, 2)
        ctx.fill()
        ctx.fillStyle = '#111'
        ctx.fillRect(9.5, -0.6, 1.5, 1.2)
        ctx.restore()
      } else if (p.tipo === 'estrela') {
        ctx.fillStyle = p.cor
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.beginPath()
        for (let s = 0; s < 5; s++) {
          const a = (s / 5) * Math.PI * 2
          ctx.lineTo(Math.cos(a) * p.tam * 1.6, Math.sin(a) * p.tam * 1.6)
          ctx.lineTo(Math.cos(a + 0.6) * p.tam * 0.6, Math.sin(a + 0.6) * p.tam * 0.6)
        }
        ctx.fill()
        ctx.restore()
      } else if (p.tipo === 'brilho') {
        const r = p.tam * 3 * k
        ctx.strokeStyle = p.cor
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(p.x - r, p.y)
        ctx.lineTo(p.x + r, p.y)
        ctx.moveTo(p.x, p.y - r)
        ctx.lineTo(p.x, p.y + r)
        ctx.stroke()
      } else {
        ctx.fillStyle = p.cor
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.tam * (p.tipo === 'giz' ? 1.3 : 1) * Math.max(0.7, k), 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
  }
}
