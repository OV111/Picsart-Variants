# Build from the repository root (the image needs demo/ next to backend/):
#   docker build -f backend/Dockerfile -t variants-api .
FROM node:22-slim

# Prisma's query engine needs OpenSSL, which the slim image leaves out.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend

COPY backend/package.json backend/package-lock.json ./
# Dev dependencies stay: `prisma migrate deploy` runs at start and prisma.config.ts loads dotenv.
RUN npm ci --legacy-peer-deps

COPY backend/ ./
# prisma.config.ts insists on DATABASE_URL even though generate never connects.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate   && npm run build

COPY demo/ /app/demo/

ENV NODE_ENV=production \
    DEMO_DIR=/app/demo \
    PORT=3000
EXPOSE 3000

# Migrating at start instead of a pre-deploy step keeps this working on Render's free plan.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
