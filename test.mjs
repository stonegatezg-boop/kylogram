// Pokretanje: node test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const src = html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const L = vm.runInThisContext(`(()=>{${src};return {setLang:l=>lang=l,_,DICT,LANGS,COLORS,RANGES,LIMITS,BMI,DAYS,MONTHS,num,hr,clean,bmiClass,chart,yAxis,curve,status,trend,week,progress,backupDue,bmi,age,ageText,bmiSeries,VIEWS,parseNum,isDate,ics,isActive,repeatText,day,readable,contrast,THEMES}})()`);

L.setLang('hr');
assert.equal(L.bmi(80, 200), 20);
assert.deepEqual([12, 18.4, 18.5, 24.9, 25, 29.9, 30, 55].map(L.bmiClass), [0, 0, 1, 1, 2, 2, 3, 3]);
assert.equal(L.age('2000-12-23', '2026-12-22'), 25);
assert.equal(L.age('2000-12-22', '2026-12-22'), 26);
for (const [b, on, txt] of [['1981-08-07', '2026-12-22', '45 godina, 4 mjeseca i 15 dana'], ['2020-12-22', '2026-12-22', '6 godina'], ['2026-12-22', '2026-12-22', '0 dana'], ['2026-12-23', '2026-12-22', ''],
  ['2026-01-31', '2026-02-28', '28 dana'], ['2026-01-31', '2026-03-01', '1 mjesec i 1 dan'], ['2024-02-29', '2026-02-28', '1 godina, 11 mjeseci i 30 dana'], ['2025-12-31', '2027-01-01', '1 godina i 1 dan']]) assert.equal(L.ageText(b, on), txt, b + ' ' + on);
L.setLang('en'); assert.equal(L.ageText('1981-08-07', '2026-12-22'), '45 years, 4 months and 15 days'); L.setLang('hr');
const kid = { birth: '2018-01-01', weights: [{ date: '2026-01-01', kg: 30 }, { date: '2026-03-01', kg: 30 }], heights: [{ date: '2026-12-01', cm: 140 }, { date: '2026-02-01', cm: 130 }] };
const bs = p => L.bmiSeries(p).map(x => [x.date, x.bmi]).join(' ');
assert.equal(bs(kid), '2026-02-01,17.8 2026-03-01,17.8 2026-12-01,15.3', 'dijete raste, težina ista: BMI pada; prije prve visine ga nema');
assert.equal(bs({ ...kid, birth: '' }).split(' ')[0], '2026-01-01,17.8'); assert.equal(bs({ birth: '', weights: [], heights: kid.heights }), ''); assert.equal(bs({ birth: '', weights: kid.weights, heights: [] }), '');
assert.equal(L.parseNum('82,5'), 82.5);
assert.equal(L.parseNum(' 82.5 '), 82.5);
for (const bad of ['', '-5', '8a', '1e3', '82,']) assert.ok(Number.isNaN(L.parseNum(bad)), bad);
assert.ok(L.isDate('2028-02-29')); assert.ok(!L.isDate('2026-02-29')); assert.ok(!L.isDate('2026-13-01'));

// Y-os: cijeli kilogrami, cilj i sva mjerenja na grafu, malo oznaka
const y = L.yAxis([91.6, 89], 88);
assert.deepEqual([y.min, y.max, ...y.ticks], [88, 92, 88, 89, 90, 91, 92]);
for (const [a, g] of [[[60], 75], [[80]], [[80.1, 80.3]], [[150, 90], 70], [[1, 500], 20], [[3.4]]]) { const q = L.yAxis(a, g); assert.ok(q.min <= Math.min(...a, g ?? 999) && q.max >= Math.max(...a, g ?? 0) && q.ticks.length <= 7 && q.max > q.min && q.ticks.at(-1) === q.max, `${a} ${g}`); }
// Krivulja prolazi kroz točke i ne izlazi iz njihova raspona, ni kad se dva dana poklope na istom pikselu
const ys = [...L.curve([[0, 10], [5, 50], [5, 20], [9, 20], [12, 80]]).matchAll(/-?[\d.]+ (-?[\d.]+)/g)].map(m => +m[1]); assert.ok(ys.length === 13 && ys.every(v => v >= 10 && v <= 80));
assert.equal(L.status(90, 88, -.5, false), 'Na dobrom putu'); assert.equal(L.status(60, 65, .5, false), 'Na dobrom putu'); assert.equal(L.status(90, 88, .5, false), 'Udaljava se od cilja');
assert.equal(L.status(90, 88, 0, false), 'Težina miruje'); assert.equal(L.status(90, null, -.5, false), ''); assert.equal(L.status(90, 88, null, false), ''); assert.equal(L.status(88, 88, null, true), 'Cilj dostignut');

const pts = [1, 2, 3, 20].map(d => ({ date: `2026-12-${String(d).padStart(2, '0')}`, kg: 90 - d }));
const c = (range, goal) => L.chart({ series: [{ color: '#fff', pts }], goal, range, width: 400, now: '2026-12-22' });
assert.equal(c('7').hits.length, 1); assert.equal(c('all', 75).hits.length, 4);
assert.match(c('all', 75).svg, /class="goal"[^>]*stroke-dasharray/); assert.match(c('all').svg, /class="line"/);
assert.doesNotMatch(c('all', 75).svg, /NaN|Infinity/);
assert.equal(L.chart({ series: [{ color: '#fff', pts: [] }], range: 'all', width: 400 }), null);
const hc = L.chart({ series: [{ color: '#fff', pts: kid.heights }], view: 'heights', range: 'all', width: 400 }); assert.equal(hc.hits.map(h => h.text).join('|'), '130 cm · 1. 2. 2026.|140 cm · 1. 12. 2026.'); assert.match(hc.svg, /Graf visine, 2 mjerenja/);
assert.equal(L.chart({ series: [{ color: '#fff', pts: L.bmiSeries(kid) }], view: 'bmi', range: 'all', width: 400 }).hits.at(-1).text, '15,3 · 1. 12. 2026.');
for (const v of Object.values(L.VIEWS)) for (const x of v.slice(0, 2)) assert.ok(Object.hasOwn(L.DICT.en, x) || x === 'BMI', x);
assert.equal(L.clean({ people: [], view: 'x' }).state.view, 'weights'); assert.equal(L.clean({ people: [], view: 'bmi' }).state.view, 'bmi');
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
assert.equal(wk([['2026-12-09', 70], ['2026-12-15', 84], ['2026-12-16', 80]], '2026-12-22').prev, 77);
assert.ok(Math.abs(wk(Array.from({ length: 22 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, '0')}`, 90 - i * .1]), '2026-12-22').rate + .7) < .15);
const P = (...a) => ({ ...L.progress(...a) });
assert.deepEqual(P(90, 85, 80), { left: 5, done: 50 }); assert.deepEqual(P(60, 65, 70), { left: 5, done: 50 });
assert.equal(P(90, 79, 80).done, 100); assert.equal(P(90, 92, 80).done, 0); assert.equal(P(80, 81, 80).done, 0); assert.equal(P(80, 80, 80).done, 100);
const B = (backupAt, backupLater, n) => L.backupDue({ backupAt, backupLater, people: [{ weights: Array(n), heights: [] }] }, '2026-12-22');
assert.ok(!B('', '', 4)); assert.ok(B('', '', 5)); assert.ok(!B('', '2026-12-29', 5)); assert.ok(B('', '2026-12-22', 5));
assert.ok(B('2026-11-22', '', 5)); assert.ok(!B('2026-11-23', '', 5));

const { state, bad } = L.clean({ people: [{ id: 'a', name: '<b>', color: 'red;', goal: 5, weights: [{ date: '2026-01-01', kg: 80 }, { date: 'x', kg: 80 }, { date: '2026-01-02', kg: '1e9' }] }], active: 'zzz', theme: 'x', reminders: [{ id: '"><img>', date: '2026-01-01', time: '25:00', text: 'x', repeat: '' }] });
assert.equal(bad, 3); assert.equal(state.active, 'a'); assert.equal(state.people[0].goal, null); assert.equal(state.people[0].color, '#11b882'); assert.equal(state.theme, 'navy');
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
for (const bg of cards) for (const c of ['#e3ff00', '#11b882', '#ff2bd6', '#2a7bff', '#000000', '#ffffff', '#808080']) assert.ok(L.contrast(L.readable(c, bg), bg) >= 3, `${c} na ${bg}`), assert.ok(L.contrast(L.readable(c, bg, 5.5), bg) >= 5.5, `tekst ${c} na ${bg}`);
for (const k of L.THEMES) assert.ok(html.includes(`data-theme-set="${k}"`), k);
for (const [k, v] of Object.entries({ retro90: 'gold', retro80: 'pink', cream: 'sun', green: 'forest', orange: 'sunset', purple: 'rain', bordeaux: 'red', navy: 'navy', modern: 'navy', constructor: 'navy' })) assert.equal(L.clean({ people: [], theme: k }).state.theme, v, k);
// svaka tema: tekst čitljiv na kartici, polju i gumbu
const base = html.match(/:root\{([\s\S]*?)\n\}/)[1];
for (const k of L.THEMES) {
  const css = base + [...html.matchAll(new RegExp(`\\[data-theme=${k}\\]\\{([^}]*--btn[^}]*)\\}`, 'g'))].map(m => m[1]).join(';');
  const v = n => { const h = [...css.matchAll(new RegExp(`--${n}:(#\\w+)`, 'g'))].at(-1)[1]; return h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h };
  for (const [a, b, min] of [['txt', 'card', 7], ['txt', 'field', 5], ['txt', 'bg', 7], ['muted', 'card', 4.5], ['muted', 'input', 4.5], ['on', 'btn', k === 'dark' || k === 'navy' ? 3 : 4.5]])
    assert.ok(L.contrast(v(a), v(b)) >= min, `${k}: ${a} na ${b} = ${L.contrast(v(a), v(b)).toFixed(2)}`);
}
// Jezici: svaki tekst iz koda, tablica, HTML-a i Android dijela ima prijevod s istim brojem umetnutih vrijednosti
const java = readFileSync(new URL('android/src/com/kylogram/app/MainActivity.java', import.meta.url), 'utf8');
const code = html.slice(html.indexOf('<script id="logic">')), body = html.slice(html.indexOf('<body>'), html.indexOf('<script id="logic">'));
const tagged = [...code.matchAll(/(?<![\w$])_`/g)].map(m => { let k = '', i = m.index + 2; while (code[i] !== '`') { if (code.startsWith('${', i)) { let d = 1; i += 2; while (d) { if (code[i] === '{') d++; if (code[i] === '}') d--; i++ } k += '{}' } else k += code[i++] } return k });
const keys = [...tagged, ...[...code.matchAll(/(?<![\w$])_\(([^`]*?)\)/g)].flatMap(m => [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1])), ...[...java.matchAll(/message\("([^"]+)"/g)].map(m => m[1]),
  ...[...body.matchAll(/>([^<>]*\p{L}[^<>]*)</gu)].map(m => m[1].trim()), ...[...body.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map(m => m[1]),
  ...L.COLORS.map(c => c[0]), ...Object.values(L.RANGES), ...Object.values(L.LIMITS).map(l => l[3]), ...L.BMI.map(b => b[1]), ...L.DAYS, ...L.MONTHS].filter(k => !Object.values(L.LANGS).includes(k));
assert.ok(tagged.length > 25 && keys.length > 150, 'traženje tekstova radi');
const holes = t => t.split('{}').length;
for (const [l, d] of Object.entries(L.DICT)) for (const k of keys) { assert.ok(Object.hasOwn(d, k), `${l}: nema prijevoda za "${k}"`); assert.equal(holes(d[k]), holes(k), k) }
L.setLang('en');
assert.equal(L.clean({ people: [] }).state.lang, 'en'); assert.equal(L.clean({ people: [], lang: 'hr' }).state.lang, 'hr'); assert.equal(L.clean({ people: [], lang: 'toString' }).state.lang, 'en');
assert.equal(L.num(89.8), '89.8'); assert.equal(L.hr('2026-12-22'), '22 Dec 2026'); assert.equal(L.repeatText('YEARLY', '2026-12-22'), 'Every year, on 22 December'); assert.equal(L.status(90, 88, -.5, false), 'On track');
console.log('Svi testovi prolaze.');
