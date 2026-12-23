# ADR-0002: Leaflet with raster street tiles

Status: accepted, 2026-12-22

## Context

The page needs street tiles that can be switched off, a line per ride and a dot
per rider. It must work without tiles.

## Options

1. **MapLibre with vector tiles.** Sharp at every zoom. Needs WebGL2, a web worker
   and an asynchronous style load, during which nothing can be drawn.
2. **Leaflet with OpenStreetMap raster tiles.** Lines and dots are ordinary page
   elements, drawn immediately. Tiles look softer on high-density screens.

## Decision

Option 2. We tried option 1 first: in a browser without WebGL2 the page failed to
start at all.

## Consequences

- Drawing is synchronous, so the map always shows the latest scene.
- Dots are page elements, so browser tests and screen readers can read them.
- OpenStreetMap's public tiles are for light use. A busy deployment needs its own
  tile provider.
- Reconsider if rides are long or numerous enough to make SVG lines slow.
