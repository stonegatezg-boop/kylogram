// Pokretanje: node test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const src = html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const L = vm.runInThisContext(`(()=>{${src};return {clean,chart,yAxis,trend,week,progress,backupDue,bmi,age,parseNum,isDate,ics,isActive,repeatText,day,readable,contrast,THEMES}})()`);

assert.equal(L.bmi(80, 200), 20);
assert.equal(L.age('2000-12-23', '2026-12-22'), 25);
assert.equal(L.age('2000-12-22', '2026-12-22'), 26);
assert.equal(L.parseNum('82,5'), 82.5);
assert.equal(L.parseNum(' 82.5 '), 82.5);
for (const bad of ['', '-5', '8a', '1e3', '82,']) assert.ok(Number.isNaN(L.parseNum(bad)), bad);
assert.ok(L.isDate('2028-02-29')); assert.ok(!L.isDate('2026-02-29')); assert.ok(!L.isDate('2026-13-01'));

// Y-os: 3 kg ispod cilja, 2 kg iznad najveće, oznake svakih 1 kg
const y = L.yAxis([80, 84], [80, 84, 90], 75);
assert.deepEqual([y.min, y.max], [72, 92]);
assert.deepEqual([...y.ticks], Array.from({ length: 21 }, (_, i) => 72 + i));
assert.ok(L.yAxis([60], [60], 75).min < 60, 'mjerenje ispod cilja ostaje vidljivo');
assert.ok(L.yAxis([60], [60], 75).max > 75, 'cilj iznad težine ostaje vidljiv');

const pts = [1, 2, 3, 20].map(d => ({ date: `2026-12-${String(d).padStart(2, '0')}`, kg: 90 - d }));
const c = (range, goal) => L.chart({ series: [{ color: '#fff', pts }], goal, range, width: 400, now: '2026-12-22' });
assert.equal(c('7').hits.length, 1); assert.equal(c('all', 75).hits.length, 4);
assert.match(c('all', 75).svg, /class="goal"[^>]*stroke-dasharray/); assert.match(c('all').svg, /class="line"/);
assert.doesNotMatch(c('all', 75).svg, /NaN|Infinity/);
assert.equal(L.chart({ series: [{ color: '#fff', pts: [] }], range: 'all', width: 400 }), null);
assert.doesNotMatch(L.chart({ series: [{ color: '#fff', pts: [pts[0]] }], range: 'all', width: 400 }).svg, /NaN|Infinity/);
// Trend: ne kasni za ravnomjernim padom, smiruje skokove, podnosi rupu i jedno mjerenje
const T = kg => L.trend(kg.map(([t, k]) => ({ t, kg: k })));
const fall = T(Array.from({ length: 60 }, (_, i) => [i, 90 - i * .1])); assert.ok(Math.abs(fall.at(-1) - 84.1) < .1, `kasni: ${fall.at(-1)}`);
const noisy = T(Array.from({ length: 60 }, (_, i) => [i, 80 + (i % 2 ? 1 : -1)])); assert.ok(noisy.slice(10).every(v => Math.abs(v - 80) < .4));
assert.deepEqual(T([[5, 82]]), [82]); assert.deepEqual(T([]), []);
const gap = T([[0, 80], [1, 80], [2, 80], [200, 90]]); assert.equal(gap.at(-1), 90);
const wk = (a, now) => L.week(a.map(([date, kg]) => ({ date, kg })), now);
assert.equal(wk([['2026-12-01', 80]], '2026-12-22').avg, null, 'staro mjerenje nije tjedni prosjek');
assert.equal(wk([['2026-12-16', 80], ['2026-12-22', 82]], '2026-12-22').avg, 81);
assert.equal(wk([['2026-12-16', 80], ['2026-12-22', 82]], '2026-12-22').rate, null);
assert.ok(Math.abs(wk(Array.from({ length: 22 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, '0')}`, 90 - i * .1]), '2026-12-22').rate + .7) < .15);
const P = (...a) => ({ ...L.progress(...a) });
assert.deepEqual(P(90, 85, 80), { left: 5, done: 50 }); assert.deepEqual(P(60, 65, 70), { left: 5, done: 50 });
assert.equal(P(90, 79, 80).done, 100); assert.equal(P(90, 92, 80).done, 0); assert.equal(P(80, 81, 80).done, 0); assert.equal(P(80, 80, 80).done, 100);
const B = (backupAt, backupLater, n) => L.backupDue({ backupAt, backupLater, people: [{ weights: Array(n), heights: [] }] }, '2026-12-22');
assert.ok(!B('', '', 4)); assert.ok(B('', '', 5)); assert.ok(!B('', '2026-12-29', 5)); assert.ok(B('', '2026-12-22', 5));
assert.ok(B('2026-11-22', '', 5)); assert.ok(!B('2026-11-23', '', 5));

const { state, bad } = L.clean({ people: [{ id: 'a', name: '<b>', color: 'red;', goal: 5, weights: [{ date: '2026-01-01', kg: 80 }, { date: 'x', kg: 80 }, { date: '2026-01-02', kg: '1e9' }] }], active: 'zzz', theme: 'x', reminders: [{ id: '"><img>', date: '2026-01-01', time: '25:00', text: 'x', repeat: '' }] });
assert.equal(bad, 3); assert.equal(state.active, 'a'); assert.equal(state.people[0].goal, null); assert.equal(state.people[0].color, '#11b882'); assert.equal(state.theme, 'modern');
assert.deepEqual(JSON.parse(JSON.stringify(L.clean(state).state)), JSON.parse(JSON.stringify(state)), 'povratno učitavanje ne mijenja podatke');
for (const x of [null, [], {}, { people: 1 }]) assert.throws(() => L.clean(x));

const r = { id: 'r1', date: '2026-12-22', time: '08:00', text: 'Vaganje, jutro; ' + 'č'.repeat(60), repeat: 'MONTHDAY', active: true };
const cal = L.ics(r);
assert.match(cal, /DTSTART:20270101T080000\r\n/); assert.match(cal, /RRULE:FREQ=MONTHLY;BYMONTHDAY=1\r\n/); assert.match(cal, /BEGIN:VALARM[\s\S]*END:VALARM/); assert.match(cal, /Vaganje\\, jutro\\;/);
assert.ok(cal.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
assert.match(L.ics({ ...r, date: '2026-12-31', repeat: 'MONTHLY' }), /BYMONTHDAY=28,29,30,31;BYSETPOS=-1/);
assert.doesNotMatch(L.ics({ ...r, repeat: '' }), /RRULE/);
assert.equal(L.repeatText('WEEKLY', '2026-12-22'), 'Svaki tjedan, utorkom');
assert.equal(L.isActive({ ...r, repeat: '' }, new Date('2026-12-23')), false);
// svaka boja osobe čitljiva je na kartici svake teme, a svaka tema ima svoj gumb
const cards = [...html.matchAll(/--card:(#[0-9a-f]{6})/g)].map(m => m[1]);
assert.ok(cards.length >= 11);
for (const bg of cards) for (const c of ['#e3ff00', '#11b882', '#ff2bd6', '#2a7bff', '#000000', '#ffffff', '#808080']) assert.ok(L.contrast(L.readable(c, bg), bg) >= 3, `${c} na ${bg}`);
for (const k of L.THEMES) assert.ok(html.includes(`data-theme-set="${k}"`), k);
console.log('Svi testovi prolaze.');
