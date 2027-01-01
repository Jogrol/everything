import { record } from '@mini/shared/lib/log'
import * as BackgroundTask from 'expo-background-task'
import * as TaskManager from 'expo-task-manager'
import { stand } from './opslag'
import { begin, ververs } from './sync'
import { tekenWidget, volgWidget } from '../widgets'

volgWidget()

const TAAK = 'polsslag-ophalen'

/** Android laat de app af en toe even draaien, zodat je dag er al staat als je hem opent. */
TaskManager.defineTask(TAAK, async () => {
  try {
    await begin()
    await ververs()
    await tekenWidget()
    return stand.get().fout ? BackgroundTask.BackgroundTaskResult.Failed : BackgroundTask.BackgroundTaskResult.Success
  } catch (e) {
    record('achtergrond mislukt', String(e))
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

/** Hoogstens eens per half uur; Android bepaalt zelf het moment. */
export async function planAchtergrond() {
  try {
    await BackgroundTask.registerTaskAsync(TAAK, { minimumInterval: 30 })
  } catch (e) {
    record('achtergrond niet aangezet', String(e))
  }
}
