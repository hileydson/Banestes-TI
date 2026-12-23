import type { Resposta } from '../../lib/session'
import type { Question } from '../../lib/questions'
import type { QuestaoBatalha } from '../bots'
import type { Visual } from '../personagem'

export type Lado = 'eu' | 'op'

export interface Lutador {
  nome: string
  nivel: number
  visual: Visual
  titulo?: string
}

export interface RespostaRodada {
  quem: Lado | null // null = tempo esgotado
  marcada?: number // índice ORIGINAL da alternativa
  ok?: boolean
  ponto: Lado | null // quem marcou o ponto da rodada
}

export interface EstadoBatalha {
  fase: 'intro' | 'roleta' | 'pergunta' | 'resultado' | 'fim'
  rodada: number
  placar: [number, number] // [eu, oponente]
  q?: QuestaoBatalha
  fimEm?: number // Date.now() em que o tempo da questão acaba
  duracao?: number // ms
  resposta?: RespostaRodada
  enviando?: boolean // pvp: resposta enviada, esperando o servidor dizer quem foi o primeiro
  aguardando?: boolean // pvp: já apertei continuar, esperando o outro
  vencedor?: Lado | 'empate'
  motivo?: 'normal' | 'wo' | 'desistencia'
  roleta?: string[] // matérias que giram na roleta
}

export interface ControleBatalha {
  modo: 'bot' | 'pvp'
  eu: Lutador
  op: Lutador
  estado: EstadoBatalha
  assinar(cb: (e: EstadoBatalha) => void): () => void
  responder(marcadaOriginal: number): void
  continuar(): void
  desistir(): void
  destruir(): void
  respostasMinhas(): Resposta[]
}

export const PONTOS_PARA_VENCER = 2

/** Tempo para responder: questões longas ou com texto de apoio ganham mais tempo */
export function duracaoDa(q: Question | undefined): number {
  if (!q) return 60_000
  let s = 60
  if (q.t) s += 30
  if (q.q.length > 400) s += 15
  return Math.min(105, s) * 1000
}

export class Emissor {
  private ouvintes = new Set<(e: EstadoBatalha) => void>()
  assinar(cb: (e: EstadoBatalha) => void) {
    this.ouvintes.add(cb)
    return () => {
      this.ouvintes.delete(cb)
    }
  }
  emitir(e: EstadoBatalha) {
    this.ouvintes.forEach((cb) => cb(e))
  }
}
