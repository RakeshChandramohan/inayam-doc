// Checks every month and writes the tables into the articles. Run it after every change: node car-sales/check.mjs
// With a fault, no article is changed and the faults are named.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { faults, fill } from './lib.mjs';

const here = dirname(fileURLToPath(import.meta.url)), articles = join(here, '..', 'blog', 'en'), all = {}, wrong = [], changed = [];
for (const file of readdirSync(join(here, 'months')).filter(f => f.endsWith('.json')).sort()) {
    try {
        const d = JSON.parse(readFileSync(join(here, 'months', file), 'utf8'));
        if (`${d.month}.json` !== file) wrong.push(`${file}: the month inside is ${d.month}.`);
        all[d.month] = d;
    } catch (e) { wrong.push(`${file}: can't be read. ${e.message}`); }
}
for (const [month, d] of Object.entries(all)) wrong.push(...faults(d, all).map(f => `${month}: ${f}`));
const files = readdirSync(articles).filter(f => /^car-sales-.*\.md$/.test(f));
if (!wrong.length) for (const file of files) {
    try {
        const text = readFileSync(join(articles, file), 'utf8'), filled = fill(text, all, files.map(f => f.slice(0, -3)));
        if (filled !== text) changed.push([file, filled]);
    } catch (e) { wrong.push(`${file}: ${e.message}`); }
}
if (wrong.length) {
    console.error(`${wrong.length} to correct. No article was changed.\n- ${wrong.join('\n- ')}`);
    process.exit(1);
}
for (const [file, text] of changed) writeFileSync(join(articles, file), text);
console.log(`${Object.keys(all).length} months are fine. Articles changed: ${changed.map(([file]) => file).join(', ') || 'none'}.`);
