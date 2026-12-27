# Companies for Stock Analysis

One JSON file per company, in a folder per country: `IN/`, `US/`. The website reads them from the `main` branch and keeps a copy for about an hour. **What is merged to `main` is live, and this folder is public:** published figures only, no private notes.

## Add or correct a company

1. Copy a file, for example `IN/SAMPLE-FOODS.json`. The file name is the `ticker`, the code of the share: capital letters, digits and `-` (`M&M` becomes `M-M`). A company on both NSE and BSE has one file. When a ticker changes, rename the file and put the old one into `oldTickers`, so old links still work.
2. Fill in the figures from the annual reports, always consolidated and in one unit. Oldest year first, five years. Use `null` when a figure is not known, and never guess.
3. Real companies need a `source` (which reports) and no `invented`. `checked` is the day you compared the figures with the reports.
4. Run `node stocks/check.mjs`. It names every fault, and writes `index.json` when all is fine. Real companies are left out of it while `LIST_REAL_COMPANIES` in that file is `false`.
5. Commit the file together with `index.json`.

Banks and insurers do not belong here, because the checks do not fit them.

## Events

`{ "year": 2025, "text": "First contracts with large shop chains", "page": 12, "row": "receivables" }`

`page` is the page of that year's report. `row` is the figure shown beside the event. Leave out what you don't know.

## Years that can't be compared

Leave these two out when nothing applies. The text is shown on the page.

- `"breaks": [{ "year": 2024, "rows": ["sales"], "text": "Sales leave out hotels from FY 2024." }]`: from this year on, figures can't be compared with earlier years. Without `rows` it counts for all figures.
- `"unusual": [{ "year": 2025, "text": "Profit holds a one-time gain.", "gain": 15128.81 }]`: the profit of this year holds a large one-time amount. It is not judged, and there is no PE. `gain` may be left out: the gain before tax, only when it did not come in as cash. The page then tells how much of the profit arrived as cash without it.

## Company details and share figures

`details` is shown as "About the company". What is not known is `null` or left out, and is not shown. `sector` is the "Industry" of NSE's list of index companies. `size.class` is `large`, `mid` or `small` from the half-yearly AMFI list (January and July), with `asOf` and `source`. `employees.note` says who is counted.

`"perShare": { "year": 2026, "eps": 16.52, "dividend": 14.5, "shares": 1252.95 }` is for the price box: basic earnings per share, all dividends for the year, and the shares at the year end in the unit of the figures (crore). Only the newest year. Update it once a year with the annual report.

## What makes the checks honest

The rules are the same for every company. What is special about one company stands in its file, never in the code of the website. All three parts may be left out.

- `"stakes": [0, 0, 0, 0, 2275.7]`: the part of `investments` in associates and joint ventures ("accounted for using the equity method"), one value for each year. It is shown apart from cash. `null` when it is not known.
- `"notes": [{ "year": 2026, "checks": ["growth"], "text": "…", "page": 298 }]`: something in the annual report that changes how a check must be read, for example that figures are not strictly comparable. The text stands beside the named checks, which are then never "Good".
- `"after": [{ "date": "2026-07", "text": "…", "page": 7 }]`: what happened after the newest year end. It changes no check. Move it to `events` when the figures of that year are added.
