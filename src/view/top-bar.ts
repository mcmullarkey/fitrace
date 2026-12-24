/** The name, the views to choose from, and the way to files and settings. */
import { button, element } from './dom.ts'
import type { Scene, ViewName } from './scene.ts'

export type TopBarEvents = {
  readonly onView: (view: ViewName) => void
  readonly onAddRides: () => void
  readonly onSettings: () => void
}

export function createTopBar(container: HTMLElement, { onView, onAddRides, onSettings }: TopBarEvents) {
  const tab = (view: ViewName, label: string) => {
    const created = button('tab', () => { onView(view) }, label)
    created.dataset['view'] = view
    return created
  }
  const losses = tab('Losses', 'Where I lost time')
  const replay = tab('Replay', 'Replay')
  const stretch = tab('Stretch', 'Pick a stretch')
  const laps = tab('Laps', 'Compare laps')
  const settings = button('secondary', onSettings, 'Settings')
  settings.dataset['settings'] = ''
  const views = element('nav', 'views', replay, losses, stretch, laps)
  views.ariaLabel = 'Views'
  container.append(
    element('span', 'brand', 'fitrace'),
    views,
    element('div', 'actions', button('secondary', onAddRides, 'Add rides'), settings),
  )
  return ({ riders, view, comparison }: Scene) => {
    container.hidden = riders.length === 0
    losses.hidden = !comparison?.result
    stretch.hidden = !comparison?.result
    laps.hidden = !comparison?.result
    laps.textContent = comparison?.result?.isLoop === false ? 'Compare rides' : 'Compare laps'
    for (const each of [replay, losses, stretch, laps]) {
      if (each.dataset['view'] === view) each.setAttribute('aria-current', 'page')
      else each.removeAttribute('aria-current')
    }
  }
}
