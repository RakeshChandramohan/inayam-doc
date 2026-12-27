# Companies for Stock Analysis

One JSON file per company, in a folder per country: `IN/`, `US/`. The website reads them from the `main` branch and keeps a copy for about an hour. **What is merged to `main` is live, and this folder is public:** published figures only, no private notes.

## Add or correct a company

1. Copy a file, for example `IN/sample-foods.json`. The file name is the `id`: small letters, digits and `-`.
2. Fill in the figures from the annual reports, always consolidated and in one unit. Oldest year first, five years. Use `null` when a figure is not known, and never guess.
3. Real companies need a `source` (which reports) and no `invented`. `checked` is the day you compared the figures with the reports.
4. Run `node stocks/check.mjs`. It names every fault, and writes `index.json` when all is fine.
5. Commit the file together with `index.json`.

Banks and insurers do not belong here, because the checks do not fit them.

## Events

`{ "year": 2025, "text": "First contracts with large shop chains", "page": 12, "row": "receivables" }`

`page` is the page of that year's report. `row` is the figure shown beside the event. Leave out what you don't know.
