// Pure functions: what is wrong with a month, and the tables made from it. No file is read here.
const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const FUELS = ['Petrol', 'CNG or LPG', 'Diesel', 'Hybrid', 'Electric'];
export const monthName = (month, years = 0) => `${NAMES[+month.slice(5) - 1]} ${+month.slice(0, 4) - years}`;
export const monthBefore = month => { const [y, m] = month.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const cars = n => n.toLocaleString('en-IN');
const sum = list => list.reduce((n, v) => n + v, 0);
const change = (now, before) => { if (!before) return '–'; const p = (now / before - 1) * 100; if (p > 900) return 'over 10 times'; return `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toFixed(1)}%`; };
const isCount = v => Number.isInteger(v) && v >= 0, isUrl = v => /^https:\/\/\S+$/.test(v ?? ''), isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v ?? '');
const table = (head, right, rows) => [`| ${head.join(' | ')} |`, `|${head.map((_, i) => (right.includes(i) ? '---:' : '---')).join('|')}|`, ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n');

/** Every fault of one month. `all` holds the months by their name, such as 2026-11. */
export function faults(d, all = {}) {
    const found = [];
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(d?.month ?? '')) return ['month needs the form 2026-11.'];
    if (!isDay(d.asOf)) found.push('asOf needs the day of the data, such as 2026-12-04.');
    if (!d.source?.name || !isUrl(d.source?.url)) found.push('source needs a name and an https address.');
    const { now, monthBefore: last, yearBefore } = d.total ?? {};
    if (![now, last, yearBefore].every(isCount)) return [...found, 'total needs now, monthBefore and yearBefore.'];
    if (!Array.isArray(d.makers) || !d.makers.length || !d.makers.every(m => m.name && isCount(m.now) && isCount(m.yearBefore) && (d.source?.via ? isUrl(d.source.via.url) : Number.isFinite(m.share) && Number.isFinite(m.shareBefore)))) return [...found, 'each maker needs name, now, yearBefore, share and shareBefore. Only a table taken over from a report (source.via) may lack the shares.'];
    if (new Set(d.makers.map(m => m.name)).size < d.makers.length) found.push('a maker is there twice.');
    for (const [key, share, total] of [['now', 'share', now], ['yearBefore', 'shareBefore', yearBefore]]) {
        const all = sum(d.makers.map(m => m[key]));
        if (all !== total) found.push(`${key}: the makers add up to ${cars(all)}, but the total is ${cars(total)}.`);
        for (const m of d.makers) if (m[share] !== undefined && Math.abs((m[key] / total) * 100 - m[share]) > 0.0101) found.push(`${m.name}: ${m[key]} of ${total} is ${((m[key] / total) * 100).toFixed(2)}%, not ${m[share]}% (${share}).`);
    }
    if (d.fuel !== null) for (const key of ['now', 'yearBefore']) {
        const values = FUELS.map(name => d.fuel?.find(f => f.name === name)?.[key]);
        if (d.fuel?.length !== FUELS.length || !values.every(Number.isFinite)) { found.push(`fuel needs ${FUELS.join(', ')}, or is null.`); break; }
        if (Math.abs(sum(values) - 100) > 0.0501) found.push(`fuel, ${key}: adds up to ${sum(values).toFixed(2)}, not 100.`);
    }
    if (d.models !== null && !(Array.isArray(d.models) && d.models.length && d.models.every(m => m.name && m.maker && isCount(m.now) && isCount(m.yearBefore) && Array.isArray(m.sources) && m.sources.every(isUrl) && new Set(m.sources.map(u => new URL(u).hostname)).size >= 2))) found.push('each model needs name, maker, now, yearBefore and sources from two different websites; or models is null.');
    if (d.financialYear && !(isCount(d.financialYear.now) && isCount(d.financialYear.yearBefore))) found.push('financialYear needs now and yearBefore, or is null.');
    // The same month in two files: a difference must be named
    const known = (month, value) => { const own = all[month]?.total.now; return own === undefined || own === value || (d.corrections ?? []).some(c => c.month === month && c.from === own && c.to === value && isDay(c.asOf)); };
    for (const [month, value] of [[monthBefore(d.month), last], [`${+d.month.slice(0, 4) - 1}${d.month.slice(4)}`, yearBefore]]) if (!known(month, value)) found.push(`${month} is ${cars(value)} here, but ${cars(all[month].total.now)} in its own file. Add it to corrections.`);
    return found;
}

/** The place of a maker. "Others" has none and stands last. */
const ranked = (makers, key) => makers.filter(m => m.name !== 'Others').sort((a, b) => b[key] - a[key]);

const MONTH_TABLES = {
    total: d => table(['Month', 'Cars registered', `${monthName(d.month)} against it`], [1, 2], [[monthName(d.month), cars(d.total.now), ''], [monthName(monthBefore(d.month)), cars(d.total.monthBefore), change(d.total.now, d.total.monthBefore)], [monthName(d.month, 1), cars(d.total.yearBefore), change(d.total.now, d.total.yearBefore)]]),
    makers: d => makersTable(d.makers, d.total, monthName(d.month, 1)),
    fuel: d => d.fuel && table(['Fuel', monthName(d.month), monthName(d.month, 1)], [1, 2], [...d.fuel].sort((a, b) => b.now - a.now).map(f => [f.name, `${f.now.toFixed(2)}%`, `${f.yearBefore.toFixed(2)}%`])),
    models: d => d.models && table(['Place', 'Model', 'Cars sent to dealers', `Change on ${monthName(d.month, 1)}`], [2, 3], [...d.models].sort((a, b) => b.now - a.now).map((m, i) => [i + 1, `${m.maker} ${m.name}`, cars(m.now), change(m.now, m.yearBefore)]))
};
function makersTable(makers, total, before) {
    const then = ranked(makers, 'yearBefore').map(m => m.name), others = makers.find(m => m.name === 'Others');
    const place = (m, i) => { const was = then.indexOf(m.name); return was === i ? '=' : was > i ? `▲ ${was - i}` : `▼ ${i - was}`; };
    const row = (m, first, moved) => [first, m.name, cars(m.now), `${((m.now / total.now) * 100).toFixed(2)}%`, change(m.now, m.yearBefore), moved];
    return table(['Place', 'Manufacturer', 'Cars registered', 'Share', `Change on ${before}`, 'Places moved'], [2, 3, 4], [...ranked(makers, 'now').map((m, i) => row(m, i + 1, place(m, i))), ...(others ? [row(others, '', '')] : [])]);
}

/** January to the newest month. Makers that are not named in every month are counted under "Others". Null when a month is missing. */
export function yearToDate(year, all) {
    const months = Object.keys(all).filter(m => m.startsWith(`${year}-`)).sort();
    if (!months.length || months.some((m, i) => +m.slice(5) !== i + 1)) return null;
    const files = months.map(m => all[m]), total = { now: sum(files.map(f => f.total.now)), yearBefore: sum(files.map(f => f.total.yearBefore)) };
    const names = files[0].makers.map(m => m.name).filter(name => name !== 'Others' && files.every(f => f.makers.some(m => m.name === name)));
    const of = (name, key) => sum(files.map(f => f.makers.find(m => m.name === name)[key]));
    const makers = names.map(name => ({ name, now: of(name, 'now'), yearBefore: of(name, 'yearBefore') }));
    // FADA goes on filling in older months: its own sum since April is higher than its monthly releases together
    const own = files.at(-1).financialYear, spring = files.filter(f => +f.month.slice(5) < 4);
    const corrected = own && files.length > 3 ? { now: sum(spring.map(f => f.total.now)) + own.now, yearBefore: sum(spring.map(f => f.total.yearBefore)) + own.yearBefore } : total;
    return { months, files, total, corrected, makers: [...makers, { name: 'Others', now: total.now - sum(makers.map(m => m.now)), yearBefore: total.yearBefore - sum(makers.map(m => m.yearBefore)) }] };
}
const only = month => monthName(month).split(' ')[0];
const YEAR_TABLES = {
    total: (y, year) => table([`January to ${only(y.months.at(-1))}`, year, year - 1, 'Change'], [1, 2, 3], [
        ['FADA’s monthly releases added up', cars(y.total.now), cars(y.total.yearBefore), change(y.total.now, y.total.yearBefore)],
        ...(y.corrected.now === y.total.now ? [] : [['Added by FADA later', cars(y.corrected.now - y.total.now), cars(y.corrected.yearBefore - y.total.yearBefore), ''], ['**Cars registered so far**', `**${cars(y.corrected.now)}**`, `**${cars(y.corrected.yearBefore)}**`, `**${change(y.corrected.now, y.corrected.yearBefore)}**`]])]),
    makers: (y, year) => makersTable(y.makers, y.total, String(year - 1)),
    months: (y, year, articles) => table(['Month', year, year - 1, 'Change'], [1, 2, 3], y.files.map(f => { const id = `car-sales-india-${monthName(f.month).toLowerCase().replace(' ', '-')}`; return [articles.includes(id) ? `[${only(f.month)}](/blog/${id})` : only(f.month), cars(f.total.now), cars(f.total.yearBefore), change(f.total.now, f.total.yearBefore)]; })),
    shares: y => {
        const quarters = [0, 1, 2, 3].map(q => y.files.slice(q * 3, q * 3 + 3)).filter(q => q.length);
        const share = (name, files) => `${((sum(files.map(f => f.makers.find(m => m.name === name).now)) / sum(files.map(f => f.total.now))) * 100).toFixed(1)}%`;
        return table(['Manufacturer', ...quarters.map(q => (q.length > 1 ? `${only(q[0].month)} to ${only(q.at(-1).month)}` : only(q[0].month)))], [1, 2, 3, 4].slice(0, quarters.length), ranked(y.makers, 'now').slice(0, 6).map(m => [m.name, ...quarters.map(q => share(m.name, q))]));
    }
};

const PLACE = /^\[table\]: # \((\w+) (\d{4}(?:-\d{2})?)\)$([\s\S]*?)^\[end\]: # \(table\)$/gm;
/** Fills the tables between the marker lines. Everything else stays as it is. Throws when a table can't be made. Months are linked when their article is in `articles`. */
export function fill(markdown, all, articles = []) {
    return markdown.replace(PLACE, (_, kind, when) => {
        const y = when.length === 4 ? yearToDate(+when, all) : null, made = when.length === 4 ? y && YEAR_TABLES[kind]?.(y, +when, articles) : all[when] && MONTH_TABLES[kind]?.(all[when]);
        if (!made) throw new Error(`The table "${kind} ${when}" can't be made. Is a month or a part missing?`);
        return `[table]: # (${kind} ${when})\n\n${made}\n\n[end]: # (table)`;
    });
}
