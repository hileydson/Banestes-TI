// Músicas e efeitos sonoros gerados na hora pelo navegador (Web Audio): nenhum arquivo de áudio
// é baixado, então o jogo não pesa no site nem na franquia de tráfego da hospedagem.

export type Faixa = 'hall' | 'biblioteca' | 'sala' | 'arena' | 'batalha' | 'titulo' | 'sbb' | 'sbbNoite' | 'chefe' | 'mapaSbb'
export type Efeito =
  | 'selecao'
  | 'confirma'
  | 'porta'
  | 'acerto'
  | 'erro'
  | 'impacto'
  | 'carga'
  | 'vitoria'
  | 'derrota'
  | 'tique'
  | 'convite'
  | 'whoosh'
  | 'fala'
  | 'pulo'
  | 'livro'
  | 'item'
  | 'tiro'
  | 'dano'
  | 'bandeira'
  | 'mola'
  | 'bloco'
  | 'cura'
  | 'fase'
  | 'mira'
  | 'alerta'
  | 'cano'

interface Musica {
  bpm: number
  acordes: number[][] // notas MIDI de cada compasso
  tocar(m: Som, t: number, passo: number, acorde: number[], dur16: number): void
}

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

const MUSICAS: Record<Faixa, Musica> = {
  // tela inicial: acordes suaves com brilho
  titulo: {
    bpm: 78,
    acordes: [
      [60, 64, 67, 71],
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [55, 59, 62, 65]
    ],
    tocar(m, t, p, a, d) {
      if (p % 16 === 0) a.forEach((n) => m.nota(t, n, d * 15, 'sine', 0.035, 0.4))
      if (p % 4 === 2) m.nota(t, a[(p / 4) % a.length | 0] + 12, d * 3, 'triangle', 0.03)
      if (p % 16 === 0) m.nota(t, a[0] - 24, d * 14, 'sine', 0.06, 0.05)
    }
  },
  // hall da agência: lo-fi tranquilo
  hall: {
    bpm: 84,
    acordes: [
      [60, 64, 67, 71],
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [55, 59, 62, 69]
    ],
    tocar(m, t, p, a, d) {
      if (p % 2 === 0) m.nota(t, a[(p / 2) % 4] + 12, d * 2.5, 'triangle', 0.028)
      if (p % 16 === 0 || p % 16 === 10) m.nota(t, a[0] - 24, d * 6, 'sine', 0.07, 0.02)
      if (p % 8 === 4) m.ruido(t, 0.05, 0.015, 7000)
      if (p % 16 === 0) a.forEach((n) => m.nota(t, n, d * 15, 'sine', 0.014, 0.3))
    }
  },
  // biblioteca e salas de estudo: calmo, notas esparsas
  biblioteca: {
    bpm: 70,
    acordes: [
      [62, 65, 69, 72],
      [55, 59, 62, 65],
      [60, 64, 67, 71],
      [57, 60, 64, 67]
    ],
    tocar(m, t, p, a, d) {
      if (p % 16 === 0) a.forEach((n) => m.nota(t, n, d * 16, 'sine', 0.02, 0.6))
      if ([0, 3, 6, 10, 13].includes(p % 16)) m.nota(t, a[(p * 7) % 4] + 12, d * 4, 'sine', 0.03)
      if (p % 16 === 0) m.nota(t, a[0] - 24, d * 16, 'sine', 0.05, 0.1)
    }
  },
  sala: {
    bpm: 76,
    acordes: [
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [60, 64, 67, 71],
      [55, 59, 62, 67]
    ],
    tocar(m, t, p, a, d) {
      if (p % 2 === 0) m.nota(t, a[(p / 2) % 4] + 12, d * 2, 'sine', 0.026)
      if (p % 16 === 0) m.nota(t, a[0] - 24, d * 16, 'sine', 0.05, 0.1)
      if (p % 16 === 8) m.nota(t, a[2] - 12, d * 8, 'triangle', 0.02, 0.1)
    }
  },
  // pátio da arena: mais animado
  arena: {
    bpm: 104,
    acordes: [
      [64, 67, 71],
      [60, 64, 67],
      [67, 71, 74],
      [62, 66, 69]
    ],
    tocar(m, t, p, a, d) {
      m.nota(t, a[p % 3] + 12, d * 0.9, 'triangle', 0.022)
      if (p % 4 === 0) m.bumbo(t, 0.09)
      if (p % 4 === 2) m.ruido(t, 0.04, 0.02, 8000)
      if (p % 8 === 0) m.nota(t, a[0] - 24, d * 7, 'sine', 0.07, 0.01)
      if (p % 16 === 0) m.nota(t, a[1] + 12, d * 6, 'sine', 0.02, 0.1)
    }
  },
  // Super Banestes Bros: chiptune saltitante, baixo pulando oitava e melodia em onda quadrada
  sbb: {
    bpm: 140,
    acordes: [
      [60, 64, 67],
      [60, 64, 67],
      [65, 69, 72],
      [67, 71, 74],
      [57, 60, 64],
      [65, 69, 72],
      [62, 65, 69],
      [67, 71, 74]
    ],
    tocar(m, t, p, a, d) {
      const mel = [0, 2, 1, 2, 0, 1, 2, 1, 0, 2, 1, 2, 1, 0, 2, 0]
      if (p % 2 === 0 || p % 16 === 7) m.nota(t, a[mel[p]] + 12, d * 0.9, 'square', 0.022, 0.003, 3200)
      if (p % 4 === 0) m.nota(t, a[0] - 24, d * 1.6, 'triangle', 0.08, 0.003)
      if (p % 4 === 2) m.nota(t, a[0] - 12, d * 1.4, 'triangle', 0.06, 0.003)
      if (p % 4 === 0) m.bumbo(t, 0.06)
      if (p % 4 === 2) m.ruido(t, 0.04, 0.02, 7000)
      if (p % 8 === 6) m.ruido(t, 0.08, 0.025, 3000, undefined, 'bandpass')
    }
  },
  // fases de noite, caverna e castelo: mesma pegada, em tom menor
  sbbNoite: {
    bpm: 132,
    acordes: [
      [57, 60, 64],
      [57, 60, 64],
      [53, 57, 60],
      [55, 59, 62],
      [52, 55, 59],
      [53, 57, 60],
      [50, 53, 57],
      [52, 56, 59]
    ],
    tocar(m, t, p, a, d) {
      const mel = [0, 1, 2, 1, 0, 2, 1, 2]
      if (p % 2 === 0) m.nota(t, a[mel[(p / 2) % 8]] + 12, d * 1.2, 'square', 0.018, 0.003, 2400)
      if (p % 4 === 0) m.nota(t, a[0] - 24, d * 1.8, 'triangle', 0.08, 0.003)
      if (p % 8 === 4) m.nota(t, a[2] - 12, d * 1.2, 'triangle', 0.05, 0.003)
      if (p % 4 === 0) m.bumbo(t, 0.05)
      if (p % 2 === 1) m.ruido(t, 0.03, 0.012, 9000)
    }
  },
  // arena do chefe: rápido e pesado
  chefe: {
    bpm: 160,
    acordes: [
      [40, 52, 55],
      [40, 52, 55],
      [41, 53, 56],
      [43, 55, 58]
    ],
    tocar(m, t, p, a, d) {
      m.nota(t, a[0] + (p % 2 ? 12 : 0), d * 0.9, 'sawtooth', 0.03, 0.003, 1400)
      if (p % 4 === 0) m.bumbo(t, 0.1)
      if (p % 4 === 2) m.ruido(t, 0.06, 0.03, 2500, undefined, 'bandpass')
      if (p % 8 === 0) m.nota(t, a[2] + 12, d * 6, 'square', 0.02, 0.01, 2200)
      if (p % 16 === 12) m.nota(t, a[1] + 24, d * 3, 'square', 0.018, 0.005, 3000)
    }
  },
  // mapa das fases: marchinha alegre
  mapaSbb: {
    bpm: 112,
    acordes: [
      [60, 64, 67],
      [65, 69, 72],
      [67, 71, 74],
      [60, 64, 67]
    ],
    tocar(m, t, p, a, d) {
      if (p % 2 === 0) m.nota(t, a[(p / 2) % 3] + 12, d * 1.4, 'triangle', 0.03, 0.004)
      if (p % 4 === 0) m.nota(t, a[0] - 12, d * 2, 'sine', 0.07, 0.004)
      if (p % 8 === 4) m.ruido(t, 0.05, 0.015, 6000)
      if (p % 16 === 14) m.nota(t, a[2] + 24, d * 2, 'square', 0.012, 0.004, 3000)
    }
  },
  // batalha: ostinato tenso; a tensão (tempo acabando) acelera o pulso e acrescenta o tique-taque
  batalha: {
    bpm: 128,
    acordes: [
      [45, 57, 60, 64],
      [45, 57, 60, 64],
      [41, 53, 57, 60],
      [43, 55, 59, 62]
    ],
    tocar(m, t, p, a, d) {
      if (p % 2 === 0) m.nota(t, a[0], d * 1.6, 'sawtooth', 0.03, 0.005, 900)
      if (p % 4 === 0) m.bumbo(t, 0.08 + m.tensao * 0.06)
      if (p % 2 === 1) m.ruido(t, 0.03, 0.01 + m.tensao * 0.02, 9000)
      if (p % 16 === 0) m.nota(t, a[2] + 12, d * 16, 'sine', 0.018, 0.3)
      if (m.tensao > 0.5 && p % 4 === 2) m.nota(t, 88, 0.03, 'square', 0.012)
      if (m.tensao > 0.75 && p % 8 === 6) m.bumbo(t, 0.07)
    }
  }
}

export class Som {
  ctx: AudioContext | null = null
  private mestre!: GainNode
  private musGanho!: GainNode
  private sfxGanho!: GainNode
  private ruidoBuf!: AudioBuffer
  private faixa: Faixa | null = null
  private timer = 0
  private prox = 0
  private passo = 0
  tensao = 0
  mudo = localStorage.getItem('jogo-mudo') === '1'

  /** Precisa ser chamado num toque/clique (regra dos navegadores para liberar o áudio) */
  iniciar() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.mestre = this.ctx.createGain()
      this.mestre.gain.value = this.mudo ? 0 : 0.8
      this.mestre.connect(this.ctx.destination)
      this.musGanho = this.ctx.createGain()
      this.musGanho.gain.value = 0.9
      this.musGanho.connect(this.mestre)
      this.sfxGanho = this.ctx.createGain()
      this.sfxGanho.gain.value = 1
      this.sfxGanho.connect(this.mestre)
      const len = this.ctx.sampleRate
      this.ruidoBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const d = this.ruidoBuf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }

  setMudo(m: boolean) {
    this.mudo = m
    localStorage.setItem('jogo-mudo', m ? '1' : '0')
    if (this.ctx) this.mestre.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05)
  }

  tocar(f: Faixa | null) {
    if (f === this.faixa) return
    this.faixa = f
    clearInterval(this.timer)
    if (!this.ctx || !f) return
    const g = this.musGanho.gain
    g.cancelScheduledValues(this.ctx.currentTime)
    g.setValueAtTime(0, this.ctx.currentTime)
    g.linearRampToValueAtTime(0.9, this.ctx.currentTime + 1.2)
    this.prox = this.ctx.currentTime + 0.1
    this.passo = 0
    this.timer = window.setInterval(() => this.agendar(), 30)
  }

  parar() {
    clearInterval(this.timer)
    this.faixa = null
    this.ctx?.close().catch(() => {})
    this.ctx = null
  }

  private agendar() {
    const ctx = this.ctx
    const f = this.faixa
    if (!ctx || !f) return
    const mus = MUSICAS[f]
    const bpm = mus.bpm * (f === 'batalha' ? 1 + this.tensao * 0.35 : 1)
    const d16 = 60 / bpm / 4
    while (this.prox < ctx.currentTime + 0.15) {
      const acorde = mus.acordes[Math.floor(this.passo / 16) % mus.acordes.length]
      mus.tocar(this, this.prox, this.passo % 16, acorde, d16)
      this.prox += d16
      this.passo++
    }
  }

  /* ---------- instrumentos ---------- */
  nota(t: number, midi: number, dur: number, tipo: OscillatorType, vol: number, ataque = 0.008, filtro?: number, destino?: AudioNode) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = tipo
    o.frequency.value = freq(midi)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + ataque)
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, ataque + 0.02))
    let ult: AudioNode = o
    if (filtro) {
      const f = ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = filtro
      o.connect(f)
      ult = f
    }
    ult.connect(g)
    g.connect(destino ?? this.musGanho)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  ruido(t: number, dur: number, vol: number, corte: number, destino?: AudioNode, tipo: BiquadFilterType = 'highpass') {
    const ctx = this.ctx!
    const s = ctx.createBufferSource()
    s.buffer = this.ruidoBuf
    const f = ctx.createBiquadFilter()
    f.type = tipo
    f.frequency.value = corte
    const g = ctx.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.connect(f)
    f.connect(g)
    g.connect(destino ?? this.musGanho)
    s.start(t, Math.random() * 0.5)
    s.stop(t + dur + 0.02)
  }

  bumbo(t: number, vol: number, destino?: AudioNode) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.setValueAtTime(130, t)
    o.frequency.exponentialRampToValueAtTime(38, t + 0.16)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    o.connect(g)
    g.connect(destino ?? this.musGanho)
    o.start(t)
    o.stop(t + 0.25)
  }

  private varredura(t: number, de: number, ate: number, dur: number, tipo: OscillatorType, vol: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = tipo
    o.frequency.setValueAtTime(de, t)
    o.frequency.exponentialRampToValueAtTime(ate, t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g)
    g.connect(this.sfxGanho)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  private varreduraSfx(t: number, de: number, ate: number, dur: number, tipo: OscillatorType, vol: number) {
    this.varredura(t, de, ate, dur, tipo, vol)
  }

  sfx(e: Efeito) {
    const ctx = this.ctx
    if (!ctx || this.mudo) return
    const t = ctx.currentTime + 0.01
    const s = this.sfxGanho
    switch (e) {
      case 'selecao':
        this.nota(t, 84, 0.06, 'square', 0.03, 0.003, 3000, s)
        break
      case 'fala':
        this.nota(t, 72 + Math.floor(Math.random() * 5), 0.04, 'square', 0.015, 0.002, 2000, s)
        break
      case 'confirma':
        this.nota(t, 76, 0.08, 'square', 0.035, 0.003, 3500, s)
        this.nota(t + 0.07, 83, 0.12, 'square', 0.035, 0.003, 3500, s)
        break
      case 'porta':
      case 'whoosh': {
        const src = ctx.createBufferSource()
        src.buffer = this.ruidoBuf
        const f = ctx.createBiquadFilter()
        f.type = 'bandpass'
        f.Q.value = 2
        f.frequency.setValueAtTime(300, t)
        f.frequency.exponentialRampToValueAtTime(e === 'porta' ? 2500 : 5000, t + 0.35)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.1)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
        src.connect(f)
        f.connect(g)
        g.connect(s)
        src.start(t)
        src.stop(t + 0.5)
        break
      }
      case 'acerto':
        ;[72, 76, 79, 84, 88].forEach((n, i) => this.nota(t + i * 0.06, n, 0.25, 'triangle', 0.06, 0.004, undefined, s))
        this.nota(t + 0.3, 96, 0.5, 'sine', 0.03, 0.01, undefined, s)
        break
      case 'erro':
        this.varredura(t, 330, 110, 0.45, 'sawtooth', 0.05)
        this.varredura(t + 0.05, 220, 70, 0.5, 'square', 0.03)
        break
      case 'impacto':
        this.bumbo(t, 0.5, s)
        this.ruido(t, 0.35, 0.3, 1200, s, 'lowpass')
        this.ruido(t, 0.12, 0.15, 4000, s)
        break
      case 'carga':
        this.varredura(t, 180, 1400, 0.7, 'sawtooth', 0.025)
        this.varredura(t, 360, 2800, 0.7, 'sine', 0.03)
        break
      case 'vitoria':
        ;[[72, 0], [76, 0.12], [79, 0.24], [84, 0.4], [79, 0.56], [84, 0.7]].forEach(([n, dt]) =>
          this.nota(t + dt, n, dt === 0.7 ? 0.9 : 0.2, 'square', 0.04, 0.004, 4000, s)
        )
        ;[60, 64, 67].forEach((n) => this.nota(t + 0.7, n, 1, 'triangle', 0.04, 0.01, undefined, s))
        break
      case 'derrota':
        ;[[67, 0], [63, 0.25], [60, 0.5], [55, 0.8]].forEach(([n, dt]) => this.nota(t + dt, n, 0.5, 'triangle', 0.05, 0.01, undefined, s))
        break
      case 'tique':
        this.nota(t, 96, 0.03, 'square', 0.02, 0.001, 6000, s)
        break
      case 'pulo':
        this.varreduraSfx(t, 260, 720, 0.16, 'square', 0.035)
        break
      case 'livro':
        this.nota(t, 88, 0.05, 'square', 0.03, 0.002, 5000, s)
        this.nota(t + 0.05, 95, 0.16, 'square', 0.03, 0.002, 5000, s)
        break
      case 'item':
        ;[72, 76, 79, 84, 79, 84, 88].forEach((n, i) => this.nota(t + i * 0.055, n, 0.12, 'square', 0.03, 0.003, 4000, s))
        break
      case 'tiro':
        this.ruido(t, 0.25, 0.35, 900, s, 'lowpass')
        this.varreduraSfx(t, 1600, 120, 0.22, 'square', 0.06)
        break
      case 'dano':
        this.varreduraSfx(t, 500, 90, 0.3, 'sawtooth', 0.05)
        this.ruido(t, 0.15, 0.12, 1500, s, 'lowpass')
        break
      case 'bandeira':
        this.varreduraSfx(t, 300, 1800, 0.9, 'square', 0.03)
        ;[72, 76, 79, 84].forEach((n, i) => this.nota(t + 0.9 + i * 0.12, n, 0.3, 'square', 0.035, 0.003, 4000, s))
        break
      case 'mola':
        this.varreduraSfx(t, 150, 900, 0.35, 'sine', 0.07)
        break
      case 'bloco':
        this.bumbo(t, 0.25, s)
        this.nota(t, 64, 0.08, 'square', 0.03, 0.002, 1500, s)
        break
      case 'cura':
        ;[67, 72, 76, 79, 84].forEach((n, i) => this.nota(t + i * 0.07, n, 0.35, 'sine', 0.05, 0.01, undefined, s))
        break
      case 'fase':
        ;[[67, 0], [72, 0.15], [76, 0.3], [79, 0.45], [84, 0.6], [79, 0.85], [84, 1]].forEach(([n, dt]) =>
          this.nota(t + dt, n, dt === 1 ? 1.2 : 0.18, 'square', 0.04, 0.003, 4000, s)
        )
        ;[48, 55, 60].forEach((n) => this.nota(t + 1, n, 1.3, 'triangle', 0.06, 0.01, undefined, s))
        break
      case 'mira':
        this.nota(t, 100, 0.05, 'sine', 0.03, 0.002, undefined, s)
        break
      case 'cano':
        // descida em três tempos
        ;[0, 0.09, 0.18].forEach((d, i) => this.varreduraSfx(t + d, 520 - i * 120, 160 - i * 30, 0.09, 'square', 0.035))
        break
      case 'alerta':
        this.nota(t, 84, 0.07, 'square', 0.03, 0.002, 4000, s)
        this.nota(t + 0.09, 91, 0.1, 'square', 0.03, 0.002, 4000, s)
        break
      case 'convite':
        this.nota(t, 88, 0.4, 'sine', 0.06, 0.005, undefined, s)
        this.nota(t + 0.18, 93, 0.6, 'sine', 0.06, 0.005, undefined, s)
        break
    }
  }
}
