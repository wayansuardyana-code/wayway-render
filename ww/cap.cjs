// cap187.cjs - shared capture for r187 builds (copy of the AR51 cap.cjs + --root, --w/--h, --ram). node cap187.cjs <jobs.json> [--root <dir>] [--w 1080 --h 1920]
// jobs.json: [{ "name": "ld1_pov", "q": "shot=f_povphone", "stills": [0.5, 2] }, { "name": "s05", "q": "shot=f_front&dur=3.2", "dur": 3.2, "fps": 24 }]
// stills -> out/<name>_<t>.jpg ; clips -> out/<name>.mp4 (frames piped to ffmpeg) ; <name>.done when finished
const os = require('os'), http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const W = +arg('w', 1080), H = +arg('h', 1920), RAMMB = +arg('ram', 500);
const PORT = +process.env.PORT || 8813; const root = path.resolve(arg('root', process.cwd())), out = process.env.OUTDIR || path.join(root, 'out'); fs.mkdirSync(out, { recursive: true });
const jobs = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), "utf8"));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.dae': 'model/vnd.collada+xml', '.wasm': 'application/wasm', '.hdr': 'application/octet-stream', '.ktx2': 'image/ktx2', '.cube': 'text/plain', '.fbx': 'application/octet-stream', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f).toLowerCase()] || 'application/octet-stream' }); r.end(d); }); }).listen(PORT);
function chromeExe() { if (process.env.CHROME_EXE) return process.env.CHROME_EXE; const b = 'C:/Users/Wayan/.cache/hyperframes/chrome/chrome-headless-shell'; const v = fs.readdirSync(b).filter(d => d.startsWith('win64')).sort().pop(); return path.join(b, v, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'); }
let lastRam = 0;
async function ramGate(log) { const now = Date.now(); if (now - lastRam > 5000) { lastRam = now; fs.appendFileSync(path.join(root, 'ram.log'), `${new Date().toTimeString().slice(0, 8)} free ${(os.freemem() / 2 ** 30).toFixed(2)} GB
`); }
  while (os.freemem() < RAMMB * 2 ** 20) { log(`RAM low ${(os.freemem() / 2 ** 20).toFixed(0)} MB - pause 30 s`); await new Promise(r => setTimeout(r, 30000)); } }
const log = s => { const l = `${new Date().toTimeString().slice(0, 8)} ${s}`; console.log(l); fs.appendFileSync(path.join(root, 'cap.log'), l + '\n'); };
(async () => {
  const exe = chromeExe(); log('chrome ' + exe);
  const b = await puppeteer.launch({ executablePath: exe, headless: 'shell', protocolTimeout: 600000, args: (process.env.CHROME_FLAGS || '').split(' ').filter(Boolean).concat(['--no-sandbox', '--disable-background-timer-throttling']) });
  for (const j of jobs) {
    if (fs.existsSync(path.join(out, j.name + '.done'))) { log('skip ' + j.name); continue; }
    const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    let err = null; p.on('pageerror', e => { err = e.message; log('PAGEERROR ' + j.name + ' ' + e.message); });
    const t0 = Date.now();
    await p.goto(`http://127.0.0.1:${PORT}/${j.page || 'index.html'}?${j.q}`); await p.waitForFunction('window.READY===true', { timeout: 300000 });
    const gl = await p.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const d = c.getExtension('WEBGL_debug_renderer_info'); return c.getParameter(d.UNMASKED_RENDERER_WEBGL); });
    log(`${j.name} ready ${((Date.now() - t0) / 1000).toFixed(1)}s GPU ${gl}`);
    if (j.dump) { const d = await p.evaluate(() => window.camDump()); fs.writeFileSync(path.join(out, j.name + '.json'), JSON.stringify(d)); log(`${j.name} dump ${d.length} rows`); }
    if (j.stills) for (const t of j.stills) { await ramGate(log); await p.evaluate(t => window.render(t), t); await p.screenshot({ path: path.join(out, `${j.name}_${t}.jpg`), type: 'jpeg', quality: 92 }); }
    if (j.dur) {
      const fps = j.fps || 24, n = Math.round(j.dur * fps), f0 = Math.round((j.t0 || 0) * fps);
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-threads', '4', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', '-r', String(fps), path.join(out, j.name + '.mp4')]);
      const t1 = Date.now();
      for (let f = 0; f < n; f++) { await ramGate(log); await p.evaluate(t => window.render(t), (f0 + f) / fps); const buf = await p.screenshot({ type: 'jpeg', quality: 95 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
      ff.stdin.end(); await new Promise(r => ff.on('close', r)); log(`${j.name} ${n} frames ${((Date.now() - t1) / 1000).toFixed(1)}s`);
    }
    await p.close();
    if (!err) fs.writeFileSync(path.join(out, j.name + '.done'), gl);
  }
  log('ALLDONE'); await b.close(); srv.close();
})().catch(e => { log('ERR ' + (e.stack || e.message)); process.exit(1); });
