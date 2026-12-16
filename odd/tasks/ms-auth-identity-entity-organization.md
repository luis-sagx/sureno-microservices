# Organización conceptual de entidades en ms-auth

## Objetivo

Hacer más clara en el código la separación entre Persona, Usuario y Rol, siguiendo la organización conceptual de `Sureno_persona`, sin cambiar el modelo de datos ni el comportamiento de autenticación.

## Problema y motivo

Las entidades `Person`, `AppUser`, `Role` y `UserRole` están juntas en `identity/entities/`. El esquema ya relaciona Persona con Usuario por `person_id` y los roles mediante `UserRole`, pero la estructura de archivos no resalta esos conceptos.

## Alcance autorizado

- Reagrupar las entidades de Persona, Usuario y Rol por concepto dentro de `ms-auth/src/identity`.
- Actualizar imports y wiring necesarios, manteniendo nombres de clases, nombres de tabla, columnas y lógica.
- Añadir o ajustar pruebas solo para cubrir la reorganización sin alterar el comportamiento.
- Crear un commit de trabajo en `feat/ms-auth-persona-rol-usuario`.

## Restricciones

- No cambiar esquema, migraciones, contratos HTTP ni reglas de negocio.
- Mantener arquitectura hexagonal y los nombres de entidades.
- No alterar los archivos preexistentes sin seguimiento del usuario.
- TDD obligatorio: prueba enfocada RED, cambio mínimo GREEN y refactor con prueba verde.

## Configuración de pruebas

- Modo: habilitado por instrucciones del repositorio (`AGENTS.md`).
- Runner: Vitest (`ms-auth/package.json`, script `test`).
- Verificaciones aplicables: prueba enfocada/relevante de `ms-auth` y `pnpm --dir ms-auth build`.

## Plan y progreso

Ruta: delegated direct. Evidencia del disparador: la reorganización afecta entidades, módulo Nest y repositorio (4+ archivos); el usuario pidió una reorganización conceptual de código. Forecast aproximado: 100–180 líneas editadas; estrategia de entrega: `ask-on-risk`.

- [x] T1 — Reagrupar entidades por Persona, Usuario y Rol, actualizar imports y verificar sin cambios de comportamiento.

## Criterios de aceptación

- La estructura permite localizar claramente Persona, Usuario y Rol.
- El registro y asignación de roles conserva su comportamiento y mapping existente.
- Pruebas y build aplicables pasan; la evidencia queda registrada.
- El task se cierra con un commit identificado en esta rama.

## Evidencia y siguiente paso

- Rama creada desde `dev`: `feat/ms-auth-persona-rol-usuario`.
- La exploración con CodeGraph confirma entidades existentes y referencias principales en `app.module.ts` y `typeorm-identity.repository.ts`.
- Engram mirror: pending; `engram save` no pudo acceder a `/home/luissagnay/.engram/.instance-id.lock` en este entorno de solo lectura.
- TDD: la nueva prueba `person.entity.spec.ts` falló antes del movimiento por la ruta de módulo inexistente (RED) y pasó tras reorganizar (GREEN).
- Verificación: `pnpm --dir ms-auth exec vitest run src/identity/entities/person/person.entity.spec.ts src/identity/typeorm-identity.repository.spec.ts` — 2 archivos, 5 pruebas aprobadas.
- Verificación: `pnpm --dir ms-auth build` — aprobado.
- Suite amplia con `pnpm --dir ms-auth test`: 49 pruebas aprobadas y 10 omitidas; dos suites no iniciaron porque no estaba configurado `AUTH_SESSION_SECRET` (fallo ambiental, no relacionado con el cambio).
- Reorganización aplicada: `Person` en `entities/person/`, `AppUser` en `entities/user/`, `Role` y `UserRole` en `entities/role/`; se conservaron mappings y lógica.
- Commit de trabajo: `3a69331` (`refactor(ms-auth): group identity entities by concept`).
- Siguiente paso: sincronizar el espejo Engram cuando el directorio de memoria permita escritura; la implementación está cerrada localmente.
