import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QuestionCard } from '../components/QuestionCard'
import { Simulation } from '../components/Simulation'
import type { Question } from '../hooks/useQuestions'

const question: Question = {
  id: 'q1', year: '2026', questionNumber: 1, questionType: 'exam', subject: 'Linux', topic: null,
  difficulty: null, exam: 'C-Exp-SupLinux', prompt: 'Qual alternativa?', promptAfterImage: null,
  imageUrl: null, imageAlt: null, options: ['Primeira opção', 'Segunda opção'], answer: 0,
  explanation: 'Comentário', source: null,
}
function view(mode: string, submit: (id: string, option: number) => Promise<void>, answers = {}, pending = false, item = question) {
  return mode === 'questão' ? <QuestionCard question={item} answerState={answers} isAnswerPending={pending}
    answerError={null} revealedState={[]} favorites={[]} setRevealed={vi.fn()} setFavorites={vi.fn()}
    submitAnswer={submit} conciseSource={value => value} />
    : <Simulation questions={[item]} simulationIds={[item.id]} simulationAnswers={answers} simulationRevealed={[]}
      pendingAnswerIds={pending ? [item.id] : []} answerErrors={{}} recordSimulationAnswer={submit} recordSimulationReveal={vi.fn()} />
}
afterEach(cleanup)

it.each(['questão', 'simulado'])('risks and restores alternatives without submitting an answer (%s)', async mode => {
  const submit = vi.fn(async () => {})
  render(view(mode, submit))
  const answer = screen.getByRole('button', { name: /Primeira opção/ }) as HTMLButtonElement
  await userEvent.click(screen.getByRole('button', { name: 'Riscar alternativa A' }))
  expect(submit).not.toHaveBeenCalled()
  expect(answer.disabled).toBe(true)
  expect(answer.className).toContain('line-through')
  await userEvent.click(answer)
  expect(submit).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Restaurar alternativa A' }))
  expect(answer.disabled).toBe(false)
  await userEvent.click(answer)
  expect(submit).toHaveBeenCalledExactlyOnceWith('q1', 0)
})

it.each(['questão', 'simulado'])('preserves answer validation and clears temporary appearance after answering (%s)', async mode => {
  const submit = vi.fn(async () => {})
  const { rerender } = render(view(mode, submit))
  await userEvent.click(screen.getByRole('button', { name: 'Riscar alternativa A' }))
  rerender(view(mode, submit, {}, true))
  expect((screen.getByRole('button', { name: 'Restaurar alternativa A' }) as HTMLButtonElement).disabled).toBe(true)
  rerender(view(mode, submit, { q1: 1 }))
  expect(screen.queryByRole('button', { name: 'Restaurar alternativa A' })).toBeNull()
  const correct = screen.getByRole('button', { name: /Primeira opção/ })
  expect(correct.className).not.toContain('line-through')
  expect(correct.className).toContain('text-sea')
})

it.each(['questão', 'simulado'])('does not carry elimination marks into another question or a remount (%s)', async mode => {
  const submit = vi.fn(async () => {})
  const { rerender, unmount } = render(view(mode, submit))
  await userEvent.click(screen.getByRole('button', { name: 'Riscar alternativa A' }))
  rerender(view(mode, submit, {}, false, { ...question, id: 'q2' }))
  expect((screen.getByRole('button', { name: /Primeira opção/ }) as HTMLButtonElement).disabled).toBe(false)
  unmount()
  render(view(mode, submit))
  expect(screen.queryByRole('button', { name: 'Restaurar alternativa A' })).toBeNull()
})
