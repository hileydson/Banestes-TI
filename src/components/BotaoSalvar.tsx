import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useSession } from '../lib/session'

// Marca a questão para rever depois em “Questões salvas” (não afeta o teste nem a pontuação)
export default function BotaoSalvar({ id, ordem }: { id: string; ordem: number[] }) {
  const { salvas, alternarSalva } = useSession()
  const salva = !!salvas[id]
  return (
    <button
      type="button"
      className={'btn ghost sm salva-btn' + (salva ? ' salva' : '')}
      onClick={() => alternarSalva(id, ordem)}
      aria-pressed={salva}
      title={salva ? 'Tirar das questões salvas' : 'Salvar questão para rever depois'}
    >
      {salva ? <BookmarkCheck size={16} /> : <Bookmark size={16} />} {salva ? 'Salva' : 'Salvar'}
    </button>
  )
}
