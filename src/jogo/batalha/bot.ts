// Batalha contra bot (Arena ou guardião da Biblioteca): só o jogador responde, com tempo.
// 3 questões; acertar 2 vence, errar 2 (ou deixar o tempo acabar) perde.
import { getQuestion } from '../../lib/questions'
import type { Resposta } from '../../lib/session'
import type { QuestaoBatalha } from '../bots'
import { duracaoDa, Emissor, PONTOS_PARA_VENCER, type ControleBatalha, type EstadoBatalha, type Lutador } from './tipos'

const INTRO_MS = 3600
const ROLETA_MS = 3500 // sorteio: fita girando ~2,4 s e carimbo da matéria

export class BatalhaBot implements ControleBatalha {
  modo = 'bot' as const
  estado: EstadoBatalha = { fase: 'intro', rodada: 0, placar: [0, 0] }
  private em = new Emissor()
  private timers: number[] = []
  private respostas: Resposta[] = []
  private roleta: string[]

  constructor(
    public eu: Lutador,
    public op: Lutador,
    private questoes: QuestaoBatalha[],
    materiasRoleta: string[]
  ) {
    this.roleta = materiasRoleta.length ? materiasRoleta : [...new Set(questoes.map((q) => q.materia))]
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
    this.timers.push(window.setTimeout(fn, ms))
  }

  private iniciarRodada(r: number) {
    const q = this.questoes[r]
    if (!q) return this.finalizar()
    this.set({ fase: 'roleta', rodada: r, q, resposta: undefined, roleta: this.roleta })
    this.depois(ROLETA_MS, () => {
      const dur = duracaoDa(getQuestion(q.id))
      this.set({ fase: 'pergunta', fimEm: Date.now() + dur, duracao: dur })
      this.depois(dur + 150, () => {
        if (this.estado.fase === 'pergunta' && this.estado.rodada === r) this.fecharRodada(undefined)
      })
    })
  }

  responder(marcada: number) {
    if (this.estado.fase !== 'pergunta') return
    this.fecharRodada(marcada)
  }

  private fecharRodada(marcada: number | undefined) {
    const q = this.estado.q!
    const correta = getQuestion(q.id)?.c
    const ok = marcada !== undefined && marcada === correta
    this.respostas.push({ id: q.id, marcada })
    const placar: [number, number] = [...this.estado.placar]
    if (ok) placar[0]++
    else placar[1]++
    this.set({ fase: 'resultado', placar, resposta: { quem: marcada === undefined ? null : 'eu', marcada, ok, ponto: ok ? 'eu' : 'op' } })
  }

  continuar() {
    if (this.estado.fase !== 'resultado') return
    const [a, b] = this.estado.placar
    if (a >= PONTOS_PARA_VENCER || b >= PONTOS_PARA_VENCER || this.estado.rodada + 1 >= this.questoes.length) this.finalizar()
    else this.iniciarRodada(this.estado.rodada + 1)
  }

  private finalizar(motivo: EstadoBatalha['motivo'] = 'normal') {
    const [a, b] = this.estado.placar
    this.set({ fase: 'fim', vencedor: motivo === 'desistencia' ? 'op' : a > b ? 'eu' : a < b ? 'op' : 'empate', motivo })
  }

  desistir() {
    if (this.estado.fase === 'fim') return
    this.timers.forEach(clearTimeout)
    this.finalizar('desistencia')
  }

  respostasMinhas() {
    return this.respostas
  }

  destruir() {
    this.timers.forEach(clearTimeout)
  }
}
