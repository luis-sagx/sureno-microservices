# CI, cócteles y recomendaciones

Mejorar la lectura y el orden de ejecución de CI, facilitar la exploración de recetas y convertir las recomendaciones en una propuesta de compra concreta según el evento, el presupuesto y las preferencias.

Alcance autorizado: workflow local del repositorio, tarjetas de cócteles, reglas y contrato de recomendaciones, interfaz y carrito existentes. Base en la referencia local `origin/test` (`d245fd0`); rama `feat/ci-cocteles-recomendaciones`, sin upstream configurado.

TDD activo por AGENTS.md. CI: validación local de la estructura y pruebas de infraestructura con `node --test infra/tests/database-provisioning.test.mjs`. Frontend: `pnpm test --watch=false` desde frontend. Backend: `uv run pytest` desde ms-recommendations.

Previsión: 450–530 líneas de cambios, excluidos archivos generados. Entrega `single-pr`: el usuario pidió commits en una sola rama y hará un solo push. Los cuatro commits de implementación sumaron 456 líneas. El comando `gentle-ai` no está disponible para consultar el estado de RDD. Espejo Engram pendiente: el sandbox impide escribir en su almacén local.

- [x] T1. CI secuencial, pasos descriptivos y pruebas de recomendaciones. Ruta delegada por preparación y coordinación de los jobs. La validación local falló primero por `fail-fast: false` y luego pasó para dependencias, eventos, fallo y cancelación. Pasaron tres pruebas de infraestructura. CI alojado pendiente. Commit `82c998c`.
- [x] T2. Tarjetas de cócteles expandibles con imágenes de productos disponibles y detalle de receta accesible. Ruta delegada por mapeo y edición de plantilla, componente y prueba. La prueba falló por ausencia del control de expansión y pasó tras verificar estado cerrado, detalle al expandir y productos relacionados. Compilación conjunta aprobada. Commit `e173e38`.
- [x] T3. Clasificar recomendaciones por evento, presupuesto, categoría preferida y presentación. Exponer el mejor pedido y su motivo sin romper el contrato existente. Ruta delegada por mapeo y edición de reglas, API y pruebas. Seis fallos esperados inicialmente, 28 pruebas aprobadas con Python 3.12 y dependencias fijadas tras el refactor. Advertencia de deprecación de Starlette/httpx. Commit `471a4cf`.
- [x] T4. Capturar preferencias, destacar el mejor pedido y permitir agregar sus artículos al carrito. Ruta delegada por mapeo y edición de API del cliente, vista y pruebas. Dos fallos esperados al principio y siete pruebas enfocadas aprobadas. Suite completa de frontend: 106 pruebas aprobadas en 24 archivos. Compilación SSR y navegador aprobada. Commit `3859648`.

Pendientes: ejecución de GitHub Actions tras publicación y prueba integrada de compra con los servicios desplegados. El intento aislado de instalar dependencias de Python sin red falló por falta de uvloop en caché. La verificación con el entorno autorizado y dependencias fijadas pasó.

Siguiente paso: el usuario publica la rama de funcionalidad cuando lo decida. La referencia explícita para el push es `HEAD:refs/heads/feat/ci-cocteles-recomendaciones`.
