// Tempo real do jogo: quem está online, onde está no mapa, convites de batalha e as batalhas entre usuários.
// No site publicado usa o Firebase Realtime Database (cobra por tráfego, não por gravação, e avisa
// na hora quando alguém sai). No modo local (sem Firebase) usa o próprio navegador, entre abas,
// para dar para testar o multiplayer abrindo duas abas.
import { DATABASE_URL } from '../lib/firebaseConfig'
import type { CargoId } from '../lib/cargos'
import type { Direcao } from './personagem'

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Banco {
  tipo: 'firebase' | 'local'
  set(path: string, v: unknown): Promise<void>
  update(path: string, v: Record<string, unknown>): Promise<void>
  remove(path: string): Promise<void>
  ouvir(path: string, cb: (v: any) => void): () => void
  transacao(path: string, fn: (atual: any) => any): Promise<boolean>
  aoDesconectar(path: string, v: unknown | null): void // null = remover
  cancelarDesconectar(path: string): void
  agora(): number // relógio do servidor (estimado)
  destruir(): void
}

const espera = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('tempo esgotado')), ms))])

async function bancoFirebase(): Promise<Banco> {
  const { getApp } = await import('firebase/app')
  const d = await import('./rtdb')
  const db = d.getDatabase(getApp(), DATABASE_URL)
  let offset = 0
  const offUnsub = d.onValue(d.ref(db, '.info/serverTimeOffset'), (s) => (offset = Number(s.val()) || 0))
  try {
    await espera(d.get(d.ref(db, 'jogo/online')), 8000)
  } catch (e) {
    offUnsub()
    d.goOffline(db)
    throw e
  }
  const pend = new Map<string, ReturnType<typeof d.onDisconnect>>()
  return {
    tipo: 'firebase',
    set: (p, v) => d.set(d.ref(db, p), v),
    update: (p, v) => d.update(d.ref(db, p), v),
    remove: (p) => d.remove(d.ref(db, p)),
    ouvir(p, cb) {
      return d.onValue(
        d.ref(db, p),
        (s) => cb(s.val()),
        () => cb(null)
      )
    },
    async transacao(p, fn) {
      const r = await d.runTransaction(d.ref(db, p), fn, { applyLocally: false })
      return r.committed
    },
    aoDesconectar(p, v) {
      const od = d.onDisconnect(d.ref(db, p))
      pend.set(p, od)
      ;(v === null ? od.remove() : od.set(v)).catch(() => {})
    },
    cancelarDesconectar(p) {
      pend.get(p)?.cancel().catch(() => {})
      pend.delete(p)
    },
    agora: () => Date.now() + offset,
    destruir() {
      offUnsub()
    }
  }
}

/* ------------------------------------------------------------------ */
/* Modo local: árvore guardada no localStorage, avisos entre abas       */
/* ------------------------------------------------------------------ */
function bancoLocal(): Banco {
  const KEY = 'bti-jogo-rede'
  const canal = 'BroadcastChannel' in window ? new BroadcastChannel('bti-jogo') : null
  const ler = (): any => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '{}')
    } catch {
      return {}
    }
  }
  const partes = (p: string) => p.split('/').filter(Boolean)
  const pegar = (raiz: any, p: string) => partes(p).reduce((o, k) => (o == null ? null : (o[k] ?? null)), raiz)
  const limpar = (v: any): any => {
    if (v === null || v === undefined) return null
    if (typeof v !== 'object' || Array.isArray(v)) return v
    const o: any = {}
    for (const [k, x] of Object.entries(v)) {
      const c = limpar(x)
      if (c !== null) o[k] = c
    }
    return Object.keys(o).length ? o : null
  }
  const gravarEm = (raiz: any, p: string, v: any) => {
    const ks = partes(p)
    let o = raiz
    for (const k of ks.slice(0, -1)) o = o[k] = typeof o[k] === 'object' && o[k] ? o[k] : {}
    const c = limpar(v)
    if (c === null) delete o[ks[ks.length - 1]]
    else o[ks[ks.length - 1]] = c
  }
  const ouvintes = new Set<{ p: string; cb: (v: any) => void; ult: string }>()
  const avisar = () => {
    const raiz = ler()
    for (const o of ouvintes) {
      const v = pegar(raiz, o.p)
      const s = JSON.stringify(v)
      if (s !== o.ult) {
        o.ult = s
        o.cb(v === null ? null : JSON.parse(s))
      }
    }
  }
  const mudar = (fn: (raiz: any) => void) => {
    const raiz = ler()
    fn(raiz)
    localStorage.setItem(KEY, JSON.stringify(raiz))
    avisar()
    canal?.postMessage(1)
  }
  if (canal) canal.onmessage = () => avisar()
  const aoSair: Map<string, any> = new Map()
  const sair = () => {
    if (aoSair.size) mudar((r) => aoSair.forEach((v, p) => gravarEm(r, p, v)))
  }
  window.addEventListener('pagehide', sair)
  return {
    tipo: 'local',
    set: async (p, v) => mudar((r) => gravarEm(r, p, v)),
    update: async (p, v) => mudar((r) => Object.entries(v).forEach(([k, x]) => gravarEm(r, `${p}/${k}`, x))),
    remove: async (p) => mudar((r) => gravarEm(r, p, null)),
    ouvir(p, cb) {
      const o = { p, cb, ult: '' }
      ouvintes.add(o)
      setTimeout(avisar, 0)
      return () => ouvintes.delete(o)
    },
    async transacao(p, fn) {
      let ok = false
      mudar((r) => {
        const atual = pegar(r, p)
        const novo = fn(atual === null ? null : JSON.parse(JSON.stringify(atual)))
        if (novo !== undefined) {
          gravarEm(r, p, novo)
          ok = true
        }
      })
      return ok
    },
    aoDesconectar: (p, v) => aoSair.set(p, v),
    cancelarDesconectar: (p) => aoSair.delete(p),
    agora: () => Date.now(),
    destruir() {
      sair()
      window.removeEventListener('pagehide', sair)
      canal?.close()
      ouvintes.clear()
    }
  }
}

export async function abrirBanco(modo: 'firebase' | 'local'): Promise<Banco> {
  return modo === 'firebase' ? bancoFirebase() : bancoLocal()
}

/* ------------------------------------------------------------------ */
/* Presença e convites                                                 */
/* ------------------------------------------------------------------ */
export interface Presenca {
  uid: string
  nick: string
  nivel: number
  pontos: number
  cor: string
  cargo: CargoId
  sala: string
  x: number
  y: number
  dir: Direcao
  mov: boolean
  bat: boolean // em batalha
  t: number // último sinal de vida
}

export interface Convite {
  id: string
  de: string
  nick: string
  nivel: number
  em: number
}

export interface InfoJogador {
  nick: string
  nivel: number
  cor: string
  cargo: CargoId
  estrelas?: number // estrelas coringa que a pessoa traz para a batalha
}

const VALIDADE = 40_000 // presença sem sinal há mais que isso some do mapa

export class Rede {
  private eu: Presenca
  private batida = 0
  private ultimoEnvio = 0
  private pendente = 0
  constructor(
    public banco: Banco,
    base: Omit<Presenca, 'x' | 'y' | 'dir' | 'mov' | 'bat' | 't' | 'sala'>
  ) {
    this.eu = { ...base, sala: 'hall', x: 0, y: 0, dir: 'baixo', mov: false, bat: false, t: 0 }
  }

  get uid() {
    return this.eu.uid
  }

  async entrar(sala: string, x: number, y: number) {
    Object.assign(this.eu, { sala, x: Math.round(x), y: Math.round(y), t: this.banco.agora() })
    this.banco.aoDesconectar(`jogo/online/${this.eu.uid}`, null)
    await this.banco.set(`jogo/online/${this.eu.uid}`, this.eu)
    this.batida = window.setInterval(() => this.banco.update(`jogo/online/${this.eu.uid}`, { t: this.banco.agora() }).catch(() => {}), 12_000)
  }

  /** Posição (enviada no máximo ~7 vezes por segundo, só quando muda) */
  mover(x: number, y: number, dir: Direcao, mov: boolean) {
    const e = this.eu
    const nx = Math.round(x)
    const ny = Math.round(y)
    if (nx === e.x && ny === e.y && dir === e.dir && mov === e.mov) return
    Object.assign(e, { x: nx, y: ny, dir, mov })
    const agora = performance.now()
    const enviar = () => {
      this.ultimoEnvio = performance.now()
      this.pendente = 0
      this.banco.update(`jogo/online/${e.uid}`, { x: e.x, y: e.y, dir: e.dir, mov: e.mov, t: this.banco.agora() }).catch(() => {})
    }
    if (agora - this.ultimoEnvio > 140 || !mov) {
      clearTimeout(this.pendente)
      enviar()
    } else if (!this.pendente) this.pendente = window.setTimeout(enviar, 140)
  }

  trocarSala(sala: string, x: number, y: number) {
    Object.assign(this.eu, { sala, x: Math.round(x), y: Math.round(y), mov: false })
    this.banco.update(`jogo/online/${this.eu.uid}`, { sala, x: this.eu.x, y: this.eu.y, mov: false, t: this.banco.agora() }).catch(() => {})
  }

  emBatalha(b: boolean) {
    this.eu.bat = b
    this.banco.update(`jogo/online/${this.eu.uid}`, { bat: b, t: this.banco.agora() }).catch(() => {})
  }

  atualizarNivel(nivel: number, pontos: number) {
    if (nivel === this.eu.nivel && pontos === this.eu.pontos) return
    Object.assign(this.eu, { nivel, pontos })
    this.banco.update(`jogo/online/${this.eu.uid}`, { nivel, pontos }).catch(() => {})
  }

  ouvirOnline(cb: (lista: Presenca[]) => void): () => void {
    let ultimo: Presenca[] = []
    const filtrar = () => ultimo.filter((p) => p.uid !== this.eu.uid && this.banco.agora() - p.t < VALIDADE)
    const off = this.banco.ouvir('jogo/online', (v) => {
      ultimo = v ? (Object.values(v) as Presenca[]) : []
      cb(filtrar())
    })
    // quem parou de dar sinal (aba fechada sem aviso) some depois de um tempo
    const id = window.setInterval(() => cb(filtrar()), 10_000)
    return () => {
      off()
      clearInterval(id)
    }
  }

  ouvirConvites(cb: (c: Convite | null) => void): () => void {
    return this.banco.ouvir(`jogo/convites/${this.eu.uid}`, (v) => cb(v && this.banco.agora() - v.em < 30_000 ? (v as Convite) : null))
  }

  /** Cria a batalha e manda o convite; devolve o id */
  async desafiar(alvo: Presenca, eu: InfoJogador): Promise<string> {
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
    await this.banco.set(`jogo/batalhas/${id}`, {
      a: this.eu.uid,
      b: alvo.uid,
      jog: { [this.eu.uid]: eu },
      estado: 'convite',
      criado: this.banco.agora()
    })
    await this.banco.set(`jogo/convites/${alvo.uid}`, { id, de: this.eu.uid, nick: eu.nick, nivel: eu.nivel, em: this.banco.agora() } satisfies Convite)
    return id
  }

  async cancelarDesafio(id: string, alvoUid: string) {
    await this.banco.update(`jogo/batalhas/${id}`, { estado: 'cancelada' }).catch(() => {})
    await this.banco.remove(`jogo/convites/${alvoUid}`).catch(() => {})
  }

  async responderConvite(c: Convite, aceitar: boolean, eu: InfoJogador) {
    await this.banco.remove(`jogo/convites/${this.eu.uid}`).catch(() => {})
    if (aceitar) await this.banco.update(`jogo/batalhas/${c.id}`, { estado: 'aceita', [`jog/${this.eu.uid}`]: eu })
    else await this.banco.update(`jogo/batalhas/${c.id}`, { estado: 'recusada' }).catch(() => {})
  }

  async sair() {
    clearInterval(this.batida)
    clearTimeout(this.pendente)
    this.banco.cancelarDesconectar(`jogo/online/${this.eu.uid}`)
    await this.banco.remove(`jogo/online/${this.eu.uid}`).catch(() => {})
    this.banco.destruir()
  }
}
