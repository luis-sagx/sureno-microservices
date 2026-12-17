# Precios por presentación en el catálogo

Objetivo autorizado: implementar la propuesta de UX para comparar precios en el catálogo y elegir la presentación en el detalle, según RF-06, RF-10, RF-13 y RF-14. La consulta y las opciones respetan el perfil autorizado.

Entrega `ask-on-risk`, estimación inicial de 240 líneas editadas. El cambio verificado suma 450 líneas de código y pruebas debido al reemplazo del selector en ambas vistas y la cobertura de precios por lote. Rama `feat/catalog-presentation-prices`, desde `dev` (`a0338dd`).

- [ ] CP-01. Mostrar cada precio público aplicable por separado en la tarjeta, con estado individual y sin selector. Mostrar solo caja y tarifa comercial a negocios aprobados. En el detalle, mostrar opciones visibles de selección única para particulares y el formato fijo para negocios. Conservar el enlace al detalle y la indicación de disponibilidad.

Ruta CP-01: directa delegada. El alcance requiere explorar listado, detalle, plantillas y pruebas, y modificar más de dos archivos no triviales. TDD obligatorio por AGENTS.md. Runner Angular/Vitest con `pnpm test --watch=false` desde `frontend`. Verificar RED, GREEN, refactor, suite completa, compilación y `git diff --check`.

Evidencia CP-01: RED en siete comprobaciones enfocadas y RED adicional para recotizar la misma caja al cambiar de perfil. Después de GREEN y refactor, pasaron las 82 pruebas del frontend, la compilación de producción y `git diff --check`. Verificación local en Chrome a 360 y 1280 px con API simulada: ambos precios, disponibilidad, navegación al detalle y selección por teclado. La primera ejecución en Chrome requirió permiso de sandbox. La primera comprobación de disponibilidad con Chrome usó un dato de prueba incoherente y pasó al corregirlo.

RDD: estado nativo no disponible porque `gentle-ai` no está en PATH. No se ejecutó revisión nativa.

Siguiente paso: registrar la estrategia de entrega solicitada al usuario y crear el commit local.
