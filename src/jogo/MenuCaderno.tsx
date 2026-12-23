// Menu do jogo em forma de caderno: perfil, itens, ranking, Super Banestes Bros, resultados
// (as mesmas telas do site), quem está online e os controles.
import { useEffect, useRef, useState } from 'react'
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
import { CARGOS } from '../lib/cargos'
import { ITENS, qtdItem, type ItemId } from './sbb/itens'

export type Aba = 'perfil' | 'itens' | 'ranking' | 'sbb' | 'resultados' | 'online' | 'controles'

const ABAS: { id: Aba; rotulo: string; cor: string }[] = [
  { id: 'perfil', rotulo: '👤 Perfil', cor: '#fde68a' },
  { id: 'itens', rotulo: '🎒 Itens', cor: '#fecaca' },
  { id: 'ranking', rotulo: '🏆 Ranking', cor: '#bbf7d0' },
  { id: 'sbb', rotulo: '🕹️ Super Banestes', cor: '#fed7aa' },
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
  noSbb?: boolean // dentro do Super Banestes Bros (a cura só funciona lá)
  aoCurar?(): boolean
  aoFechar(): void
  aoSair(): void
}

// nome curto de cada matéria (de todos os perfis), para o ranking do Super Banestes Bros
const CURTO: Record<string, string> = Object.fromEntries(Object.values(CARGOS).flatMap((c) => c.materias.map((m) => [m.id, m.curto])))
const COR: Record<string, string> = Object.fromEntries(Object.values(CARGOS).flatMap((c) => c.materias.map((m) => [m.id, m.cor])))

export default function MenuCaderno({ aba, setAba, perfis, posicao, online, nomesSalas, entrada, som, noSbb, aoCurar, aoFechar, aoSair }: Props) {
  const { profile, cargo, questions, progress, atualizarJogo } = useSession()
  const [selItem, setSelItem] = useState(0)
  const [msgItem, setMsgItem] = useState<string | null>(null)
  const usarItem = (id: ItemId) => {
    const jj = profile?.jogo
    if (id === 'arma') {
      if (qtdItem(jj, 'arma') <= 0) return setMsgItem('Você não tem arma. Ela cai de alguns inimigos (20% de chance).')
      const eq = !jj?.armaEquipada
      atualizarJogo((x) => ({ ...x, armaEquipada: eq }))
      som.sfx(eq ? 'carga' : 'selecao')
      return setMsgItem(eq ? '🔫 Arma equipada! Na fase, aperte F (ou Y) para mirar e atirar.' : 'Arma guardada.')
    }
    if (id === 'cura') {
      if (!noSbb) return setMsgItem('A cura só funciona dentro das fases do Super Banestes Bros.')
      if (aoCurar?.()) setMsgItem('❤️ +40 de sangue!')
      return
    }
    if (id === 'troca') return setMsgItem('A troca de questão é usada na batalha do Super Banestes Bros: botão ⏭️ Pular (ou Y).')
    setMsgItem('A estrela é usada no sorteio da matéria das batalhas da Arena.')
  }
  const usarItemRef = useRef(usarItem)
  usarItemRef.current = usarItem
  const selItemRef = useRef(selItem)
  selItemRef.current = selItem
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
        } else if (abaRef.current === 'itens' && (b === 'cima' || b === 'baixo')) {
          setSelItem((x) => (x + (b === 'baixo' ? 1 : ITENS.length - 1)) % ITENS.length)
          som.sfx('selecao')
        } else if (abaRef.current === 'itens' && b === 'acao') usarItemRef.current(ITENS[selItemRef.current].id)
        else if (b === 'cima' || b === 'baixo') pagina.current?.scrollBy({ top: b === 'baixo' ? 160 : -160, behavior: 'smooth' })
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
  const topSbb = [...perfis]
    .map((p) => (p.uid === profile.uid ? profile : p))
    .filter((p) => (p.jogo?.sbb?.pontos ?? 0) > 0)
    .sort((a, b) => (b.jogo?.sbb?.pontos ?? 0) - (a.jogo?.sbb?.pontos ?? 0))
    .slice(0, 20)
  if (!topSbb.some((p) => p.uid === profile.uid) && (profile.jogo?.sbb?.pontos ?? 0) > 0) topSbb.push(profile)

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

          {aba === 'itens' && (
            <div className="cd-itens">
              <h4 className="cd-titulo">🎒 Seus itens</h4>
              <ul>
                {ITENS.map((it, k) => {
                  const n = qtdItem(profile.jogo, it.id)
                  const equipada = it.id === 'arma' && !!profile.jogo?.armaEquipada && n > 0
                  return (
                    <li key={it.id} className={(k === selItem ? 'sel' : '') + (n ? '' : ' vazio')} style={{ ['--c' as string]: it.cor }} onMouseEnter={() => setSelItem(k)}>
                      <span className="cd-item-icone">{it.icone}</span>
                      <div>
                        <b>
                          {it.nome} <em>×{n}</em> {equipada && <span className="cd-equipada">EQUIPADA</span>}
                        </b>
                        <small>{it.desc}</small>
                      </div>
                      {(it.id === 'arma' || it.id === 'cura') && (
                        <button className="btn sm" disabled={!n || (it.id === 'cura' && !noSbb)} onClick={() => usarItem(it.id)}>
                          {it.id === 'arma' ? (equipada ? 'Guardar' : 'Equipar') : 'Usar'} <kbd>A</kbd>
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
              {msgItem && <p className="cd-item-msg">{msgItem}</p>}
              <p className="cd-mao">
                📚 Livros juntados no Super Banestes Bros: <b>{profile.jogo?.sbb?.livros ?? 0}/100</b>. A cada 100, você ganha um item surpresa.
              </p>
              <p className="cd-mao">Como conseguir: inimigos derrotados podem deixar cair ⭐ estrela (25%), ❤️ cura (30%) e 🔫 arma (20%); o chefe sempre deixa estrela e cura. Pular no topo da bandeira dá uma ⏭️ troca.</p>
            </div>
          )}

          {aba === 'sbb' && (
            <div className="cd-sbb">
              <h4 className="cd-titulo">🕹️ Ranking do Super Banestes Bros</h4>
              {topSbb.length === 0 ? (
                <p className="cd-mao">Ninguém pontuou ainda. A porta do Super Banestes Bros fica no hall, embaixo à esquerda!</p>
              ) : (
                <ol>
                  {topSbb.map((p, i) => {
                    const mats = Object.entries(p.jogo?.sbb?.mats ?? {}).filter(([, m]) => m.fase > 0)
                    return (
                      <li key={p.uid} className={p.uid === profile.uid ? 'eu' : ''}>
                        <span className="pos">{i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
                        <div>
                          <b>
                            {p.nickname} <small>Nv {nivelDe(p.pontos)}</small>
                          </b>
                          <div className="cd-sbb-mats">
                            {mats.length ? (
                              mats.map(([id, m]) => (
                                <span key={id} style={{ ['--c' as string]: COR[id] ?? '#94a3b8' }} title={`${CURTO[id] ?? id}: chegou à fase ${Math.min(10, m.fase + 1)}`}>
                                  {CURTO[id] ?? id} {m.fase >= 10 ? '🏆 10/10' : `fase ${m.fase}/10`}
                                </span>
                              ))
                            ) : (
                              <span>começando</span>
                            )}
                          </div>
                        </div>
                        <strong>{(p.jogo?.sbb?.pontos ?? 0).toLocaleString('pt-BR')} pts</strong>
                      </li>
                    )
                  })}
                </ol>
              )}
              <p className="cd-mao">Os pontos somam o recorde de cada fase de cada matéria. “fase X/10” mostra quantas fases a pessoa já concluiu naquela matéria.</p>
            </div>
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
                    <td>Super Banestes Bros: pular</td>
                    <td>Espaço, Enter, Z ou ↑ (segure para ir mais alto)</td>
                    <td>A / ✕</td>
                    <td>Botão A (direita)</td>
                  </tr>
                  <tr>
                    <td>Super Banestes Bros: mirar e atirar</td>
                    <td>F para mirar, ↑ ↓ ajustam, F ou Enter atira</td>
                    <td>Y / △, direcional, A</td>
                    <td>Botão 🔫 (duas vezes)</td>
                  </tr>
                  <tr>
                    <td>Super Banestes Bros: cura / pausa</td>
                    <td>1 / Esc</td>
                    <td>pelo caderno / B</td>
                    <td>Botões ❤️ e ⏸</td>
                  </tr>
                  <tr>
                    <td>Pular questão (item ⏭️ troca)</td>
                    <td>F</td>
                    <td>Y / △</td>
                    <td>Botão ⏭️ Pular</td>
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
                <li>🕹️ Super Banestes Bros (porta do hall, embaixo à esquerda): escolha a matéria e passe pelas 10 fases. Encostou num inimigo, é batalha por sangue: cada acerto tira 25 do inimigo; cada erro tira o seu. Chegue ao chefe, derrote-o e pule na bandeira (no topo ganha uma ⏭️ troca). Cada fase concluída fica salva.</li>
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
