# Evidencia de entregables — rama `dev-jeff`


Fecha de revisión: 2026-12-16

Este documento resume el estado comprobable de los entregables del trabajo en equipo. La pila completa ya arranca en Compose y pasó comprobaciones HTTP de salud; esto no sustituye una validación de aceptación con usuarios ni un recorrido de compra completo autenticado.

## Estado de los entregables

| Entregable | Evidencia disponible | Estado |
| --- | --- | --- |
| Avance de al menos 80% de la propuesta | RF-01 a RF-24 se implementan en los servicios existentes y en los cambios de esta rama, pero la propuesta no define una fórmula ni ponderaciones para medir avance global. No es correcto declarar un porcentaje global verificable sin esa base. | Avance funcional amplio; porcentaje global pendiente de acordar y respaldar. |
| Análisis estático, pruebas unitarias e integración de MS01 | Oxlint; 49 pruebas unitarias en 9 archivos; 10 pruebas de integración con PostgreSQL; compilación NestJS. | Verificado. |
| Funcionamiento de MS02 | Oxlint; 9 pruebas unitarias; 4 pruebas de API con PostgreSQL; compilación NestJS. | Verificado a nivel de servicio y base de datos. |
| Funcionamiento de MS03 | 10 pruebas unitarias; 3 pruebas e2e de API y persistencia PostgreSQL; análisis estático; compilación NestJS. Se añadió el flujo de carrito, compra, seguimiento y administración de pedidos, con historial y control de transiciones. | Verificado a nivel de servicio y base de datos. Las dependencias remotas se simularon en las pruebas e2e. |

## Cambios funcionales incluidos

- **MS03 Pedidos:** servicio NestJS con PostgreSQL; carrito, checkout, historial, cola administrativa, validación de identidad/producto/precio mediante MS01, MS02 y MS04, snapshots de precio y producto, y auditoría de cambios de estado.
- **Frontend de pedidos:** páginas de carrito e historial/cola, acciones para agregar productos, rutas y proxy hacia MS03.
- **MS01, MS02 y MS04:** Dockerfiles y servicios Compose agregados para ejecutar autenticación, catálogo y precios con sus bases PostgreSQL. MS04 aplica migración y carga de referencia al iniciar.
- **MS05 Recomendaciones, MS06 Cócteles y MS07 Chatbot:** servicios Python con FastAPI y MongoDB, con sus interfaces frontend y configuración de Compose.
- **Compose e infraestructura:** los siete microservicios, bases de datos y frontend arrancaron. Los healthchecks de todos los contenedores pasaron; las rutas HTTP de la aplicación y APIs respondieron desde el host.
- **Cobertura de requisitos:** existe funcionalidad en el código para los RF-01..RF-24. Esta correspondencia funcional no sustituye la revisión individual de aceptación de cada requisito ni demuestra por sí sola que la propuesta completa haya alcanzado 80%.

## Resultados de validación

| Componente | Comando/alcance | Resultado |
| --- | --- | --- |
| MS01 Auth | `oxlint --type-aware src/ test/`; Vitest excluyendo los dos archivos de integración; integración con PostgreSQL; `nest build` | Estático OK; 49 unitarias OK; 10 integración OK; compilación OK. |
| MS02 Catálogo | Oxlint; Vitest unitario; prueba de API con PostgreSQL; `nest build` | Estático OK; 9 unitarias OK; 4 integración OK; compilación OK. |
| MS03 Pedidos | Oxlint; Vitest; e2e con PostgreSQL; `nest build` | Estático OK; 10 unitarias OK; 3 e2e OK; compilación OK. |
| MS04 Precios | Oxlint; `nest build`; Vitest | Estático y compilación OK; 36 de 36 pruebas OK después de activar pnpm 11.9.0 y permitir el build de `esbuild`. |
| MS05–MS07 Python | Pruebas unitarias ejecutadas en la revisión previa de esta rama | MS05: 5 OK; MS06: 4 OK; MS07: 4 OK. |
| Frontend | Compilación de tipos Angular `ngc --noEmit` | OK. El runner de pruebas Angular no pudo ejecutarse con Node 24.4.1; la CLI requiere una versión mínima superior. |
| Infraestructura | `node --test infra/tests/database-provisioning.test.mjs`; Compose config; `git diff --check` | 3 pruebas OK; configuración Compose válida; diff limpio. |
| Stack Compose | `docker compose --env-file .env.example up --build -d`; `docker compose --env-file .env.example ps`; comprobaciones HTTP de frontend y siete APIs | Las imágenes compilaron; los diez contenedores quedaron `healthy`; frontend, Auth, Catálogo, Pedidos, Precios, Recomendaciones, Cócteles y Chatbot respondieron HTTP 200. MS04 aplicó migraciones y cargó los 11 productos de referencia. |

## Pendientes para cerrar la evidencia académica

1. Acordar con el equipo cómo se calcula el porcentaje de avance de la propuesta (requisitos, entregables o ponderación) y adjuntar una matriz con evidencia por requisito. El código cubre RF-01..RF-24, pero ese dato no se debe convertir automáticamente en porcentaje global.
2. Ejecutar una prueba de aceptación de negocio autenticada desde el frontend: registro/inicio de sesión, catálogo y precios, carrito, checkout y seguimiento; además, comprobar las acciones de recomendaciones, cócteles y chatbot. La comprobación actual valida el arranque y el enrutamiento HTTP, pero no completa esos recorridos con credenciales reales. Las pruebas e2e de MS03 simulan sus servicios remotos.
3. Ejecutar el runner de pruebas frontend con una versión compatible de Node.
4. Resolver la diferencia de regla comercial en los documentos: RF-14 y el alcance indican compra B2C mínima de USD 20, mientras HU-06 menciona USD 10. MS03 aplica USD 20 conforme a RF-14; el equipo debe confirmar y unificar la documentación.
5. Adjuntar capturas/logs de ejecución y la evidencia estática/unitaria/integración solicitada al informe final del equipo.

## Comandos de referencia

Los comandos se ejecutan desde el directorio del servicio correspondiente:

```sh
./node_modules/.bin/oxlint --type-aware src/ test/
./node_modules/.bin/vitest run
./node_modules/.bin/nest build
```

Para Compose y las pruebas de provisión, desde la raíz:

```sh
docker compose --env-file .env.example config --quiet
node --test infra/tests/database-provisioning.test.mjs
```
