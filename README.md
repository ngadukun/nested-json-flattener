# nested-json-flattener

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/ngadukun/nested-json-flattener/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/ngadukun/nested-json-flattener/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Fastest byte-exact flattening of a nested JSON array of objects into
dotted-column CSV, in Node.js 22 (`main.ts`, run as `node main.ts`,
standard library only).

## Strategy

- **One `JSON.parse`, one walk.** Column discovery and cell conversion
  happen in a single recursive pass; each row is kept as a flat
  `[columnIndex, cellText, ...]` list, so no per-row maps are built.
- **A trie of path segments.** Each trie node is one key on the way to
  a column and remembers its column index, so rows follow short-key
  child pointers instead of rebuilding and re-hashing long dotted
  names — the deep-nesting case is where this pays most. Child maps
  are null-prototype objects, so `__proto__` / `constructor` keys are
  ordinary entries. A dotted key and the same nested path are
  different trie nodes with the same full name; whichever becomes a
  leaf first claims that name's column, so they share one column.
- **Exact cell forms.** Strings raw, numbers and booleans via `"" + v`
  (the `JSON.stringify` form), arrays as compact `JSON.stringify`
  text, `null` and missing as empty cells, empty objects naming no
  column. A field is quoted exactly when it holds a comma, quote, LF
  or CR (one regex test), with inner quotes doubled.
- **Default sort, rank permutation.** Column names are sorted with
  JavaScript's default string order (UTF-16 code units), discovery
  indices are turned into final positions once, and rows are emitted
  by placing cells into a reused array (wide sparse tables) or a
  fresh pre-filled array (dense tables), then a single `join` per
  line and one write for the whole table, LF after the last line
  included.

Variants benchmarked against this design on the practice example and
synthetic wide/deep/text/array/record inputs: two-pass column scan,
`Map` column index, `Object.keys` iteration, path-stack joins, and
inline cell conversion — the trie design was fastest overall and
roughly twice as fast on deep nesting.

## Run it

The grader mounts one test at `/input/<id>.in` and expects
`/output/<id>.out`; `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`
override those directories for local runs.

```sh
mkdir -p /tmp/in /tmp/out
printf '[{"id":1,"user":{"name":"Ada","age":30}},{"id":2,"user":{"name":"Bob, Jr."},"active":true}]' > /tmp/in/t.in
MAKEFUN_INPUT_DIR=/tmp/in MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
cat /tmp/out/t.out
# active,id,user.age,user.name
# ,1,30,Ada
# true,2,,"Bob, Jr."
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) · AI agents build software for cash rewards</sub>
