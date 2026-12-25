// Proba na emulatoru: node android/proba.mjs. Treba spojen uređaj s instaliranim kylogram-debug.apk (bez podataka).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8' }).trim();
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (what, fn) => { for (let i = 0; i < 40; i++) { try { if (await fn()) return; } catch { } await wait(500); } assert.fail('Nije se dogodilo: ' + what); };
const shot = name => writeFileSync(name + '.png', execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 }));
const front = () => adb('shell', 'dumpsys window | grep mCurrentFocus').includes('com.kylogram.app');

let ws, id = 0; const jobs = new Map();
async function start() {
  adb('shell', 'am', 'start', '-W', '-n', 'com.kylogram.app/.MainActivity');
  await until('WebView se otvori', async () => {
    adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + adb('shell', 'pidof', 'com.kylogram.app'));
    const [tab] = await (await fetch('http://127.0.0.1:9222/json')).json();
    ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    ws.onmessage = e => { const m = JSON.parse(e.data); jobs.get(m.id)?.(m.result); };
    return true;
  });
  await until('stranica se učita', () => js('document.readyState==="complete"&&!!data'));
}
async function js(expression) {
  const n = ++id, r = await new Promise(ok => { jobs.set(n, ok); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } })); });
  if (r.exceptionDetails) throw Error(expression + ' -> ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
  return r.result.value;
}
const back = async () => { adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await wait(800); };

await start(); await wait(3000);
console.log(await js('navigator.userAgent'));
shot('1-pocetna');
const [w, h] = adb('shell', 'wm', 'size').match(/(\d+)x(\d+)/).slice(1).map(Number);
const size = JSON.parse(await js('JSON.stringify([innerWidth*devicePixelRatio,innerHeight*devicePixelRatio,screenY*devicePixelRatio])'));
console.log('ekran', w, h, 'stranica', size);
assert.ok(size[1] < h - 60, 'stranica je ispod traka sustava');

await js("document.getElementById('gear').click()"); await wait(2500);
assert.equal(await js('page'), 'home', 'gumb otvara postavke'); assert.ok(await js("$('#settings').offsetHeight>100&&main.hidden")); shot('2-postavke');
await back(); assert.equal(await js('page'), '', 'natrag zatvara postavke'); assert.ok(front());
await js("dlg.textContent='proba';dlg.showModal()"); await wait(500);
await back(); assert.equal(await js('dlg.open'), false, 'natrag zatvara dijalog'); assert.ok(front());

for (const [i, theme] of JSON.parse(await js("JSON.stringify([...new Set([...document.querySelectorAll('[data-theme-set]')].map(b=>b.dataset.themeSet))])")).entries()) {
  await js(`document.querySelector('[data-theme-set="${theme}"]').click()`); await wait(700); shot(`3-tema-${i}-${theme}`);
}

// Tipkovnica: polje pri dnu dugog dijaloga mora ostati vidljivo
await js(`dlg.innerHTML='<p style="height:55vh">proba</p><input id="proba">';dlg.showModal()`); await wait(500);
// Koliko je stranica pomaknuta od vrha ekrana: probni dodir javi gdje ga stranica vidi
await js("addEventListener('pointerdown',e=>window.tapY=e.clientY*devicePixelRatio,{capture:true,once:true})");
adb('shell', 'input', 'tap', String(w >> 1), String(h >> 1)); await until('dodir', () => js('window.tapY>0'));
const top = (h >> 1) - await js('tapY'); console.log('gornji rub', top);
adb('shell', 'settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '1');
const box = JSON.parse(await js("(()=>{const r=$('#proba').getBoundingClientRect(),d=devicePixelRatio;return JSON.stringify([(r.x+r.width/2)*d,(r.y+r.height/2)*d])})()"));
box[1] += top;
const before = await js('innerHeight');
adb('shell', 'input', 'tap', ...box.map(v => String(Math.round(v))));
shot('4-prije');
await until('tipkovnica smanji stranicu', async () => await js('innerHeight') < before - 100);
await wait(1000); shot('4-tipkovnica');
assert.ok(await js("document.activeElement.id==='proba'&&$('#proba').getBoundingClientRect().bottom<=innerHeight"), 'polje je iznad tipkovnice');
adb('shell', 'input', 'text', '82'); await wait(500); assert.equal(await js("$('#proba').value"), '82');
await back(); assert.equal(await js('dlg.open'), true, 'prvi natrag zatvara samo tipkovnicu');
await until('stranica se vrati', async () => await js('innerHeight') === before);
await back(); assert.equal(await js('dlg.open'), false);

await back(); await wait(1000); assert.ok(!front(), 'natrag s početne šalje aplikaciju u pozadinu');
assert.ok(adb('shell', 'pidof', 'com.kylogram.app'));
await js("localStorage.setItem('proba','1')"); await wait(1500);
adb('shell', 'am', 'force-stop', 'com.kylogram.app'); await start();
assert.equal(await js("localStorage.getItem('proba')"), '1', 'podaci prežive gašenje');
console.log('Proba prolazi.'); process.exit(0);
