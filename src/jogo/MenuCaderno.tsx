// Menu do jogo em forma de caderno: perfil, ranking, resultados (as mesmas telas do site),
// quem está online e os controles.
import { useEffect, useRef } from 'react'
import { motion, useIsPresent } from 'motion/react'
import Ranking from '../pages/Ranking'
import Resultados from '../pages/Resultados'
import { useSession } from '../lib/session'
import { AREA_BY_ID } from '../lib/materias'
import { progressoMaterias } from '../lib/zeradas'
import type { Profile } from '../lib/types'
import type { Entrada } from './entrada'
import { nomeGuardiao } from './mundo'
import { progressoNivel, nivelDe } from './nivel'
import type { Presenca } from './rede'
import type { Som } from './som'
import { rostoDe } from '../lib/rostos'

export type Aba = 'perfil' | 'ranking' | 'resultados' | 'online' | 'controles'

const ABAS: { id: Aba; rotulo: string; cor: string }[] = [
  { id: 'perfil', rotulo: '👤 Perfil', cor: '#fde68a' },
  { id: 'ranking', rotulo: '🏆 Ranking', cor: '#bbf7d0' },
  { id: 'resultados', rotulo: '📊 Resultados', cor: '#bfdbfe' },
  { id: 'online', rotulo: '🟢 Online', cor: '#fbcfe8' },
  { id: 'controles', rotulo: '🎮 Controles', cor: '#ddd6fe' }
]

const NOME_SALA = (s: string, nomes: Record<string, string>) => nomes[s] ?? s

interface Props {
  aba: Aba
  setAba(a: Aba): void
  perfis: Profile[]
  posicao: number | null
  online: Presenca[]
  nomesSalas: Record<string, string>
  entrada: Entrada
  som: Som
  aoFechar(): void
  aoSair(): void
}

export default function MenuCaderno({ aba, setAba, perfis, posicao, online, nomesSalas, entrada, som, aoFechar, aoSair }: Props) {
  const { profile, cargo, questions, progress } = useSession()
  const pagina = useRef<HTMLDivElement>(null)
  const listaAbas = useRef<HTMLDivElement>(null)
  const trocar = (passo: number) => {
    const i = ABAS.findIndex((a) => a.id === aba)
    setAba(ABAS[(i + passo + ABAS.length) % ABAS.length].id)
    som.sfx('selecao')
  }
  // no celular a fileira de abas rola: mantém a aba atual à vista
  useEffect(() => {
    listaAbas.current?.querySelector('.ativa')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [aba])
  const abaRef = useRef(aba)
  abaRef.current = aba
  // fechando (animação de saída): para de ouvir os controles na hora, senão as setas
  // trocariam de aba e reabririam o caderno
  const presente = useIsPresent()
  useEffect(
    () => {
      if (!presente) return
      return entrada.empilhar((b) => {
        const i = ABAS.findIndex((a) => a.id === abaRef.current)
        if (b === 'esq' || b === 'dir') {
          setAba(ABAS[(i + (b === 'dir' ? 1 : ABAS.length - 1)) % ABAS.length].id)
          som.sfx('selecao')
        } else if (b === 'cima' || b === 'baixo') pagina.current?.scrollBy({ top: b === 'baixo' ? 160 : -160, behavior: 'smooth' })
        else if (b === 'voltar' || b === 'menu') aoFechar()
        return true
      })
    },
    [entrada, som, setAba, aoFechar, presente]
  )
  useEffect(() => {
    pagina.current?.scrollTo({ top: 0 })
  }, [aba])
  if (!profile) return null
  const pn = progressoNivel(profile.pontos)
  const j = profile.jogo ?? { v: 0, d: 0, pv: 0, pd: 0 }
  const prog = progressoMaterias(questions, progress.correct, cargo)
  const topBatalhas = [...perfis]
    .filter((p) => (p.jogo?.v ?? 0) + (p.jogo?.d ?? 0) > 0)
    .map((p) => (p.uid === profile.uid ? profile : p))
    .sort((a, b) => (b.jogo?.v ?? 0) - (a.jogo?.v ?? 0) || (a.jogo?.d ?? 0) - (b.jogo?.d ?? 0))
    .slice(0, 10)
  const rosto = rostoDe(profile.uid)

  return (
    <motion.div className="cd-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="cd" initial={{ rotateY: -70, opacity: 0, x: -60 }} animate={{ rotateY: 0, opacity: 1, x: 0 }} exit={{ rotateY: -60, opacity: 0, x: -40 }} transition={{ type: 'spring', stiffness: 140, damping: 20 }}>
        <div className="cd-espiral" aria-hidden>
          {Array.from({ length: 14 }, (_, k) => (
            <span key={k} />
          ))}
        </div>
        {/* abas em cima, como divisórias de caderno: ← → (ou o direcional) passam de uma para outra */}
        <div className="cd-abas">
          <button className="cd-aba-seta" aria-label="Aba anterior" onClick={() => trocar(-1)}>
            ◀
          </button>
          <div className="cd-abas-lista" ref={listaAbas}>
            {ABAS.map((a) => (
              <button key={a.id} className={'cd-aba' + (a.id === aba ? ' ativa' : '')} style={{ background: a.cor }} onClick={() => setAba(a.id)}>
                {a.rotulo}
              </button>
            ))}
          </div>
          <button className="cd-aba-seta" aria-label="Próxima aba" onClick={() => trocar(1)}>
            ▶
          </button>
        </div>
        <div className="cd-cab">
          <span className="cd-lapis" aria-hidden>
            ✏️
          </span>
          <h2>Caderno do {profile.nickname}</h2>
          <div className="cd-cab-acoes">
            <button className="btn sm" onClick={aoFechar}>
              Fechar <kbd>B</kbd>
            </button>
            <button className="btn sm danger" onClick={aoSair}>
              Sair do jogo
            </button>
          </div>
        </div>
        <div className={'cd-pagina' + (aba === 'ranking' || aba === 'resultados' ? ' escura' : '')} ref={pagina}>
          {aba === 'perfil' && (
            <div className="cd-perfil">
              <div className="cd-ficha">
                {rosto ? <img src={rosto} alt="" className="cd-foto" /> : <div className="cd-foto inicial">{profile.nickname[0]?.toUpperCase()}</div>}
                <div>
                  <h3>
                    {profile.nickname} <span className="cd-nivel">Nv {pn.nivel}</span>
                  </h3>
                  <p className="cd-mao">
                    {cargo.curto} · 🎯 {profile.pontos} pontos · ⭐ {profile.jogo?.estrelas ?? 0} estrela{(profile.jogo?.estrelas ?? 0) === 1 ? '' : 's'}{posicao ? ` · ${posicao}º no ranking` : ''}
                  </p>
                  <div className="cd-xp">
                    <span style={{ width: `${pn.pct * 100}%` }} />
                  </div>
                  <small className="cd-mao">
                    Faltam {pn.faltam} acertos para o nível {pn.nivel + 1}
                  </small>
                </div>
              </div>
              <div className="cd-numeros">
                <div>
                  <b>{j.v}</b>
                  <small>vitórias</small>
                </div>
                <div>
                  <b>{j.d}</b>
                  <small>derrotas</small>
                </div>
                <div>
                  <b>{j.pv}</b>
                  <small>vitórias contra usuários</small>
                </div>
                <div>
                  <b>{profile.testes}</b>
                  <small>testes no site</small>
                </div>
              </div>
              <h4 className="cd-titulo">📚 Guardiões e matérias</h4>
              <ul className="cd-materias">
                {cargo.materias.map((mc) => {
                  const p = prog.find((x) => x.id === mc.id)
                  const vit = Object.entries(j.guardioes ?? {})
                    .filter(([k]) => k === mc.id || k.startsWith(mc.id + ':'))
                    .reduce((s, [, n]) => s + n, 0)
                  const areas = Object.keys(j.guardioes ?? {})
                    .filter((k) => k.startsWith(mc.id + ':'))
                    .map((k) => AREA_BY_ID[k.split(':')[1]]?.nome ?? k.split(':')[1])
                  const pc = p && p.total ? (p.acertadas / p.total) * 100 : 0
                  return (
                    <li key={mc.id}>
                      <div className="cd-mat-linha">
                        <span>
                          {vit > 0 ? '🏆' : '🔒'} <b style={{ color: mc.cor }}>{mc.curto}</b> — {nomeGuardiao(mc.id)}
                        </span>
                        <small>
                          {p?.acertadas ?? 0}/{p?.total ?? 0} questões
                        </small>
                      </div>
                      <div className="cd-barra">
                        <span style={{ width: `${pc}%`, background: mc.cor }} />
                      </div>
                      {vit > 0 && (
                        <small className="cd-mao">
                          Vencido {vit}×{areas.length ? ` · caminhos: ${areas.join(', ')}` : ''}
                        </small>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {aba === 'ranking' && (
            <>
              <div className="glass rank-card cd-rank-jogo">
                <h3>⚔️ Ranking de batalhas (Jogo do Banestes)</h3>
                {topBatalhas.length === 0 ? (
                  <p className="muted">Ninguém batalhou ainda. Seja o primeiro!</p>
                ) : (
                  <ol className="rank-list">
                    {topBatalhas.map((p, i) => (
                      <li key={p.uid} className={p.uid === profile.uid ? 'me' : ''}>
                        <span className="pos">{i + 1}</span>
                        <span className="name">
                          {p.nickname} <small className="muted">Nv {nivelDe(p.pontos)}</small>
                        </span>
                        <b>
                          {p.jogo?.v ?? 0}V · {p.jogo?.d ?? 0}D
                        </b>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <Ranking />
            </>
          )}

          {aba === 'resultados' && <Resultados />}

          {aba === 'online' && (
            <div className="cd-online">
              <h4 className="cd-titulo">🟢 Quem está no jogo agora</h4>
              {online.length === 0 ? (
                <p className="cd-mao">Só você por enquanto. Os bots da Arena estão esperando!</p>
              ) : (
                <ul>
                  {online.map((o) => {
                    const r = rostoDe(o.uid.split('~')[0])
                    return (
                      <li key={o.uid}>
                        {r ? <img src={r} alt="" /> : <span className="cd-ini" style={{ background: o.cor }}>{o.nick[0]?.toUpperCase()}</span>}
                        <b>{o.nick}</b>
                        <span className="cd-nivel">Nv {o.nivel}</span>
                        <small>
                          {o.bat ? '⚔️ em batalha' : `📍 ${NOME_SALA(o.sala, nomesSalas)}`} · 🎯 {o.pontos}
                        </small>
                      </li>
                    )
                  })}
                </ul>
              )}
              <p className="cd-mao">Para desafiar alguém, vá até a mesma sala, chegue perto da pessoa e aperte o botão de ação.</p>
            </div>
          )}

          {aba === 'controles' && (
            <div className="cd-controles">
              <h4 className="cd-titulo">🎮 Como jogar</h4>
              <table>
                <thead>
                  <tr>
                    <th></th>
                    <th>Teclado</th>
                    <th>Controle</th>
                    <th>Celular</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Andar</td>
                    <td>Setas ou W A S D</td>
                    <td>Analógico ou direcional</td>
                    <td>Direcional na tela (esquerda)</td>
                  </tr>
                  <tr>
                    <td>Conversar / batalhar / confirmar</td>
                    <td>Enter, Espaço ou E</td>
                    <td>A (Xbox) / ✕ (PlayStation)</td>
                    <td>Botão A</td>
                  </tr>
                  <tr>
                    <td>Voltar / fechar</td>
                    <td>Esc</td>
                    <td>B / ◯</td>
                    <td>Botão ✕ da janela</td>
                  </tr>
                  <tr>
                    <td>Caderno (menu)</td>
                    <td>M ou Tab</td>
                    <td>Start / Options</td>
                    <td>Botão 📓</td>
                  </tr>
                  <tr>
                    <td>Responder na batalha</td>
                    <td>1 a 5, ou setas + Enter</td>
                    <td>Direcional + A</td>
                    <td>Toque na alternativa</td>
                  </tr>
                  <tr>
                    <td>Ler a explicação (rolar)</td>
                    <td>Setas ↑ ↓</td>
                    <td>Direcional ou analógico</td>
                    <td>Arrastar o dedo</td>
                  </tr>
                  <tr>
                    <td>Salvar a questão</td>
                    <td>F</td>
                    <td>Y / △ (ou X / ▢)</td>
                    <td>Botão ☆ Salvar questão</td>
                  </tr>
                  <tr>
                    <td>Usar estrela (no sorteio da matéria)</td>
                    <td>F ou Enter</td>
                    <td>Y / △ ou A</td>
                    <td>Botão ⭐ Usar estrela</td>
                  </tr>
                </tbody>
              </table>
              <h4 className="cd-titulo">📏 Regras</h4>
              <ul className="cd-regras">
                <li>Contra bots e guardiões: 3 questões com tempo. Acertou 2, venceu. Errou 2 (ou o tempo acabou), perdeu.</li>
                <li>Contra usuários: quem responder primeiro vale. Acertou, o ponto é seu; errou, o ponto é do outro. Tempo esgotado, ninguém pontua. Vence quem fizer 2 pontos.</li>
                <li>Tempo para responder: 1min20 (Raciocínio Lógico e Matemática: 2 min). Contra usuários, depois de cada resposta vocês têm uns 40 s para ler a explicação; o tempo aparece na tela.</li>
                <li>Bots com matéria no nome (ex.: Português, Banco de Dados) só perguntam dessa matéria. Bots “Misto”, de nome comum, sorteiam a matéria a cada rodada.</li>
                <li>⭐ Estrela coringa: ganhe 1 a cada vitória contra outro usuário. No sorteio da matéria, use a estrela para escolher a matéria da rodada (só gasta se você escolher).</li>
                <li>Toda resposta dada no jogo vai para os seus resultados e para o ranking, como nos testes do site.</li>
                <li>Seu nível vem dos pontos do ranking: quanto mais acertos, maior o nível.</li>
                <li>Você pode sair a qualquer momento pelo ✕ no canto da tela.</li>
              </ul>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
