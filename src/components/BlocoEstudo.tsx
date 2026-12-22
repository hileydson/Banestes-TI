import type { ReactNode } from 'react'
import type { Bloco } from '../lib/estudo'

// Um bloco do texto de estudo (título, parágrafo, lista ou dica de prova). Usado na aba Estudo e no popup da revisão.
export function BlocoView({ b, ativo = false, refEl }: { b: Bloco; ativo?: boolean; refEl?(el: HTMLElement | null): void }) {
  const cls = ativo ? 'lendo' : undefined
  if (b.tipo === 'h')
    return (
      <h3 ref={refEl} className={cls}>
        {inline(b.texto)}
      </h3>
    )
  if (b.tipo === 'dica')
    return (
      <div ref={refEl} className={'estudo-dica' + (ativo ? ' lendo' : '')}>
        💡 {inline(b.texto)}
      </div>
    )
  if (b.tipo === 'lista')
    return (
      <ul ref={refEl} className={cls}>
        {b.itens.map((it, i) => (
          <li key={i}>{inline(it)}</li>
        ))}
      </ul>
    )
  return (
    <p ref={refEl} className={cls}>
      {inline(b.texto)}
    </p>
  )
}

// **negrito** e `código`
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i}>{p.slice(1, -1)}</code>
    return p
  })
}
