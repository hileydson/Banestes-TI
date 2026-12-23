// Bots da Arena e sorteio das questões das batalhas (sempre do banco de questões do site)
import { materiaDaQuestao, pertence, type Cargo, type MateriaCargo } from '../lib/cargos'
import { randomOrder, shuffle, type Question } from '../lib/questions'
import type { Visual } from './personagem'

export interface BotDef {
  id: string
  nome: string
  visual: Visual
  nivel: (meu: number) => number
  provocacoes: string[]
}

const v = (inicial: string, cor: string, extra: Partial<Visual>): Visual => ({ inicial, cor, bot: true, ...extra })

export const BOTS: BotDef[] = [
  {
    id: 'pegadinha',
    nome: 'Prof. Pegadinha',
    visual: v('P', '#ef4444', { pele: '#f1c7a0', cabelo: '#111827', chapeu: 'oculos' }),
    nivel: (n) => n + 1,
    provocacoes: ['Toda alternativa tem uma pegadinha… será que você vê a minha?', 'Leia o enunciado até o fim, hein!']
  },
  {
    id: 'crase',
    nome: 'Monstrinho da Crase',
    visual: v('C', '#8b5cf6', { pele: '#a3e635', cabelo: '#365314' }),
    nivel: (n) => Math.max(1, n - 1),
    provocacoes: ['Crase antes de palavra masculina? Hehehe…', 'À ou A? Eis a questão!']
  },
  {
    id: 'juros',
    nome: 'Seu Juros Compostos',
    visual: v('J', '#f59e0b', { pele: '#e0ac69', cabelo: '#e5e7eb', chapeu: 'boina' }),
    nivel: (n) => n + 2,
    provocacoes: ['Meu poder cresce exponencialmente!', 'Montante, capital, taxa e tempo. Decorou?']
  },
  {
    id: 'compliance',
    nome: 'Dra. Compliance',
    visual: v('D', '#10b981', { pele: '#8d5524', cabelo: '#111', chapeu: 'tiara' }),
    nivel: (n) => n,
    provocacoes: ['Tudo dentro das normas… inclusive a sua derrota.', 'ESG não é sigla de “Estudei Só Gramática”.']
  },
  {
    id: 'sql',
    nome: 'Robô SQL',
    visual: v('R', '#0ea5e9', { pele: '#cbd5e1', cabelo: '#64748b', chapeu: 'capacete' }),
    nivel: (n) => n + 1,
    provocacoes: ['SELECT * FROM desafiantes WHERE preparado = 1; — retornou 0 linhas.', 'Bip bop. Normalização em dia?']
  },
  {
    id: 'phishing',
    nome: 'Hacker do Phishing',
    visual: v('H', '#1f2937', { pele: '#f1c7a0', cabelo: '#111', chapeu: 'bone' }),
    nivel: (n) => Math.max(1, n - 2),
    provocacoes: ['Clique aqui para ganhar a batalha! …confia.', 'Seu antivírus está atualizado?']
  },
  {
    id: 'fiscal',
    nome: 'Fiscal do Edital',
    visual: v('F', '#2563eb', { pele: '#c68642', cabelo: '#1f2937', chapeu: 'bone' }),
    nivel: (n) => n + 3,
    provocacoes: ['Está no edital, item 11.3. Leu?', 'Caneta preta, documento com foto e muito conhecimento.']
  },
  {
    id: 'estatistica',
    nome: 'Moda, Média e Mediana',
    visual: v('M', '#db2777', { pele: '#e0ac69', cabelo: '#9a3412', chapeu: 'tiara' }),
    nivel: (n) => n,
    provocacoes: ['Qual a probabilidade de você acertar? Vamos calcular!', 'Desvio padrão alto nas suas respostas, hein.']
  },
  {
    id: 'pix',
    nome: 'Pix Relâmpago',
    visual: v('P', '#14b8a6', { pele: '#f1c7a0', cabelo: '#0f766e', chapeu: 'bone' }),
    nivel: (n) => n + 1,
    provocacoes: ['Respondo em 3 segundos, 24 horas por dia, 7 dias por semana!', 'Chave aleatória? Minha resposta é sempre a certa.']
  },
  {
    id: 'virgula',
    nome: 'Dona Vírgula',
    visual: v('V', '#f472b6', { pele: '#e0ac69', cabelo: '#4a044e', chapeu: 'oculos' }),
    nivel: (n) => n,
    provocacoes: ['Não se separa sujeito do verbo com vírgula, viu?', 'Uma vírgula muda tudo. Inclusive o placar.']
  },
  {
    id: 'silogismo',
    nome: 'Esfinge Lógica',
    visual: v('E', '#ca8a04', { pele: '#d4a373', cabelo: '#713f12', chapeu: 'coroa' }),
    nivel: (n) => n + 2,
    provocacoes: ['Se você estudou, então acerta. Você não acertou… logo?', 'Todo A é B. Algum B é C. Decifra-me ou devoro-te!']
  },
  {
    id: 'lgpd',
    nome: 'Agente LGPD',
    visual: v('L', '#475569', { pele: '#8d5524', cabelo: '#0f172a', chapeu: 'oculos' }),
    nivel: (n) => n + 1,
    provocacoes: ['Seus dados estão protegidos. Seu placar, nem tanto.', 'Consentimento livre, informado e inequívoco. Aceita o desafio?']
  },
  {
    id: 'scrum',
    nome: 'Scrum Master Ágil',
    visual: v('S', '#22c55e', { pele: '#f1c7a0', cabelo: '#78350f', chapeu: 'bone' }),
    nivel: (n) => n,
    provocacoes: ['Essa batalha cabe numa sprint de 3 questões.', 'Daily rápida: o que você estudou ontem?']
  },
  {
    id: 'docker',
    nome: 'Baleia Docker',
    visual: v('B', '#3b82f6', { pele: '#bfdbfe', cabelo: '#1d4ed8', chapeu: 'capacete' }),
    nivel: (n) => n + 1,
    provocacoes: ['Na minha máquina funciona!', 'Vou te colocar num contêiner e mandar pra produção.']
  },
  {
    id: 'cobol',
    nome: 'Vovô COBOL',
    visual: v('C', '#78716c', { pele: '#f1c7a0', cabelo: '#f5f5f4', chapeu: 'oculos' }),
    nivel: (n) => n + 3,
    provocacoes: ['Já rodava o sistema do banco antes de você nascer.', 'PERFORM VITORIA UNTIL FIM-DA-BATALHA.']
  },
  {
    id: 'bug',
    nome: 'Bug de Produção',
    visual: v('B', '#dc2626', { pele: '#fca5a5', cabelo: '#7f1d1d' }),
    nivel: (n) => Math.max(1, n - 1),
    provocacoes: ['Apareci sexta-feira às 17h55. Surpresa!', 'Ninguém testou isso, né?']
  },
  {
    id: 'selic',
    nome: 'Taxa Selic',
    visual: v('T', '#0d9488', { pele: '#c68642', cabelo: '#134e4a', chapeu: 'boina' }),
    nivel: (n) => n + 2,
    provocacoes: ['Subo e desço a cada 45 dias. E você, sobe no ranking?', 'O Copom decidiu: você vai perder.']
  },
  {
    id: 'regencia',
    nome: 'Barão da Regência',
    visual: v('B', '#9333ea', { pele: '#f1c7a0', cabelo: '#3b0764', chapeu: 'coroa' }),
    nivel: (n) => n + 1,
    provocacoes: ['Quem assiste o filme… ou assiste ao filme?', 'Prefiro vencer do que perder. Errado! Prefiro vencer a perder.']
  },
  {
    id: 'firewall',
    nome: 'Muralha Firewall',
    visual: v('F', '#ea580c', { pele: '#fed7aa', cabelo: '#7c2d12', chapeu: 'capacete' }),
    nivel: (n) => n + 2,
    provocacoes: ['Porta 443 liberada. A sua resposta, bloqueada.', 'Nenhum pacote passa sem conhecimento.']
  },
  {
    id: 'cliente',
    nome: 'Cliente Apressado',
    visual: v('C', '#0284c7', { pele: '#e0ac69', cabelo: '#1e293b', chapeu: 'bone' }),
    nivel: (n) => Math.max(1, n - 2),
    provocacoes: ['Rápido que eu estou com o carro em fila dupla!', 'Quero falar com o gerente… depois de te vencer.']
  },
  {
    id: 'bacen',
    nome: 'Inspetor do Bacen',
    visual: v('I', '#1e3a8a', { pele: '#c68642', cabelo: '#111827', chapeu: 'formatura' }),
    nivel: (n) => n + 3,
    provocacoes: ['Resolução CMN em dia? Vou auditar suas respostas.', 'Sistema Financeiro Nacional: quem regula e quem fiscaliza?']
  },
  {
    id: 'api',
    nome: 'Senhorita API REST',
    visual: v('A', '#a855f7', { pele: '#f1c7a0', cabelo: '#581c87', chapeu: 'tiara' }),
    nivel: (n) => n,
    provocacoes: ['GET /vitoria → 200 OK. Para você: 404.', 'Stateless, mas eu lembro de cada erro seu.']
  }
]

export const botPorId = (id: string) => BOTS.find((b) => b.id === id)

/* ------------------------------------------------------------------ */
/* Questões                                                            */
/* ------------------------------------------------------------------ */
export interface QuestaoBatalha {
  id: string
  ordem: number[]
  materia: string // nome curto da matéria (para a roleta e o selo)
  cor: string
}

/** Questões de uma matéria do perfil (opcionalmente só de uma área) */
export function poolMateria(questions: Question[], mc: MateriaCargo, area?: string): Question[] {
  return questions.filter((q) => pertence(q, mc) && (!area || q.area === area))
}

/** Sorteia n questões dando preferência às que a pessoa ainda não acertou */
export function sortear(pool: Question[], n: number, acertadas: Set<string>, excluir: Set<string> = new Set()): Question[] {
  const livres = pool.filter((q) => !excluir.has(q.id))
  const ineditas = shuffle(livres.filter((q) => !acertadas.has(q.id)))
  const repetidas = shuffle(livres.filter((q) => acertadas.has(q.id)))
  return [...ineditas, ...repetidas].slice(0, n)
}

export function paraBatalha(q: Question, cargo: Cargo): QuestaoBatalha {
  const mc = materiaDaQuestao(q, cargo)
  return { id: q.id, ordem: randomOrder(), materia: mc?.curto ?? q.m, cor: mc?.cor ?? '#60a5fa' }
}

/** Batalha na Arena contra bot: cada rodada de uma matéria sorteada do perfil */
export function questoesArena(questions: Question[], cargo: Cargo, acertadas: Set<string>, n = 3): QuestaoBatalha[] {
  const usadas = new Set<string>()
  const out: QuestaoBatalha[] = []
  const materias = shuffle(cargo.materias)
  for (let k = 0; out.length < n && k < n * 4; k++) {
    const mc = materias[k % materias.length]
    const [q] = sortear(poolMateria(questions, mc), 1, acertadas, usadas)
    if (!q) continue
    usadas.add(q.id)
    out.push(paraBatalha(q, cargo))
  }
  return out
}

/** Matérias (do perfil de quem desafiou) que também existem no perfil do desafiado */
export function materiasEmComum(questions: Question[], a: Cargo, b: Cargo): { mc: MateriaCargo; pool: Question[] }[] {
  return a.materias
    .map((mc) => ({ mc, pool: poolMateria(questions, mc).filter((q) => !!materiaDaQuestao(q, b)) }))
    .filter((x) => x.pool.length > 0)
}
