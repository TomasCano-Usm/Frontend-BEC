# Evidencias visuales

Las capturas se generan localmente con `pnpm evidence` después de instalar dependencias y el navegador Chromium. El script arranca Vite temporalmente, verifica los errores de consola y guarda las imágenes en `screenshots/` con el tamaño incluido en el nombre.

Los cuatro tamaños solicitados incluyen catálogo público y menú de bibliotecario. Las capturas adicionales a 1440×900 cubren acceso, formulario de colección, solicitudes, préstamo y devolución con sanción. Las pruebas de interacción que sustentan las capturas se encuentran en `../tests/e2e/library.spec.ts`.
