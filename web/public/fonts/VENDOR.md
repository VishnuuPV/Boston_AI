# Fonts (offline; no runtime download)

Overpass and Overpass Mono, approved by the owner 2026-12-27 (Step 8, D-069). They replace Inter and JetBrains Mono.
Fetched once from npm (Fontsource 6.0.1); the five Latin files the app uses are copied as-is. Earlier fonts are in git history.
GSAP comes from npm (`web/package.json`, GreenSock Standard "no charge" licence) and is bundled into the build.

| file | package | licence |
|---|---|---|
| `overpass-latin-{400,600,800}-normal.woff2` | `@fontsource/overpass@6.0.1` | SIL OFL 1.1, `OFL-Overpass.txt` |
| `overpass-mono-latin-{400,600}-normal.woff2` | `@fontsource/overpass-mono@6.0.1` | SIL OFL 1.1, `OFL-OverpassMono.txt` |

SHA-256:
```
fe38da424d67715bdc31ab7486decf86d0c84bf37089cbd070ce2a028c69ae82  overpass-latin-400-normal.woff2
4c0a6833d2b05e7996a0c0faa222b201b68525cd7b838ef066b519b23709169e  overpass-latin-600-normal.woff2
76a7959d2e62c943c6b66b07939856a290003301baf03dcb2a71d5be674b23eb  overpass-latin-800-normal.woff2
48ecac94857bcd88fb67e07b5043279423cba8ea8af96e363563f9834a8a0fad  overpass-mono-latin-400-normal.woff2
ce7ecace9b99adf4a993ade1e002c55c7f947157d6fd7a142b763e7685b9e7d9  overpass-mono-latin-600-normal.woff2
```
