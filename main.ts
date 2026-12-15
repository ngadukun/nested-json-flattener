import { readFileSync, writeFileSync, readdirSync } from "node:fs";

// Flatten a JSON array of objects into dotted-column CSV, byte-exact:
// columns are every dotted path any row holds, sorted with JavaScript's
// default string order (UTF-16 code units); cells are raw strings,
// JSON.stringify-form numbers and arrays, true/false, and empty for
// null or missing; a field is quoted exactly when it holds a comma, a
// double quote, LF or CR, with inner quotes doubled; LF line ends.

const NEEDS_QUOTE = /[",\n\r]/;
const QUOTE = /"/g;

function quoteField(s: string): string {
  if (!NEEDS_QUOTE.test(s)) return s;
  return s.indexOf('"') < 0
    ? '"' + s + '"'
    : '"' + s.replace(QUOTE, '""') + '"';
}

function cellText(v: unknown): string {
  const t = typeof v;
  if (t === "string") return quoteField(v as string);
  if (t === "number" || t === "boolean") return "" + v;
  if (v === null) return "";
  // Arrays keep their compact JSON text as one cell.
  return quoteField(JSON.stringify(v));
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir)[0];
const rows: Record<string, unknown>[] = JSON.parse(
  readFileSync(inDir + "/" + name, "utf8"),
);

// Column discovery and cell conversion in a single walk over a trie
// of path segments: each node is one key on the way to a column, so a
// row never rebuilds or re-hashes its long dotted names — it follows
// short-key child pointers to a node that already knows its column
// index.  Child maps are null-prototype objects, so keys like
// "__proto__" or "constructor" are ordinary entries.  A dotted key
// and the same nested path are different trie nodes with the same
// full name; the first time either becomes a leaf it claims (or
// reuses) that name's column index, so they share one column.
// Each row is stored as a flat [columnIndex, cellText, ...] list.
interface ColNode {
  kids: Record<string, ColNode>;
  idx: number;
  name: string;
}
const colIndex: Record<string, number> = Object.create(null);
const colNames: string[] = [];
const rowPairs: (number | string)[][] = new Array(rows.length);
let totalPairs = 0;
const root: ColNode = { kids: Object.create(null), idx: -1, name: "" };

function walk(
  obj: Record<string, unknown>,
  node: ColNode,
  pairs: (number | string)[],
): void {
  for (const key in obj) {
    const v = obj[key];
    let child = node.kids[key];
    if (child === undefined) {
      child = {
        kids: Object.create(null),
        idx: -1,
        name: node.name === "" ? key : node.name + "." + key,
      };
      node.kids[key] = child;
    }
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      walk(v as Record<string, unknown>, child, pairs);
    } else {
      if (child.idx < 0) {
        let idx = colIndex[child.name];
        if (idx === undefined) {
          idx = colNames.length;
          colIndex[child.name] = idx;
          colNames.push(child.name);
        }
        child.idx = idx;
      }
      pairs.push(child.idx, cellText(v));
    }
  }
}

for (let i = 0; i < rows.length; i++) {
  const pairs: (number | string)[] = [];
  walk(rows[i], root, pairs);
  rowPairs[i] = pairs;
  totalPairs += pairs.length;
}

// Sort column names with the default (UTF-16 code unit) order and turn
// discovery indices into final column positions.
const sorted = colNames.slice().sort();
const ncols = sorted.length;
const rank = new Array<number>(ncols);
for (let pos = 0; pos < ncols; pos++) rank[colIndex[sorted[pos]]] = pos;

const lines: string[] = new Array(rows.length + 1);
lines[0] = sorted.map(quoteField).join(",");

// Emit rows.  For wide, sparse tables one cells array is reused and
// only the filled positions are cleared again; for dense tables a
// fresh pre-filled array per row is cheaper than clearing in JS.
const cells: string[] = new Array(ncols).fill("");
if (ncols * rows.length > totalPairs * 2) {
  for (let i = 0; i < rows.length; i++) {
    const pairs = rowPairs[i];
    for (let j = 0; j < pairs.length; j += 2) {
      cells[rank[pairs[j] as number]] = pairs[j + 1] as string;
    }
    lines[i + 1] = cells.join(",");
    for (let j = 0; j < pairs.length; j += 2) {
      cells[rank[pairs[j] as number]] = "";
    }
  }
} else {
  for (let i = 0; i < rows.length; i++) {
    const pairs = rowPairs[i];
    const row: string[] = new Array(ncols).fill("");
    for (let j = 0; j < pairs.length; j += 2) {
      row[rank[pairs[j] as number]] = pairs[j + 1] as string;
    }
    lines[i + 1] = row.join(",");
  }
}

const outName = name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out";
writeFileSync(outDir + "/" + outName, lines.join("\n") + "\n");
