# Car sales

One checked file per month in `months/`. The script writes the tables of the two kinds of articles, `blog/en/car-sales-india-<month>-<year>.md` and `blog/en/car-sales-india-<year>.md`.

## Every month

1. Get FADA's release (about the 5th to the 10th): https://fada.in/press-release-list.php
2. Write `months/2026-12.json` like the month before. Company lines that belong to a group (Skoda Auto Volkswagen, Mercedes-Benz, Stellantis) are not listed again.
   - `financialYear`: FADA's own total since April. Older months get filled in later, so it is higher than the months added up.
   - `corrections`: needed when FADA now gives another figure for the month before. The script says so.
   - `models`: cars sent to dealers. Two different websites must give the same number. Otherwise `null`.
   - `source.via`: only when the table was taken from a report because FADA's file can't be found.
3. Run `node car-sales/check.mjs`. With a fault, no article is changed.
4. Write the month article, and change the words, the update log and `modifiedDate` of the year article. Compare every number in the words with the tables: the script does not check the words.
5. Run the script again, review, merge.

## Good to know

- FADA's releases up to April 2026 have no cars from Telangana. Those from May 2026 have them, for last year's month too. So compare only numbers from the same release, never with older releases.
- Between `[table]: # (makers 2026-11)` and `[end]: # (table)` the script writes. `[chart]: # (makers 2026-11)` is drawn on the website; the app leaves it out.
- An article appears in the lists only with an entry in `blog/data/blogs.json`. **The app shows every entry, also with `isActive: false`**, so add the entry only when the article is approved.
- Tests: `node --test car-sales/lib.test.mjs`
