# Cobertura unitaria de ms-auth

Objetivo autorizado: ampliar las pruebas unitarias de ms-auth hasta alcanzar al menos 80% de cobertura de líneas sobre todo `ms-auth/src`, sin ejecutar las suites de integración en la medición. Mantener el comportamiento de producción.

- [x] COV-1. Cubrir rutas de aplicación, persistencia, seguridad y adaptadores que carecían de pruebas. Ruta delegada: la implementación y el mapeo abarcaron más de cuatro archivos. Mínimo de 80% de líneas confirmado con el alcance original, lint aprobado y evidencia en el commit `5cafa07`.

Medición inicial: 49 pruebas aprobadas, 243/480 líneas (50.62%). Ejecutor: Vitest con V8, desde `ms-auth`:

```sh
pnpm test:cov --exclude src/identity-registration.spec.ts --exclude src/identity-session.spec.ts --coverage.include='src/**/*.ts' --coverage.exclude='src/**/*.spec.ts' --coverage.reporter=text-summary --coverage.reportsDirectory=/tmp/sureno-ms-auth-unit-coverage --coverage.thresholds.lines=80
```

TDD habilitado por AGENTS.md para cambios de comportamiento. Este alcance agrega pruebas al comportamiento existente, por lo que la brecha de cobertura inicial es la evidencia de partida y no se requiere inventar una falla de comportamiento.

Resultado de COV-1: 98 pruebas en 14 archivos, con 83.54% de líneas (401/480), 81.81% de sentencias, 77.66% de ramas y 85.29% de funciones. Vitest pasó con el mínimo de 80% de líneas habilitado. Lint y `git diff --check` pasaron. Las suites de integración quedan fuera de la medición.

Entrega: commits locales en `chore/ms-auth-unit-coverage`. El usuario confirmó que gestionará los PR. La estimación inicial fue de unas 400 líneas. El commit añade 659 líneas de pruebas para casos de identidad, HTTP, persistencia y seguridad, con datos de prueba y aserciones legibles. Siguiente paso: el usuario gestiona la publicación de la rama.

Mirror Engram: pendiente. El entorno rechazó la escritura en el almacén local de Engram.
