# Local supplied-return CSV adapter - 7 December 2026

RIVEXIS — Risk, Value, Execution, Analysis.

Status: PARTIAL, inactive private-library development. No import UI, file chooser, file-path/URL reader, upload, storage, live feed or production activation. Depends on inactive PR162/163. Existing deployed manual comparison94318fa and original product remain unchanged.

## Version1 format and limits

Required eight headers, each exactly once, order arbitrary:

```csv
assetId,quoteCurrency,startAt,endAt,value,sourceClass,sourceLabel,sourceAsOf
```

The published fixture `packages/decision-lab/test/fixtures/synthetic-returns-v1.csv` contains four explicitly synthetic observations, not market history. Values are decimal-fraction simple returns:0.01 means1%; no percentages, exponential notation, decimal commas or financial binary numbers. UTC-second interval dates, namespaced identity, matching valuation currency, fixed positive period, return basis and alignment follow ALIGNED_RETURNS_20261207.md. Import options explicitly provide baseCurrency, returnBasis, periodSeconds and alignment; no locale/timezone/frequency is guessed.

Only already-decoded text is accepted. Limits:524,288UTF-16 code units,1,048,576bytes in its UTF-8 encoding,512code units per cell,1024data records/eightcolumns. Existing model limits16assets/256observations each/1024total observations and bounded exact arithmetic still apply. Export also inherits the canonical serializer limits. Exceeding any bound fails explicitly, never truncates. Original file bytes or encoding are not verified; a future file UI must decode and validate file bytes separately.

Supports comma-separated cells, quoted commas, doubled quotes, LF/CRLF separators and an optional final separator. One leading BOM is removed and reported. No whitespace trimming, sorting, duplicate removal, locale conversion, filling, skipped blank records or silent malformed-row recovery. Lone carriage-return record separators, unmatched quotes, extra characters after a closing quote, unknown/duplicate headers, controls and unpaired Unicode surrogates reject. Quoted newlines can be decoded structurally, but source/identity/time validation rejects them in this schema's plain fields. This is a bounded CSV subset, not every spreadsheet dialect.

Rows may interleave assets while retaining each asset's own strict chronological order. A repeated asset must retain the same source class, label, source as-of and currency; inconsistent metadata rejects as ambiguous. Data remain SYNTHETIC_TEST or USER_SUPPLIED_UNVERIFIED under MANUAL_HYPOTHETICAL. The existing alignment model validates the resulting request and supplies common-row counts, per-asset dropped intervals and gaps. No trusted observation class, source right, financial result or zero return is invented.

## Spreadsheet handling and export

Import rejects formula-triggering text prefixes (=,+,-,@ and fullwidth equivalents after whitespace/BOM). The value column instead passes exact decimal validation, so valid negative returns remain numeric strings and formulas fail. Nothing is evaluated or fetched. Header names are fixed; no arbitrary object keys or prototype-bearing records are constructed from them.

Export validates the entire model first, retains decimal spelling, quotes cells/escapes quotes and emits CRLF. Formula-triggering text receives a leading apostrophe, disclosed by record/column in escapedCells. That escape stays literal on re-import and can change source-label identity; it does not alter financial values. JSON evidence remains the lossless provenance format. Spreadsheet applications may coerce/round CSV numbers or apply their own interpretation; no arbitrary workbook/engine safety or precision certification is claimed. The adapter is pure and deeply freezes detached output; caller data remain unchanged.

## Validation and known history

Boundary tests cover malformed/injected/oversized/ambiguous data, Unicode, locale rejection, negative and large exact decimals,1024-row capacity, source trust and published example validity.32independent Python stdlib CSV writer manifests verify parsing, and an independent Python reader verifies every emitted cell in32product exports. No new financial formula is claimed. Eight generators now reproduce400total synthetic reference vectors, of which32are CSV format/provenance cases.

The first combined CSV run was28passed/1failed: the independent reader process decoded UTF-8 stdin using the Windows code page, corrupting Unicode labels. A focused reproduction retained that failure; Python harness stdio was explicitly configured UTF-8, without changing the product adapter or weakening any comparison. The corrected focused run passed29cases before the separate example-validation case was added. Final local305package/669combined financial cases passed with zero skips, including strict private TypeScript contracts and all eight regenerated reference fixtures. Exact source/remote results belong in the PR/checkpoint receipt; earlier failed evidence remains failed.

Additional expenditure INR0. No dependencies, API credentials, auth/user data, financial kernels, infrastructure or existing UI changed. Still required: byte-decoding/file validation UI, price-series conversion, portfolio UI and broader research models, browser import acceptance, protected review and specific production approval. Rollback is a protected revert of this additive adapter/export/type/test slice; no data or infrastructure restore.
