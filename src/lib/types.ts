import type { MateriaId } from './materias'
import type { Zeradas } from './zeradas'
import type { CargoId } from './cargos'

export interface AppUser {
  uid: string
  provider: 'google' | 'password' | 'local'
  username?: string
  email?: string | null
  displayName?: string | null
}

export interface Score {
  a: number // acertos
  e: number // erros
}

export interface Profile {
  uid: string
  nickname: string
  cargo?: CargoId // perfil escolhido (sem valor = Analista de TI, quem se cadastrou antes da escolha)
  stats: Partial<Record<MateriaId, Score>>
  areaStats: Record<string, Score>
  pontos: number // soma de acertos (todas as atividades)
  testes: number
  provas: number
  melhorNotaProva: number
  somaNotasProvas: number
  ultimaNotaProva?: number
  zeradas?: Zeradas // matérias zeradas (acertou todas as questões do banco)
  recentes?: Record<string, string> // últimas 10 respostas por matéria do perfil ("1" acerto, "0" erro), base do aproveitamento
  jogo?: JogoStats // Jogo do Banestes: vitórias e derrotas nas batalhas (público, aparece no ranking do jogo)
  createdAt: number
  updatedAt: number
}

// Batalhas do Jogo do Banestes. v/d: todas as batalhas; pv/pd: só contra outros usuários;
// guardioes: vitórias contra cada guardião da Biblioteca (id da matéria do perfil, ou matéria:área)
export interface JogoStats {
  v: number
  d: number
  pv: number
  pd: number
  guardioes?: Record<string, number>
  estrelas?: number // estrelas coringa: +1 a cada vitória contra outro usuário; usadas para trocar a matéria sorteada
  itens?: { cura?: number; troca?: number; arma?: number } // itens do Super Banestes Bros
  armaEquipada?: boolean
  sbb?: SbbStats
}

// Super Banestes Bros: fases de plataforma por matéria (10 por matéria). Público, vai para o ranking do modo.
export interface SbbStats {
  pontos: number // soma dos recordes de todas as fases de todas as matérias
  livros?: number // livros juntados para o próximo prêmio (a cada 100 vem um item)
  mats?: Record<string, { fase: number; melhores: number[] }> // por matéria do perfil: fases concluídas e recorde de cada fase
}

export interface Progress {
  correct: string[]
  wrongCount: Record<string, number>
  quickStarts?: number // quantas vezes o usuário iniciou um teste rápido
}

// Tipos de teste curto: rápido (12 questões variadas), por matéria (5 de uma matéria escolhida)
// e prova real (12 questões como no rápido, priorizando questões reais de provas FCC)
export type TestSlot = 'rapido' | 'materia' | 'real'

// Teste rápido / por matéria pausado ou em andamento (salvo na conta do usuário)
export interface QuickTestState {
  materia?: string // só no teste por matéria (id da matéria do perfil)
  itens: { id: string; ordem: number[]; marcada?: number }[]
  atual: number
  repetidas: number
  completadas?: number // teste prova real: questões inéditas (não reais) usadas para completar
  fase?: 'teste' | 'revisao' // 'revisao': já finalizado e contabilizado, falta concluir a revisão
  updatedAt?: number
}

// Estudo: assuntos marcados como entendidos e o ponto onde o aluno parou (pausa)
export interface EstudoPausa {
  assunto: string // id do assunto
  rolagem: number // posição da rolagem (px)
  trecho: number // trecho do áudio em que parou (0 = início)
  updatedAt: number
}

export interface EstudoState {
  entendidos: Record<string, number> // id do assunto -> quando foi marcado
  pausa?: EstudoPausa | null
}

// Questões que o aluno marcou para rever: id da questão -> quando salvou e a ordem em que viu as alternativas
export type Salvas = Record<string, { em: number; ordem: number[] }>

export interface Attempt {
  id: string
  tipo: 'teste' | 'prova' | 'jogo'
  data: number
  total: number
  acertos: number
  porMateria: Partial<Record<MateriaId, Score>>
  materia?: string // teste por matéria
  real?: boolean // teste prova real
  cargo?: CargoId // perfil em que foi feito
  nota?: number
  duracaoSeg?: number
  batalha?: { contra: string; pvp: boolean; venceu: boolean | null; guardiao?: string; estrelaGanha?: boolean; estrelasUsadas?: number } // tipo 'jogo' (venceu null = empate)
}

export interface ExamQuestion {
  id: string
  ordem: number[]
}

export interface ExamSection {
  id: string
  titulo: string
  grupo: 'CG' | 'CE'
  questoes: ExamQuestion[]
}

export interface ExamResult {
  acertosCG: number
  totalCG: number
  acertosCE: number
  totalCE: number
  notaCG: number
  notaCE: number
  notaFinal: number
  aprovado: boolean
}

export interface ExamState {
  id: string
  numero: number
  cargo?: CargoId // perfil da prova (sem valor = Analista de TI)
  status: 'andamento' | 'concluida'
  secoes: ExamSection[]
  respostas: Record<string, number> // id da questão -> índice ORIGINAL da alternativa marcada
  secaoAtual: number
  indiceAtual: number
  elapsed: number // segundos
  startedAt: number
  updatedAt: number
  finishedAt?: number
  resultado?: ExamResult
}

export function emptyProfile(uid: string, nickname: string, cargo: CargoId): Profile {
  const now = Date.now()
  return {
    uid,
    nickname,
    cargo,
    stats: {},
    areaStats: {},
    pontos: 0,
    testes: 0,
    provas: 0,
    melhorNotaProva: 0,
    somaNotasProvas: 0,
    recentes: {},
    createdAt: now,
    updatedAt: now
  }
}
