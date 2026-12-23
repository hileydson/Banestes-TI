import { NavLink } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { BarChart3, Bookmark, BookOpen, FileText, Gamepad2, Layers, LogOut, PlayCircle, Settings, ShieldCheck, Stamp, Trophy, X } from 'lucide-react'
import { useSession } from '../lib/session'
import { ehAdmin } from '../lib/ajustes'
import { useVersao } from '../lib/versao'

const itens = [
  { to: '/jogo', label: 'Jogo do Banestes', icon: Gamepad2 },
  { to: '/', label: 'Teste rápido', icon: PlayCircle },
  { to: '/materia', label: 'Teste por matéria', icon: Layers },
  { to: '/real', label: 'Teste prova real', icon: Stamp },
  { to: '/prova', label: 'Prova', icon: FileText },
  { to: '/estudo', label: 'Estudo', icon: BookOpen },
  { to: '/salvas', label: 'Questões salvas', icon: Bookmark },
  { to: '/resultados', label: 'Ver resultados', icon: BarChart3 },
  { to: '/ranking', label: 'Ranking', icon: Trophy },
  { to: '/config', label: 'Configurações', icon: Settings }
]

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile, user, backend, cargo } = useSession()
  const v = useVersao()
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.aside
            className="sidebar"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          >
            <div className="sidebar-head">
              <div className="avatar">{profile?.nickname?.[0]?.toUpperCase() ?? '?'}</div>
              <div className="who">
                <strong>{profile?.nickname}</strong>
                <small>{user?.username ? `@${user.username}` : user?.email}</small>
                <small className="perfil-chip">{cargo.curto}</small>
              </div>
              <button className="icon-btn" onClick={onClose} aria-label="Fechar menu">
                <X size={20} />
              </button>
            </div>
            <nav>
              {[...itens, ...(ehAdmin(user) ? [{ to: '/admin', label: 'Administração', icon: ShieldCheck }] : [])].map((it, i) => (
                <motion.div key={it.to} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i + 0.1 }}>
                  <NavLink to={it.to} end onClick={onClose} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
                    <it.icon size={20} />
                    {it.label}
                  </NavLink>
                </motion.div>
              ))}
            </nav>
            <div className={'versao' + (v.desatualizado ? ' velha' : '')}>
              <span title={v.desatualizado ? 'Há uma versão mais nova do app' : v.sinal === '*' ? 'Atualizado hoje' : 'Versão do app'}>
                {v.sinal}v{v.versao}
              </span>
              {v.desatualizado && (
                <button className="btn primary sm" onClick={v.atualizar} disabled={v.atualizando}>
                  {v.atualizando ? 'Atualizando…' : 'Atualizar'}
                </button>
              )}
              {!v.desatualizado && v.sinal === '*' && <small>atualizado hoje</small>}
              {v.desatualizado && <small>nova versão disponível</small>}
            </div>
            <div className="sidebar-foot">
              <div className="mini-stats">
                <div>
                  <b>{profile?.pontos ?? 0}</b>
                  <small>pontos</small>
                </div>
                <div>
                  <b>{profile?.testes ?? 0}</b>
                  <small>testes</small>
                </div>
                <div>
                  <b>{profile?.provas ?? 0}</b>
                  <small>provas</small>
                </div>
              </div>
              <button className="nav-item danger" onClick={() => backend?.logout()}>
                <LogOut size={20} /> Sair
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
