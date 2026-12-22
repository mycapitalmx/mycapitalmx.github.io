# Reglas para Claude en la app MY CAPITAL

Lee también CONTEXTO.md (historia y decisiones del proyecto).

## Quién pide el cambio
- Los socios directores son Joseph Attia, Gabriel Hanono y Benjamin Hanono. Los tres pueden pedir cualquier cambio.
- Cada commit se firma con el nombre de quien lo pidió, para que salga en "Historial de cambios → Cambios a la app":
  `git -c user.name="<Nombre del socio> (con Claude)" -c user.email="noreply@anthropic.com" commit -m "<qué cambió, en español>"`
- El mensaje del commit dice en español simple qué cambió (lo leen los socios en la app).

## Dónde vive
- Repositorio: mycapitalmx/mycapitalmx.github.io (organización de los socios). La app está en la raíz y se publica sola en https://mycapitalmx.github.io con GitHub Pages al hacer push a main.
- Base de datos y login: Supabase, proyecto `mycapital`. Las migraciones están en sql/.

## Antes de publicar
- `node test.js` y `node suite.js` deben pasar.
- Probar la pantalla cambiada a 390 px (iPhone), 768 px y 1024 px (iPhone plegable abierto) sin desbordes ni errores.
- Subir la versión: cambiar `version.txt` y el `?v=` de `index.html` al mismo número (AAAAMMDDHHMM).

## Nunca
- Subir datos reales de inversionistas, montos, cuentas o contratos a este repositorio: es público. Los datos viven en la base de Supabase.
- Ejecutar transferencias bancarias o pagos reales.
- Presentar como terminado algo que no funciona.

## Reglas del negocio vigentes
- Segunda firma apagada: cualquier director captura y autoriza. Cada cambio de datos queda en la tabla docs_history (trigger en la base) y se ve y deshace en "Historial de cambios".
- Dinero siempre en centavos enteros (engine.js), nunca con decimales flotantes.
