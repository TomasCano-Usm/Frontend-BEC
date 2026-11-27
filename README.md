# Biblioteca Municipal Estación Central — frontend de evaluación

Aplicación de demostración autónoma para la atención bibliotecaria. Replica la estructura visual del prototipo de referencia y completa los flujos de colección, catálogo, solicitudes, préstamos y devoluciones usando datos ficticios en el navegador.

Este proyecto vive en `frontend1-BEC`; no modifica ni se conecta al proyecto `WWW`, a un backend, a la nube ni a servicios externos. Los recursos gráficos que usa están incluidos en `public/assets/`.

## Requisitos y ejecución local

- Node.js 20 o posterior.
- pnpm 12 o compatible con el lockfile incluido.
- Chromium de Playwright únicamente para las pruebas de navegador y la captura de evidencias.

En PowerShell o una terminal de Windows:

```powershell
cd C:\Users\gtoma\Desktop\frontend1-BEC
pnpm install --frozen-lockfile
pnpm dev
```

Abre [http://localhost:5173](http://localhost:5173). Para detener el servidor, presiona `Ctrl+C` en la terminal.

### Acceso de demostración

La pantalla inicial es el catálogo público. Pulsa **Iniciar sesión** para entrar como bibliotecario:

- Correo: `bibliotecario@bec.cl`
- Contraseña: `biblioteca`

El ingreso es local y simulado; no valida usuarios con un servicio remoto. El botón **Restablecer datos** del menú principal vuelve al dataset de muestra.

## Flujos y reglas de la simulación

El menú de bibliotecario ofrece cinco áreas:

1. **Administrar colección:** agregar, editar y eliminar libros o materiales multimedia. Cada documento tiene metadatos y ejemplares identificados; el stock se sincroniza con los ejemplares disponibles. No se permite reducirlo por debajo de los ejemplares prestados/reservados ni eliminar documentos con operaciones activas.
2. **Consultar catálogo:** buscar por título o autor y filtrar por categoría y disponibilidad. El catálogo público presenta las portadas incluidas; sus botones de solicitud son informativos, porque las solicitudes se originan en los tótems y se atienden en el área de solicitudes.
3. **Revisar solicitudes:** las solicitudes de muestra avanzan de pendiente a preparación, espera en mesón y préstamo.
4. **Registrar préstamo:** valida el dígito verificador del RUT, comprueba disponibilidad y sanciones vigentes, simula una lectura biométrica y registra uno o más ejemplares en modalidad **en sala** o **a domicilio**. La fecha límite es de 2 horas en sala, 14 días para libros a domicilio y 3 días para multimedia.
5. **Ingresar devolución:** registra el ejemplar, calcula los días de atraso y aplica una sanción de igual duración. El ejemplar pasa a revisión; **Simular avance de +30 minutos** hace que pueda confirmarse su reposición al estante.

Los datos iniciales se leen desde `public/data/demo-library.json`. Las escrituras se conservan en `localStorage` del navegador (clave `bec-biblioteca-demo-v1`), para que las modificaciones sobrevivan a una recarga en el mismo navegador. Una latencia artificial breve permite observar el estado de carga. La sección **Herramientas de simulación** permite forzar un error recuperable en la próxima operación o restaurar el dataset. Los mensajes ofrecen una acción de reintento cuando corresponde.

## Estructura

```text
src/
  App.tsx                   navegación y estado de sesión
  components/Chrome.tsx     cabecera, menú, diálogo y mensajes
  pages/                    catálogo, colección y flujos de atención
  services/domain.ts        reglas puras de RUT, plazos, stock y filtros
  services/libraryService.ts servicio local, persistencia y operaciones
  services/domain.test.ts   pruebas unitarias de dominio
  types/index.ts            tipos de catálogo, ejemplar, solicitud y préstamo
public/
  data/demo-library.json    dataset ficticio
  assets/                   logo, portadas y placeholder locales
tests/e2e/                  pruebas de interacción en Chromium
scripts/capture-evidence.mjs captura reproducible de pantallas
evidence/screenshots/       evidencias de la ejecución validada
```

Tecnologías: React, TypeScript, Vite, CSS, Vitest, Testing Library y Playwright. No hay llamadas a servicios de backend ni dependencias de fuentes web para ejecutar la aplicación.

## Adaptación y accesibilidad

Las capturas y pruebas cubren 390×844, 768×1024, 1024×768 y 1440×900. La cuadrícula de catálogo y formularios cambia a una columna al reducirse el espacio; las tablas administrativas pasan a tarjetas en móvil; los controles se envuelven y mantienen el ancho dentro de la pantalla. La distribución se reorganiza alrededor de 900 px y se compacta para teléfonos alrededor de 640 px.

Los formularios usan etiquetas y validación del navegador; los cambios anuncian su resultado mediante una región `aria-live`. Los diálogos gestionan foco, Escape y navegación con Tab; el foco se dirige a los controles al cambiar de tarea. `Alt+Home` vuelve al inicio de la sesión actual.

## Comprobaciones

```powershell
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm evidence
```

`pnpm test:e2e` inicia Vite en el puerto 4173 y ejecuta seis escenarios en Chromium: catálogo y filtros; ciclo CRUD; solicitud y préstamo; devolución y sanción/reposición; recuperación de error; y ausencia de desbordamiento horizontal en los cuatro tamaños. Para una ejecución inicial de Playwright, instala el navegador si no está presente:

```powershell
pnpm exec playwright install chromium
```

`pnpm evidence` inicia temporalmente Vite en el puerto 4175 y guarda capturas en `evidence/screenshots/`. No sobrescribe datos del usuario: el navegador que utiliza inicia con almacenamiento nuevo. La captura falla explícitamente si detecta errores JavaScript o errores de consola.

## Evidencias de evaluación C1–C9

La pauta original con descriptores, escala y ponderaciones no está incluida en este proyecto. Para facilitar la revisión, estas son áreas de evidencia visibles; deben contrastarse con los nombres exactos de la pauta antes de asignarles una nota.

| Criterio | Evidencia disponible | Estado de verificación |
| --- | --- | --- |
| C1 — Referencia visual | Catálogo, acceso, menú y formularios en `evidence/screenshots/` | Capturado en Chromium |
| C2 — Organización de pantallas | Menú bibliotecario y navegación entre tareas | Probado en E2E |
| C3 — Adaptación a tamaños | Catálogo y menú en 390×844, 768×1024, 1024×768, 1440×900 | Sin overflow en E2E |
| C4 — Colección | Crear, editar y eliminar un documento; actualización del stock | Probado en E2E |
| C5 — Catálogo | Búsqueda, filtros y estados sin resultados | Búsqueda y restablecimiento probados en E2E |
| C6 — Solicitudes | Preparación y transición a atención en mesón | Probado en E2E |
| C7 — Préstamos | RUT, disponibilidad, huella simulada y modalidad | Solicitud y préstamo en sala probados en E2E |
| C8 — Devoluciones | Atraso, sanción y reposición simulada de 30 minutos | Probado en E2E |
| C9 — Calidad técnica | TypeScript, pruebas de dominio, build, reintento y consola durante captura | Consultar resultados de ejecución reportados |

No se inventan calificaciones ni pesos: la pauta no aporta los valores necesarios y una comprobación automatizada no reemplaza la evaluación cualitativa. Al recibir pesos `wᵢ` y una escala oficial, el resultado debe calcularse solo con los criterios verificados: `Σ(wᵢ × notaᵢ) / Σ(wᵢ verificados)`. Los criterios no verificados se marcan **N/E** y quedan fuera tanto del numerador como del denominador. Las capturas de `evidence/screenshots/` y los reportes E2E constituyen los soportes reproducibles; la tabla no pretende sustituir los descriptores originales.

## Alcance de los datos

Los ejemplares, lectores, solicitudes, RUT y fechas son datos de prueba ficticios. El estado se almacena únicamente en el navegador local. No se realiza autenticación real, biometría real, reserva desde catálogo ni operación contra el backend de biblioteca.
