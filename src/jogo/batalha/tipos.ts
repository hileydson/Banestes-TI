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
  fixa?: boolean // bot temático/guardião: matéria já definida, sem sorteio
  fechaEm?: number // pvp: Date.now() em que a revisão fecha sozinha (só depois que alguém deu OK)
  outroPronto?: boolean // pvp: o adversário já deu OK na revisão
  // estrela coringa (troca a matéria sorteada)
  estrelas?: { eu: number; op: number }
  estrelaAte?: number // Date.now() até quando dá para usar a estrela nesta rodada
  escolhendo?: Lado // quem usou a estrela e está escolhendo a matéria
  escolherAte?: number
  opcoesEstrela?: string[] // matérias que dá para escolher
  troca?: { lado: Lado; materia: string } // a matéria desta rodada foi trocada com estrela
  // Super Banestes Bros: batalha por sangue (acertou, o inimigo perde; errou, você perde)
  vida?: { eu: number; euMax: number; op: number; opMax: number; danoEu: number; danoOp: number }
  pulos?: number // itens "troca de questão" disponíveis
  pulou?: number // quantas vezes pulou nesta rodada (troca a chave da questão na tela)
  chefe?: boolean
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
  usarEstrela(): void
  escolherMateria(curto: string | null): void // null = desistiu de trocar (a estrela não é gasta)
  estrelasUsadas(): number
  pular?(): void // Super Banestes Bros: troca a questão sem penalidade (gasta o item)
}

export const PONTOS_PARA_VENCER = 2

/** Tempo para responder: 1min20; Raciocínio Lógico (e a matemática da mesma matéria do banco) 2 min */
export function duracaoDa(q: Question | undefined): number {
  return q?.m === 'RLE' ? 120_000 : 80_000
}

export const ESTRELA_JANELA_MS = 5000 // depois do sorteio, tempo extra para decidir se usa a estrela
export const ESTRELA_ESCOLHA_MS = 15_000 // tempo para escolher a matéria depois de usar a estrela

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
