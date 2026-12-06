# Decision Lab internal computation module

**RIVEXIS — Risk, Value, Execution, Analysis**

Version0.1.0 is a dependency-free, private ESM module. No package registry publication, public license grant, remote API or institutional assurance is implied. Its bounded implemented scope is manual balance-sheet accounting, exact arithmetic, four hypothetical accounting transitions, versioned lossless state snapshots, evidence hashing and an inactive-by-default optional-budget gate. It is not yet the full Decision Lab product.

```js
import {evaluateState, createStateEvidence} from './index.mjs';

// Explicitly hypothetical assumptions, not observed prices or a trade.
const request = {
  schemaVersion: '1', modelId: 'manual-state', modelVersion: '0.1.0',
  baseCurrency: 'USD', dataMode: 'MANUAL_HYPOTHETICAL',
  currentState: {
    schemaVersion: '1', baseCurrency: 'USD', asOf: '2026-12-06T00:00:00Z',
    cash: '100', assets: [{id: 'manual:example', quantity: '2', price: '10', decimals: 18}],
    liabilities: []
  }
};
const result = evaluateState(request); // exact equity120USD
// Generation time is caller-supplied, separate from valuation time and math.
const evidence = await createStateEvidence(request, {generatedAt: '2026-12-06T01:00:00Z'});
```

Money inputs are decimal strings. Exact fractions remain in results; display rounding does not change financial semantics. Unknown/live/protocol inputs cannot silently become verified observations. A SHA256 fingerprint is local reproducibility evidence, not a signature. No private financial data leaves the device through this module.

Validation:

```sh
node --test packages/decision-lab/test/*.test.mjs
node node_modules/typescript/bin/tsc --noEmit --strict --target ES2022 --module NodeNext --moduleResolution NodeNext --skipLibCheck packages/decision-lab/test/types.test.mts
python scripts/decision-lab/reference_foundation.py
python scripts/decision-lab/verify_freeze.py
```

Run commands from the repository root; the Python reference prints independent fixture JSON and does not overwrite it. The existing `npm run test:defi` includes these tests through a new registration file. [Tracker](../../docs/decision-lab/IMPLEMENTATION_TRACKER.md), [math/architecture](../../docs/decision-lab/ARCHITECTURE.md), [cost ledger](../../docs/decision-lab/COST_LEDGER.md). No existing engine, dependency, schema or provider setting is modified.
