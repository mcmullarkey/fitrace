/** Names riders by what differs between their files, not by the ending the files share. */
export function shortNames(names: readonly string[]): string[] {
  const ending = names.length > 1 ? sharedEnding(names) : ''
  return names.map((name) => name.slice(0, name.length - ending.length))
}

function sharedEnding(names: readonly string[]): string {
  const [first = ''] = names
  const endings = [...first.matchAll(/[-_ .]/g)].map(({ index }) => first.slice(index))
  return endings.find((ending) => names.every((name) => name.length > ending.length && name.endsWith(ending))) ?? ''
}
