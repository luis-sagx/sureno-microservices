# Aprobación comercial solo para B2B

Archivo: `odd/tasks/b2b-commercial-approval.md`.

El backend crea una solicitud comercial solo para B2B. El formulario de registro muestra referencias a aprobación comercial también en Cliente particular y puede dar a entender que B2C pasa por ese proceso.

Alcance autorizado: mostrar instrucciones de aprobación comercial solo al seleccionar Negocio B2B y conservar la verificación de identidad y el requisito común de mayoría de edad.

Entrega `ask-on-risk`, previsión menor de 100 líneas. TDD habilitado por AGENTS.md. Ejecutor desde `frontend`: `./node_modules/.bin/ng test --watch=false --include='src/app/features/auth/pages/signup.page.spec.ts'`.

- [x] B2B-1 — Comprobar que el formulario distingue ambos tipos al abrir y alternar las pestañas. Ruta delegada directa: mapeo de registro, persistencia, revisión y vista; escritor para plantilla y prueba de comportamiento.

- RED: la prueba reprodujo el aviso comercial en la pestaña B2C inicial.
- GREEN: 20/20 pruebas enfocadas aprobadas, compilación de producción y `git diff --check` correctos. Se reconstruyó el frontend local.
- Commit `d6441cb`, 43 líneas de cambios. Revisión nativa sin ejecutar por falta del CLI `gentle-ai`.

Siguiente paso: recargar la página de registro local.
