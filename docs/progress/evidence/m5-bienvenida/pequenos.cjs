const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const out = process.argv[2];
  for (const [w, h, locale] of [[360, 640, 'es-BO'], [360, 640, 'en-US'], [768, 1024, 'es-BO']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto('http://localhost:8411/bienvenida', { waitUntil: 'networkidle' });
    await p.getByTestId('welcome-next').waitFor();
    for (let i = 1; i <= 5; i += 1) {
      if ([1, 3, 5].includes(i)) await p.screenshot({ path: `${out}/p-${w}x${h}-${locale}-pagina${i}.png` });
      const over = await p.evaluate(() => { const r = document.querySelector('[data-testid="welcome"]'); return { scroll: document.documentElement.scrollHeight > innerHeight, overflowV: [...document.querySelectorAll("[data-testid^=\"welcome-page-\"] > div")].some((n) => n.scrollHeight > n.clientHeight + 1) }; });
      console.log(w, h, locale, i, JSON.stringify(over));
      if (i < 5) { await p.getByTestId('welcome-next').click(); await p.waitForTimeout(300); }
    }
    await ctx.close();
  }
  await b.close();
})();
