# Carrito lateral en la tienda

Registro de trabajo en `odd/tasks/cart-drawer.md`.

## Objetivo y alcance autorizado

Sustituir la pestaña «Carrito» de la navegación principal por un icono que abra un panel lateral, tomando como referencia el proyecto local `sureno`. El botón debe estar disponible en móvil y escritorio. El panel debe permitir consultar y gestionar el mismo carrito que ofrece `/carrito`, cuyos enlaces existentes se conservan.

El panel se abre desde la derecha, permite cerrar con el botón, Escape o el fondo, y se cierra al navegar. La vista del carrito se carga al abrir. Se omite el contador en el icono porque el carrito actual se cotiza en el servidor y no dispone de un estado compartido para el total de artículos.

## Ejecución y entrega

- TDD habilitado por `AGENTS.md`. Angular/Vitest se ejecutó desde `frontend` con `pnpm test --watch=false --include=src/app/core/shell/app.spec.ts` y `pnpm test --watch=false`. Compilación con `pnpm build`.
- Estrategia `ask-on-risk` (predeterminada). Previsión inicial de 300 líneas. El commit funcional suma 375 líneas de diff escritas a mano.
- Base `2248a45`; rama `feat/cart-drawer`. RDD no verificable localmente porque `gentle-ai` no está en el PATH.

## Tareas

- [x] CART-01. Botón y panel lateral que reutilizan la vista del carrito y se mantienen sincronizados con `/carrito`. Ruta directa delegada por el mapeo de cuatro o más archivos y los cambios en el shell y la vista del carrito. RED confirmó la pestaña anterior, una lectura prematura al reabrir durante la eliminación y la falta de actualización de la página. GREEN confirmó 21 pruebas enfocadas y 125 en toda la suite. Pasaron la compilación de 12 rutas y `git diff --check`. Chromium a 1440 × 900 y 390 × 844 confirmó el panel y su cierre. Se verificaron la recotización y el registro de pedido con API simulada. Commit `270be0d`.

## Próximo paso

Verificación local completada en `feat/cart-drawer`. La validación en navegador usó respuestas simuladas de la API.
