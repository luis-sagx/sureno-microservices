# Cobertura unitaria de ms-auth

Objetivo autorizado: superar el 90% de cobertura unitaria de líneas sobre todo `ms-auth/src`, sin ejecutar las suites de integración en la medición. Mantener el comportamiento de producción.

- [x] COV-1. Cubrir rutas de aplicación, persistencia, seguridad y adaptadores que carecían de pruebas. Ruta delegada: la implementación y el mapeo abarcaron más de cuatro archivos. Mínimo de 80% de líneas confirmado con el alcance original, lint aprobado y evidencia en el commit `5cafa07`.
- [x] COV-2. Cubrir comportamiento pendiente y superar el 90% de líneas con el mismo alcance. Ruta delegada: el análisis y la implementación abarcaron varias capas y cinco archivos. Vitest, lint y la comprobación del diff pasaron. Commit `4473a3a`.

Medición inicial: 49 pruebas aprobadas, 243/480 líneas (50.62%). Ejecutor: Vitest con V8, desde `ms-auth`:

```sh
pnpm test:cov --exclude src/identity-registration.spec.ts --exclude src/identity-session.spec.ts --coverage.include='src/**/*.ts' --coverage.exclude='src/**/*.spec.ts' --coverage.reporter=text-summary --coverage.reportsDirectory=/tmp/sureno-ms-auth-unit-coverage --coverage.thresholds.lines=90.01
```

TDD habilitado por AGENTS.md para cambios de comportamiento. Este alcance agrega pruebas al comportamiento existente, por lo que la brecha de cobertura inicial es la evidencia de partida y no se requiere inventar una falla de comportamiento.

Resultado de COV-1: 98 pruebas en 14 archivos, con 83.54% de líneas (401/480), 81.81% de sentencias, 77.66% de ramas y 85.29% de funciones. Vitest pasó con el mínimo de 80% de líneas habilitado. Lint y `git diff --check` pasaron. Las suites de integración quedan fuera de la medición.

Resultado de COV-2: 110 pruebas en 17 archivos, con 93.12% de líneas (447/480), 91.10% de sentencias, 80.58% de ramas y 92.15% de funciones. El umbral de 90.01% de líneas pasó con el mismo alcance. Se probaron contratos de migración, dependencias del módulo y rutas de registro. Las suites de integración quedan fuera de la medición.

Entrega: commits en `chore/ms-auth-unit-coverage`. El usuario confirmó que gestionará los PR y pidió subir la rama. COV-1 añadió 659 líneas de pruebas. COV-2 añade 322 líneas de cambio, con 321 adiciones y una eliminación. Siguiente paso: publicar la rama.

Mirror Engram: pendiente. El entorno rechazó la escritura en el almacén local de Engram.
