# Expensas Cobal & Clari

App para el celular (PWA instalable) que calcula cada mes cómo dividir las expensas entre Cobal y Clari según sus ingresos netos. Funciona sin internet y guarda todo en el propio celular.

## Qué hace

- **Inicio**: mes, cotización del dólar MEP (compra), ingresos y gastos de cada uno (se pueden agregar, renombrar y borrar conceptos en $ o USD), total de expensas y quién pagó. Botón **Calcular expensas**.
- **Resultados**: la transferencia final bien grande, el reparto, y el desglose completo de cada persona. Botones **Compartir resumen** (menú nativo del celular / WhatsApp) y **Copiar resumen**.
- **Historial**: todos los meses guardados. Abrir, editar, eliminar (con confirmación) y **duplicar** un mes como base del siguiente (el original no se toca).
- **Comparaciones**: evolución de los porcentajes, de los ingresos netos y de las expensas, más una tabla.
- **Configuración**: instalar, exportar/importar copia de seguridad, reglas de cálculo, cargar datos de ejemplo, borrar historial.

Lo cargado en Inicio se guarda solo a medida que escribís: si cerrás la app no se pierde.

## Reglas de cálculo

1. Ingresos netos = ingresos en $ + ingresos en USD × MEP − gastos en $ − gastos en USD × MEP.
2. Baulera y cochera son ingresos de Clari (se suman a sus ingresos, nunca se restan de las expensas).
3. Participación = neto de cada uno ÷ (neto Cobal + neto Clari) × 100.
4. Parte de expensas = total × participación.
5. Se calcula con decimales exactos (sin errores de coma flotante) y se redondea solo al final. Porcentajes y partes siempre cierran al centavo: si sobra 1 centavo, va a quien tenía la fracción más grande.
6. Quien no pagó le transfiere su parte a quien pagó el 100%. (El motor ya soporta pagos parciales de ambos para una versión futura.)

Prueba de aceptación (datos de ejemplo precargados): Cobal neto $ 3.750.508,36 (53,83 %, $ 183.439,64) · Clari neto $ 3.216.839,20 (46,17 %, $ 157.337,55) · Clari le transfiere a Cobal **$ 157.337,55**.

## Correrla en una computadora

Necesitás [Node.js](https://nodejs.org) 20 o más nuevo.

```bash
cd expensas-cobal-clari
npm install
npm run dev        # abre la app en http://localhost:5173 (modo desarrollo)
npm test           # pruebas de cálculo, historial y copias
npm run build      # genera la versión final en la carpeta dist/
npm run preview    # sirve esa versión final en http://localhost:4173
npm run e2e        # (con preview corriendo) prueba completa en navegador: cálculo, historial, offline, instalación
```

## Publicarla en internet (gratis, con HTTPS)

Para instalarla en el celular tiene que estar publicada en una dirección `https://`. Recomendado: **Vercel**.

### Vercel (recomendado)
1. Entrá a https://vercel.com y creá una cuenta con tu GitHub.
2. **Add New → Project** → elegí el repositorio.
3. En **Root Directory** poné `expensas-cobal-clari`. El resto lo detecta solo (Vite, `npm run build`, carpeta `dist`).
4. **Deploy**. Te da una dirección tipo `https://expensas-cobal-clari.vercel.app`.
5. Cada vez que se suba un cambio al repositorio, Vercel publica la versión nueva sola. La app instalada muestra el aviso “Hay una versión nueva → Actualizar”. **El historial no se borra al actualizar.**

### Netlify (alternativa)
Igual que Vercel: **Add new site → Import from Git**, *Base directory* `expensas-cobal-clari`. Ya incluye `netlify.toml`.

> GitHub Pages no se recomienda acá: la app está pensada para publicarse en la raíz del dominio, y en repositorios privados Pages es pago.

## Instalarla en el celular

### iPhone (Safari)
1. Abrí la dirección de la app en **Safari** (tiene que ser Safari).
2. Tocá el botón **Compartir** (el cuadrado con la flecha para arriba).
3. Bajá y tocá **“Agregar a pantalla de inicio”**.
4. Dejá el nombre “Expensas” y tocá **Agregar**.
5. Abrila desde el ícono: se abre a pantalla completa, sin la barra del navegador.

### Android (Chrome)
1. Abrí la dirección en **Chrome**.
2. Tocá el menú **⋮** (arriba a la derecha) → **“Instalar aplicación”** (o “Agregar a la pantalla principal”). También podés ir a **Configuración → Instalar** dentro de la app.
3. Confirmá **Instalar**. Aparece el ícono con las demás apps.

Después de abrirla una vez con internet, funciona sin conexión (cargar, calcular, ver historial). Lo único que necesita internet es “Consultar cotización en internet” y bajar actualizaciones.

## Copias de seguridad

Los datos viven **solo en cada celular** (no se sincronizan entre el de Cobal y el de Clari).

- **Exportar**: Configuración → **Exportar copia**. Se descarga un archivo `expensas-cobal-clari-backup-AAAA-MM-DD.json`. Guardalo en Drive, iCloud o mandátelo por mail/WhatsApp.
- **Importar**: Configuración → **Importar copia** → elegí el archivo. La app lo revisa antes (que sea de esta app, que los importes sean válidos, que los cálculos cierren). Si algo está mal, no importa nada y te dice qué. Los meses que ya existan se reemplazan por los del archivo (te avisa antes).
- **Pasar los datos al otro celular**: exportás en uno e importás en el otro.

Ojo: en iPhone, si borrás la app de la pantalla de inicio, se borran sus datos. Exportá una copia antes.

## Cotización automática

El botón “Consultar cotización en internet” consulta el dólar MEP (bolsa) en **DolarApi.com**. Muestra fuente, fecha y hora del dato, y vos decidís si usarlo o mantener el tuyo. Nunca reemplaza nada sin preguntar.

## Estructura

```
expensas-cobal-clari/
├─ index.html              metadatos iOS/Android y pantallas de inicio (splash)
├─ vite.config.ts          configuración PWA (manifest.json + service worker)
├─ public/                 íconos y splash (se regeneran con `npm run icons`)
├─ src/
│  ├─ lib/calc.ts          motor de cálculo (reglas)
│  ├─ lib/money.ts         lectura y formato de importes ($ 1.234.567,89)
│  ├─ lib/db.ts            guardado local (IndexedDB)
│  ├─ lib/backup.ts        exportar / validar / importar copias
│  ├─ lib/share.ts         resumen para WhatsApp
│  ├─ lib/rate.ts          consulta de cotización
│  ├─ components/          campos, listas de conceptos, resultados, gráficos
│  └─ screens/             Inicio, Historial, Comparaciones, Configuración
└─ tests/                  pruebas automáticas
```
