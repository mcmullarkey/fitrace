# fitrace

Replay recorded rides side by side on a map, and see where the time went.

**[Open fitrace](https://mcmullarkey.github.io/fitrace/)**

Load two rides of the same course, or one ride with several laps:

- **Replay** shows every rider at the same moment, with live gaps.
- **Where I lost time** ranks the stretches that cost the most.
- **Compare laps** compares any two laps and measures any stretch.

## Your files

fitrace reads FIT files, which most bike computers and sports watches record, and
CSV files with these columns:

```csv
timestamp,lat,lon
2026-06-01T10:00:00Z,51.5070000,-0.1700000
```

CSV times must be in UTC. Other columns are ignored.

## Privacy

Your rides never leave your browser; there is no server. The street map comes
from OpenStreetMap, which sees the area you view. You can turn it off.

## Development

Needs Node 22 and [uv](https://docs.astral.sh/uv/), which runs the Chrome tests.

```sh
npm install
npm run dev     # start the app
npm run check   # types, lint, import rules, unit tests and Chrome tests
npm run verify:samples   # compare the FIT reader with another on public files
```

The [spec](docs/spec.md) defines correct behavior, and the
[feature map](docs/feature-map.md) shows how each feature is checked.

The function that decides where each rider is, [`positionAt`](src/core/position.ts),
is proven correct in Lean for every valid ride. The [decision
record](docs/adr/0005-prove-generated-lean.md) says what that covers and what it
trusts. You need Lean only to change that function. The setup takes about 11 GB:

```sh
scripts/setup-lean.sh   # installs LemmaScript and Velvet beside this folder
npm run prove           # needs elan, the Lean version manager
```

Never commit a real ride: it shows where someone was. Every ride in this
repository is generated.

## License

[MIT](LICENSE)
