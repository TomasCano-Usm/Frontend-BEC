import { expect, test, type Page } from '@playwright/test';

async function startWithCleanDemo(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Biblioteca Municipal Estación Central' })).toBeVisible();
}

async function signIn(page: Page) {
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: 'Menú principal' })).toBeVisible();
}

test.beforeEach(async ({ page }) => startWithCleanDemo(page));

test('el catálogo público carga datos locales y permite filtrar títulos', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Phantom Blood 01' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Buscar por título o autor' }).fill('Steel Ball Run');
  await expect(page.getByRole('heading', { name: 'Steel Ball Run 01' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Phantom Blood 01' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Restablecer' }).click();
  await expect(page.getByRole('heading', { name: 'Phantom Blood 01' })).toBeVisible();
});

test('crear, actualizar y eliminar un documento se refleja en colección', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Continuar' }).nth(0).click();
  await page.getByRole('button', { name: 'Añadir documento' }).click();
  await page.getByLabel('Nombre o título *').fill('Registro de prueba E2E');
  await page.getByLabel('Autor *').fill('Autora de prueba');
  await page.getByLabel('Categoría *').fill('Narrativa/Aventura');
  await page.getByLabel('Editorial o procedencia *').fill('Editorial de demostración');
  await page.getByLabel('Edición *').fill('Primera');
  await page.getByLabel('Ubicación *').fill('Estante E2E-1');
  await page.getByLabel('Stock disponible *').fill('2');
  await page.getByLabel('Descripción *').fill('Documento ficticio agregado durante la prueba automatizada.');
  await page.getByRole('button', { name: 'Añadir documento' }).last().click();

  const firstRow = page.getByRole('row').filter({ hasText: 'Registro de prueba E2E' });
  await expect(firstRow).toBeVisible();
  await expect(firstRow).toContainText('2 unid.');
  await firstRow.getByRole('button', { name: 'Editar' }).click();
  await page.getByLabel('Nombre o título *').fill('Registro de prueba actualizado');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();

  const updatedRow = page.getByRole('row').filter({ hasText: 'Registro de prueba actualizado' });
  await expect(updatedRow).toBeVisible();
  await updatedRow.getByRole('button', { name: 'Eliminar Registro de prueba actualizado' }).click();
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toContainText('Registro de prueba actualizado');
  await confirmation.getByRole('button', { name: 'Eliminar documento' }).click();
  await expect(page.getByRole('status')).toContainText(/Documento eliminado|No se puede eliminar/);
  await expect(confirmation).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: 'Registro de prueba actualizado' })).toHaveCount(0);
});

test('preparar solicitud en tótem, registrar préstamo y completar entrega', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Continuar' }).nth(2).click();
  const requestRow = page.getByRole('row').filter({ hasText: 'SOL-A0001' });
  await requestRow.getByRole('button', { name: 'Ubicar y preparar' }).click();
  await requestRow.getByRole('button', { name: 'Confirmar preparación' }).click();
  await requestRow.getByRole('button', { name: 'Continuar al préstamo' }).click();
  await expect(page.getByLabel('Códigos de ejemplar *')).toHaveValue('EJ-00007');
  await expect(page.getByLabel('RUT *')).toHaveValue('12.345.678-5');
  await page.getByRole('button', { name: 'Validar huella simulada' }).click();
  await page.getByRole('button', { name: 'Registrar préstamo' }).click();
  await expect(page.getByRole('heading', { name: 'Ejemplar asignado para uso en sala' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar entrega y volver al menú' }).click();
});

test('devolver ejemplar atrasado, aplicar sanción y simular los 30 minutos de reposición', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Continuar' }).nth(4).click();
  await page.getByLabel('Código de ejemplar').fill('EJ-00006');
  await page.getByRole('button', { name: 'Registrar devolución' }).click();
  await expect(page.getByText('Atraso de 2 días')).toBeVisible();
  await expect(page.getByText(/Sanción de 2 días/)).toBeVisible();
  await page.getByRole('button', { name: 'Simular avance de +30 minutos' }).click();
  await page.getByRole('button', { name: 'Confirmar reposición' }).click();
  await expect(page.getByRole('status')).toContainText('Reposición confirmada');
});

test('una falla recuperable en la operación permite reintentar la devolución', async ({ page }) => {
  await signIn(page);
  await page.getByText('Herramientas de simulación').click();
  await page.getByRole('button', { name: 'Simular error en la próxima operación' }).click();
  await page.getByRole('button', { name: 'Continuar' }).nth(4).click();
  await page.getByLabel('Código de ejemplar').fill('EJ-00006');
  await page.getByRole('button', { name: 'Registrar devolución' }).click();
  await expect(page.getByRole('status')).toContainText('rechazó la operación');
  await page.getByRole('button', { name: 'Registrar devolución' }).click();
  await expect(page.getByText('Atraso de 2 días')).toBeVisible();
});

test('el diseño se adapta a los cuatro tamaños y no genera desbordamiento horizontal', async ({ page }) => {
  const sizes = [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
  ];
  for (const viewport of sizes) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Phantom Blood 01' })).toBeVisible();
    const noHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(noHorizontalOverflow, `desbordamiento a ${viewport.width}×${viewport.height}`).toBe(true);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByRole('heading', { name: 'Menú principal' })).toBeVisible();
    const staffNoOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(staffNoOverflow, `desbordamiento del menú a ${viewport.width}×${viewport.height}`).toBe(true);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  }
});
