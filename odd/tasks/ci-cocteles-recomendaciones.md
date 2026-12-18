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

## Ajustes solicitados tras revisar la interfaz

El usuario observó poco contraste en modo claro y pidió usar sus cuatro fotos y enlaces de TikTok. También pidió un recomendador con más opciones que pueda incluir más de una botella del mismo producto. Se conserva la rama y la entrega `single-pr`. Previsión adicional: 650–850 líneas de código y pruebas, más cuatro imágenes WebP. Resultado: 696 líneas en tres commits de implementación. El espejo de Engram sigue pendiente por el bloqueo de escritura local.

- [x] T5. Mostrar las cuatro fotos del usuario como fondos WebP con contraste legible en ambos temas y enlaces de video. Se conservan las recetas activas del servicio. Ruta delegada por mapeo y edición de varias fuentes, prueba y assets. La prueba enfocada observó tres tarjetas en vez de las seis esperadas y pasó tras el cambio y el refactor. Contraste mínimo calculado de 5,64:1; queda pendiente verificación en navegador. El build incluyó cuatro WebP (344 936 bytes, 95,7 % de reducción) y excluyó los PNG originales. Commit `4246624`.
- [x] T6. Recomendar cantidades según una meta de botellas y el criterio de ahorro o variedad. Se respetan el presupuesto, las presentaciones comerciales, la disponibilidad por producto y las preferencias existentes. Se conserva el modo anterior para solicitudes sin meta. Ruta delegada por mapeo y edición de API, dominio y pruebas. Seis fallos esperados y 35 pruebas aprobadas después del refactor con dependencias fijadas. El resultado coincidió con búsqueda exhaustiva en 500 escenarios sintéticos acotados. Persiste una advertencia de deprecación de Starlette/httpx. Commit `a7a4a2b`.
- [x] T7. Ofrecer controles de meta y criterio, explicar el resultado y agregar al carrito la cantidad de cada presentación. Ruta delegada por mapeo y edición de vista, cliente API y pruebas. Tres fallos esperados inicialmente y ocho pruebas enfocadas aprobadas. Suite completa: 107 pruebas en 24 archivos. Compilación de servidor y navegador aprobada. Commit `1e97594`.

## Páginas de receta y navegación

El usuario pidió que «Ver preparación» abra una página de receta con foto, ingredientes, pasos y el video como enlace adicional. Blue Citrus y Ron Oro con cítricos comparten el diseño de las tarjetas con foto y admiten fondos futuros. Caña Sour Sureño sale de la sección pública. Los títulos de Cócteles, Recomendaciones y Preguntas Frecuentes adoptan la escala del Catálogo. La navegación principal pierde «Ayuda» y conserva el enlace de Preguntas Frecuentes en el footer.

Alcance autorizado: rutas y presentación públicas del frontend, recetas editoriales originales y pruebas. Entrega `single-pr` en la misma rama. Previsión adicional: 400–520 líneas de código y pruebas. Resultado: 614 líneas en dos commits de implementación, por el reemplazo del listado desplegable, las nuevas páginas, las cuatro recetas y sus pruebas. TDD activo por AGENTS.md. El espejo de Engram sigue pendiente por el bloqueo de escritura local.

- [x] T8. Pasar las recetas a rutas propias y aplicar el mismo diseño de tarjeta a todas. Ruta delegada por mapeo y edición de rutas, listado, detalle, datos y pruebas. Cuatro fallos esperados y cuatro pruebas aprobadas tras el refactor, con cobertura de enlaces, detalle, productos y exclusión pública de Caña Sour Sureño. Los fondos futuros se configuran en `frontend/src/app/features/cocktails/domain/cocktail-recipes.ts`. Commit `055b679`.
- [x] T9. Unificar la escala de los títulos y quitar Ayuda de la navegación principal. Ruta delegada por mapeo y edición de estilos, páginas y navegación. Cinco fallos esperados al inicio y 21 pruebas aprobadas tras el refactor. El enlace directo a `/ayuda` quedó en el footer. La plantilla de Cócteles aplica el estilo en T8. Commit `7ee6848`.

Verificación conjunta: 114 pruebas en 25 archivos, compilación de servidor y navegador, y comprobación del HTML SSR para las cuatro URLs directas de recetas editoriales, fotos, ingredientes, preparación, videos, títulos y navegación. Pendientes la ejecución de CI tras publicación y la visualización con los servicios desplegados. Siguiente paso: el usuario publica la rama cuando lo decida.

## Espaciado, búsqueda y preparación de cócteles

El usuario pidió acercar el espacio antes de los títulos de Recomendaciones y Cócteles al del Catálogo, sumar una forma de encontrar recetas y detallar la preparación de los seis cócteles visibles. Entrega `single-pr` en la misma rama. Previsión adicional: 300–390 líneas de código y pruebas. Resultado: 217 líneas en dos commits de implementación. El espejo de Engram sigue pendiente por el bloqueo de escritura local.

TDD activo por AGENTS.md. Frontend desde `frontend`: `pnpm test --watch=false` y `pnpm run build`. Backend desde `ms-cocktails`: `uv run --locked pytest`.

- [x] T10. Alinear el inicio de Recomendaciones y Cócteles con Catálogo y buscar por nombre, descripción o ingredientes. Ruta delegada por mapeo y edición de dos vistas, lógica de filtrado y pruebas. Un fallo esperado y dos pruebas enfocadas aprobadas tras el refactor, con cobertura de tildes, mayúsculas, búsqueda vacía, limpieza y enlaces. Commit `27c7b98`.
- [x] T11. Ampliar a seis pasos las cuatro recetas editoriales y las de Blue Citrus y Ron Oro con cítricos. Ruta delegada por mapeo y edición de datos, inicialización y pruebas. Cuatro fallos esperados en Angular y tres en Python. Pasaron siete pruebas enfocadas en Angular y las 29 de `ms-cocktails` con dependencias fijadas. La actualización idempotente y la preservación de ediciones administrativas se verificaron con un doble de Mongo. Persiste una advertencia de deprecación de Starlette/httpx. Commit `bed6a37`.

Verificación conjunta: 119 pruebas de frontend, compilación y comprobación del HTML SSR de las cuatro recetas editoriales, el buscador y el espacio superior. Pendientes la ejecución de CI y la observación de la actualización con Mongo desplegado. Siguiente paso: el usuario publica la rama cuando lo decida.
