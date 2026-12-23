// Motor do Super Banestes Bros: plataforma 2D de lado, em um <canvas> com requestAnimationFrame.
// Física com passo fixo (pulo mais alto segurando o botão, tempo de "coiote" e pulo guardado),
// câmera que olha para frente, fundo em camadas (paralaxe) de cada tema, inimigos que vagam e às
// vezes perseguem, blocos de livro, molas, plataformas móveis, espinhos, arma com mira, drops,
// portões da arena do chefe e a descida da bandeira até a agência no fim da fase.
import type { Entrada } from '../entrada'
import { desenharPersonagem, desenharEtiqueta, rr, type Visual } from '../personagem'
import { hexA } from '../mundo'
import { desenharMonstro } from './monstros'
import { SOLIDOS, Tile, TS, type Fase, type InimigoDef } from './fases'
import type { ItemId } from './itens'

const GRAV = 2100
// Pulo com altura pelo tempo do botão: sai com PULO e, enquanto o botão fica apertado (até
// PULO_SEGURA segundos), a gravidade pesa só FLUTUA. Soltou antes, a subida é cortada em PULO_SOLTO.
// Toque rápido ≈ 1 bloco; segurando tudo ≈ 4,7 blocos (correndo, um pouco mais).
const PULO = 540
const PULO_CORRIDA = 40 // extra na velocidade máxima de corrida
const PULO_SEGURA = 0.25
const FLUTUA = 0.3
const PULO_SOLTO = 380
const MOLA = 1080
const VEL = 235
const ACEL_CHAO = 1600
const ACEL_AR = 1050
const ATRITO = 2000
const QUEDA_MAX = 950
const COIOTE = 0.1
const BUFFER = 0.13
const PASSO = 1 / 120

export interface InimigoVivo extends InimigoDef {
  id: number
  vx: number
  vy: number
  dir: 1 | -1
  noChao: boolean
  casaX: number
  casaY: number
  estado: 'vagando' | 'perseguindo'
  timer: number
  atordoado: number
  morrendo: number // >0: animação de sumir
  vivo: boolean
  alerta: number
  curioso: boolean // às vezes vai atrás do jogador, às vezes não
  bote: number // >0: investida rápida quando está quase encostando
  vidaMax: number
  passo: number
  hw: number
  h: number
  vel: number
}

export interface Drop {
  x: number
  y: number
  vx: number
  vy: number
  id: ItemId
  t: number
  pego: boolean
  noChao: boolean
}

export interface EventosMotor {
  aoEncostar(i: InimigoVivo): void
  aoLivro(qtd: number): void
  aoItem(id: ItemId): void
  aoCair(): void
  aoEspinho(): void
  aoChefe(i: InimigoVivo): void
  aoTiro(acertou: InimigoVivo | null): void
  aoBandeira(pct: number, topo: boolean): void
  aoFimFase(): void
  aoCheckpoint(): void
}

interface Particula {
  x: number
  y: number
  vx: number
  vy: number
  vida: number
  max: number
  cor: string
  tam: number
  tipo: 'poeira' | 'faisca' | 'estrela' | 'fogo' | 'livro' | 'brilho'
  g: number
}

interface Popup {
  x: number
  y: number
  txt: string
  cor: string
  vida: number
}

interface Pop {
  x: number
  y: number
  vy: number
  vida: number
}

export class MotorSbb {
  private ctx: CanvasRenderingContext2D
  private raf = 0
  private ult = 0
  private acum = 0
  t = 0
  private dpr = 1
  private cssW = 0
  private cssH = 0
  private z = 1
  private ro: ResizeObserver
  private tiles: Uint8Array
  private sprites = new Map<string, HTMLCanvasElement>()
  private bump = new Map<number, number>() // bloco batido (animação)
  pausado = false
  armaEquipada = false
  mirando = false
  private angulo = 0
  private tempoLento = 1
  eventos: Partial<EventosMotor> = {}

  // jogador
  eu = { x: 0, y: 0, vx: 0, vy: 0, dir: 1 as 1 | -1, noChao: false, passo: 0, invul: 0, coiote: 0, buffer: 0, segurava: false, sobre: -1, squash: 0, impulso: 0, pulando: false }
  private seguro = { x: 0, y: 0 }
  private checkpointPego = false
  inimigos: InimigoVivo[] = []
  private livros: { x: number; y: number; pego: boolean; f: number }[] = []
  private drops: Drop[] = []
  private parts: Particula[] = []
  private popups: Popup[] = []
  private pops: Pop[] = []
  private balas: { x: number; y: number; vx: number; vy: number; vida: number; bateu?: boolean; acabou?: boolean }[] = []
  private molas: { x: number; y: number; comp: number }[] = []
  private moveis: { x0: number; y0: number; x: number; y: number; w: number; eixo: 'x' | 'y'; amp: number; vel: number; fase: number; dx: number; dy: number }[] = []
  private entradaFechada = false
  private chefeVivo = true
  private chefeAvisado = false
  private cam = { x: 0, y: 0 }
  private fim: null | { etapa: 'descendo' | 'andando' | 'festa'; t: number; bandeiraY: number; pct: number } = null
  /** entrando/saindo de um cano-passagem */
  private warp: null | { etapa: 'entrando' | 'saindo'; t: number; de: { x: number; y: number }; para: { x: number; y: number }; tipo: 'sala' | 'atalho' | 'volta' } = null
  private camPula = true // câmera vai direto ao alvo (começo da fase e depois de um cano)
  private fogos: { x: number; y: number; vy: number; cor: string; t: number; estourou: boolean }[] = []
  tempo = 0 // segundos jogados na fase

  constructor(
    private canvas: HTMLCanvasElement,
    private entrada: Entrada,
    public fase: Fase,
    public visual: Visual,
    public nome: string,
    private materia: string
  ) {
    this.ctx = canvas.getContext('2d')!
    this.tiles = fase.tiles.slice()
    this.ro = new ResizeObserver(() => this.redim())
    this.ro.observe(canvas)
    this.redim()
    this.eu.x = fase.inicio.x
    this.eu.y = fase.inicio.y
    this.seguro = { ...fase.inicio }
    this.livros = fase.livros.map((l, i) => ({ ...l, pego: false, f: i * 0.7 }))
    this.molas = fase.molas.map((m) => ({ x: (m.x + 0.5) * TS, y: m.y * TS, comp: 0 }))
    this.moveis = fase.moveis.map((m) => ({ ...m, x0: m.x, y0: m.y, dx: 0, dy: 0 }))
    let id = 1
    this.inimigos = fase.inimigos.map((d) => {
      const tam = d.def.visual.tam ?? 1
      return {
        ...d,
        id: id++,
        vx: 0,
        vy: 0,
        dir: Math.random() < 0.5 ? 1 : -1,
        noChao: false,
        casaX: d.x,
        casaY: d.y,
        estado: 'vagando',
        timer: Math.random() * 2,
        atordoado: 0,
        morrendo: 0,
        vivo: true,
        alerta: 0,
        curioso: d.chefe ? true : Math.random() < (d.comp === 'perseguidor' ? 0.9 : d.comp === 'andarilho' ? 0.6 : 0.7),
        bote: 0,
        vidaMax: d.vida,
        passo: Math.random() * 6,
        hw: 11 * tam,
        h: 30 * tam,
        vel: (d.comp === 'perseguidor' ? 62 : 50) + Math.random() * 25 + fase.n * 3.5 + (d.chefe ? 30 : 0)
      }
    })
    this.cam.x = Math.max(0, this.eu.x - 200)
    this.prepararSprites()
    this.raf = requestAnimationFrame(this.quadro)
  }

  destruir() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
  }

  private redim() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.cssW = this.canvas.clientWidth
    this.cssH = this.canvas.clientHeight
    this.canvas.width = Math.round(this.cssW * this.dpr)
    this.canvas.height = Math.round(this.cssH * this.dpr)
    // ~13 blocos de altura; no celular em pé, pelo menos 14 de largura
    this.z = Math.max(0.55, Math.min(this.cssH / (13 * TS), this.cssW / (14 * TS)))
  }

  get vw() {
    return this.cssW / this.z
  }
  get vh() {
    return this.cssH / this.z
  }

  /* ---------------- tiles ---------------- */
  private tile(tx: number, ty: number): number {
    const f = this.fase
    if (tx < 0 || tx >= f.w) return Tile.Pedra
    if (ty < 0 || ty >= f.h) return Tile.Vazio
    return this.tiles[ty * f.w + tx]
  }
  private solido(tx: number, ty: number): boolean {
    const t = this.tile(tx, ty)
    if (t === Tile.Portao) return tx === this.fase.arena.ini ? this.entradaFechada : this.chefeVivo
    return SOLIDOS.has(t)
  }

  /* ---------------- corpo genérico (jogador e inimigos no chão) ---------------- */
  private mover(c: { x: number; y: number; vx: number; vy: number; noChao: boolean }, hw: number, h: number, dt: number, cabeca?: (tx: number, ty: number) => void): { parede: boolean } {
    let parede = false
    c.x += c.vx * dt
    const r0 = Math.floor((c.y - h + 1) / TS)
    const r1 = Math.floor((c.y - 1) / TS)
    if (c.vx > 0) {
      const tx = Math.floor((c.x + hw) / TS)
      for (let ty = r0; ty <= r1; ty++)
        if (this.solido(tx, ty)) {
          c.x = tx * TS - hw - 0.01
          c.vx = 0
          parede = true
          break
        }
    } else if (c.vx < 0) {
      const tx = Math.floor((c.x - hw) / TS)
      for (let ty = r0; ty <= r1; ty++)
        if (this.solido(tx, ty)) {
          c.x = (tx + 1) * TS + hw + 0.01
          c.vx = 0
          parede = true
          break
        }
    }
    const antes = c.y
    c.vy = Math.min(c.vy + GRAV * dt, QUEDA_MAX)
    c.y += c.vy * dt
    c.noChao = false
    const c0 = Math.floor((c.x - hw + 2) / TS)
    const c1 = Math.floor((c.x + hw - 2) / TS)
    if (c.vy >= 0) {
      const ty = Math.floor(c.y / TS)
      for (let tx = c0; tx <= c1; tx++) {
        const t = this.tile(tx, ty)
        if (this.solido(tx, ty) || (t === Tile.Plat && antes <= ty * TS + 0.5)) {
          c.y = ty * TS
          c.vy = 0
          c.noChao = true
          break
        }
      }
      // plataformas móveis
      if (!c.noChao)
        for (const m of this.moveis)
          if (antes <= m.y - m.dy + 1 && c.y >= m.y && c.x + hw > m.x && c.x - hw < m.x + m.w * TS) {
            c.y = m.y
            c.vy = 0
            c.noChao = true
            if (c === this.eu) this.eu.sobre = this.moveis.indexOf(m)
            break
          }
    } else {
      const ty = Math.floor((c.y - h) / TS)
      // prefere o bloco bem em cima da cabeça
      const meio = Math.floor(c.x / TS)
      const ordem = [meio, c0, c1].filter((v, i, l) => l.indexOf(v) === i)
      for (const tx of ordem) {
        if (tx < c0 || tx > c1) continue
        if (this.solido(tx, ty)) {
          c.y = (ty + 1) * TS + h
          c.vy = 0
          cabeca?.(tx, ty)
          break
        }
      }
    }
    return { parede }
  }

  /* ---------------- loop ---------------- */
  private quadro = (agora: number) => {
    this.raf = requestAnimationFrame(this.quadro)
    const dt = Math.min(0.05, (agora - (this.ult || agora)) / 1000)
    this.ult = agora
    if (!this.pausado && this.mirando) this.ajustarMira(dt)
    if (!this.pausado) {
      this.tempoLento += ((this.mirando ? 0.22 : 1) - this.tempoLento) * Math.min(1, dt * 10)
      this.acum += dt * this.tempoLento
      let n = 0
      while (this.acum >= PASSO && n < 8) {
        this.passo(PASSO)
        this.acum -= PASSO
        n++
      }
      if (n >= 8) this.acum = 0
      if (!this.fim) this.tempo += dt
    }
    this.desenhar(dt)
  }

  private passo(dt: number) {
    this.t += dt
    this.atualizarMoveis(dt)
    if (this.fim) this.atualizarFim(dt)
    else this.atualizarJogador(dt)
    this.atualizarInimigos(dt)
    this.atualizarCoisas(dt)
  }

  private atualizarMoveis(dt: number) {
    for (const m of this.moveis) {
      const k = (1 - Math.cos(this.t * m.vel + m.fase)) / 2
      const nx = m.eixo === 'x' ? m.x0 + k * m.amp : m.x0
      const ny = m.eixo === 'y' ? m.y0 - k * m.amp : m.y0
      m.dx = nx - m.x
      m.dy = ny - m.y
      m.x = nx
      m.y = ny
    }
    void dt
  }

  /** Área (principal ou sala secreta) onde está um ponto x (px) */
  zonaDe(x: number) {
    const tx = x / TS
    return this.fase.zonas.find((z) => tx >= z.x0 && tx < z.x1) ?? this.fase.zonas[0]
  }

  private atualizarWarp(dt: number) {
    const e = this.eu
    const w = this.warp!
    w.t += dt
    e.vx = 0
    e.vy = 0
    e.invul = Math.max(e.invul, 0.4)
    if (w.etapa === 'entrando') {
      const k = Math.min(1, w.t / 0.7)
      e.x += ((w.de.x + 1) * TS - e.x) * Math.min(1, dt * 12)
      e.y = w.de.y * TS + k * 46
      if (k >= 1) {
        w.etapa = 'saindo'
        w.t = 0
        e.x = (w.para.x + 1) * TS
        e.y = w.para.y * TS + 46
        this.camPula = true
        this.som?.('cano')
        const z = this.zonaDe(e.x)
        if (w.tipo === 'sala') this.popup(e.x, w.para.y * TS - 70, z.tipo === 'nuvens' ? 'SALA NAS NUVENS!' : 'SALA SECRETA!', '#fde047')
        else if (w.tipo === 'atalho') this.popup(e.x, w.para.y * TS - 70, 'ATALHO!', '#22d3ee')
      }
    } else {
      const k = Math.min(1, w.t / 0.6)
      e.y = w.para.y * TS + (1 - k) * 46
      if (k >= 1) {
        e.y = w.para.y * TS
        e.noChao = true
        e.dir = 1
        this.seguro = { x: e.x, y: e.y }
        this.warp = null
      }
    }
  }

  private atualizarJogador(dt: number) {
    const e = this.eu
    if (this.warp) return this.atualizarWarp(dt)
    const ax = this.mirando ? { x: 0, y: 0 } : this.entrada.eixo()
    const segura = this.entrada.segurando('acao') || this.entrada.segurando('cima')
    // carregado pela plataforma móvel
    if (e.sobre >= 0) {
      const m = this.moveis[e.sobre]
      if (m && e.x + 9 > m.x - 4 && e.x - 9 < m.x + m.w * TS + 4 && Math.abs(e.y - (m.y - m.dy)) < 3) {
        e.x += m.dx
        e.y = m.y
      }
      e.sobre = -1
    }
    // andar
    const alvo = Math.abs(ax.x) > 0.2 ? Math.sign(ax.x) * VEL * Math.min(1, Math.abs(ax.x) * 1.4) : 0
    const acel = e.noChao ? (alvo === 0 ? ATRITO : ACEL_CHAO) : ACEL_AR
    if (e.vx < alvo) e.vx = Math.min(alvo, e.vx + acel * dt)
    else if (e.vx > alvo) e.vx = Math.max(alvo, e.vx - acel * dt)
    if (Math.abs(ax.x) > 0.2) e.dir = ax.x > 0 ? 1 : -1
    // pulo (com tempo de coiote e pulo guardado)
    if (segura && !e.segurava && !this.mirando) e.buffer = BUFFER
    e.segurava = segura
    e.buffer -= dt
    e.coiote = e.noChao ? COIOTE : e.coiote - dt
    if (e.buffer > 0 && e.coiote > 0) {
      e.vy = -(PULO + (Math.min(1, Math.abs(e.vx) / VEL) ** 2) * PULO_CORRIDA)
      e.impulso = PULO_SEGURA
      e.pulando = true
      e.buffer = 0
      e.coiote = 0
      e.squash = -0.25
      this.som?.('pulo')
      this.poeira(e.x, e.y, 5)
    }
    if (e.pulando) {
      if (segura && e.impulso > 0 && e.vy < 0) {
        // segurando: sobe "flutuando" (a gravidade normal entra no mover; aqui devolvemos parte dela)
        e.vy -= GRAV * (1 - FLUTUA) * dt
        e.impulso -= dt
      } else {
        e.impulso = 0
        if (!segura && e.vy < -PULO_SOLTO) e.vy = -PULO_SOLTO
      }
      if (e.vy >= 0) e.pulando = false
    }
    const estavaNoAr = !e.noChao
    const vyAntes = e.vy
    this.mover(e, 9, 40, dt, (tx, ty) => this.bateuCabeca(tx, ty))
    if (e.noChao && estavaNoAr && vyAntes > 300) {
      e.squash = 0.22
      this.poeira(e.x, e.y, 4)
    }
    e.squash *= Math.pow(0.0005, dt)
    if (e.noChao && Math.abs(e.vx) > 20) e.passo += dt * Math.abs(e.vx) * 0.06
    if (e.invul > 0) e.invul -= dt
    // lugar seguro para voltar se cair
    if (e.noChao) {
      const tx = Math.floor(e.x / TS)
      const ty = Math.floor(e.y / TS)
      if (this.solido(tx - 1, ty) && this.solido(tx + 1, ty) && this.solido(tx, ty)) this.seguro = { x: (tx + 0.5) * TS, y: e.y }
    }
    // caiu no buraco
    if (e.y > this.fase.h * TS + 90) {
      this.som?.('dano')
      e.x = this.checkpointPego && this.fase.checkpoint.x > this.seguro.x ? this.fase.checkpoint.x : this.seguro.x
      e.y = this.checkpointPego && this.fase.checkpoint.x > this.seguro.x ? this.fase.checkpoint.y : this.seguro.y
      e.vx = 0
      e.vy = 0
      e.invul = 2
      this.eventos.aoCair?.()
      return
    }
    // cano-passagem: em cima dele, apertou ↓
    if (e.noChao && !this.mirando && (this.entrada.eixo().y > 0.6 || this.entrada.segurando('baixo')))
      for (const w of this.fase.warps)
        if (Math.abs(e.y - w.y * TS) < 3 && e.x > w.x * TS + 6 && e.x < (w.x + 2) * TS - 6) {
          this.warp = { etapa: 'entrando', t: 0, de: { x: w.x, y: w.y }, para: w.para, tipo: w.tipo }
          this.som?.('cano')
          return
        }
    // espinhos
    if (e.invul <= 0) {
      const c0 = Math.floor((e.x - 8) / TS)
      const c1 = Math.floor((e.x + 8) / TS)
      const ty = Math.floor((e.y - 6) / TS)
      for (let tx = c0; tx <= c1; tx++)
        if (this.tile(tx, ty) === Tile.Espinho) {
          e.vy = -560
          e.invul = 1.6
          this.som?.('dano')
          this.faiscas(e.x, e.y - 6, '#e5e7eb', 10)
          this.eventos.aoEspinho?.()
          break
        }
    }
    // molas
    for (const m of this.molas)
      if (e.vy >= 0 && Math.abs(e.x - m.x) < 18 && Math.abs(e.y - (m.y - 12)) < 14) {
        // na mola também vale segurar: apertado vai mais alto
        e.vy = -MOLA * (this.entrada.segurando('acao') || this.entrada.segurando('cima') ? 1 : 0.82)
        e.pulando = false
        e.y = m.y - 13
        m.comp = 1
        e.squash = -0.35
        this.som?.('mola')
      }
    // livros
    for (const l of this.livros)
      if (!l.pego && Math.abs(l.x - e.x) < 20 && l.y > e.y - 46 && l.y < e.y + 6) {
        l.pego = true
        this.som?.('livro')
        this.brilho(l.x, l.y, '#fde047', 6)
        this.eventos.aoLivro?.(1)
      }
    // drops
    for (const d of this.drops)
      if (!d.pego && d.t > 0.35 && Math.abs(d.x - e.x) < 22 && d.y > e.y - 50 && d.y < e.y + 10) {
        d.pego = true
        this.som?.('item')
        this.brilho(d.x, d.y - 10, '#fff', 14)
        this.popup(d.x, d.y - 30, NOME_DROP[d.id], '#fde047')
        this.eventos.aoItem?.(d.id)
      }
    // checkpoint
    const naPrincipal = e.x < this.fase.zonas[0].x1 * TS
    if (!this.checkpointPego && naPrincipal && e.x > this.fase.checkpoint.x) {
      this.checkpointPego = true
      this.som?.('confirma')
      this.popup(this.fase.checkpoint.x, this.fase.checkpoint.y - 80, 'CHECKPOINT!', '#4ade80')
      this.brilho(this.fase.checkpoint.x, this.fase.checkpoint.y - 60, '#4ade80', 16)
      this.eventos.aoCheckpoint?.()
    }
    // arena do chefe: fecha o portão quando o jogador entra
    const ar = this.fase.arena
    if (this.chefeVivo && !this.entradaFechada && naPrincipal && e.x > (ar.ini + 2) * TS) {
      this.entradaFechada = true
      this.som?.('impacto')
      this.tremor = 0.5
      const chefe = this.inimigos.find((i) => i.chefe && i.vivo)
      if (chefe && !this.chefeAvisado) {
        this.chefeAvisado = true
        this.eventos.aoChefe?.(chefe)
      }
    }
    // inimigos encostando
    if (e.invul <= 0)
      for (const i of this.inimigos) {
        if (!i.vivo || i.morrendo > 0 || i.atordoado > 0) continue
        const cy = i.comp === 'voador' ? i.y : i.y
        if (Math.abs(i.x - e.x) < i.hw + 12 && e.y > cy - i.h + 2 && e.y - 40 < cy) {
          e.vx = 0
          this.mirando = false
          this.pausado = true // a tela da batalha tira a pausa quando fechar
          this.eventos.aoEncostar?.(i)
          return
        }
      }
    // bandeira
    const b = this.fase.bandeira
    const px = (b.x + 0.5) * TS
    if (Math.abs(e.x - px) < 12 && e.y > (b.base - b.alt) * TS - 10 && e.y <= b.base * TS + 2) {
      const topoY = (b.base - b.alt) * TS
      const pct = Math.max(0, Math.min(1, (b.base * TS - (e.y - 40)) / (b.base * TS - topoY)))
      const topo = e.y - 40 <= topoY + TS * 1.2
      this.fim = { etapa: 'descendo', t: 0, bandeiraY: topoY + 10, pct }
      e.x = px - 10
      e.vx = 0
      e.vy = 0
      e.dir = 1
      this.mirando = false
      this.som?.('bandeira')
      this.popup(px + 20, e.y - 50, topo ? 'TOPO! +TROCA' : `+${Math.round(100 + pct * 4900)}`, topo ? '#22d3ee' : '#fde047')
      this.eventos.aoBandeira?.(pct, topo)
    }
  }

  private bateuCabeca(tx: number, ty: number) {
    const t = this.tile(tx, ty)
    const idx = ty * this.fase.w + tx
    if (t === Tile.Bloco) {
      const qtd = this.fase.blocos.get(idx) ?? 3
      this.tiles[idx] = Tile.Usado
      this.bump.set(idx, 0.25)
      this.som?.('bloco')
      for (let k = 0; k < qtd; k++) {
        window.setTimeout(() => {
          this.pops.push({ x: (tx + 0.5) * TS, y: ty * TS - 4, vy: -420, vida: 0.6 })
          this.som?.('livro')
        }, k * 110)
      }
      this.eventos.aoLivro?.(qtd)
      this.popup((tx + 0.5) * TS, ty * TS - 30, `+${qtd} 📚`, '#fde047')
      // derruba inimigo que estiver em cima
      for (const i of this.inimigos) if (i.vivo && Math.abs(i.x - (tx + 0.5) * TS) < 20 && Math.abs(i.y - ty * TS) < 6) i.atordoado = 2
    } else if (t === Tile.Tijolo || t === Tile.Usado || t === Tile.Pedra) {
      this.bump.set(idx, 0.2)
      this.som?.('bloco')
      for (const i of this.inimigos) if (i.vivo && Math.abs(i.x - (tx + 0.5) * TS) < 20 && Math.abs(i.y - ty * TS) < 6) i.atordoado = 2
    }
  }

  private atualizarInimigos(dt: number) {
    const e = this.eu
    const ar = this.fase.arena
    for (const i of this.inimigos) {
      if (!i.vivo) continue
      if (i.morrendo > 0) {
        i.morrendo -= dt
        if (i.morrendo <= 0) i.vivo = false
        continue
      }
      if (i.alerta > 0) i.alerta -= dt
      if (i.atordoado > 0) {
        i.atordoado -= dt
        i.vx = 0
        if (i.comp !== 'voador') this.mover(i, i.hw, i.h, dt)
        continue
      }
      // longe da câmera: quase parado (economiza e não some do lugar)
      if (Math.abs(i.x - e.x) > this.vw * 1.3 && !i.chefe) continue
      const dx = e.x - i.x
      const dy = e.y - i.y
      const perto = Math.abs(dx) < 9 * TS && Math.abs(dy) < 5 * TS
      // chefe só acorda quando o portão fecha
      if (i.chefe && !this.entradaFechada) continue
      if (i.bote > 0) i.bote -= dt
      if (i.estado === 'vagando' && perto && i.curioso && i.comp !== 'saltador') {
        i.estado = 'perseguindo'
        i.alerta = 0.7
        i.timer = 5 + Math.random() * 4
        this.som?.('alerta')
      } else if (i.estado === 'perseguindo') {
        i.timer -= dt
        if (i.timer <= 0 || Math.abs(dx) > 14 * TS) {
          i.estado = 'vagando'
          // desistiu: na próxima, quase sempre volta a ligar
          i.curioso = i.chefe || Math.random() < 0.8
          i.timer = 1.2
        }
        // quase encostando: dá o bote (investida rápida)
        if (i.bote <= 0 && i.alerta <= 0 && Math.abs(dx) < 2.6 * TS && Math.abs(dy) < 2 * TS && Math.random() < dt * 2.5) i.bote = 0.45
      }
      i.passo += dt * 8
      if (i.comp === 'voador') {
        const alvoX = i.estado === 'perseguindo' ? e.x : i.casaX + Math.sin(this.t * 0.7 + i.id) * 2.5 * TS
        const alvoY = i.estado === 'perseguindo' ? e.y - 26 : i.casaY + Math.sin(this.t * 1.9 + i.id) * 0.8 * TS
        const vel = i.estado === 'perseguindo' ? Math.min(VEL * 0.8, i.vel * (i.bote > 0 ? 2.6 : 1.7)) : i.vel
        const ddx = alvoX - i.x
        const ddy = alvoY - i.y
        const d = Math.hypot(ddx, ddy) || 1
        i.vx = (ddx / d) * Math.min(vel, d * 3)
        i.vy = (ddy / d) * Math.min(vel, d * 3)
        // não se afasta demais de casa (e o chefe fica na arena)
        i.x += i.vx * dt
        i.y += i.vy * dt
        if (i.chefe) i.x = Math.max((ar.ini + 1.5) * TS, Math.min((ar.fim - 0.5) * TS, i.x))
        else if (Math.abs(i.x - i.casaX) > 9 * TS) i.x = i.casaX + Math.sign(i.x - i.casaX) * 9 * TS
        if (Math.abs(ddx) > 4) i.dir = ddx > 0 ? 1 : -1
        continue
      }
      // no chão
      if (i.comp === 'saltador') {
        i.timer -= dt
        if (i.noChao) {
          i.vx *= Math.pow(0.001, dt)
          const caca = perto && i.curioso
          if (i.timer <= 0) {
            i.timer = caca ? (i.chefe ? 0.6 : 0.7) + Math.random() * 0.6 : (i.chefe ? 0.9 : 1.2) + Math.random() * 1.2
            i.dir = caca ? (dx > 0 ? 1 : -1) : Math.random() < 0.5 ? 1 : -1
            if (caca && i.alerta <= 0 && Math.random() < 0.4) i.alerta = 0.6
            i.vy = -(i.chefe ? 760 : 520 + Math.random() * 180)
            if (caca) {
              // tem parede no caminho? pula alto o bastante para passar (até 4 blocos)
              const pe = Math.floor((i.y - 2) / TS)
              for (let d = 1; d <= 2; d++) {
                const fx = Math.floor((i.x + i.dir * (i.hw + d * TS * 0.6)) / TS)
                if (!this.solido(fx, pe)) continue
                let alto = 0
                while (alto < 5 && this.solido(fx, pe - alto)) alto++
                if (alto <= 4) i.vy = Math.min(i.vy, -Math.sqrt(2 * GRAV * (alto * TS + 26)))
                break
              }
            }
            // caçando, mira o salto onde o jogador está (e um pouco à frente, se ele corre)
            const alvoVx = caca ? (dx + e.vx * 0.5) / 0.75 : i.dir * (i.vel + 40)
            i.vx = Math.max(-260, Math.min(260, alvoVx))
            i.noChao = false
          }
        } else if (perto && i.curioso && Math.abs(i.vx) < 90) {
          // no ar, bateu de lado em algo: continua empurrando para o lado do jogador
          i.vx = i.dir * 140
        }
      } else {
        const caca = i.estado === 'perseguindo'
        const vel = caca ? Math.min(VEL * 0.88, i.vel * (i.bote > 0 ? 3 : i.comp === 'perseguidor' ? 2.3 : 1.9)) : i.vel
        if (caca && Math.abs(dx) > 6 && i.noChao) i.dir = dx > 0 ? 1 : -1
        // no ar mantém o embalo do salto
        if (i.noChao || Math.abs(i.vx) < vel) i.vx = i.dir * vel
        // perseguindo: pula quando o jogador passa por cima ou está num degrau acima
        if (caca && i.noChao && i.alerta <= 0) {
          const porCima = Math.abs(dx) < 2.2 * TS && dy < -TS * 0.8
          const acima = Math.abs(dx) < 4 * TS && dy < -TS * 1.5 && Math.random() < dt * 1.5
          if (porCima || acima) {
            i.vy = -(i.comp === 'perseguidor' ? 640 : 560)
            i.noChao = false
          }
        }
        // não cai do precipício (perseguindo, pula buracos de até 3 blocos) e vira na parede
        const frente = Math.floor((i.x + i.dir * (i.hw + 3)) / TS)
        const pe = Math.floor((i.y + 2) / TS)
        // degrau para baixo não é precipício: vagando desce até 2 blocos; perseguindo, até 6
        let semChao = false
        if (i.noChao && !this.solido(frente, pe) && this.tile(frente, pe) !== Tile.Plat) {
          let queda = -1
          for (let k = 1; k <= (caca ? 6 : 2); k++)
            if (this.solido(frente, pe + k) || this.tile(frente, pe + k) === Tile.Plat) {
              queda = k
              break
            }
          semChao = queda < 0
        }
        const espinho = this.tile(frente, Math.floor((i.y - 4) / TS)) === Tile.Espinho
        if (semChao || espinho) {
          let outroLado = false
          if (caca) for (let k = 1; k <= 3; k++) if (this.solido(frente + i.dir * k, pe) && !this.solido(frente + i.dir * k, pe - 1)) outroLado = true
          if (outroLado && !espinho) {
            i.vy = -600
            i.vx = i.dir * Math.max(vel, 190)
            i.noChao = false
          } else {
            i.dir = (i.dir * -1) as 1 | -1
            i.vx = 0
          }
        }
        // vagando, às vezes para ou vira sozinho
        if (i.estado === 'vagando') {
          i.timer -= dt
          if (i.timer <= 0) {
            i.timer = 2 + Math.random() * 4
            if (Math.random() < 0.3) i.dir = (i.dir * -1) as 1 | -1
          }
        }
      }
      const { parede } = this.mover(i, i.hw, i.h, dt)
      if (parede) {
        // perseguindo, mede o obstáculo e pula por cima (até 3 blocos); senão, vira
        let alto = 99
        if (i.estado === 'perseguindo' && i.noChao) {
          const fx = Math.floor((i.x + i.dir * (i.hw + 4)) / TS)
          const pe = Math.floor((i.y - 2) / TS)
          for (let k = 1; k <= 3; k++)
            if (!this.solido(fx, pe - k)) {
              alto = k
              break
            }
        }
        if (alto <= 3) {
          i.vy = -Math.sqrt(2 * GRAV * (alto * TS + 14))
          i.noChao = false
        } else if (!i.noChao) {
          // no ar, encostado na parede durante o salto: não vira, segue tentando passar
        } else {
          i.dir = (i.dir * -1) as 1 | -1
          if (i.estado === 'perseguindo' && !i.chefe) {
            // não tem como passar: desiste por um tempo
            i.estado = 'vagando'
            i.timer = 2
          }
        }
      }
      if (i.chefe) {
        const minX = (ar.ini + 1.5) * TS
        const maxX = (ar.fim - 0.5) * TS
        if (i.x < minX) {
          i.x = minX
          i.dir = 1
        }
        if (i.x > maxX) {
          i.x = maxX
          i.dir = -1
        }
      }
      if (i.y > this.fase.h * TS + 100) i.vivo = false
    }
  }

  private atualizarCoisas(dt: number) {
    for (const [k, v] of this.bump) {
      if (v - dt <= 0) this.bump.delete(k)
      else this.bump.set(k, v - dt)
    }
    for (const m of this.molas) m.comp = Math.max(0, m.comp - dt * 3)
    for (const d of this.drops) {
      if (d.pego) continue
      d.t += dt
      if (!d.noChao) this.mover(d, 8, 14, dt)
      else d.vx = 0
      d.vx *= Math.pow(0.2, dt)
      if (d.y > this.fase.h * TS + 60) {
        d.y = this.seguro.y
        d.x = this.seguro.x + 40
        d.vy = 0
      }
    }
    for (const p of this.pops) {
      p.vy += 1400 * dt
      p.y += p.vy * dt
      p.vida -= dt
      if (p.vida <= 0) this.brilho(p.x, p.y, '#fde047', 4)
    }
    this.pops = this.pops.filter((p) => p.vida > 0)
    for (const p of this.parts) {
      p.vy += p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vida -= dt
    }
    this.parts = this.parts.filter((p) => p.vida > 0)
    for (const p of this.popups) {
      p.y -= 40 * dt
      p.vida -= dt
    }
    this.popups = this.popups.filter((p) => p.vida > 0)
    // balas
    for (const b of this.balas) {
      for (let k = 0; k < 4; k++) {
        b.x += (b.vx * dt) / 4
        b.y += (b.vy * dt) / 4
        b.vida -= dt / 4
        if (this.solido(Math.floor(b.x / TS), Math.floor(b.y / TS))) {
          b.vida = 0
          this.faiscas(b.x, b.y, '#fde047', 12)
          break
        }
        const alvo = this.inimigos.find((i) => i.vivo && i.morrendo <= 0 && Math.abs(i.x - b.x) < i.hw + 6 && b.y > i.y - i.h - 6 && b.y < i.y + 4)
        if (alvo) {
          b.vida = 0
          b.bateu = true
          this.faiscas(b.x, b.y, '#f97316', 24)
          this.tremor = 0.4
          this.eventos.aoTiro?.(alvo)
          break
        }
      }
      if (b.vida <= 0) continue
      if (Math.random() < 0.8) this.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, vida: 0.2, max: 0.2, cor: '#fde68a', tam: 2.5, tipo: 'brilho', g: 0 })
    }
    // tiro que só acabou o alcance (não bateu em nada)
    for (const b of this.balas) if (b.vida <= 0 && !b.acabou) b.acabou = true
    const perdidas = this.balas.filter((b) => b.vida <= 0 && !b.bateu)
    if (perdidas.length) this.eventos.aoTiro?.(null)
    this.balas = this.balas.filter((b) => b.vida > 0)
    this.tremor = Math.max(0, this.tremor - dt)
    // fogos do fim
    for (const f of this.fogos) {
      f.t += dt
      if (!f.estourou) {
        f.y += f.vy * dt
        f.vy += 300 * dt
        if (f.vy > -60) {
          f.estourou = true
          this.som?.('impacto')
          for (let k = 0; k < 36; k++) {
            const a = (k / 36) * Math.PI * 2
            const v = 140 + Math.random() * 120
            this.parts.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1.2, max: 1.2, cor: f.cor, tam: 3, tipo: 'faisca', g: 160 })
          }
        }
      }
    }
    this.fogos = this.fogos.filter((f) => !f.estourou || f.t < 3)
  }
  private tremor = 0

  private atualizarFim(dt: number) {
    const f = this.fim!
    const e = this.eu
    const b = this.fase.bandeira
    f.t += dt
    const baseY = b.base * TS
    if (f.etapa === 'descendo') {
      e.y = Math.min(baseY, e.y + 330 * dt)
      f.bandeiraY = Math.min(baseY - 26, f.bandeiraY + 330 * dt)
      if (e.y >= baseY && f.bandeiraY >= baseY - 26) {
        f.etapa = 'andando'
        f.t = 0
        e.x += 22
        e.vy = -300
      }
    } else if (f.etapa === 'andando') {
      e.vx = 140
      e.dir = 1
      this.mover(e, 9, 40, dt)
      e.passo += dt * 9
      const porta = (this.fase.castelo + 3) * TS
      if (e.x >= porta) {
        f.etapa = 'festa'
        f.t = 0
        e.vx = 0
        this.som?.('fase')
        const n = f.pct > 0.9 ? 6 : f.pct > 0.5 ? 3 : 1
        for (let k = 0; k < n; k++)
          window.setTimeout(() => {
            this.fogos.push({ x: porta + (Math.random() - 0.3) * 260, y: this.fase.h * TS - 60, vy: -620 - Math.random() * 160, cor: ['#f43f5e', '#fbbf24', '#22d3ee', '#a3e635', '#c084fc'][k % 5], t: 0, estourou: false })
            this.som?.('pulo')
          }, k * 380)
      }
    } else if (f.etapa === 'festa' && f.t > 3.2) {
      f.t = -999
      this.eventos.aoFimFase?.()
    }
  }

  /* ---------------- ações vindas de fora ---------------- */
  som?: (s: 'pulo' | 'livro' | 'item' | 'dano' | 'mola' | 'bloco' | 'bandeira' | 'impacto' | 'confirma' | 'alerta' | 'fase' | 'tiro' | 'mira' | 'cano') => void

  /** Resultado da batalha com um inimigo */
  resultado(i: InimigoVivo, r: 'venceu' | 'fugiu' | 'perdeu', drops: ItemId[] = []) {
    const e = this.eu
    if (r === 'venceu') this.matar(i, drops)
    else {
      i.atordoado = 2.2
      i.estado = 'vagando'
      i.curioso = Math.random() < 0.5
      e.invul = 2.2
      e.vx = (e.x < i.x ? -1 : 1) * 320
      e.vy = -420
    }
  }

  matar(i: InimigoVivo, drops: ItemId[]) {
    i.morrendo = 0.7
    this.som?.('impacto')
    this.faiscas(i.x, i.y - i.h / 2, '#fff', 18)
    for (let k = 0; k < 10; k++)
      this.parts.push({ x: i.x + (Math.random() - 0.5) * i.hw * 2, y: i.y - Math.random() * i.h, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 200, vida: 0.8, max: 0.8, cor: 'rgba(255,255,255,.85)', tam: 7 + Math.random() * 6, tipo: 'poeira', g: -60 })
    if (i.chefe) {
      this.chefeVivo = false
      this.tremor = 0.8
      this.popup(i.x, i.y - i.h - 30, 'CHEFE DERROTADO!', '#f43f5e')
    }
    drops.forEach((id, k) => this.drops.push({ x: i.x, y: i.y - i.h / 2, vx: (k - (drops.length - 1) / 2) * 120 + (Math.random() - 0.5) * 40, vy: -520, id, t: 0, pego: false, noChao: false }))
  }

  /** Arma: entra no modo de mira (tempo desacelera) */
  mirar() {
    if (!this.armaEquipada || this.fim || this.mirando) return false
    this.mirando = true
    this.angulo = 0
    this.som?.('mira')
    return true
  }
  cancelarMira() {
    this.mirando = false
  }
  atirar() {
    if (!this.mirando) return false
    this.mirando = false
    const e = this.eu
    const a = this.angulo
    const ox = e.x + e.dir * 16
    const oy = e.y - 24
    this.balas.push({ x: ox, y: oy, vx: Math.cos(a) * e.dir * 1100, vy: Math.sin(a) * 1100, vida: 0.9 })
    this.som?.('tiro')
    this.faiscas(ox, oy, '#fde047', 8)
    e.vx -= e.dir * 120
    this.tremor = 0.25
    return true
  }
  /** Mira: direcional muda o ângulo e o lado */
  ajustarMira(dt: number) {
    const ax = this.entrada.eixo()
    if (Math.abs(ax.x) > 0.4) this.eu.dir = ax.x > 0 ? 1 : -1
    this.angulo = Math.max(-1.25, Math.min(1.25, this.angulo + ax.y * dt * 2.2))
  }

  curar() {
    this.brilho(this.eu.x, this.eu.y - 24, '#f43f5e', 20)
    this.popup(this.eu.x, this.eu.y - 60, '+❤️', '#f43f5e')
  }

  popup(x: number, y: number, txt: string, cor: string) {
    this.popups.push({ x, y, txt, cor, vida: 1.4 })
  }

  machucar() {
    this.eu.invul = Math.max(this.eu.invul, 1.2)
    this.tremor = 0.35
  }

  progresso(): number {
    let x = this.eu.x
    const z = this.zonaDe(x)
    if (z.tipo !== 'principal') {
      // numa sala secreta: conta onde o cano de volta vai deixar
      const volta = this.fase.warps.find((w) => w.tipo === 'volta' && w.x >= z.x0 && w.x < z.x1)
      if (volta) x = (volta.para.x + 1) * TS
    }
    return Math.max(0, Math.min(1, x / ((this.fase.bandeira.x + 0.5) * TS)))
  }

  chefe(): InimigoVivo | undefined {
    return this.inimigos.find((i) => i.chefe)
  }

  /* ---------------- partículas ---------------- */
  private poeira(x: number, y: number, n: number) {
    for (let k = 0; k < n; k++) this.parts.push({ x: x + (Math.random() - 0.5) * 14, y: y - 2, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 60, vida: 0.4, max: 0.4, cor: 'rgba(255,255,255,.7)', tam: 3 + Math.random() * 3, tipo: 'poeira', g: 0 })
  }
  private faiscas(x: number, y: number, cor: string, n: number) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2
      const v = 80 + Math.random() * 260
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, vida: 0.5, max: 0.5, cor, tam: 2.5, tipo: 'faisca', g: 700 })
    }
  }
  private brilho(x: number, y: number, cor: string, n: number) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2
      const v = 40 + Math.random() * 120
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 0.6, max: 0.6, cor, tam: 3, tipo: 'estrela', g: 0 })
    }
  }

  /* ---------------- desenho ---------------- */
  private prepararSprites() {
    const tm = this.fase.tema
    const mk = (nome: string, fn: (c: CanvasRenderingContext2D) => void) => {
      const c = document.createElement('canvas')
      c.width = c.height = TS * 2
      const g = c.getContext('2d')!
      g.scale(2, 2)
      fn(g)
      this.sprites.set(nome, c)
    }
    const pontinhos = (g: CanvasRenderingContext2D, cor: string, seed: number) => {
      g.fillStyle = cor
      for (let k = 0; k < 7; k++) {
        const x = (seed * 13 + k * 11) % 28
        const y = (seed * 7 + k * 17) % 28
        g.fillRect(x + 2, y + 2, 2.5, 2.5)
      }
    }
    mk('chaoMeio', (g) => {
      g.fillStyle = tm.terra
      g.fillRect(0, 0, TS, TS)
      pontinhos(g, tm.terra2, 3)
      g.fillStyle = 'rgba(0,0,0,.06)'
      g.fillRect(0, TS - 2, TS, 2)
    })
    mk('chaoTopo', (g) => {
      g.fillStyle = tm.terra
      g.fillRect(0, 0, TS, TS)
      pontinhos(g, tm.terra2, 5)
      g.fillStyle = tm.chaoTopo
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(TS, 0)
      g.lineTo(TS, 9)
      for (let k = 4; k >= 0; k--) g.quadraticCurveTo(k * 8 + 4, 13 + (k % 2) * 2, k * 8, 9)
      g.closePath()
      g.fill()
      g.fillStyle = 'rgba(255,255,255,.35)'
      g.fillRect(0, 0, TS, 2.5)
    })
    mk('tijolo', (g) => {
      g.fillStyle = tm.tijolo
      g.fillRect(0, 0, TS, TS)
      g.strokeStyle = 'rgba(0,0,0,.35)'
      g.lineWidth = 1.5
      for (let r = 0; r < 4; r++) {
        g.beginPath()
        g.moveTo(0, r * 8 + 0.75)
        g.lineTo(TS, r * 8 + 0.75)
        g.stroke()
        for (let k = 0; k < 3; k++) {
          const x = ((r % 2) * 8 + k * 16) % TS
          g.beginPath()
          g.moveTo(x + 0.75, r * 8)
          g.lineTo(x + 0.75, r * 8 + 8)
          g.stroke()
        }
      }
      g.fillStyle = 'rgba(255,255,255,.15)'
      g.fillRect(0, 0, TS, 2)
    })
    mk('bloco', (g) => {
      const grd = g.createLinearGradient(0, 0, 0, TS)
      grd.addColorStop(0, '#fcd34d')
      grd.addColorStop(1, '#d97706')
      g.fillStyle = grd
      rr(g, 0.5, 0.5, TS - 1, TS - 1, 4)
      g.fill()
      g.strokeStyle = '#92400e'
      g.lineWidth = 1.5
      g.stroke()
      g.fillStyle = '#92400e'
      for (const [x, y] of [
        [4, 4],
        [TS - 6, 4],
        [4, TS - 6],
        [TS - 6, TS - 6]
      ])
        g.fillRect(x, y, 2, 2)
      // livrinho no meio
      g.fillStyle = '#1e40af'
      rr(g, 9, 8, 14, 17, 2)
      g.fill()
      g.fillStyle = '#f5f0e1'
      g.fillRect(11, 10, 10, 13)
      g.fillStyle = '#1e40af'
      g.fillRect(15.5, 9, 1.2, 15)
      g.fillStyle = '#ef4444'
      g.fillRect(19, 8, 2, 7)
    })
    mk('usado', (g) => {
      g.fillStyle = '#92603a'
      rr(g, 0.5, 0.5, TS - 1, TS - 1, 4)
      g.fill()
      g.strokeStyle = '#5b3a1e'
      g.lineWidth = 1.5
      g.stroke()
      g.fillStyle = '#5b3a1e'
      for (const [x, y] of [
        [4, 4],
        [TS - 6, 4],
        [4, TS - 6],
        [TS - 6, TS - 6]
      ])
        g.fillRect(x, y, 2, 2)
    })
    mk('pedra', (g) => {
      g.fillStyle = tm.pedra
      g.fillRect(0, 0, TS, TS)
      g.fillStyle = 'rgba(255,255,255,.3)'
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(TS, 0)
      g.lineTo(TS - 5, 5)
      g.lineTo(5, 5)
      g.lineTo(5, TS - 5)
      g.lineTo(0, TS)
      g.fill()
      g.fillStyle = 'rgba(0,0,0,.25)'
      g.beginPath()
      g.moveTo(TS, TS)
      g.lineTo(0, TS)
      g.lineTo(5, TS - 5)
      g.lineTo(TS - 5, TS - 5)
      g.lineTo(TS - 5, 5)
      g.lineTo(TS, 0)
      g.fill()
    })
    mk('plat', (g) => {
      if (tm.fundo === 'nuvens') {
        g.fillStyle = '#fff'
        for (const [x, r] of [
          [6, 7],
          [16, 9],
          [26, 7]
        ]) {
          g.beginPath()
          g.arc(x, 9, r, 0, Math.PI * 2)
          g.fill()
        }
        g.fillStyle = 'rgba(199,210,254,.8)'
        g.fillRect(0, 12, TS, 4)
        return
      }
      g.fillStyle = tm.plat
      rr(g, 0, 0, TS, 11, 3)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,.35)'
      g.fillRect(2, 1.5, TS - 4, 2)
      g.fillStyle = 'rgba(0,0,0,.25)'
      g.fillRect(0, 9, TS, 2)
      g.fillStyle = 'rgba(0,0,0,.2)'
      g.fillRect(5, 11, 3, 5)
      g.fillRect(TS - 8, 11, 3, 5)
    })
    mk('fundo', (g) => {
      // parede de túnel/caverna: tijolos escuros
      g.fillStyle = '#17131f'
      g.fillRect(0, 0, TS, TS)
      g.fillStyle = hexA(tm.terra2, 0.35)
      g.fillRect(0, 0, TS, TS)
      g.strokeStyle = 'rgba(255,255,255,.06)'
      g.lineWidth = 1
      for (const y of [0.5, 16.5]) {
        g.beginPath()
        g.moveTo(0, y)
        g.lineTo(TS, y)
        g.stroke()
      }
      for (const [x, y0] of [
        [8.5, 0],
        [24.5, 0],
        [0.5, 16],
        [16.5, 16]
      ]) {
        g.beginPath()
        g.moveTo(x, y0)
        g.lineTo(x, y0 + 16)
        g.stroke()
      }
    })
    mk('nuvem', (g) => {
      g.fillStyle = '#f8fafc'
      g.fillRect(0, 10, TS, TS - 10)
      for (const [x, r] of [
        [5, 8],
        [16, 10],
        [27, 8]
      ]) {
        g.beginPath()
        g.arc(x, 12, r, 0, Math.PI * 2)
        g.fill()
      }
      g.fillStyle = 'rgba(186,230,253,.7)'
      g.fillRect(0, TS - 5, TS, 5)
    })
    mk('nuvemMeio', (g) => {
      g.fillStyle = '#f1f5f9'
      g.fillRect(0, 0, TS, TS)
      g.fillStyle = 'rgba(186,230,253,.5)'
      g.beginPath()
      g.arc(10, 14, 5, 0, Math.PI * 2)
      g.arc(24, 24, 4, 0, Math.PI * 2)
      g.fill()
    })
    mk('espinho', (g) => {
      g.fillStyle = '#e5e7eb'
      g.strokeStyle = '#6b7280'
      g.lineWidth = 1
      for (let k = 0; k < 4; k++) {
        g.beginPath()
        g.moveTo(k * 8, TS)
        g.lineTo(k * 8 + 4, TS - 16)
        g.lineTo(k * 8 + 8, TS)
        g.closePath()
        g.fill()
        g.stroke()
      }
      g.fillStyle = '#9ca3af'
      g.fillRect(0, TS - 4, TS, 4)
    })
    mk('livro', (g) => {
      // livro colecionável (16x20 no centro)
      g.translate(TS / 2, TS / 2)
      g.rotate(-0.12)
      g.fillStyle = 'rgba(253,224,71,.35)'
      g.beginPath()
      g.arc(0, 0, 13, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#2563eb'
      rr(g, -8, -10, 16, 20, 2)
      g.fill()
      g.fillStyle = '#f5f0e1'
      g.fillRect(-5.5, -8, 12, 16)
      g.fillStyle = '#1d4ed8'
      g.fillRect(-8, -10, 3.5, 20)
      g.fillStyle = '#fbbf24'
      g.fillRect(-2, -3, 7, 1.5)
      g.fillRect(-2, 0, 5, 1.5)
    })
  }

  private desenhar(dt: number) {
    const ctx = this.ctx
    const f = this.fase
    const tm = f.tema
    const W = this.vw
    const H = this.vh
    const mundoW = f.w * TS
    const mundoH = f.h * TS
    // câmera
    const e = this.eu
    const olhar = e.dir * 70 + e.vx * 0.25
    const zona = this.zonaDe(e.x)
    const zx0 = zona.x0 * TS
    const zx1 = Math.min(mundoW, zona.x1 * TS)
    const alvoX = zx1 - zx0 <= W ? (zx0 + zx1) / 2 - W / 2 : Math.max(zx0, Math.min(zx1 - W, e.x - W * 0.42 + olhar))
    if (!this.pausado) this.cam.x += (alvoX - this.cam.x) * Math.min(1, dt * 5)
    const alvoY = H >= mundoH ? mundoH - H : Math.max(0, Math.min(mundoH - H, e.y - H * 0.68))
    this.cam.y += (alvoY - this.cam.y) * Math.min(1, dt * 4)
    if (Math.abs(alvoY - this.cam.y) > H) this.cam.y = alvoY
    if (this.camPula) {
      this.cam.x = alvoX
      this.cam.y = alvoY
      this.camPula = false
    }
    const tr = this.tremor > 0 ? (Math.random() - 0.5) * 10 * this.tremor : 0
    const cx = Math.round(this.cam.x + tr)
    const cy = Math.round(this.cam.y + tr * 0.6)

    ctx.setTransform(this.dpr * this.z, 0, 0, this.dpr * this.z, 0, 0)
    // céu (as salas secretas têm o seu)
    const ceu = ctx.createLinearGradient(0, 0, 0, H)
    const cores: [string, string] = zona.tipo === 'subsolo' ? ['#07060d', '#1e1b2e'] : zona.tipo === 'nuvens' ? ['#38bdf8', '#e0f2fe'] : tm.ceu
    ceu.addColorStop(0, cores[0])
    ceu.addColorStop(1, cores[1])
    ctx.fillStyle = ceu
    ctx.fillRect(0, 0, W, H)
    if (zona.tipo === 'principal') this.fundo(ctx, cx, cy, W, H)
    else if (zona.tipo === 'nuvens')
      for (let k = 0; k < 9; k++) {
        const nx = ((k * 211 - cx * 0.2 + this.t * 8) % (W + 200)) - 100
        const ny = 30 + ((k * 97) % Math.max(60, H - 120))
        ctx.fillStyle = 'rgba(255,255,255,.75)'
        ctx.beginPath()
        ctx.arc(nx, ny, 18, 0, Math.PI * 2)
        ctx.arc(nx + 22, ny - 8, 22, 0, Math.PI * 2)
        ctx.arc(nx + 46, ny, 16, 0, Math.PI * 2)
        ctx.fill()
      }

    ctx.save()
    ctx.translate(-cx, -cy)
    // tiles visíveis
    const c0 = Math.max(0, Math.floor(cx / TS) - 1)
    const c1 = Math.min(f.w - 1, Math.ceil((cx + W) / TS) + 1)
    const r0 = Math.max(0, Math.floor(cy / TS))
    const r1 = Math.min(f.h - 1, Math.ceil((cy + H) / TS))
    // decoração atrás
    for (const d of f.decor) if (d.x > cx - 80 && d.x < cx + W + 80) this.decor(ctx, d)
    this.castelo(ctx)
    for (let ty = r0; ty <= r1; ty++)
      for (let tx = c0; tx <= c1; tx++) {
        const t = this.tiles[ty * f.w + tx]
        if (!t || t === Tile.Cano) continue
        const idx = ty * f.w + tx
        const b = this.bump.get(idx)
        const oy = b ? -Math.sin((b / 0.25) * Math.PI) * 8 : 0
        const x = tx * TS
        const y = ty * TS + oy
        let nome = ''
        switch (t) {
          case Tile.Chao: {
            const cima = ty > 0 ? this.tiles[(ty - 1) * f.w + tx] : 0
            nome = cima === Tile.Chao || cima === Tile.Fundo ? 'chaoMeio' : 'chaoTopo'
            break
          }
          case Tile.Fundo:
            nome = 'fundo'
            break
          case Tile.Nuvem:
            nome = ty > 0 && this.tiles[(ty - 1) * f.w + tx] === Tile.Nuvem ? 'nuvemMeio' : 'nuvem'
            break
          case Tile.Tijolo:
            nome = 'tijolo'
            break
          case Tile.Bloco:
            nome = 'bloco'
            break
          case Tile.Usado:
            nome = 'usado'
            break
          case Tile.Pedra:
            nome = 'pedra'
            break
          case Tile.Plat:
            nome = 'plat'
            break
          case Tile.Espinho:
            nome = 'espinho'
            break
          case Tile.Portao:
            this.portao(ctx, tx, ty)
            continue
        }
        const sp = this.sprites.get(nome)
        if (sp) ctx.drawImage(sp, x, y, TS, TS)
        if (t === Tile.Bloco) {
          // brilho passando
          const k = (this.t * 0.8 + tx * 0.13) % 1
          if (k < 0.25) {
            ctx.fillStyle = `rgba(255,255,255,${0.45 * Math.sin((k / 0.25) * Math.PI)})`
            ctx.fillRect(x + 2, y + 2, TS - 4, TS - 4)
          }
        }
      }
    // canos
    for (const p of f.canos)
      if (p.x * TS < cx + W + 80 && (p.x + 2) * TS > cx - 80) {
        this.cano(ctx, p.x, p.y, p.h)
        if (p.warp) this.setaCano(ctx, p.x, p.y)
      }
    // molas
    for (const m of this.molas) this.mola(ctx, m.x, m.y, m.comp)
    // plataformas móveis
    for (const m of this.moveis) {
      const sp = this.sprites.get('plat')!
      for (let k = 0; k < m.w; k++) ctx.drawImage(sp, m.x + k * TS, m.y, TS, TS)
      ctx.fillStyle = 'rgba(0,0,0,.18)'
      ctx.fillRect(m.x + 4, m.y + 12, m.w * TS - 8, 3)
    }
    // checkpoint
    this.checkpoint(ctx)
    // bandeira
    this.bandeira(ctx)
    // livros
    const spL = this.sprites.get('livro')!
    for (const l of this.livros) {
      if (l.pego || l.x < cx - 40 || l.x > cx + W + 40) continue
      const bob = Math.sin(this.t * 3 + l.f) * 3
      const giro = Math.cos(this.t * 2.2 + l.f)
      ctx.save()
      ctx.translate(l.x, l.y + bob)
      ctx.scale(0.35 + 0.65 * Math.abs(giro), 1)
      ctx.drawImage(spL, -TS / 2, -TS / 2, TS, TS)
      ctx.restore()
    }
    for (const p of this.pops) {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.scale(Math.abs(Math.cos(this.t * 14)), 1)
      ctx.drawImage(spL, -TS / 2, -TS / 2, TS, TS)
      ctx.restore()
    }
    // drops
    for (const d of this.drops) {
      if (d.pego) continue
      const bob = d.noChao ? Math.sin(this.t * 4 + d.x) * 3 - 4 : 0
      ctx.save()
      ctx.translate(d.x, d.y - 12 + bob)
      ctx.fillStyle = hexA(COR_DROP[d.id], 0.35 + 0.15 * Math.sin(this.t * 6))
      ctx.beginPath()
      ctx.arc(0, 0, 15, 0, Math.PI * 2)
      ctx.fill()
      ctx.font = '20px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(ICONE_DROP[d.id], 0, 1)
      ctx.restore()
    }
    // inimigos
    for (const i of this.inimigos) {
      if (!i.vivo || i.x < cx - 120 || i.x > cx + W + 120) continue
      ctx.save()
      let alfa = 1
      if (i.morrendo > 0) {
        alfa = i.morrendo / 0.7
        ctx.translate(i.x, i.y)
        ctx.scale(1 + (1 - alfa) * 0.6, alfa)
        ctx.translate(-i.x, -i.y)
      }
      ctx.globalAlpha = alfa * (i.atordoado > 0 ? 0.6 + 0.4 * Math.sin(this.t * 20) : 1)
      desenharMonstro(ctx, i.x, i.y, i.def.visual, { dir: i.dir > 0 ? 'dir' : 'esq', passo: i.passo, mov: Math.abs(i.vx) > 5, t: this.t + i.id }, 1)
      ctx.restore()
      if (i.atordoado > 0) this.estrelinhas(ctx, i.x, i.y - i.h - 6)
      if (i.alerta > 0) {
        ctx.save()
        ctx.font = '900 22px "Space Grotesk", Inter, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#ef4444'
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 3
        const s = 1 + Math.max(0, i.alerta - 0.6) * 2
        ctx.translate(i.x, i.y - i.h - 14)
        ctx.scale(s, s)
        ctx.strokeText('!', 0, 0)
        ctx.fillText('!', 0, 0)
        ctx.restore()
      }
      // etiqueta com nome e matéria quando está perto
      const d = Math.abs(i.x - e.x)
      if (i.morrendo <= 0 && (d < 5 * TS || i.chefe)) desenharEtiqueta(ctx, i.x, i.y - i.h - (i.chefe ? 22 : 10), i.def.nome, i.chefe ? `CHEFE · ${this.materia}` : i.misto ? '🎲 Misto' : this.materia, i.chefe ? '#ef4444' : i.def.visual.cor)
    }
    // jogador
    if (!(this.fim && this.fim.etapa === 'festa')) {
      const pisca = e.invul > 0 && !this.warp && Math.floor(this.t * 16) % 2 === 0
      if (!pisca) {
        ctx.save()
        if (this.warp) {
          // entrando/saindo do cano: só aparece a parte acima da boca do cano
          const boca = (this.warp.etapa === 'entrando' ? this.warp.de.y : this.warp.para.y) * TS
          ctx.beginPath()
          ctx.rect(e.x - 80, boca - 200, 160, 200)
          ctx.clip()
        }
        ctx.translate(e.x, e.y)
        const sq = e.squash
        ctx.scale(1 + sq * 0.5, 1 - sq)
        if (!e.noChao && !this.fim) ctx.rotate(e.dir * Math.max(-0.12, Math.min(0.12, e.vy / 4000)))
        desenharPersonagem(ctx, 0, 0, this.visual, { dir: e.dir > 0 ? 'dir' : 'esq', passo: e.passo, mov: (e.noChao && Math.abs(e.vx) > 20) || this.fim?.etapa === 'andando', t: this.t }, 0.95)
        ctx.restore()
        if (this.armaEquipada) this.arma(ctx)
      }
    } else if (this.fim.t < 0.6) {
      ctx.globalAlpha = 1 - this.fim.t / 0.6
      desenharPersonagem(ctx, e.x, e.y, this.visual, { dir: 'cima', passo: 0, mov: false, t: this.t }, 0.95)
      ctx.globalAlpha = 1
    }
    // mira
    if (this.mirando) this.laser(ctx)
    // balas
    for (const b of this.balas) {
      ctx.fillStyle = '#fef08a'
      ctx.shadowColor = '#f59e0b'
      ctx.shadowBlur = 12
      ctx.beginPath()
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
    }
    // partículas
    for (const p of this.parts) {
      const a = Math.max(0, p.vida / p.max)
      ctx.globalAlpha = a
      ctx.fillStyle = p.cor
      if (p.tipo === 'estrela') {
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(this.t * 6)
        ctx.fillRect(-p.tam / 2, -p.tam * 1.5, p.tam, p.tam * 3)
        ctx.fillRect(-p.tam * 1.5, -p.tam / 2, p.tam * 3, p.tam)
        ctx.restore()
      } else {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.tam * (p.tipo === 'poeira' ? 1.3 - a * 0.3 : 1), 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
    for (const p of this.popups) {
      ctx.globalAlpha = Math.min(1, p.vida * 2)
      ctx.font = '900 15px "Space Grotesk", Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.lineWidth = 4
      ctx.strokeStyle = 'rgba(0,0,0,.6)'
      ctx.strokeText(p.txt, p.x, p.y)
      ctx.fillStyle = p.cor
      ctx.fillText(p.txt, p.x, p.y)
    }
    ctx.globalAlpha = 1
    ctx.restore()
    // fora da área atual (sala secreta menor que a tela): preto
    ctx.fillStyle = '#000'
    if (zx0 - cx > 0) ctx.fillRect(0, 0, zx0 - cx, H)
    if (zx1 - cx < W) ctx.fillRect(zx1 - cx, 0, W - (zx1 - cx), H)
    // partículas do clima (na tela)
    if (zona.tipo === 'principal') this.clima(ctx, W, H)
    if (tm.escuro) {
      // luz em volta do jogador nas fases escuras
      const px = e.x - cx
      const py = e.y - 24 - cy
      const g = ctx.createRadialGradient(px, py, 60, px, py, Math.max(W, H) * 0.7)
      g.addColorStop(0, 'rgba(0,0,0,0)')
      g.addColorStop(1, 'rgba(0,0,10,.45)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
    }
    if (this.mirando) {
      ctx.fillStyle = 'rgba(10,20,60,.18)'
      ctx.fillRect(0, 0, W, H)
    }
  }

  private estrelinhas(ctx: CanvasRenderingContext2D, x: number, y: number) {
    for (let k = 0; k < 3; k++) {
      const a = this.t * 5 + (k * Math.PI * 2) / 3
      ctx.fillStyle = '#fde047'
      ctx.font = '10px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('★', x + Math.cos(a) * 12, y + Math.sin(a) * 4)
    }
  }

  private arma(ctx: CanvasRenderingContext2D) {
    const e = this.eu
    ctx.save()
    ctx.translate(e.x + e.dir * 10, e.y - 22)
    ctx.scale(e.dir, 1)
    ctx.rotate(this.mirando ? this.angulo * e.dir * e.dir : 0.15)
    ctx.fillStyle = '#374151'
    rr(ctx, 0, -3, 15, 5, 1.5)
    ctx.fill()
    ctx.fillStyle = '#a3e635'
    ctx.fillRect(2, -2, 3, 2)
    ctx.fillStyle = '#1f2937'
    ctx.fillRect(1, 1, 4, 6)
    ctx.restore()
  }

  private laser(ctx: CanvasRenderingContext2D) {
    const e = this.eu
    const ox = e.x + e.dir * 16
    const oy = e.y - 24
    const dx = Math.cos(this.angulo) * e.dir
    const dy = Math.sin(this.angulo)
    let x = ox
    let y = oy
    let alvo: InimigoVivo | undefined
    for (let k = 0; k < 160; k++) {
      x += dx * 6
      y += dy * 6
      if (this.solido(Math.floor(x / TS), Math.floor(y / TS))) break
      alvo = this.inimigos.find((i) => i.vivo && i.morrendo <= 0 && Math.abs(i.x - x) < i.hw + 6 && y > i.y - i.h - 6 && y < i.y + 4)
      if (alvo) break
    }
    ctx.save()
    ctx.strokeStyle = alvo ? 'rgba(239,68,68,.95)' : 'rgba(239,68,68,.55)'
    ctx.lineWidth = alvo ? 2.4 : 1.6
    ctx.setLineDash([7, 5])
    ctx.lineDashOffset = -this.t * 60
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = '#ef4444'
    ctx.lineWidth = 2
    const r = alvo ? 12 + Math.sin(this.t * 12) * 2 : 7
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.moveTo(x - r - 4, y)
    ctx.lineTo(x + r + 4, y)
    ctx.moveTo(x, y - r - 4)
    ctx.lineTo(x, y + r + 4)
    ctx.stroke()
    ctx.restore()
  }

  private cano(ctx: CanvasRenderingContext2D, tx: number, ty: number, h: number) {
    const cor = this.fase.tema.cano
    const x = tx * TS
    const y = ty * TS
    const g = ctx.createLinearGradient(x, 0, x + 2 * TS, 0)
    g.addColorStop(0, cor)
    g.addColorStop(0.3, hexA('#ffffff', 0.55))
    g.addColorStop(0.45, cor)
    g.addColorStop(1, '#0a2a14')
    ctx.fillStyle = cor
    ctx.fillRect(x + 4, y + 14, 2 * TS - 8, h * TS)
    ctx.fillStyle = g
    ctx.globalAlpha = 0.6
    ctx.fillRect(x + 4, y + 14, 2 * TS - 8, h * TS)
    ctx.globalAlpha = 1
    ctx.fillStyle = cor
    rr(ctx, x, y, 2 * TS, 15, 3)
    ctx.fill()
    ctx.fillStyle = g
    ctx.globalAlpha = 0.6
    rr(ctx, x, y, 2 * TS, 15, 3)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = 'rgba(0,0,0,.4)'
    ctx.lineWidth = 1.5
    rr(ctx, x, y, 2 * TS, 15, 3)
    ctx.stroke()
  }

  /** Seta piscando em cima do cano-passagem (aperte ↓) */
  private setaCano(ctx: CanvasRenderingContext2D, tx: number, ty: number) {
    const x = (tx + 1) * TS
    const y = ty * TS - 34 + Math.sin(this.t * 5) * 4
    const perto = Math.abs(this.eu.x - x) < 3 * TS
    ctx.save()
    ctx.globalAlpha = perto ? 1 : 0.55
    ctx.fillStyle = '#fde047'
    ctx.strokeStyle = '#7c2d12'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - 9, y)
    ctx.lineTo(x + 9, y)
    ctx.lineTo(x + 9, y + 8)
    ctx.lineTo(x + 15, y + 8)
    ctx.lineTo(x, y + 20)
    ctx.lineTo(x - 15, y + 8)
    ctx.lineTo(x - 9, y + 8)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    if (perto && !this.warp) {
      ctx.font = '800 11px Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.lineWidth = 3
      ctx.strokeStyle = 'rgba(0,0,0,.6)'
      ctx.strokeText('aperte ↓', x, y - 6)
      ctx.fillStyle = '#fff'
      ctx.fillText('aperte ↓', x, y - 6)
    }
    ctx.restore()
  }

  private mola(ctx: CanvasRenderingContext2D, x: number, y: number, comp: number) {
    const alt = 22 - comp * 10
    ctx.fillStyle = '#ef4444'
    rr(ctx, x - 13, y - alt - 4, 26, 6, 2)
    ctx.fill()
    ctx.strokeStyle = '#9ca3af'
    ctx.lineWidth = 3
    ctx.beginPath()
    for (let k = 0; k <= 4; k++) ctx.lineTo(x + (k % 2 ? 9 : -9), y - 2 - (k * (alt - 4)) / 4)
    ctx.stroke()
    ctx.fillStyle = '#4b5563'
    rr(ctx, x - 13, y - 4, 26, 4, 1)
    ctx.fill()
  }

  private portao(ctx: CanvasRenderingContext2D, tx: number, ty: number) {
    const fechado = tx === this.fase.arena.ini ? this.entradaFechada : this.chefeVivo
    const x = tx * TS
    const y = ty * TS
    if (!fechado) {
      if (ty === this.fase.base - 1) {
        ctx.fillStyle = 'rgba(0,0,0,.25)'
        ctx.fillRect(x + 2, y, 4, TS)
        ctx.fillRect(x + TS - 6, y, 4, TS)
      }
      return
    }
    ctx.fillStyle = 'rgba(30,30,40,.85)'
    ctx.fillRect(x + 3, y, TS - 6, TS)
    ctx.fillStyle = '#6b7280'
    for (let k = 0; k < 3; k++) ctx.fillRect(x + 5 + k * 9, y, 4, TS)
    ctx.fillStyle = '#9ca3af'
    ctx.fillRect(x + 3, y + 12, TS - 6, 4)
  }

  private checkpoint(ctx: CanvasRenderingContext2D) {
    const c = this.fase.checkpoint
    ctx.fillStyle = '#e5e7eb'
    ctx.fillRect(c.x - 2, c.y - 64, 4, 64)
    const cor = this.checkpointPego ? '#22c55e' : '#94a3b8'
    const ond = Math.sin(this.t * 6) * 3
    ctx.fillStyle = cor
    ctx.beginPath()
    ctx.moveTo(c.x + 2, c.y - 64)
    ctx.quadraticCurveTo(c.x + 14, c.y - 60 + ond, c.x + 26, c.y - 56)
    ctx.lineTo(c.x + 2, c.y - 46)
    ctx.fill()
    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.arc(c.x, c.y - 66, 4, 0, Math.PI * 2)
    ctx.fill()
  }

  private bandeira(ctx: CanvasRenderingContext2D) {
    const b = this.fase.bandeira
    const x = (b.x + 0.5) * TS
    const topo = (b.base - b.alt) * TS
    const base = b.base * TS
    ctx.fillStyle = '#d1d5db'
    ctx.fillRect(x - 2.5, topo, 5, base - topo)
    ctx.fillStyle = 'rgba(255,255,255,.6)'
    ctx.fillRect(x - 1.5, topo, 1.5, base - topo)
    ctx.fillStyle = '#22c55e'
    ctx.beginPath()
    ctx.arc(x, topo - 6, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.6)'
    ctx.beginPath()
    ctx.arc(x - 3, topo - 9, 2.5, 0, Math.PI * 2)
    ctx.fill()
    const fy = this.fim ? this.fim.bandeiraY : topo + 10
    const ond = Math.sin(this.t * 7) * 3
    ctx.fillStyle = '#1e5bb8'
    ctx.beginPath()
    ctx.moveTo(x - 2, fy)
    ctx.quadraticCurveTo(x - 22, fy + 4 + ond, x - 40, fy + 2)
    ctx.lineTo(x - 36, fy + 14)
    ctx.lineTo(x - 40, fy + 26)
    ctx.quadraticCurveTo(x - 22, fy + 22 - ond, x - 2, fy + 26)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#34d399'
    ctx.fillRect(x - 36, fy + 11, 32, 3)
    ctx.fillStyle = '#fff'
    ctx.font = '900 11px "Space Grotesk", Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('B', x - 20, fy + 10)
  }

  private castelo(ctx: CanvasRenderingContext2D) {
    // a Agência do Banestes no fim da fase
    const x = this.fase.castelo * TS
    const chao = this.fase.base * TS
    const w = 7 * TS
    const h = 6 * TS
    ctx.fillStyle = '#e2e8f0'
    ctx.fillRect(x, chao - h, w, h)
    ctx.fillStyle = '#1e5bb8'
    ctx.fillRect(x - 6, chao - h - 18, w + 12, 22)
    for (let k = 0; k < 7; k++) ctx.fillRect(x - 6 + k * ((w + 12) / 7), chao - h - 30, (w + 12) / 14, 14)
    ctx.fillStyle = '#34d399'
    ctx.fillRect(x - 6, chao - h + 2, w + 12, 4)
    ctx.fillStyle = '#fff'
    ctx.font = '900 13px "Space Grotesk", Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('BANESTES', x + w / 2, chao - h - 3)
    // janelas
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = this.fase.tema.escuro ? '#fde68a' : '#7dd3fc'
        ctx.fillRect(x + 16 + i * 2.1 * TS, chao - h + 22 + j * 46, 26, 26)
        ctx.fillStyle = 'rgba(255,255,255,.4)'
        ctx.fillRect(x + 18 + i * 2.1 * TS, chao - h + 24 + j * 46, 5, 22)
      }
    // porta
    ctx.fillStyle = '#0b2a5b'
    rr(ctx, x + 3 * TS - 4, chao - 58, TS + 8, 58, 6)
    ctx.fill()
    ctx.fillStyle = 'rgba(125,211,252,.35)'
    ctx.fillRect(x + 3 * TS, chao - 54, TS, 50)
    // mastro com bandeirinha
    ctx.fillStyle = '#d1d5db'
    ctx.fillRect(x + w / 2 - 1.5, chao - h - 70, 3, 40)
    ctx.fillStyle = '#34d399'
    const ond = Math.sin(this.t * 5) * 2
    ctx.beginPath()
    ctx.moveTo(x + w / 2 + 1.5, chao - h - 70)
    ctx.lineTo(x + w / 2 + 24, chao - h - 64 + ond)
    ctx.lineTo(x + w / 2 + 1.5, chao - h - 56)
    ctx.fill()
  }

  private decor(ctx: CanvasRenderingContext2D, d: Fase['decor'][number]) {
    const tm = this.fase.tema
    if (d.tipo === 'arbusto') {
      ctx.fillStyle = tm.fundo === 'neve' ? '#e0f2fe' : tm.fundo === 'deserto' ? '#65a30d' : '#16a34a'
      for (const [ox, r] of [
        [0, 14],
        [16, 18],
        [34, 13]
      ]) {
        ctx.beginPath()
        ctx.arc(d.x + ox, d.y - r * 0.6, r, Math.PI, 0)
        ctx.fill()
      }
    } else if (d.tipo === 'flor') {
      for (let k = 0; k < 3; k++) {
        const x = d.x + k * 10
        const sw = Math.sin(this.t * 2 + k) * 2
        ctx.strokeStyle = '#15803d'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(x, d.y)
        ctx.lineTo(x + sw, d.y - 14)
        ctx.stroke()
        ctx.fillStyle = ['#f43f5e', '#fbbf24', '#a855f7'][k]
        ctx.beginPath()
        ctx.arc(x + sw, d.y - 16, 4, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#fff7'
        ctx.beginPath()
        ctx.arc(x + sw, d.y - 16, 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (d.tipo === 'placa') {
      ctx.fillStyle = '#92400e'
      ctx.fillRect(d.x - 2, d.y - 34, 4, 34)
      ctx.fillStyle = '#fef3c7'
      rr(ctx, d.x - 30, d.y - 52, 60, 24, 4)
      ctx.fill()
      ctx.strokeStyle = '#92400e'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#7c2d12'
      ctx.font = '800 9px Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(`FASE ${this.fase.n + 1} →`, d.x, d.y - 37)
    }
  }

  /* ---------------- fundo (paralaxe) ---------------- */
  private fundo(ctx: CanvasRenderingContext2D, cx: number, cy: number, W: number, H: number) {
    const tm = this.fase.tema
    const chaoTela = this.fase.base * TS - cy // linha do chão na tela
    const camada = (fator: number, larg: number, fn: (x: number, i: number) => void) => {
      const off = cx * fator
      const i0 = Math.floor(off / larg) - 1
      const i1 = Math.ceil((off + W) / larg) + 1
      for (let i = i0; i <= i1; i++) fn(i * larg - off, i)
    }
    const rnd = (i: number, k = 1) => {
      const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
      return s - Math.floor(s)
    }
    const nuvem = (x: number, y: number, s: number, cor = 'rgba(255,255,255,.9)') => {
      ctx.fillStyle = cor
      ctx.beginPath()
      ctx.arc(x, y, 16 * s, 0, Math.PI * 2)
      ctx.arc(x + 20 * s, y - 8 * s, 20 * s, 0, Math.PI * 2)
      ctx.arc(x + 42 * s, y, 15 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(x, y, 42 * s, 15 * s)
    }
    switch (tm.fundo) {
      case 'colinas':
        camada(0.08, 300, (x, i) => nuvem(x + rnd(i) * 120, 50 + rnd(i, 2) * 70, 0.9 + rnd(i, 3) * 0.6))
        camada(0.25, 380, (x, i) => {
          ctx.fillStyle = '#86efac'
          ctx.beginPath()
          ctx.ellipse(x + 190, chaoTela + 20, 200 + rnd(i) * 60, 120 + rnd(i, 2) * 70, 0, Math.PI, 0)
          ctx.fill()
        })
        camada(0.5, 260, (x, i) => {
          ctx.fillStyle = '#4ade80'
          ctx.beginPath()
          ctx.ellipse(x + 130, chaoTela + 10, 120 + rnd(i) * 40, 60 + rnd(i, 3) * 30, 0, Math.PI, 0)
          ctx.fill()
          ctx.fillStyle = 'rgba(255,255,255,.25)'
          ctx.beginPath()
          ctx.arc(x + 110, chaoTela - 30, 4, 0, Math.PI * 2)
          ctx.arc(x + 150, chaoTela - 20, 4, 0, Math.PI * 2)
          ctx.fill()
        })
        break
      case 'cidade':
        camada(0.06, 320, (x, i) => nuvem(x + rnd(i) * 140, 40 + rnd(i, 2) * 60, 1))
        camada(0.22, 90, (x, i) => {
          const h = 120 + rnd(i) * 160
          ctx.fillStyle = '#93c5fd'
          ctx.fillRect(x, chaoTela - h, 76, h)
        })
        camada(0.45, 120, (x, i) => {
          const h = 90 + rnd(i, 5) * 120
          ctx.fillStyle = ['#60a5fa', '#3b82f6', '#818cf8'][i % 3 < 0 ? 0 : i % 3]
          ctx.fillRect(x, chaoTela - h, 96, h)
          ctx.fillStyle = 'rgba(255,255,255,.55)'
          for (let a = 0; a < Math.floor(h / 26); a++) for (let b = 0; b < 3; b++) ctx.fillRect(x + 12 + b * 28, chaoTela - h + 12 + a * 26, 14, 12)
        })
        break
      case 'caverna':
        camada(0.2, 140, (x, i) => {
          ctx.fillStyle = '#1e1b4b'
          ctx.beginPath()
          ctx.moveTo(x, 0)
          ctx.lineTo(x + 30 + rnd(i) * 40, 60 + rnd(i, 2) * 90)
          ctx.lineTo(x + 100, 0)
          ctx.fill()
        })
        camada(0.4, 200, (x, i) => {
          const g = 0.5 + 0.5 * Math.sin(this.t * 2 + i)
          ctx.fillStyle = `rgba(56,189,248,${0.35 + g * 0.35})`
          const bx = x + rnd(i) * 160
          const by = chaoTela - 30 - rnd(i, 3) * 120
          ctx.beginPath()
          ctx.moveTo(bx, by - 18)
          ctx.lineTo(bx + 8, by)
          ctx.lineTo(bx, by + 10)
          ctx.lineTo(bx - 8, by)
          ctx.fill()
          ctx.fillStyle = '#312e81'
          ctx.fillRect(x, chaoTela - 40 - rnd(i, 4) * 50, 70, 200)
        })
        break
      case 'praia': {
        ctx.fillStyle = '#fef3c7'
        ctx.beginPath()
        ctx.arc(W * 0.75 - cx * 0.02, chaoTela - 170, 54, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#0ea5e9'
        ctx.fillRect(0, chaoTela - 70, W, 200)
        ctx.fillStyle = 'rgba(255,255,255,.5)'
        camada(0.3, 60, (x, i) => ctx.fillRect(x + ((this.t * 20 + i * 13) % 60), chaoTela - 60 + (i % 3) * 18, 26, 3))
        camada(0.5, 340, (x, i) => {
          const px = x + rnd(i) * 200
          ctx.strokeStyle = '#92400e'
          ctx.lineWidth = 8
          ctx.beginPath()
          ctx.moveTo(px, chaoTela)
          ctx.quadraticCurveTo(px + 20, chaoTela - 80, px + 6, chaoTela - 150)
          ctx.stroke()
          ctx.fillStyle = '#16a34a'
          for (let k = 0; k < 5; k++) {
            ctx.save()
            ctx.translate(px + 6, chaoTela - 150)
            ctx.rotate(-2.6 + k * 0.6 + Math.sin(this.t * 1.5 + k) * 0.05)
            ctx.beginPath()
            ctx.ellipse(32, 0, 34, 8, 0, 0, Math.PI * 2)
            ctx.fill()
            ctx.restore()
          }
        })
        break
      }
      case 'floresta':
        for (const [fator, cor, alt] of [
          [0.15, '#166534', 220],
          [0.35, '#15803d', 170],
          [0.6, '#14532d', 130]
        ] as const)
          camada(fator, 70, (x, i) => {
            const h = alt + rnd(i, fator * 10) * 60
            ctx.fillStyle = cor
            ctx.beginPath()
            ctx.moveTo(x - 20, chaoTela)
            ctx.lineTo(x + 35, chaoTela - h)
            ctx.lineTo(x + 90, chaoTela)
            ctx.fill()
          })
        ctx.fillStyle = 'rgba(254,249,195,.12)'
        camada(0.1, 260, (x) => {
          ctx.beginPath()
          ctx.moveTo(x, 0)
          ctx.lineTo(x + 50, 0)
          ctx.lineTo(x + 160, H)
          ctx.lineTo(x + 90, H)
          ctx.fill()
        })
        break
      case 'deserto':
        ctx.fillStyle = '#fff7ed'
        ctx.beginPath()
        ctx.arc(W * 0.2, 90, 60, 0, Math.PI * 2)
        ctx.fill()
        camada(0.2, 420, (x, i) => {
          ctx.fillStyle = '#fcd34d'
          ctx.beginPath()
          ctx.moveTo(x + 60, chaoTela)
          ctx.lineTo(x + 180 + rnd(i) * 40, chaoTela - 160 - rnd(i, 2) * 50)
          ctx.lineTo(x + 330, chaoTela)
          ctx.fill()
          ctx.fillStyle = 'rgba(180,83,9,.25)'
          ctx.beginPath()
          ctx.moveTo(x + 180 + rnd(i) * 40, chaoTela - 160 - rnd(i, 2) * 50)
          ctx.lineTo(x + 330, chaoTela)
          ctx.lineTo(x + 230, chaoTela)
          ctx.fill()
        })
        camada(0.5, 300, (x, i) => {
          ctx.fillStyle = '#fbbf24'
          ctx.beginPath()
          ctx.ellipse(x + 150, chaoTela + 20, 190, 60 + rnd(i) * 20, 0, Math.PI, 0)
          ctx.fill()
          const px = x + rnd(i, 4) * 250
          ctx.fillStyle = '#4d7c0f'
          rr(ctx, px, chaoTela - 70, 14, 70, 7)
          ctx.fill()
          rr(ctx, px - 14, chaoTela - 50, 10, 26, 5)
          ctx.fill()
          rr(ctx, px + 18, chaoTela - 60, 10, 30, 5)
          ctx.fill()
        })
        break
      case 'neve':
        camada(0.15, 300, (x, i) => {
          const h = 220 + rnd(i) * 80
          ctx.fillStyle = '#93c5fd'
          ctx.beginPath()
          ctx.moveTo(x - 40, chaoTela)
          ctx.lineTo(x + 150, chaoTela - h)
          ctx.lineTo(x + 340, chaoTela)
          ctx.fill()
          ctx.fillStyle = '#f8fafc'
          ctx.beginPath()
          ctx.moveTo(x + 150, chaoTela - h)
          ctx.lineTo(x + 110, chaoTela - h + 70)
          ctx.lineTo(x + 140, chaoTela - h + 55)
          ctx.lineTo(x + 165, chaoTela - h + 75)
          ctx.lineTo(x + 192, chaoTela - h + 60)
          ctx.fill()
        })
        camada(0.45, 90, (x, i) => {
          const h = 70 + rnd(i, 3) * 50
          ctx.fillStyle = '#0f766e'
          for (let k = 0; k < 3; k++) {
            ctx.beginPath()
            ctx.moveTo(x + 10 - k * -2, chaoTela - k * (h / 3))
            ctx.lineTo(x + 40, chaoTela - h - 10 - k * 0)
            ctx.lineTo(x + 70 + k * -2, chaoTela - k * (h / 3))
            ctx.fill()
          }
          ctx.fillStyle = '#fff'
          ctx.beginPath()
          ctx.moveTo(x + 30, chaoTela - h + 10)
          ctx.lineTo(x + 40, chaoTela - h - 10)
          ctx.lineTo(x + 50, chaoTela - h + 10)
          ctx.fill()
        })
        break
      case 'nuvens':
        camada(0.1, 200, (x, i) => nuvem(x + rnd(i) * 60, 60 + rnd(i, 2) * 200, 0.8 + rnd(i, 3), 'rgba(255,255,255,.55)'))
        ctx.save()
        ctx.globalAlpha = 0.35
        ;['#f43f5e', '#f59e0b', '#fde047', '#4ade80', '#38bdf8', '#a78bfa'].forEach((c, k) => {
          ctx.strokeStyle = c
          ctx.lineWidth = 10
          ctx.beginPath()
          ctx.arc(W * 0.6 - cx * 0.03, chaoTela + 120, 330 - k * 10, Math.PI, 0)
          ctx.stroke()
        })
        ctx.restore()
        camada(0.4, 240, (x, i) => nuvem(x + rnd(i) * 80, chaoTela + 10 - rnd(i, 5) * 40, 1.6, '#fff'))
        break
      case 'noite':
        for (let k = 0; k < 60; k++) {
          const sx = (k * 137.5 - cx * 0.02) % W
          ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(this.t + k))})`
          ctx.fillRect(sx < 0 ? sx + W : sx, (k * 53) % (H * 0.6), 2, 2)
        }
        ctx.fillStyle = '#fef9c3'
        ctx.beginPath()
        ctx.arc(W * 0.8, 80, 34, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = tm.ceu[0]
        ctx.beginPath()
        ctx.arc(W * 0.8 + 14, 72, 30, 0, Math.PI * 2)
        ctx.fill()
        camada(0.3, 100, (x, i) => {
          const h = 140 + rnd(i) * 180
          ctx.fillStyle = '#1e1b4b'
          ctx.fillRect(x, chaoTela - h, 86, h)
          for (let a = 0; a < Math.floor(h / 22); a++)
            for (let b = 0; b < 3; b++) {
              if (rnd(i * 31 + a * 7 + b) < 0.45) continue
              ctx.fillStyle = ['#f0abfc', '#67e8f9', '#fde68a'][(a + b + i) % 3 < 0 ? 0 : (a + b + i) % 3]
              ctx.fillRect(x + 10 + b * 26, chaoTela - h + 10 + a * 22, 12, 9)
            }
        })
        break
      case 'castelo':
        ctx.fillStyle = 'rgba(248,113,113,.18)'
        ctx.fillRect(0, chaoTela - 40, W, H)
        camada(0.2, 260, (x, i) => {
          const h = 200 + rnd(i) * 100
          ctx.fillStyle = '#292524'
          ctx.fillRect(x + 40, chaoTela - h, 90, h)
          for (let k = 0; k < 4; k++) ctx.fillRect(x + 40 + k * 26, chaoTela - h - 16, 14, 16)
          ctx.fillStyle = `rgba(251,146,60,${0.5 + 0.3 * Math.sin(this.t * 3 + i)})`
          ctx.fillRect(x + 75, chaoTela - h + 40, 18, 26)
        })
        camada(0.45, 160, (x, i) => {
          ctx.strokeStyle = '#44403c'
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.moveTo(x + 40, 0)
          ctx.lineTo(x + 40 + Math.sin(this.t + i) * 6, 80 + rnd(i) * 60)
          ctx.stroke()
        })
        break
    }
  }

  private clima(ctx: CanvasRenderingContext2D, W: number, H: number) {
    const p = this.fase.tema.particula
    if (!p) return
    const n = p === 'neve' ? 70 : p === 'nuvem' ? 0 : 26
    for (let k = 0; k < n; k++) {
      const sx = (k * 97.3 + this.t * (p === 'neve' ? 20 : 30) * (1 + (k % 3)) - this.cam.x * 0.3) % (W + 40)
      const sy = (k * 53.7 + this.t * (p === 'neve' ? 40 + (k % 4) * 10 : p === 'brasa' ? -50 : p === 'bolha' ? -30 : 25)) % (H + 40)
      const x = sx < 0 ? sx + W + 40 : sx
      const y = sy < 0 ? sy + H + 40 : sy
      switch (p) {
        case 'neve':
          ctx.fillStyle = 'rgba(255,255,255,.85)'
          ctx.beginPath()
          ctx.arc(x + Math.sin(this.t + k) * 8, y, 1.5 + (k % 3), 0, Math.PI * 2)
          ctx.fill()
          break
        case 'folha':
          ctx.save()
          ctx.translate(x, y)
          ctx.rotate(this.t * 2 + k)
          ctx.fillStyle = k % 2 ? '#86efac' : '#facc15'
          ctx.beginPath()
          ctx.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
          break
        case 'vagalume':
          ctx.fillStyle = `rgba(253,224,71,${0.3 + 0.7 * Math.abs(Math.sin(this.t * 2 + k))})`
          ctx.beginPath()
          ctx.arc(x + Math.sin(this.t + k) * 12, y, 2, 0, Math.PI * 2)
          ctx.fill()
          break
        case 'brasa':
          ctx.fillStyle = `rgba(251,146,60,${0.4 + 0.5 * Math.abs(Math.sin(this.t * 3 + k))})`
          ctx.fillRect(x + Math.sin(this.t * 2 + k) * 6, y, 2.5, 2.5)
          break
        case 'brilho':
          ctx.fillStyle = `rgba(255,255,255,${0.5 * Math.abs(Math.sin(this.t * 2 + k))})`
          ctx.fillRect(x, y, 2, 2)
          break
        case 'areia':
          ctx.fillStyle = 'rgba(180,83,9,.35)'
          ctx.fillRect(x, y, 3, 1.5)
          break
        case 'bolha':
          ctx.strokeStyle = 'rgba(255,255,255,.6)'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.arc(x, y, 3 + (k % 3), 0, Math.PI * 2)
          ctx.stroke()
          break
      }
    }
  }
}

const NOME_DROP: Record<ItemId, string> = { estrela: '+⭐ ESTRELA', cura: '+❤️ CURA', troca: '+⏭️ TROCA', arma: '+🔫 ARMA' }
const ICONE_DROP: Record<ItemId, string> = { estrela: '⭐', cura: '❤️', troca: '⏭️', arma: '🔫' }
const COR_DROP: Record<ItemId, string> = { estrela: '#fbbf24', cura: '#f43f5e', troca: '#22d3ee', arma: '#a3e635' }
