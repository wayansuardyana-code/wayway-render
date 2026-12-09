// node probe.cjs "<flags>"   env: CHROME_EXE, HEADLESS=shell|new
const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_EXE, headless: process.env.HEADLESS === 'new' ? true : 'shell',
    args: process.argv[2].split(' ').filter(Boolean).concat(['--no-sandbox']), dumpio: !!process.env.DUMPIO });
  const p = await b.newPage();
  const r = await p.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); if (!c) return 'NO_WEBGL2';
    const d = c.getExtension('WEBGL_debug_renderer_info'); return c.getParameter(d.UNMASKED_RENDERER_WEBGL); });
  console.log('RENDERER ' + r); await b.close();
})().catch(e => { console.log('RENDERER ERR ' + e.message.slice(0, 300)); process.exit(0); });
