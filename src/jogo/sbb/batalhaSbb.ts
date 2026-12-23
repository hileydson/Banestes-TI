// Batalha do Super Banestes Bros: por sangue, até um dos dois cair. Acertou, o golpe tira sangue do
// inimigo; errou (ou o tempo acabou), o inimigo bate em você. O item "troca de questão" pula a
// questão sem contar (não grava resposta nem tira sangue) e traz outra no lugar.
import { getQuestion } from '../../lib/questions'
import type { Resposta } from '../../lib/session'
import type { QuestaoBatalha } from '../bots'
import { duracaoDa, Emissor, type ControleBatalha, type EstadoBatalha, type Lutador } from '../batalha/tipos'

const INTRO_MS = 2600
const FIXA_PRIMEIRA_MS = 2400
const FIXA_MS = 1500

export interface OpcoesSbb {
  vidaEu: number
  vidaEuMax: number
  vidaOp: number
  vidaOpMax: number
  danoEu: number // quanto o meu acerto tira do inimigo
  danoOp: number // quanto o erro me custa
  pulos: number
  chefe?: boolean
  proxima(usadas: Set<string>): QuestaoBatalha | null
  aoPular(): void
}

export class BatalhaSbb implements ControleBatalha {
  modo = 'bot' as const
  estado: EstadoBatalha
  private em = new Emissor()
  private timers: number[] = []
  private tTempo = 0
  private respostas: Resposta[] = []
  private usadas = new Set<string>()

  constructor(
    public eu: Lutador,
    public op: Lutador,
    private o: OpcoesSbb
  ) {
    this.estado = {
      fase: 'intro',
      rodada: 0,
      placar: [0, 0],
      vida: { eu: o.vidaEu, euMax: o.vidaEuMax, op: o.vidaOp, opMax: o.vidaOpMax, danoEu: o.danoEu, danoOp: o.danoOp },
      pulos: o.pulos,
      chefe: o.chefe
    }
    this.depois(INTRO_MS, () => this.iniciarRodada(0))
  }

  assinar(cb: (e: EstadoBatalha) => void) {
    return this.em.assinar(cb)
  }
  private set(p: Partial<EstadoBatalha>) {
    this.estado = { ...this.estado, ...p }
    this.em.emitir(this.estado)
  }
  private depois(ms: number, fn: () => void) {
    const id = window.setTimeout(fn, ms)
    this.timers.push(id)
    return id
  }

  private iniciarRodada(r: number) {
    const q = this.o.proxima(this.usadas)
    if (!q) return this.finalizar()
    this.usadas.add(q.id)
    this.set({ fase: 'roleta', rodada: r, q, resposta: undefined, fixa: true, roleta: [q.materia], pulou: 0 })
    this.depois(r === 0 ? FIXA_PRIMEIRA_MS : FIXA_MS, () => this.comecar(r))
  }

  private comecar(r: number) {
    if (this.estado.fase !== 'roleta' || this.estado.rodada !== r) return
    const dur = duracaoDa(getQuestion(this.estado.q!.id))
    this.set({ fase: 'pergunta', fimEm: Date.now() + dur, duracao: dur })
    this.agendarTempo(r, dur)
  }

  private agendarTempo(r: number, dur: number) {
    clearTimeout(this.tTempo)
    const pulou = this.estado.pulou
    this.tTempo = this.depois(dur + 150, () => {
      if (this.estado.fase === 'pergunta' && this.estado.rodada === r && this.estado.pulou === pulou) this.fechar(undefined)
    })
  }

  pular() {
    const e = this.estado
    if (e.fase !== 'pergunta' || (e.pulos ?? 0) <= 0) return
    const q = this.o.proxima(this.usadas)
    if (!q) return
    this.usadas.add(q.id)
    this.o.aoPular()
    const dur = duracaoDa(getQuestion(q.id))
    this.set({ q, pulos: (e.pulos ?? 0) - 1, pulou: (e.pulou ?? 0) + 1, fimEm: Date.now() + dur, duracao: dur })
    this.agendarTempo(e.rodada, dur)
  }

  responder(marcada: number) {
    if (this.estado.fase !== 'pergunta') return
    this.fechar(marcada)
  }

  private fechar(marcada: number | undefined) {
    const e = this.estado
    const q = e.q!
    const ok = marcada !== undefined && marcada === getQuestion(q.id)?.c
    this.respostas.push({ id: q.id, marcada })
    const v = { ...e.vida! }
    const placar: [number, number] = [...e.placar]
    if (ok) {
      v.op = Math.max(0, v.op - v.danoEu)
      placar[0]++
    } else {
      v.eu = Math.max(0, v.eu - v.danoOp)
      placar[1]++
    }
    this.set({ fase: 'resultado', placar, vida: v, resposta: { quem: marcada === undefined ? null : 'eu', marcada, ok, ponto: ok ? 'eu' : 'op' } })
  }

  continuar() {
    const e = this.estado
    if (e.fase !== 'resultado') return
    if (e.vida!.op <= 0 || e.vida!.eu <= 0) this.finalizar()
    else this.iniciarRodada(e.rodada + 1)
  }

  private finalizar(motivo: EstadoBatalha['motivo'] = 'normal') {
    const v = this.estado.vida!
    this.set({ fase: 'fim', vencedor: motivo === 'desistencia' ? 'op' : v.op <= 0 ? 'eu' : v.eu <= 0 ? 'op' : 'empate', motivo })
  }

  desistir() {
    if (this.estado.fase === 'fim') return
    this.timers.forEach(clearTimeout)
    this.finalizar('desistencia')
  }

  respostasMinhas() {
    return this.respostas
  }
  usarEstrela() {}
  escolherMateria() {}
  estrelasUsadas() {
    return 0
  }
  destruir() {
    this.timers.forEach(clearTimeout)
  }
}
