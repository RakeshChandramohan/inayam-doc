import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { faults, fill, yearToDate } from './lib.mjs';

const nov = () => JSON.parse(readFileSync(new URL('./months/2026-11.json', import.meta.url), 'utf8'));
const small = (month, now, yearBefore, monthBefore = 1) => ({ month, asOf: '2026-12-04', source: { name: 'FADA', url: 'https://fada.in/a.pdf' }, total: { now, yearBefore, monthBefore }, makers: [{ name: 'A', now, yearBefore, share: 100, shareBefore: 100 }], fuel: null, models: null });

test('the figures of November 2026 are accepted', () => assert.deepEqual(faults(nov()), []));
test('one wrong digit is refused, by the sum and by the share', () => {
    const d = nov(); d.makers[1].now = 62752;
    assert.match(faults(d).join(), /makers add up to 4,69,173/); assert.match(faults(d).join(), /Tata Motors: 62752/);
});
test('a wrong fuel share, a missing source and one website for a model are refused', () => {
    const d = nov(); d.fuel[4].now = 73.4; d.source.url = ''; d.models = [{ name: 'Dzire', maker: 'Maruti Suzuki', now: 1, yearBefore: 1, sources: ['https://a.in/1', 'https://a.in/2'] }];
    assert.equal(faults(d).length, 3);
});
test('a month that changed later must be named', () => {
    const all = { '2026-10': small('2026-10', 507000, 1) }, d = nov();
    assert.match(faults(d, all).join(), /2026-10 is 5,07,768 here, but 5,07,000/);
    d.corrections = [{ month: '2026-10', from: 507000, to: 507768, asOf: '2026-12-04' }];
    assert.deepEqual(faults(d, all), []);
});
test('the year needs every month from January on', () => {
    assert.equal(yearToDate(2026, { '2026-02': small('2026-02', 5, 4) }), null);
    assert.deepEqual(yearToDate(2026, { '2026-01': small('2026-01', 10, 8), '2026-02': small('2026-02', 5, 4) }).total, { now: 15, yearBefore: 12 });
});
test('fills only the tables, and gives the same text the second time', () => {
    const text = 'Mine.\n\n[table]: # (makers 2026-11)\nold\n[end]: # (table)\n\nAlso mine.\n', once = fill(text, { '2026-11': nov() });
    assert.match(once, /^Mine\.[\s\S]*\| 5 \| Kia \| 31,600 \| 6\.67% \| \+22\.3% \| ▲ 1 \|[\s\S]*Also mine\.\n$/);
    assert.match(once, /\| 6 \| Toyota \| 25,099 \| 5\.30% \| −17\.9% \| ▼ 1 \|/);
    assert.equal(fill(once, { '2026-11': nov() }), once);
    assert.throws(() => fill('[table]: # (models 2026-11)\n[end]: # (table)', { '2026-11': { ...nov(), models: null } }), /can't be made/);
});
test('a table taken over from a report may lack shares, the original may not', () => {
    const d = nov(); for (const m of d.makers) { delete m.share; delete m.shareBefore; }
    assert.match(faults(d).join(), /share/);
    d.source.via = { name: 'Report', url: 'https://example.com/a' };
    assert.deepEqual(faults(d), []);
});
test('the year counts what FADA added later, and says how much', () => {
    const months = { '2026-01': small('2026-01', 100, 80) };
    for (const [m, now, before, sumNow, sumBefore] of [['04', 10, 8, 10, 8], ['05', 20, 10, 33, 20]]) months[`2026-${m}`] = { ...small(`2026-${m}`, now, before), financialYear: { now: sumNow, yearBefore: sumBefore } };
    months['2026-02'] = small('2026-02', 1, 1); months['2026-03'] = small('2026-03', 1, 1);
    const y = yearToDate(2026, months);
    assert.deepEqual([y.total, y.corrected], [{ now: 132, yearBefore: 100 }, { now: 135, yearBefore: 102 }]);
    assert.match(fill('[table]: # (total 2026)\n[end]: # (table)', months), /Added by FADA later \| 3 \| 2 \|/);
});
test('links a month only when it has an article, and shows shares by quarter', () => {
    const months = { '2026-01': small('2026-01', 10, 8), '2026-02': small('2026-02', 5, 4) }, place = '[table]: # (months 2026)\n[end]: # (table)';
    assert.doesNotMatch(fill(place, months), /\]\(/);
    assert.match(fill(place, months, ['car-sales-india-february-2026']), /\| January \|[\s\S]*\[February\]\(\/blog\/car-sales-india-february-2026\)/);
    assert.match(fill('[table]: # (shares 2026)\n[end]: # (table)', months), /\| Manufacturer \| January to February \|[\s\S]*\| A \| 100\.0% \|/);
});
test('a jump from almost nothing is not shown as thousands of percent', () => {
    const months = { '2026-01': small('2026-01', 3300, 100) };
    assert.match(fill('[table]: # (total 2026-01)\n[end]: # (table)', months), /over 10 times/);
});
