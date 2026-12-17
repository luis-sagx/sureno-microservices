# Actualización del resultado del registro

Archivo: `odd/tasks/signup-rendering.md`.

Objetivo autorizado: que el registro cree la cuenta y muestre el resultado de la solicitud sin quedarse en “Enviando…”.

El POST local mediante el proxy y directamente a ms-auth devolvió el 400 esperado para datos vacíos. Angular arranca sin Zone.js y el componente cambia campos normales al recibir la respuesta. La prueba de timeout previa fuerza el render manualmente, así que no detecta un fallo de actualización automática.

Entrega: `ask-on-risk`, estimación inferior a 100 líneas, 30 líneas de código y pruebas en el commit. TDD habilitado por AGENTS.md. Ejecutor desde `frontend`: `./node_modules/.bin/ng test --watch=false --include='src/app/features/auth/pages/signup.page.spec.ts'`.

- [x] SIGNUP-1 — Reproducir el fallo con una respuesta asíncrona y comprobar que el éxito y el timeout se muestran sin forzar el render. Corregir la actualización de vista preservando validación, rutas y límite de espera. Ruta delegada directa: mapeo de Angular, página, estados y pruebas, y escritor para componente y spec.

- RED: Chrome recibió un 201 simulado sin mostrar la confirmación. La prueba de éxito asíncrono falló antes de editar el componente.
- GREEN: 19 pruebas enfocadas aprobadas y `git diff --check` correcto. La compilación inicialmente falló por el sandbox al abrir un puerto local y pasó con la autorización correspondiente.
- Validación local: se reconstruyó solamente el contenedor frontend. Chrome creó una cuenta ficticia mediante la API real (201), mostró la confirmación e inició sesión con esa cuenta (201).
- Commit de trabajo: `26f3bc8`. Revisión nativa sin ejecutar, el CLI `gentle-ai` no está disponible.

Siguiente paso: recargar la página de registro en el navegador que tenía la versión anterior.
