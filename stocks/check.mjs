// Checks every company file and writes index.json, the list that the website reads.
// Run it after each change:  node stocks/check.mjs
// With a fault, index.json stays as it was and the faults are named.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROWS = ['sales', 'profit', 'oneTime', 'pbt', 'interest', 'depreciation', 'operatingCash', 'capex', 'financingCash', 'dividends', 'totalAssets', 'shareCapital', 'reserves', 'borrowings', 'payables', 'currentLiabilities', 'fixedAssets', 'workInProgress', 'goodwill', 'receivables', 'inventory', 'investments', 'cash', 'currentAssets'];
const OWNS = ['cash', 'investments', 'receivables', 'inventory', 'fixedAssets', 'workInProgress', 'goodwill'];
const TICKER = /^[A-Z0-9][A-Z0-9-]*$/;
const CHECKS = ['profit-held', 'cash-vs-profit', 'free-cash', 'who-pays', 'profit-jumps', 'dividends', 'growth', 'debt', 'interest', 'net-debt', 'current', 'receivables', 'inventory', 'goodwill', 'building', 'roe', 'roce'];
const PAID = ['shareCapital', 'reserves', 'borrowings', 'payables'];

const isPart = v => !!v && typeof v === 'object' && !Array.isArray(v), noText = v => v !== undefined && v !== null && !(typeof v === 'string' && v.trim()), noNumber = v => v !== null && !Number.isFinite(v);
/** The names of the wrong parts of details */
function wrongDetails(d) {
    if (!isPart(d)) return ['details'];
    const { codes, sector, started, headOffice, website, businesses, employees, size } = d;
    return Object.entries({
        sector: noText(sector), headOffice: noText(headOffice), website: noText(website) || (!!website && !/^https:\/\//.test(website)),
        started: started !== undefined && started !== null && !Number.isInteger(started),
        codes: codes !== undefined && !(isPart(codes) && !Object.values(codes).some(noText)),
        businesses: businesses !== undefined && !(Array.isArray(businesses) && businesses.length <= 5 && businesses.every(b => typeof b === 'string' && b.trim())),
        employees: employees !== undefined && !(isPart(employees) && !noNumber(employees.count) && !noNumber(employees.year) && !noText(employees.note)),
        size: size !== undefined && !(isPart(size) && [null, 'large', 'mid', 'small'].includes(size.class) && !noText(size.asOf) && !noText(size.source))
    }).filter(([, wrong]) => wrong).map(([name]) => name);
}

function faults(c, country, ticker) {
    const found = [];
    if (!c || typeof c !== 'object') return ['is not a company.'];
    if (c.ticker !== ticker) found.push(`the ticker must be "${ticker}", like the file name.`);
    if (!TICKER.test(ticker)) found.push('the file name may only have capital letters, digits and "-".');
    if (!Array.isArray(c.oldTickers) || !c.oldTickers.every(t => typeof t === 'string' && TICKER.test(t))) found.push('oldTickers is a list of tickers: use [] when there are none.');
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
    const mark = m => !!m && c.years.includes(m.year) && typeof m.text === 'string' && !!m.text.trim();
    if (c.details !== undefined) { const wrong = wrongDetails(c.details); if (wrong.length) found.push(`details: wrong value for ${wrong.join(', ')}.`); }
    if (c.perShare !== undefined && !(isPart(c.perShare) && Number.isInteger(c.perShare.year) && ![c.perShare.eps, c.perShare.dividend, c.perShare.shares].some(noNumber) && (c.perShare.shares === null || c.perShare.shares > 0))) found.push('perShare needs a year, and a number or null for eps, dividend and shares.');
    if (c.breaks !== undefined && !(Array.isArray(c.breaks) && c.breaks.every(b => mark(b) && (b.rows === undefined || (Array.isArray(b.rows) && b.rows.length && b.rows.every(r => ROWS.includes(r))))))) found.push('breaks need one of the years, a text, and known rows if they are given.');
    if (c.unusual !== undefined && !(Array.isArray(c.unusual) && c.unusual.every(u => mark(u) && (u.gain === undefined || (Number.isFinite(u.gain) && u.gain > 0))))) found.push('unusual needs one of the years and a text. A gain is a number above zero.');
    const page = p => p === undefined || Number.isInteger(p), newest = c.years[c.years.length - 1];
    if (c.stakes !== undefined && !(Array.isArray(c.stakes) && c.stakes.length === c.years.length && c.stakes.every((v, i) => v === null || (Number.isFinite(v) && v >= 0 && v <= (c.figures.investments?.[i] ?? 0) + 1e-9)))) found.push('stakes need a number or null for each year, not above the investments.');
    if (c.notes !== undefined && !(Array.isArray(c.notes) && c.notes.every(n => mark(n) && page(n.page) && Array.isArray(n.checks) && n.checks.length && n.checks.every(id => CHECKS.includes(id))))) found.push(`notes need one of the years, a text and known checks: ${CHECKS.join(', ')}.`);
    if (c.after !== undefined && !(Array.isArray(c.after) && c.after.every(a => isPart(a) && /^\d{4}-(0[1-9]|1[0-2])$/.test(a.date ?? '') && a.date >= `${newest}-${country === 'IN' ? '04' : '01'}` && typeof a.text === 'string' && a.text.trim() && page(a.page)))) found.push('after needs a month behind the newest year end, such as 2026-07, and a text.');
    c.years.forEach((year, i) => {
        const total = c.figures.totalAssets?.[i] ?? null, sum = keys => keys.reduce((n, key) => n + (c.figures[key]?.[i] ?? 0), 0);
        if (total === null) return;
        for (const [name, keys] of [['what it owns', OWNS], ['who paid', PAID]]) if (sum(keys) > total * 1.01) found.push(`FY ${year}: ${name} adds up to ${sum(keys)}, more than the total assets of ${total}.`);
    });
    return found;
}

/** Real companies stay out of the list, and so out of the website, until the owner has the SEBI question answered. Their files are still checked. */
const LIST_REAL_COMPANIES = false;

let left = 0;
const companies = [], wrong = [], seen = new Set();
for (const folder of readdirSync(here, { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('.')).map(d => d.name).sort()) {
    if (!/^[A-Z]{2}$/.test(folder)) { wrong.push(`${folder}: a folder is a country with two capital letters, such as IN.`); continue; }
    for (const file of readdirSync(join(here, folder)).filter(f => f.endsWith('.json')).sort()) {
        const ticker = file.slice(0, -5);
        let company;
        try { company = JSON.parse(readFileSync(join(here, folder, file), 'utf8')); } catch (e) { wrong.push(`${folder}/${file}: can't be read. ${e.message}`); continue; }
        wrong.push(...faults(company, folder, ticker).map(f => `${folder}/${file}: ${f}`));
        const oldTickers = Array.isArray(company?.oldTickers) ? company.oldTickers : [];
        for (const name of [ticker, ...oldTickers]) {
            if (seen.has(`${folder}/${name}`)) wrong.push(`${folder}/${file}: the ticker ${name} is used twice in this country.`);
            seen.add(`${folder}/${name}`);
        }
        if (company?.invented || LIST_REAL_COMPANIES) companies.push({ country: folder, ticker, oldTickers });
        else left++;
    }
}
if (wrong.length) {
    console.error(`${wrong.length} to correct. index.json was not changed.\n- ${wrong.join('\n- ')}`);
    process.exit(1);
}
writeFileSync(join(here, 'index.json'), `{\n  "version": 2,\n  "companies": [\n${companies.map(c => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`);
console.log(`${companies.length + left} companies are fine. index.json is up to date with ${companies.length} of them.${left ? ` ${left} real ones are not listed.` : ''}`);
