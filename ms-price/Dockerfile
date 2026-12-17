FROM node:24-alpine

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack pnpm install --frozen-lockfile

COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN corepack pnpm build

EXPOSE 3000
CMD ["sh", "-c", "node --experimental-strip-types src/pricing/infrastructure/postgres/migrate.ts && ./node_modules/.bin/tsx src/pricing/infrastructure/postgres/seed-reference.ts && node dist/main"]
