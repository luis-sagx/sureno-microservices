import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const read = (path) => {
  const file = fileURLToPath(new URL(path, import.meta.url));
  assert.ok(existsSync(file), `required setup artifact is missing: ${path}`);
  return readFileSync(file, 'utf8');
};

test('local Compose provisions isolated databases for seven microservices and their Python runtimes', () => {
  const compose = read('../../compose.yaml');
  const postgresInit = read('../postgres/init/10-create-databases.sh');
  const mongoInit = read('../mongo/init/10-create-databases.js');
  const envExample = read('../../.env.example');

  for (const service of ['postgres', 'mongo']) {
    assert.match(compose, new RegExp(`^\\s{2}${service}:`, 'm'));
    assert.match(compose, new RegExp(`${service}[-_](?:data|init)`));
  }

  for (const name of ['auth', 'catalog', 'orders', 'prices']) {
    assert.match(postgresInit, new RegExp(`\\b${name}_db\\b`));
    assert.match(postgresInit, new RegExp(`\\b${name}_app\\b`));
    assert.match(envExample, new RegExp(`^${name.toUpperCase()}_DB_PASSWORD=`, 'm'));
  }
  assert.match(postgresInit, /REVOKE CONNECT ON DATABASE/);
  assert.match(postgresInit, /GRANT CONNECT ON DATABASE/);

  for (const name of ['recommendations', 'cocktails', 'chatbot']) {
    assert.match(mongoInit, new RegExp(`\\b${name}_db\\b`));
    assert.match(mongoInit, new RegExp(`\\b${name}_app\\b`));
    assert.match(envExample, new RegExp(`^${name.toUpperCase()}_DB_PASSWORD=`, 'm'));
  }

  for (const name of ['recommendations', 'cocktails', 'chatbot']) {
    assert.match(compose, new RegExp(`^\\s{2}${name}:`, 'm'));
    assert.match(compose, new RegExp(`context: ./ms-${name}`));
    read(`../../ms-${name}/Dockerfile`);
    assert.match(compose, new RegExp(`${name}_db`));
  }

  assert.ok((compose.match(/healthcheck:/g) ?? []).length >= 2);
  assert.match(compose, /pg_isready/);
  assert.match(compose, /mongosh/);
  assert.match(compose, /^\s{2}orders:/m);
  assert.match(compose, /context: \.\/ms-orders/);
  read('../../ms-orders/Dockerfile');
  assert.match(compose, /ORDERS_DB_HOST: postgres/);
  assert.match(compose, /^\s{2}frontend:/m);
  assert.match(compose, /context: \.\/frontend/);
  read('../../frontend/Dockerfile');
  assert.match(read('../../frontend/proxy.docker.conf.json'), /http:\/\/recommendations:8000/);
});

test('database startup instructions document the local initialization workflow', () => {
  const readme = read('../../README.md');
  assert.match(readme, /docker compose up/i);
  assert.match(readme, /\.env\.example/);
  assert.match(readme, /auth_db/);
  assert.match(readme, /recommendations_db/);
  assert.match(readme, /chatbot_db/);
});

test('Compose runs the existing NestJS APIs and routes the app traffic over its internal network', () => {
  const compose = read('../../compose.yaml');
  const proxy = read('../../frontend/proxy.docker.conf.json');
  const angular = read('../../frontend/angular.json');

  const services = [
    { name: 'auth', context: './ms-auth', dbHost: 'AUTH_DB_HOST', hostPort: 3001 },
    { name: 'catalog', context: './ms-catalog', dbHost: 'CATALOG_DB_HOST', hostPort: 3002 },
    { name: 'prices', context: './ms-price', dbHost: 'PRICES_DB_HOST', hostPort: 3004 },
  ];

  for (const service of services) {
    assert.match(compose, new RegExp(`^\\s{2}${service.name}:`, 'm'));
    assert.match(compose, new RegExp(`context: ${service.context}`));
    assert.match(compose, new RegExp(`${service.dbHost}: postgres`));
    assert.match(compose, new RegExp(`\\$\\{${service.name.toUpperCase()}_PORT:-${service.hostPort}}:3000`));
    assert.match(proxy, new RegExp(`http://${service.name}:3000`));
    read(`../../${service.context.slice(2)}/Dockerfile`);
  }

  assert.match(compose, /AUTH_SESSION_SECRET: \$\{AUTH_SESSION_SECRET/);
  assert.match(compose, /AUTH_SERVICE_URL: http:\/\/auth:3000/);
  assert.match(compose, /CATALOG_SERVICE_URL: http:\/\/catalog:3000/);
  assert.match(compose, /PRICING_SERVICE_URL: http:\/\/prices:3000/);
  assert.match(compose, /service_healthy/);
  assert.match(angular, /"allowedHosts": \["localhost", "127\.0\.0\.1"\]/);
});
