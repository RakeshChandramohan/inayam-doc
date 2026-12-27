// Checks every company file and writes index.json, the list that the website reads.
// Run it after each change:  node stocks/check.mjs
// With a fault, index.json stays as it was and the faults are named.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROWS = ['sales', 'profit', 'oneTime', 'pbt', 'interest', 'depreciation', 'operatingCash', 'capex', 'financingCash', 'dividends', 'totalAssets', 'shareCapital', 'reserves', 'borrowings', 'payables', 'currentLiabilities', 'fixedAssets', 'workInProgress', 'goodwill', 'receivables', 'inventory', 'investments', 'cash', 'currentAssets'];
const OWNS = ['cash', 'investments', 'receivables', 'inventory', 'fixedAssets', 'workInProgress', 'goodwill'];
const PAID = ['shareCapital', 'reserves', 'borrowings', 'payables'];

function faults(c, country, id) {
    const found = [];
    if (!c || typeof c !== 'object') return ['is not a company.'];
    if (c.id !== id) found.push(`the id must be "${id}", like the file name.`);
    if (!/^[a-z0-9-]+$/.test(id) || id.startsWith('my-') || id === 'add') found.push('the file name may only have small letters, digits and "-", and not be "add" or start with "my-".');
    if (c.country !== country) found.push(`the country must be "${country}", like the folder.`);
    for (const key of ['name', 'industry', 'about', 'currency', 'unit']) if (typeof c[key] !== 'string' || !c[key].trim()) found.push(`${key} is missing.`);
    if (!/^\d{4}-\d\d-\d\d$/.test(c.checked ?? '') || Number.isNaN(Date.parse(c.checked))) found.push('checked needs a date such as 2026-12-27.');
    if (!c.invented && !(typeof c.source === 'string' && c.source.trim())) found.push('source is missing: name the annual reports.');
    if (!Array.isArray(c.years) || c.years.length < 2 || !c.years.every((y, i) => Number.isInteger(y) && (!i || y === c.years[i - 1] + 1))) return [...found, 'years must follow each other, at least two.'];
    if (!c.figures || typeof c.figures !== 'object') return [...found, 'figures are missing.'];
    for (const [key, values] of Object.entries(c.figures)) {
        if (!ROWS.includes(key)) found.push(`"${key}" is not a known row.`);
        if (!Array.isArray(values) || values.length !== c.years.length || !values.every(v => v === null || Number.isFinite(v))) return [...found, `${key} needs a number or null for each year.`];
    }
    if (!Array.isArray(c.events)) found.push('events is missing: use [] when there are none.');
    else c.events.forEach((e, i) => {
        if (!e || !c.years.includes(e.year) || typeof e.text !== 'string' || !e.text.trim() || (e.page !== undefined && !Number.isInteger(e.page)) || (e.row !== undefined && !ROWS.includes(e.row))) found.push(`event ${i + 1} needs one of the years, a text, and a known row and a whole page number if they are given.`);
    });
    c.years.forEach((year, i) => {
        const total = c.figures.totalAssets?.[i] ?? null, sum = keys => keys.reduce((n, key) => n + (c.figures[key]?.[i] ?? 0), 0);
        if (total === null) return;
        for (const [name, keys] of [['what it owns', OWNS], ['who paid', PAID]]) if (sum(keys) > total * 1.01) found.push(`FY ${year}: ${name} adds up to ${sum(keys)}, more than the total assets of ${total}.`);
    });
    return found;
}

const companies = [], wrong = [], seen = new Set();
for (const folder of readdirSync(here, { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('.')).map(d => d.name).sort()) {
    if (!/^[A-Z]{2}$/.test(folder)) { wrong.push(`${folder}: a folder is a country with two capital letters, such as IN.`); continue; }
    for (const file of readdirSync(join(here, folder)).filter(f => f.endsWith('.json')).sort()) {
        const id = file.slice(0, -5);
        let company;
        try { company = JSON.parse(readFileSync(join(here, folder, file), 'utf8')); } catch (e) { wrong.push(`${folder}/${file}: can't be read. ${e.message}`); continue; }
        if (seen.has(id)) wrong.push(`${folder}/${file}: another country has a file with this name.`);
        seen.add(id);
        wrong.push(...faults(company, folder, id).map(f => `${folder}/${file}: ${f}`));
        companies.push({ id, country: folder });
    }
}
if (wrong.length) {
    console.error(`${wrong.length} to correct. index.json was not changed.\n- ${wrong.join('\n- ')}`);
    process.exit(1);
}
writeFileSync(join(here, 'index.json'), `{\n  "version": 1,\n  "companies": [\n${companies.map(c => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`);
console.log(`${companies.length} companies are fine. index.json is up to date.`);
