// Controles do jogo: teclado, controle (Gamepad API) e toque (direcional e botões na tela).
// Movimento contínuo vem de eixo(); ações viram eventos entregues só à camada do topo
// (mapa → menu → batalha…), para um botão não agir em duas telas ao mesmo tempo.

export type Botao = 'acao' | 'voltar' | 'menu' | 'salvar' | 'cima' | 'baixo' | 'esq' | 'dir' | 'n1' | 'n2' | 'n3' | 'n4' | 'n5'
export type Ouvinte = (b: Botao) => boolean | void // devolve false para deixar passar para a camada de baixo

const TECLAS: Record<string, Botao> = {
  Enter: 'acao',
  ' ': 'acao',
  e: 'acao',
  z: 'acao',
  Escape: 'voltar',
  Backspace: 'voltar',
  x: 'voltar',
  m: 'menu',
  Tab: 'menu',
  ArrowUp: 'cima',
  w: 'cima',
  ArrowDown: 'baixo',
  s: 'baixo',
  ArrowLeft: 'esq',
  a: 'esq',
  ArrowRight: 'dir',
  d: 'dir',
  '1': 'n1',
  '2': 'n2',
  '3': 'n3',
  '4': 'n4',
  '5': 'n5',
  f: 'salvar'
}

// Botões padrão (mapeamento "standard" dos controles de Xbox/PlayStation/genéricos)
const PAD: [number, Botao][] = [
  [0, 'acao'],
  [1, 'voltar'],
  [9, 'menu'],
  [8, 'menu'],
  [2, 'salvar'], // X (Xbox) / quadrado (PlayStation)
  [3, 'salvar'], // Y (Xbox) / triângulo (PlayStation)
  [12, 'cima'],
  [13, 'baixo'],
  [14, 'esq'],
  [15, 'dir']
]

export class Entrada {
  private teclas = new Set<string>()
  private pilha: Ouvinte[] = []
  private padAntes = new Map<number, boolean[]>()
  private stickAntes = { x: 0, y: 0 }
  private raf = 0
  toque = { x: 0, y: 0 }
  seguraToque = new Set<Botao>() // botões da tela que estão apertados (pulo do Super Banestes Bros)
  controleConectado = false
  aoMudarControle?: (conectado: boolean) => void

  private ligado = false

  /** Começa a ouvir teclado e controles (pode ser chamado de novo depois de desligar) */
  ligar() {
    if (this.ligado) return
    this.ligado = true
    window.addEventListener('keydown', this.down)
    window.addEventListener('keyup', this.up)
    window.addEventListener('blur', this.limpar)
    const loop = () => {
      this.lerControles()
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  desligar() {
    this.ligado = false
    window.removeEventListener('keydown', this.down)
    window.removeEventListener('keyup', this.up)
    window.removeEventListener('blur', this.limpar)
    cancelAnimationFrame(this.raf)
    this.teclas.clear()
    this.seguraToque.clear()
    this.toque = { x: 0, y: 0 }
  }

  /** Coloca uma camada no topo; devolve a função que a retira */
  empilhar(fn: Ouvinte): () => void {
    this.pilha.push(fn)
    return () => {
      const i = this.pilha.lastIndexOf(fn)
      if (i >= 0) this.pilha.splice(i, 1)
    }
  }

  disparar(b: Botao) {
    for (let i = this.pilha.length - 1; i >= 0; i--) if (this.pilha[i](b) !== false) return
  }

  /** Direção de movimento (-1..1), juntando teclado, controle e direcional da tela */
  eixo(): { x: number; y: number } {
    let x = 0,
      y = 0
    const t = this.teclas
    if (t.has('ArrowLeft') || t.has('a')) x -= 1
    if (t.has('ArrowRight') || t.has('d')) x += 1
    if (t.has('ArrowUp') || t.has('w')) y -= 1
    if (t.has('ArrowDown') || t.has('s')) y += 1
    for (const gp of this.controles()) {
      const ax = gp.axes[0] ?? 0
      const ay = gp.axes[1] ?? 0
      if (Math.hypot(ax, ay) > 0.25) {
        x += ax
        y += ay
      }
      if (gp.buttons[14]?.pressed) x -= 1
      if (gp.buttons[15]?.pressed) x += 1
      if (gp.buttons[12]?.pressed) y -= 1
      if (gp.buttons[13]?.pressed) y += 1
    }
    x += this.toque.x
    y += this.toque.y
    const n = Math.hypot(x, y)
    return n > 1 ? { x: x / n, y: y / n } : { x, y }
  }

  /** O botão está apertado agora? (teclado, controle ou tela) — para pulo mais alto segurando */
  segurando(b: Botao): boolean {
    if (this.seguraToque.has(b)) return true
    for (const [k, v] of Object.entries(TECLAS)) if (v === b && this.teclas.has(k)) return true
    for (const gp of this.controles()) for (const [i, v] of PAD) if (v === b && gp.buttons[i]?.pressed) return true
    return false
  }

  private down = (e: KeyboardEvent) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
    const b = TECLAS[k]
    if (b) e.preventDefault()
    if (!e.repeat) this.teclas.add(k)
    if (!b) return
    // repetição só para setas (navegar em listas segurando a tecla)
    if (e.repeat && !['cima', 'baixo', 'esq', 'dir'].includes(b)) return
    this.disparar(b)
  }

  private up = (e: KeyboardEvent) => {
    this.teclas.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)
  }

  private limpar = () => this.teclas.clear()

  private controles(): Gamepad[] {
    if (!navigator.getGamepads) return []
    return [...navigator.getGamepads()].filter((g): g is Gamepad => !!g && g.connected)
  }

  private lerControles() {
    const pads = this.controles()
    const conectado = pads.length > 0
    if (conectado !== this.controleConectado) {
      this.controleConectado = conectado
      this.aoMudarControle?.(conectado)
    }
    for (const gp of pads) {
      const antes = this.padAntes.get(gp.index) ?? []
      const agora = gp.buttons.map((b) => b.pressed)
      for (const [i, b] of PAD) if (agora[i] && !antes[i]) this.disparar(b)
      this.padAntes.set(gp.index, agora)
      // analógico também navega em menus (um evento ao cruzar o limite)
      const ax = gp.axes[0] ?? 0
      const ay = gp.axes[1] ?? 0
      const sx = ax > 0.6 ? 1 : ax < -0.6 ? -1 : 0
      const sy = ay > 0.6 ? 1 : ay < -0.6 ? -1 : 0
      if (sx !== this.stickAntes.x && sx) this.disparar(sx > 0 ? 'dir' : 'esq')
      if (sy !== this.stickAntes.y && sy) this.disparar(sy > 0 ? 'baixo' : 'cima')
      this.stickAntes = { x: sx, y: sy }
    }
  }
}
