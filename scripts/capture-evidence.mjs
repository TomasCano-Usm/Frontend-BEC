import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDirectory = path.join(projectRoot, 'evidence', 'screenshots');
const port = 4175;
const baseUrl = `http://127.0.0.1:${port}`;
const viteCli = path.join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const server = spawn(process.execPath, [viteCli, '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  cwd: projectRoot,
  stdio: 'ignore',
  windowsHide: true,
});

const consoleErrors = [];
let browser;

async function waitForServer() {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`El servidor de Vite terminó con código ${server.exitCode}.`);
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      // Vite todavía está arrancando.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Vite no inició en 20 segundos; libera el puerto 4175 e inténtalo otra vez.');
}

async function saveScreenshot(page, filename) {
  await page.screenshot({
    path: path.join(outputDirectory, filename),
    animations: 'disabled',
    caret: 'hide',
  });
}

async function signIn(page) {
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await page.getByRole('heading', { name: 'Menú principal' }).waitFor();
}

try {
  await mkdir(outputDirectory, { recursive: true });
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ colorScheme: 'light' });
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  const viewports = [
    { width: 390, height: 844, label: '390x844' },
    { width: 768, height: 1024, label: '768x1024' },
    { width: 1024, height: 768, label: '1024x768' },
    { width: 1440, height: 900, label: '1440x900' },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Phantom Blood 01' }).waitFor();
    await saveScreenshot(page, `catalogo-publico-${viewport.label}.png`);
    await signIn(page);
    await saveScreenshot(page, `menu-bibliotecario-${viewport.label}.png`);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Phantom Blood 01' }).waitFor();
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await saveScreenshot(page, 'acceso-bibliotecario-1440x900.png');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await page.getByRole('heading', { name: 'Menú principal' }).waitFor();

  await page.getByRole('button', { name: 'Continuar' }).nth(0).click();
  await page.getByRole('button', { name: 'Añadir documento' }).click();
  await page.getByRole('heading', { name: 'Añadir documento' }).waitFor();
  await saveScreenshot(page, 'formulario-coleccion-1440x900.png');
  await page.getByRole('button', { name: 'Volver a la colección' }).click();
  await page.getByRole('button', { name: 'Ir al menú principal' }).click();

  await page.getByRole('button', { name: 'Continuar' }).nth(2).click();
  await page.getByRole('heading', { name: 'Solicitudes de documentos' }).first().waitFor();
  await saveScreenshot(page, 'solicitudes-totem-1440x900.png');
  const requestRow = page.getByRole('row').filter({ hasText: 'SOL-A0001' });
  await requestRow.getByRole('button', { name: 'Ubicar y preparar' }).click();
  await requestRow.getByRole('button', { name: 'Confirmar preparación' }).click();
  await requestRow.getByRole('button', { name: 'Continuar al préstamo' }).click();
  await page.getByRole('heading', { name: 'Registrar préstamo' }).first().waitFor();
  await saveScreenshot(page, 'registro-prestamo-1440x900.png');

  await page.getByRole('button', { name: 'Volver al menú' }).click();
  await page.getByRole('button', { name: 'Continuar' }).nth(4).click();
  await page.getByRole('heading', { name: 'Ingresar devolución' }).first().waitFor();
  await page.getByLabel('Código de ejemplar').fill('EJ-00006');
  await page.getByRole('button', { name: 'Registrar devolución' }).click();
  await page.getByText('Atraso de 2 días').waitFor();
  await saveScreenshot(page, 'devolucion-sancion-1440x900.png');

  if (consoleErrors.length > 0) {
    throw new Error(`Se registraron errores de consola durante la captura:\n${consoleErrors.join('\n')}`);
  }
  console.log(`Evidencias guardadas en ${path.relative(projectRoot, outputDirectory)} (${viewports.length * 2 + 5} capturas).`);
} finally {
  await browser?.close();
  server.kill();
}
