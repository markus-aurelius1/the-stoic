# The Stoic

Read `../handoff/RULES.md` first in every phase. Then read the phase prompt,
the relevant design in `../handoff/SPEC.md`, and `../.kiro/steering/`.
Inspect the current code and its tests before editing.

Working reference code lives in `../handoff/reference/`. Follow it for
behaviour and the spec for wording. Compare visual changes with
`../handoff/reference/prototype.html` and `../handoff/reference/shots/`.

## Checks

Run these from `Source/` in parallel.

```sh
npm run typecheck
npm run format:check
npm test
npm run build
```

After a successful build, run `npm run test:browser`.
When tokens change, run `node ../handoff/reference/contrast.mjs` and confirm
“All pairs pass”. Check the reference engines with
`node --test ../handoff/reference/quotes.test.mjs ../handoff/reference/tick.test.mjs`.
Run any extra phase checks. Inspect changed screens in Light and OLED at
1440 by 900 and 390 by 844 using an isolated test profile.

Keep backups and `tmp/` local. Follow the branch, data safety, commit and
reporting rules in `../handoff/RULES.md`.
