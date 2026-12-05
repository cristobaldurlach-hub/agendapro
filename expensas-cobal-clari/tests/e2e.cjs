// Prueba de punta a punta en un navegador real (Chromium).
// Uso: npm run build && npx vite preview --port 4173 & node tests/e2e.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');

const URL = process.env.APP_URL || 'http://localhost:4173/';
const SHOTS = process.env.SHOTS_DIR || null;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'expensas-e2e-'));
let failures = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'FAIL ') + msg); if (!cond) failures++; };

async function open() {
  const ctx = await chromium.launchPersistentContext(profile, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('dialog', (d) => d.accept());
  page.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); failures++; });
  return { ctx, page };
}
const shot = async (page, name) => SHOTS && page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: true });
const tab = (page, name) => page.locator('.tabbar button', { hasText: name }).click();

(async () => {
  let { ctx, page } = await open();
  await page.goto(URL);
  await page.waitForSelector('[data-testid=calc]');
  await shot(page, '1-inicio');

  // 1. Datos de ejemplo precargados -> cálculo
  await page.click('[data-testid=calc]');
  const transfer = await page.textContent('[data-testid=transfer]');
  ok(transfer.includes('Clari le debe transferir a Cobal') && transfer.includes('$ 157.337,55'), 'Transferencia: Clari → Cobal $ 157.337,55');
  ok(transfer.includes('Cobal pagó el total de $ 340.777,19'), 'Cobal pagó el total de $ 340.777,19');
  ok((await page.textContent('[data-testid=net-cobal]')) === '$ 3.750.508,36', 'Neto Cobal $ 3.750.508,36');
  ok((await page.textContent('[data-testid=net-clari]')) === '$ 3.216.839,20', 'Neto Clari $ 3.216.839,20');
  const body = await page.textContent('.results');
  ok(body.includes('53,83%') && body.includes('46,17%'), 'Porcentajes 53,83% / 46,17%');
  ok(body.includes('$ 183.439,64'), 'Parte Cobal $ 183.439,64');
  const summary = await page.textContent('.summary-text');
  ok(summary.includes('EXPENSAS - DICIEMBRE 2026') && summary.includes('Clari debe transferir a Cobal $157.337,55.'), 'Resumen WhatsApp correcto');
  await shot(page, '2-resultados');

  // 2. Guardar en historial
  await page.click('[data-testid=save]');
  await tab(page, 'Historial');
  ok(await page.locator('[data-testid=history-item]').count() === 1, 'Historial con 1 mes');

  // 3. Duplicar para enero y cambiar un importe
  await page.click('text=para el mes siguiente');
  await page.waitForSelector('text=Enero 2027');
  const sueldoClari = page.locator('[data-testid="clari-income-Sueldo en pesos"]');
  await sueldoClari.fill('2.000.000');
  await sueldoClari.blur();
  ok(await page.locator('[data-testid=cobal-expense-row]').count() === 3, 'Al duplicar no se duplican gastos (3 de Cobal)');
  await page.click('[data-testid=calc]');
  ok((await page.textContent('[data-testid=net-clari]')) === '$ 3.416.839,20', 'Enero: neto Clari actualizado');
  await page.click('[data-testid=save]');
  await tab(page, 'Historial');
  ok(await page.locator('[data-testid=history-item]').count() === 2, 'Historial con 2 meses');
  await page.locator('[data-testid=history-item]', { hasText: 'Diciembre 2026' }).click();
  ok((await page.textContent('[data-testid=net-clari]')) === '$ 3.216.839,20', 'Diciembre no se modificó al crear enero');
  await tab(page, 'Comparaciones');
  await shot(page, '3-comparaciones');

  // 4. Validaciones
  await tab(page, 'Inicio');
  await page.click('text=Mes vacío');
  await page.click('[data-testid=calc]');
  const err = await page.textContent('.notice--error');
  ok(err.includes('cotización') && err.includes('expensas') && err.includes('quién pagó'), 'Muestra errores si faltan datos');
  const rate = page.locator('[data-testid=rate]');
  await rate.fill('-5'); await rate.blur();
  ok(await page.locator('text=No se permiten importes negativos').count() === 1, 'Rechaza negativos');

  // 5. Persistencia: cerrar y volver a abrir el navegador
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 15000 }).catch(() => {});
  await ctx.close();
  ({ ctx, page } = await open());
  await page.goto(URL);
  await tab(page, 'Historial');
  ok(await page.locator('[data-testid=history-item]').count() === 2, 'Datos persisten al cerrar y reabrir');

  // 6. Instalabilidad (criterios de Chrome)
  const cdp = await ctx.newCDPSession(page);
  const inst = await cdp.send('Page.getInstallabilityErrors');
  ok(inst.installabilityErrors.length === 0, 'Chrome la considera instalable ' + JSON.stringify(inst.installabilityErrors));
  const manifest = await cdp.send('Page.getAppManifest');
  ok(manifest.errors.length === 0, 'manifest.json sin errores');

  // 7. Sin conexión
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('[data-testid=calc]', { timeout: 10000 });
  ok(true, 'La app abre sin internet');
  await tab(page, 'Configuración');
  await page.click('text=Cargar datos de ejemplo');
  await page.click('[data-testid=calc]');
  ok((await page.textContent('[data-testid=transfer]')).includes('$ 157.337,55'), 'Calcula sin internet');
  await tab(page, 'Historial');
  ok(await page.locator('[data-testid=history-item]').count() === 2, 'Historial disponible sin internet');
  await tab(page, 'Inicio');
  await page.click('text=Consultar cotización en internet');
  await page.waitForSelector('.notice--warn');
  ok(/a mano/.test(await page.textContent('.notice--warn')), 'Sin internet: avisa y permite cotización manual');
  await ctx.setOffline(false);

  // 8. Exportar / importar copia
  await tab(page, 'Configuración');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Exportar copia')]);
  const file = path.join(profile, 'backup.json');
  await dl.saveAs(file);
  const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok(backup.app === 'expensas-cobal-clari' && backup.months.length === 2, 'Exporta copia con 2 meses');
  await page.click('text=Borrar historial');
  await tab(page, 'Historial');
  ok(await page.locator('[data-testid=history-item]').count() === 0, 'Borra historial (con confirmación)');
  await tab(page, 'Configuración');
  const bad = path.join(profile, 'bad.json');
  fs.writeFileSync(bad, '{"app":"otra"}');
  await page.setInputFiles('[data-testid=import-file]', bad);
  await page.waitForSelector('.notice--error');
  ok(true, 'Rechaza archivo inválido');
  await page.setInputFiles('[data-testid=import-file]', file);
  await page.waitForSelector('text=Importados 2 meses');
  await tab(page, 'Historial');
  ok(await page.locator('[data-testid=history-item]').count() === 2, 'Importa la copia');

  await ctx.close();
  console.log(failures ? `\n${failures} PRUEBAS FALLARON` : '\nTODAS LAS PRUEBAS OK');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
