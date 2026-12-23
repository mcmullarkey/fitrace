/** What the user should know about their files: rides left out, and rows skipped. */
import { element } from './dom.ts'
import type { Scene } from './scene.ts'

export function createMessages(container: HTMLElement) {
  const notice = element('p', 'note')
  notice.dataset['notice'] = ''
  const problems = element('ul', 'problems')
  problems.dataset['problems'] = ''
  container.role = 'status'
  container.append(notice, problems)
  return ({ comparison, problems: found }: Scene) => {
    const unmatched = comparison?.unmatched ?? []
    notice.hidden = unmatched.length === 0
    notice.textContent = unmatched
      .map((name) => `${name} can't be compared: it has no full lap of the same course.`)
      .join(' ')
    problems.hidden = found.length === 0
    problems.replaceChildren(...found.map(({ file, message, isSerious }) => element('li', isSerious ? 'serious' : '', `${file}: ${message}`)))
  }
}
