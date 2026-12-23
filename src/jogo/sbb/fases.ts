// Fases do Super Banestes Bros: 10 por matéria, montadas por código a partir de trechos
// (subidas, descidas, buracos, canos, escadas, plataformas, plataformas móveis, molas, espinhos,
// blocos de livro, túneis). O terreno é sempre o mesmo para a mesma matéria e fase (semente);
// os inimigos mudam a cada vez que a fase começa. No fim: arena do chefe, escadaria e bandeira.
import { semente } from '../nivel'
import type { Faixa } from '../som'
import { CHEFES, sortearInimigo, type Comportamento, type DefInimigo } from './monstros'

export const TS = 32 // tamanho do bloco (px)
export const ALT = 22 // linhas da fase (a câmera acompanha na vertical)
export const BASE = 16 // linha do chão "normal" (sobe e desce em volta dela)
const SOLO_MIN = BASE - 8 // ponto mais alto do terreno
const SOLO_MAX = BASE + 3 // ponto mais baixo (vales)

export const Tile = {
  Vazio: 0,
  Chao: 1,
  Tijolo: 2,
  Bloco: 3, // bloco de livros (bate de baixo e saem livros)
  Usado: 4,
  Plat: 5, // plataforma: passa por baixo e pisa em cima
  Pedra: 6,
  Cano: 7, // sólido; o cano é desenhado à parte
  Espinho: 8,
  Portao: 9, // portão da arena do chefe (sólido só quando fechado)
  Fundo: 10, // parede de fundo de túnel/caverna (não é sólida, só desenho)
  Nuvem: 11 // chão de nuvem (sólido) das salas no céu
} as const
export type Tile = (typeof Tile)[keyof typeof Tile]

export const SOLIDOS = new Set<number>([Tile.Chao, Tile.Tijolo, Tile.Bloco, Tile.Usado, Tile.Pedra, Tile.Cano, Tile.Nuvem])

export type Fundo = 'colinas' | 'cidade' | 'caverna' | 'praia' | 'floresta' | 'deserto' | 'neve' | 'nuvens' | 'noite' | 'castelo'
export type Particula = 'folha' | 'neve' | 'brilho' | 'vagalume' | 'brasa' | 'areia' | 'bolha' | 'nuvem' | null

export interface Tema {
  nome: string
  ceu: [string, string]
  chaoTopo: string
  terra: string
  terra2: string
  tijolo: string
  pedra: string
  plat: string
  cano: string
  fundo: Fundo
  particula: Particula
  musica: Faixa
  escuro?: boolean
}

export const TEMAS: Tema[] = [
  { nome: 'Campos do Saber', ceu: ['#5ec8ff', '#c9f1ff'], chaoTopo: '#4ade80', terra: '#a0602b', terra2: '#7c4519', tijolo: '#c2571b', pedra: '#a8a29e', plat: '#f59e0b', cano: '#16a34a', fundo: 'colinas', particula: 'folha', musica: 'sbb' },
  { nome: 'Vila da Agência', ceu: ['#7dd3fc', '#e0f2fe'], chaoTopo: '#22c55e', terra: '#9a5b2c', terra2: '#6b3a16', tijolo: '#b45309', pedra: '#94a3b8', plat: '#1e5bb8', cano: '#0ea5e9', fundo: 'cidade', particula: 'nuvem', musica: 'sbb' },
  { nome: 'Cavernas do Cofre', ceu: ['#0b1026', '#1e1b4b'], chaoTopo: '#60a5fa', terra: '#334155', terra2: '#1e293b', tijolo: '#2563eb', pedra: '#475569', plat: '#7c3aed', cano: '#0891b2', fundo: 'caverna', particula: 'brilho', musica: 'sbbNoite', escuro: true },
  { nome: 'Praia dos Juros', ceu: ['#fb923c', '#fde68a'], chaoTopo: '#fde68a', terra: '#eab308', terra2: '#ca8a04', tijolo: '#ea580c', pedra: '#d6d3d1', plat: '#06b6d4', cano: '#14b8a6', fundo: 'praia', particula: 'bolha', musica: 'sbb' },
  { nome: 'Floresta das Questões', ceu: ['#34d399', '#d9f99d'], chaoTopo: '#15803d', terra: '#713f12', terra2: '#451a03', tijolo: '#92400e', pedra: '#78716c', plat: '#a16207', cano: '#166534', fundo: 'floresta', particula: 'vagalume', musica: 'sbb' },
  { nome: 'Deserto da Inflação', ceu: ['#fbbf24', '#fff7d6'], chaoTopo: '#fcd34d', terra: '#d97706', terra2: '#b45309', tijolo: '#c2410c', pedra: '#e7c89c', plat: '#be123c', cano: '#65a30d', fundo: 'deserto', particula: 'areia', musica: 'sbb' },
  { nome: 'Montanhas Geladas', ceu: ['#93c5fd', '#f0f9ff'], chaoTopo: '#f8fafc', terra: '#7dd3fc', terra2: '#38bdf8', tijolo: '#0284c7', pedra: '#cbd5e1', plat: '#e0f2fe', cano: '#0369a1', fundo: 'neve', particula: 'neve', musica: 'sbb' },
  { nome: 'Nuvens do Ranking', ceu: ['#a5b4fc', '#fdf2f8'], chaoTopo: '#ffffff', terra: '#e0e7ff', terra2: '#c7d2fe', tijolo: '#f472b6', pedra: '#ddd6fe', plat: '#fbbf24', cano: '#ec4899', fundo: 'nuvens', particula: 'brilho', musica: 'sbb' },
  { nome: 'Cidade Noturna', ceu: ['#0f0c29', '#302b63'], chaoTopo: '#a855f7', terra: '#3b0764', terra2: '#1e1b4b', tijolo: '#db2777', pedra: '#4c1d95', plat: '#22d3ee', cano: '#c026d3', fundo: 'noite', particula: 'vagalume', musica: 'sbbNoite', escuro: true },
  { nome: 'Castelo da Prova Final', ceu: ['#1c0a0a', '#7f1d1d'], chaoTopo: '#78716c', terra: '#44403c', terra2: '#292524', tijolo: '#57534e', pedra: '#57534e', plat: '#dc2626', cano: '#991b1b', fundo: 'castelo', particula: 'brasa', musica: 'sbbNoite', escuro: true }
]

export interface InimigoDef {
  x: number // px (pés)
  y: number
  comp: Comportamento
  def: DefInimigo
  misto: boolean
  vida: number
  chefe?: boolean
}

export interface Fase {
  n: number // 0..9
  tema: Tema
  w: number
  h: number
  tiles: Uint8Array
  canos: { x: number; y: number; h: number; warp?: boolean }[]
  livros: { x: number; y: number }[]
  blocos: Map<number, number> // índice do bloco → livros dentro
  inimigos: InimigoDef[]
  moveis: { x: number; y: number; w: number; eixo: 'x' | 'y'; amp: number; vel: number; fase: number }[]
  molas: { x: number; y: number }[]
  decor: { tipo: 'arbusto' | 'placa' | 'flor' | 'pedrinha'; x: number; y: number }[]
  inicio: { x: number; y: number }
  checkpoint: { x: number; y: number }
  arena: { ini: number; fim: number }
  bandeira: { x: number; base: number; alt: number }
  castelo: number
  chao: number[] // linha do chão em cada coluna (para o desenho do fundo)
  base: number // linha do chão de referência (paralaxe do fundo)
  /** canos que levam para outro lugar: entra por cima (↓) e sai pelo cano de destino */
  warps: { x: number; y: number; para: { x: number; y: number }; tipo: 'sala' | 'atalho' | 'volta' }[]
  /** áreas da fase: a principal e as salas secretas (a câmera fica presa na área onde o jogador está) */
  zonas: { x0: number; x1: number; tipo: 'principal' | 'subsolo' | 'nuvens' }[]
}

/** Sangue dos inimigos e do chefe (dano de cada acerto = 25) */
export const DANO_ACERTO = 25
export const VIDA_JOGADOR = 100
export const vidaChefe = (n: number) => [50, 75, 100, 125, 150, 175, 200, 225, 250, 300][n] ?? 300
export const danoInimigo = (n: number, chefe: boolean) => (chefe ? 20 + 2 * n : 14 + n)

function vidaInimigo(n: number, r: () => number): number {
  const op = n < 3 ? [25, 25, 50] : n < 6 ? [25, 50, 50, 75] : [50, 50, 75, 75]
  return op[Math.floor(r() * op.length)]
}

/** Monta a fase n (0..9) da matéria */
export function gerarFase(materia: string, n: number): Fase {
  let h = 0
  for (const c of materia) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const r = semente(h + n * 7919 + 13)
  const rnd = Math.random
  const tema = TEMAS[n]
  const base = 170 + n * 14 // comprimento do percurso
  const LARG_SALA = 30
  const MAX_SALAS = 2
  // folga: o último trecho pode passar do limite, o castelo precisa caber e as salas secretas vêm depois
  const w = base + 46 + MAX_SALAS * (LARG_SALA + 3)
  const H = ALT
  const tiles = new Uint8Array(w * H)
  const chao: number[] = new Array(w).fill(BASE)
  const warps: Fase['warps'] = []
  const zonas: Fase['zonas'] = []
  const canos: Fase['canos'] = []
  const livros: Fase['livros'] = []
  const blocos = new Map<number, number>()
  const inimigos: InimigoDef[] = []
  const moveis: Fase['moveis'] = []
  const molas: Fase['molas'] = []
  const decor: Fase['decor'] = []
  const set = (x: number, y: number, t: Tile) => {
    if (x >= 0 && y >= 0 && x < w && y < H) tiles[y * w + x] = t
  }
  const get = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < H ? tiles[y * w + x] : 0)
  const coluna = (x: number, topo: number) => {
    chao[x] = topo
    for (let y = topo; y < H; y++) set(x, y, Tile.Chao)
  }
  const buraco = (x: number) => {
    chao[x] = H + 5
    for (let y = 0; y < H; y++) if (get(x, y) === Tile.Chao) set(x, y, Tile.Vazio)
  }
  const livro = (tx: number, ty: number) => livros.push({ x: (tx + 0.5) * TS, y: (ty + 0.5) * TS })
  const arco = (x0: number, x1: number, topo: number, alt = 2) => {
    for (let x = x0; x <= x1; x++) {
      const k = (x - x0) / Math.max(1, x1 - x0)
      livro(x, topo - 1 - Math.round(Math.sin(k * Math.PI) * alt))
    }
  }
  const bloco = (x: number, y: number, qtd: number) => {
    set(x, y, Tile.Bloco)
    blocos.set(y * w + x, qtd)
  }
  const inimigosVagos: { x: number; y: number; ar: boolean }[] = []
  const vaga = (tx: number, topo: number, ar = false) => inimigosVagos.push({ x: (tx + 0.5) * TS, y: ar ? (topo - 3 - Math.floor(r() * 3)) * TS : topo * TS, ar })

  let x = 0
  let solo = BASE
  const limitar = (v: number) => Math.max(SOLO_MIN, Math.min(SOLO_MAX, v))
  const plano = (len: number) => {
    for (let k = 0; k < len && x < w; k++) coluna(x++, solo)
  }
  // começo seguro
  plano(12)
  decor.push({ tipo: 'placa', x: 4 * TS, y: solo * TS })
  const inicio = { x: 3 * TS, y: solo * TS }

  const fimTrechos = base - 52 // depois: arena (26) + escadaria, bandeira e castelo
  // canos-passagem: a entrada é criada num trecho; a saída aparece uns 25 a 40 blocos depois
  const salasPedidas: { entrada: { x: number; y: number }; tipo: 'subsolo' | 'nuvens'; saidaEm: number }[] = []
  let atalhoPendente: { entrada: { x: number; y: number }; saidaEm: number } | null = null
  const qtdPassagens = n < 2 ? 1 : 2
  let passagens = 0
  const cano = (alt: number, marcarWarp = false) => {
    const top = solo - alt
    canos.push({ x, y: top, h: alt + (H - solo), warp: marcarWarp })
    for (const dx of [0, 1]) {
      coluna(x + dx, solo)
      for (let y = top; y < solo; y++) set(x + dx, y, Tile.Cano)
    }
    const pos = { x, y: top }
    x += 2
    return pos
  }
  // saída (cano no chão, sem setinha) para onde as passagens levam de volta
  const saidaPendente = () => {
    const sala = salasPedidas.find((p) => !('saida' in p) && x >= p.saidaEm)
    const at = atalhoPendente && x >= atalhoPendente.saidaEm ? atalhoPendente : null
    if (!sala && !at) return false
    plano(2)
    const pos = cano(2)
    livro(pos.x, pos.y - 2)
    livro(pos.x + 1, pos.y - 2)
    plano(3)
    if (at) {
      warps.push({ x: at.entrada.x, y: at.entrada.y, para: pos, tipo: 'atalho' })
      atalhoPendente = null
    } else if (sala) (sala as typeof sala & { saida?: { x: number; y: number } }).saida = pos
    return true
  }
  let checkpoint: { x: number; y: number } | null = null
  const dificil = n / 9 // 0..1

  const trechos: (() => void)[] = [
    // plano com livros e arbustos
    () => {
      const len = 6 + Math.floor(r() * 5)
      const x0 = x
      plano(len)
      if (r() < 0.6) arco(x0 + 1, x0 + len - 2, solo, 1 + Math.floor(r() * 2))
      decor.push({ tipo: r() < 0.5 ? 'arbusto' : 'flor', x: (x0 + 2) * TS, y: solo * TS })
      vaga(x0 + Math.floor(len / 2), solo)
    },
    // subida ou descida em degraus
    () => {
      const alvo = limitar(solo + (r() < 0.55 ? -1 : 1) * (1 + Math.floor(r() * 3)))
      while (solo !== alvo) {
        solo += alvo > solo ? 1 : -1
        plano(2 + Math.floor(r() * 2))
      }
      const x0 = x
      plano(4 + Math.floor(r() * 3))
      vaga(x0 + 2, solo)
      if (r() < 0.5) arco(x0, x - 1, solo, 1)
    },
    // buraco (com plataforma no meio quando é largo)
    () => {
      plano(2)
      const larg = 2 + Math.floor(r() * (1 + Math.min(3, n / 2.5)))
      const x0 = x
      for (let k = 0; k < larg; k++) buraco(x++)
      if (larg >= 4) {
        const py = solo - 3
        for (let k = 1; k < larg - 1; k++) set(x0 + k, py, Tile.Plat)
        livro(x0 + Math.floor(larg / 2), py - 1)
      } else arco(x0 - 1, x0 + larg, solo, 2)
      if (r() < 0.6) solo = limitar(solo + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2)))
      plano(3)
    },
    // blocos de livro e tijolos
    () => {
      const x0 = x
      const len = 8 + Math.floor(r() * 4)
      plano(len)
      const by = solo - 4
      const bx = x0 + 2
      const qtd = 3 + Math.floor(r() * 3)
      for (let k = 0; k < qtd; k++) {
        if (r() < 0.45) bloco(bx + k, by, 3 + Math.floor(r() * 4))
        else set(bx + k, by, Tile.Tijolo)
      }
      if (r() < 0.5) {
        for (let k = 1; k < qtd - 1; k++) set(bx + k, by - 4, Tile.Tijolo)
        bloco(bx + Math.floor(qtd / 2), by - 4, 6)
        arco(bx + 1, bx + qtd - 2, by - 4, 0)
      } else arco(bx, bx + qtd - 1, by, 0)
      vaga(x0 + len - 2, solo)
    },
    // canos
    () => {
      const qtd = 1 + Math.floor(r() * 3)
      plano(2)
      for (let k = 0; k < qtd; k++) {
        const alt = 2 + Math.floor(r() * (2 + Math.min(2, n / 3)))
        const top = solo - alt
        canos.push({ x, y: top, h: alt + (H - solo) })
        for (const dx of [0, 1]) {
          coluna(x + dx, solo)
          for (let y = top; y < solo; y++) set(x + dx, y, Tile.Cano)
        }
        livro(x, top - 2)
        livro(x + 1, top - 2)
        x += 2
        const x0 = x
        plano(3 + Math.floor(r() * 3))
        if (k < qtd - 1) vaga(x0 + 1, solo)
      }
    },
    // escadaria (pirâmide), com buraco no meio nas fases mais difíceis
    () => {
      plano(2)
      const alt = 3 + Math.floor(r() * 2)
      for (let k = 1; k <= alt; k++) {
        coluna(x, solo)
        for (let y = solo - k; y < solo; y++) set(x, y, Tile.Pedra)
        x++
      }
      if (n >= 2 && r() < 0.6) {
        for (let k = 0; k < 2; k++) buraco(x++)
        livro(x - 1, solo - alt - 2)
      } else livro(x, solo - alt - 2)
      for (let k = alt; k >= 1; k--) {
        coluna(x, solo)
        for (let y = solo - k; y < solo; y++) set(x, y, Tile.Pedra)
        x++
      }
      plano(3)
    },
    // plataformas suspensas sobre um vão
    () => {
      plano(2)
      const larg = 7 + Math.floor(r() * (3 + n / 2))
      const x0 = x
      for (let k = 0; k < larg; k++) buraco(x++)
      let px = x0 + 1
      let py = solo - 2
      while (px < x0 + larg - 2) {
        const pw = 2 + Math.floor(r() * 2)
        for (let k = 0; k < pw && px + k < x0 + larg; k++) set(px + k, py, Tile.Plat)
        livro(px, py - 1)
        if (r() < 0.3) vaga(px + 1, py, true)
        px += pw + 1 + Math.floor(r() * 2)
        py = Math.max(solo - 7, Math.min(solo - 1, py + Math.floor(r() * 5) - 2))
      }
      plano(3)
    },
    // plataforma móvel
    () => {
      plano(2)
      const larg = 7 + Math.floor(r() * 3)
      const x0 = x
      for (let k = 0; k < larg; k++) buraco(x++)
      const eixo = r() < 0.65 ? 'x' : 'y'
      moveis.push({ x: (x0 + 1) * TS, y: (solo - (eixo === 'y' ? 1 : 0)) * TS, w: 3, eixo, amp: eixo === 'x' ? (larg - 5) * TS : 3 * TS, vel: 0.7 + r() * 0.5 + dificil * 0.4, fase: r() * 6 })
      arco(x0 + 1, x0 + larg - 2, solo - 2, 1)
      plano(3)
    },
    // mola para um patamar alto cheio de livros
    () => {
      plano(3)
      molas.push({ x: x - 1, y: solo })
      const alto = Math.max(SOLO_MIN - 2, solo - 6)
      const x0 = x
      for (let k = 0; k < 5; k++) {
        coluna(x, alto)
        livro(x, alto - 1)
        x++
      }
      bloco(x0 + 2, alto - 4, 8)
      vaga(x0 + 3, alto)
      // desce em degraus
      let s2 = alto
      while (s2 < solo) {
        s2 = Math.min(solo, s2 + 2)
        coluna(x++, s2)
        coluna(x++, s2)
      }
      plano(2)
    },
    // espinhos com tijolos por cima
    () => {
      if (n < 1) return trechos[0]()
      plano(2)
      const larg = 3 + Math.floor(r() * 3)
      const x0 = x
      for (let k = 0; k < larg; k++) {
        coluna(x, solo)
        set(x, solo - 1, Tile.Espinho)
        x++
      }
      for (let k = 0; k < larg; k += 2) set(x0 + k, solo - 4, Tile.Tijolo)
      livro(x0 + 1, solo - 5)
      plano(3)
    },
    // túnel baixo (cuidado com a cabeça)
    () => {
      if (n < 2) return trechos[3]()
      const x0 = x
      const len = 8 + Math.floor(r() * 4)
      plano(len)
      for (let k = 1; k < len - 1; k++) {
        set(x0 + k, solo - 3, Tile.Tijolo)
        if (k % 2) livro(x0 + k, solo - 1)
      }
      bloco(x0 + Math.floor(len / 2), solo - 3, 5)
      vaga(x0 + len - 3, solo)
    },
    // colina alta com voador por cima
    () => {
      const x0 = x
      const topo = Math.max(SOLO_MIN, solo - 3 - Math.floor(r() * 2))
      for (let s2 = solo - 1; s2 >= topo; s2--) {
        coluna(x++, s2)
        coluna(x++, s2)
      }
      const xt = x
      for (let k = 0; k < 4; k++) coluna(x++, topo)
      arco(xt, x - 1, topo, 2)
      vaga(xt + 1, topo, true)
      for (let s2 = topo + 1; s2 <= solo; s2++) {
        coluna(x++, s2)
        coluna(x++, s2)
      }
      decor.push({ tipo: 'flor', x: (x0 + 1) * TS, y: (solo - 1) * TS })
    },
    // colinas onduladas: o chão sobe e desce a cada poucos blocos
    () => {
      const len = 14 + Math.floor(r() * 8)
      const x0 = x
      let alvo = limitar(solo + (r() < 0.5 ? -3 : 3))
      for (let k = 0; k < len; k++) {
        if (k % (2 + Math.floor(r() * 2)) === 0) {
          if (solo === alvo) alvo = limitar(solo + (r() < 0.5 ? -1 : 1) * (2 + Math.floor(r() * 3)))
          solo += Math.sign(alvo - solo)
        }
        coluna(x, solo)
        if (k % 2 === 0) livro(x, solo - 2)
        x++
      }
      vaga(x0 + Math.floor(len / 3), chao[x0 + Math.floor(len / 3)])
      vaga(x0 + Math.floor((len * 2) / 3), chao[x0 + Math.floor((len * 2) / 3)])
    },
    // vale fundo: despenca, atravessa lá embaixo (com inimigos) e sobe de volta em degraus ou na mola
    () => {
      plano(2)
      const fundo = limitar(solo + 4 + Math.floor(r() * 2))
      if (fundo - solo < 3) return trechos[0]()
      const topoAntes = solo
      // queda com arco de livros mostrando o caminho
      arco(x, x + 3, solo, 2)
      solo = fundo
      const x0 = x
      const len = 8 + Math.floor(r() * 5)
      plano(len)
      vaga(x0 + 2, solo)
      vaga(x0 + len - 3, solo)
      if (r() < 0.5) bloco(x0 + Math.floor(len / 2), solo - 4, 4)
      for (let k = 1; k < len - 1; k += 2) livro(x0 + k, solo - 1)
      if (r() < 0.5) {
        molas.push({ x: x - 1, y: solo })
        solo = topoAntes
        plano(1)
      } else
        while (solo > topoAntes) {
          solo--
          plano(2)
        }
      plano(2)
    },
    // morro com túnel: dá para passar por dentro (escuro, com livros) ou subir e ir por cima
    () => {
      if (n < 1 && r() < 0.5) return trechos[1]()
      plano(4)
      const alt = 5 + Math.floor(r() * 2)
      const topo = solo - alt
      // degrau flutuante na frente: passa por baixo dele para o túnel, ou pula nele para subir o morro
      set(x - 2, solo - 3, Tile.Plat)
      set(x - 1, solo - 3, Tile.Plat)
      livro(x - 2, solo - 4)
      const x0 = x
      const meio = 10 + Math.floor(r() * 6)
      for (let k = 0; k < meio; k++) coluna(x++, topo)
      // túnel na altura do chão, atravessando o morro todo
      for (let tx = x0; tx < x; tx++) for (let y = solo - 3; y < solo; y++) set(tx, y, Tile.Fundo)
      for (let tx = x0 + 1; tx < x - 1; tx += 2) livro(tx, solo - 1)
      const xm = x0 + Math.floor(meio / 2)
      bloco(xm, solo - 4, 5)
      vaga(xm + 2, solo)
      // por cima: livros e um inimigo; do outro lado, despenca de volta ao chão
      arco(x0 + 1, x - 2, topo, 2)
      vaga(xm - 2, topo)
      plano(3)
    },
    // duas rotas: embaixo, espinhos e inimigos; em cima, tijolos com livros (sobe na mola)
    () => {
      if (n < 1) return trechos[0]()
      plano(2)
      molas.push({ x: x - 1, y: solo })
      const x0 = x
      const len = 14 + Math.floor(r() * 6)
      plano(len)
      for (let k = 3; k < len - 3; k += 5) {
        set(x0 + k, solo - 1, Tile.Espinho)
        set(x0 + k + 1, solo - 1, Tile.Espinho)
      }
      vaga(x0 + 2, solo)
      vaga(x0 + len - 2, solo)
      // rota de cima
      let py = solo - 6
      let px = x0
      while (px < x0 + len - 2) {
        const pw = 3 + Math.floor(r() * 3)
        for (let k = 0; k < pw && px + k < x0 + len; k++) set(px + k, py, Tile.Tijolo)
        arco(px, px + pw - 1, py, 1)
        if (r() < 0.35) bloco(px + 1, py - 4, 4)
        if (pw >= 4 && r() < 0.4) vaga(px + 2, py)
        px += pw + 2
        py = Math.max(SOLO_MIN - 3, Math.min(solo - 5, py + (r() < 0.5 ? -1 : 1)))
      }
      plano(2)
    },
    // cano-passagem: entra (↓) e vai para uma sala secreta ou cortar caminho
    () => {
      if (passagens >= qtdPassagens || x > fimTrechos - 45 || atalhoPendente) return trechos[4]()
      passagens++
      plano(3)
      const entrada = cano(2 + Math.floor(r() * 2), true)
      plano(3)
      if (salasPedidas.length < MAX_SALAS && r() < 0.7) salasPedidas.push({ entrada, tipo: tema.escuro || r() < 0.5 ? 'subsolo' : 'nuvens', saidaEm: x + 25 + Math.floor(r() * 12) })
      else atalhoPendente = { entrada, saidaEm: x + 22 + Math.floor(r() * 10) }
    }
  ]

  // peso de cada trecho, na ordem da lista acima
  const PESOS = [0.5, 1.3, 1, 0.9, 0.7, 1, 1, 0.9, 1, 0.9, 0.7, 1.2, 1.8, 1.5, 1.6, 1.3, 0.5]
  const totalPesos = PESOS.reduce((a, b) => a + b, 0)
  const escolher = () => {
    let v = r() * totalPesos
    for (let k = 0; k < trechos.length; k++) {
      v -= PESOS[k] ?? 1
      if (v <= 0) return k
    }
    return trechos.length - 1
  }
  // sequência de trechos (sem repetir o mesmo seguido)
  let ultimo = -1
  while (x < fimTrechos) {
    if (saidaPendente()) continue
    // toda fase tem pelo menos uma passagem por cano
    if (passagens === 0 && x > base * 0.22) {
      trechos[trechos.length - 1]()
      continue
    }
    // sorteio com peso: os trechos que sobem, descem e abrem caminhos saem mais
    let k = escolher()
    if (k === ultimo) k = escolher()
    ultimo = k
    // entre um trecho e outro, quase sempre o chão sobe ou desce um pouco
    if (r() < 0.55) {
      const alvo = limitar(solo + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2)))
      while (solo !== alvo) {
        solo += Math.sign(alvo - solo)
        plano(1 + Math.floor(r() * 2))
      }
    }
    trechos[k]()
    if (!checkpoint && x > w * 0.48) {
      // patamar do checkpoint
      plano(2)
      checkpoint = { x: (x - 1) * TS, y: solo * TS }
      plano(3)
    }
  }
  // passagens que ainda não ganharam saída: saem aqui, antes da arena
  while (saidaPendente()) {
    /* uma por vez */
  }
  for (const p of salasPedidas) if (!('saida' in p)) {
    plano(2)
    ;(p as typeof p & { saida?: { x: number; y: number } }).saida = cano(2)
    plano(3)
  }
  // (o TS não enxerga a mudança feita dentro dos trechos)
  const sobrou = atalhoPendente as { entrada: { x: number; y: number }; saidaEm: number } | null
  if (sobrou) {
    plano(2)
    warps.push({ x: sobrou.entrada.x, y: sobrou.entrada.y, para: cano(2), tipo: 'atalho' })
    plano(3)
  }
  // volta ao nível do chão para a arena
  while (solo !== BASE) {
    solo += solo < BASE ? 1 : -1
    plano(2)
  }
  plano(3)
  // arena do chefe (portões nas pontas)
  const arenaIni = x
  plano(24)
  const arenaFim = x
  for (let y = 0; y < solo; y++) {
    set(arenaIni, y, Tile.Portao)
    set(arenaFim, y, Tile.Portao)
  }
  // plataformas para fugir do chefe
  for (let k = 0; k < 3; k++) set(arenaIni + 6 + k, solo - 4, Tile.Plat)
  for (let k = 0; k < 3; k++) set(arenaIni + 15 + k, solo - 4, Tile.Plat)
  plano(3)
  // escadaria até a bandeira
  for (let k = 1; k <= 8; k++) {
    coluna(x, solo)
    for (let y = solo - k; y < solo; y++) set(x, y, Tile.Pedra)
    x++
  }
  plano(3)
  const bandeira = { x: x, base: solo - 1, alt: 10 }
  coluna(x, solo)
  set(x, solo - 1, Tile.Pedra)
  x++
  plano(4)
  const castelo = x
  const fimPrincipal = castelo + 14
  while (x < fimPrincipal) coluna(x++, solo)
  zonas.push({ x0: 0, x1: fimPrincipal, tipo: 'principal' })

  // salas secretas (depois do castelo, cada uma fechada; a câmera não mostra o resto)
  let sx = fimPrincipal + 2
  for (const p of salasPedidas) {
    const saida = (p as typeof p & { saida?: { x: number; y: number } }).saida!
    const x0 = sx
    const x1 = sx + LARG_SALA
    const piso = BASE
    const teto = piso - 9
    if (p.tipo === 'subsolo') {
      for (let tx = x0; tx < x1; tx++) for (let y = 0; y < H; y++) set(tx, y, y >= teto && y < piso && tx > x0 && tx < x1 - 1 ? Tile.Fundo : Tile.Tijolo)
    } else {
      for (let tx = x0; tx < x1; tx++) {
        for (let y = piso; y < H; y++) set(tx, y, Tile.Nuvem)
        if (tx === x0 || tx === x1 - 1) for (let y = 0; y < piso; y++) set(tx, y, Tile.Nuvem)
      }
    }
    for (let tx = x0; tx < x1; tx++) chao[tx] = piso
    // cano de chegada (à esquerda) e de saída (à direita)
    const chegada = { x: x0 + 2, y: piso - 2 }
    const volta = { x: x1 - 5, y: piso - 2 }
    for (const c of [chegada, volta]) {
      canos.push({ x: c.x, y: c.y, h: 2 + (H - piso), warp: c === volta })
      for (const dx of [0, 1]) for (let y = c.y; y < H; y++) set(c.x + dx, y, Tile.Cano)
    }
    warps.push({ x: p.entrada.x, y: p.entrada.y, para: chegada, tipo: 'sala' })
    warps.push({ x: volta.x, y: volta.y, para: saida, tipo: 'volta' })
    // recheio: muitos livros, blocos e plataformas
    const ini = x0 + 5
    const fim = x1 - 7
    for (let tx = ini; tx < fim; tx++) livro(tx, piso - 1)
    for (let k = ini + 1; k < fim - 2; k += 6) {
      const alt = piso - 3 - Math.floor(r() * 3)
      for (let d = 0; d < 3; d++) set(k + d, alt, p.tipo === 'subsolo' ? Tile.Tijolo : Tile.Plat)
      arco(k, k + 2, alt, 1)
      if (r() < 0.5) bloco(k + 1, alt - 4 < teto + 1 ? alt - 3 : alt - 4, 6)
    }
    if (n >= 3) vaga(Math.floor((ini + fim) / 2), piso)
    zonas.push({ x0, x1, tipo: p.tipo })
    sx = x1 + 3
  }

  // inimigos nas vagas (sem dois muito perto, e longe do começo)
  const qtdAlvo = 10 + Math.round(n * 1.6)
  const vagas = inimigosVagos.filter((v) => v.x > 16 * TS && v.x < arenaIni * TS - 3 * TS)
  const escolhidas: typeof vagas = []
  for (const v of vagas.sort(() => r() - 0.5)) {
    if (escolhidas.length >= qtdAlvo) break
    if (escolhidas.some((e) => Math.abs(e.x - v.x) < 5 * TS)) continue
    escolhidas.push(v)
  }
  for (const v of escolhidas) {
    const def = sortearInimigo(rnd, v.ar ? ['virus', 'livro', 'fantasma'] : undefined)
    const comp: Comportamento = v.ar ? 'voador' : def.comp === 'voador' ? 'andarilho' : def.comp
    inimigos.push({ x: v.x, y: v.y, comp, def, misto: rnd() < 0.3, vida: vidaInimigo(n, rnd) })
  }
  // chefe
  const c = CHEFES[n]
  inimigos.push({
    x: (arenaIni + 17) * TS,
    y: (c.comp === 'voador' ? solo - 3 : solo) * TS,
    comp: c.comp,
    def: { nome: c.nome, comp: c.comp, visual: { forma: c.forma, cor: c.cor, cor2: c.cor2, olhos: 1, tam: 1.75, coroa: true } },
    misto: false,
    vida: vidaChefe(n),
    chefe: true
  })

  return {
    n,
    tema,
    w,
    h: H,
    tiles,
    canos,
    livros,
    blocos,
    inimigos,
    moveis,
    molas,
    decor,
    inicio,
    checkpoint: checkpoint ?? { x: Math.floor(base / 2) * TS, y: BASE * TS },
    arena: { ini: arenaIni, fim: arenaFim },
    bandeira,
    castelo,
    chao,
    base: BASE,
    warps,
    zonas
  }
}
