import { expect, it, vi } from 'vitest'
import { checkInput, defineAction, describeActions, Refusal, runAction } from '../packages/shared/agent/define'

const run = vi.fn(async (i: { naam: string; hoe?: 'hard' | 'zacht'; keer?: number }) => ({ result: i }))
const actie = defineAction({
  name: 'doe',
  description: 'Doet iets',
  input: { naam: { type: 'string', description: 'Wie' }, hoe: { type: 'string', options: ['hard', 'zacht'], optional: true, description: 'Hoe' }, keer: { type: 'number', min: 1, max: 3, optional: true, description: 'Aantal' } },
  run,
})

it('laat alleen door wat in de lijst staat', async () => {
  expect(checkInput(actie.input, { naam: ' Jip ', hoe: 'hard', vreemd: 1, keer: null })).toEqual({ naam: 'Jip', hoe: 'hard' })
  for (const fout of [{}, null, { naam: 3 }, { naam: 'a', hoe: 'raar' }, { naam: 'a', keer: 4 }, { naam: 'a', keer: NaN }]) expect(() => checkInput(actie.input, fout)).toThrow(Refusal)
  await runAction([actie], 'doe', { naam: 'Jip' }, { late: false })
  expect(run).toHaveBeenCalledWith({ naam: 'Jip' }, { late: false })
  await expect(runAction([actie], 'bestaat_niet', {}, { late: false })).rejects.toThrow('kent deze opdracht')
})

it('beschrijft zichzelf zonder de uitvoering', () => {
  expect(JSON.parse(JSON.stringify(describeActions([actie])))).toEqual([{ name: 'doe', description: 'Doet iets', input: actie.input, readOnly: false, destructive: false }])
})
