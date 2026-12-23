/** Which module may import which. The table in docs/spec.md is the source. */
export default {
  allowedSeverity: 'error',
  allowed: [
    { from: { path: '^src/core/' }, to: { path: '^src/core/' } },
    { from: { path: '^src/compare/' }, to: { path: '^src/(core|compare)/' } },
    { from: { path: '^src/readers/' }, to: { path: '^src/core/' } },
    { from: { path: '^src/readers/fit/' }, to: { path: '^src/readers/fit/' } },
    { from: { path: '^src/view/' }, to: { path: ['^src/(core|view)/', 'node_modules/(@types/)?leaflet/'] } },
    { from: { path: '^src/app/' }, to: { path: '^src/' } },
  ],
  forbidden: [
    { name: 'no-cycles', severity: 'error', from: {}, to: { circular: true } },
    { name: 'no-unresolved', severity: 'error', from: {}, to: { couldNotResolve: true } },
  ],
  options: { doNotFollow: { path: 'node_modules' }, tsPreCompilationDeps: true },
}
