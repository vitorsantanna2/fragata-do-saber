import { useState, type ReactNode } from 'react'

type AnswerOptionProps = {
  index: number
  selected: boolean
  answered: boolean
  pending: boolean
  optionStyle: string
  onAnswer: () => void
  children: ReactNode
}

export function AnswerOption({ index, selected, answered, pending, optionStyle, onAnswer, children }: AnswerOptionProps) {
  const [discarded, setDiscarded] = useState(false)
  const eliminated = discarded && !answered
  const letter = String.fromCharCode(65 + index)
  return <div className="flex items-stretch gap-1">
    <button
      className={`flex min-h-12 min-w-0 flex-1 items-start gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition ${optionStyle} ${eliminated ? 'line-through opacity-50' : ''} ${answered ? 'cursor-default' : 'enabled:hover:border-sea/50 enabled:hover:bg-paper'}`}
      type="button" disabled={answered || pending || eliminated} aria-pressed={selected}
      onClick={onAnswer}
    >
      <span className="grid size-5 shrink-0 place-items-center rounded-full border border-current text-[10px] font-extrabold">{letter}</span>
      {children}
    </button>
    {!answered && <button type="button" className="min-h-11 min-w-11 shrink-0 rounded-lg border border-line px-2 text-xs font-bold text-muted transition hover:border-sea hover:text-sea disabled:opacity-50"
      disabled={pending} aria-pressed={eliminated}
      aria-label={`${eliminated ? 'Restaurar' : 'Riscar'} alternativa ${letter}`}
      title={`${eliminated ? 'Restaurar' : 'Riscar'} alternativa ${letter}`}
      onClick={() => setDiscarded(value => !value)}>{eliminated ? '↶' : <span className="line-through">{letter}</span>}</button>}
  </div>
}
