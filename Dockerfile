FROM node:24-bookworm-slim AS web-build

WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN mkdir -p public && npm run build

FROM python:3.13-slim-bookworm

ENV NODE_ENV=production \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=8080

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends libatomic1 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=web-build /usr/local/bin/node /usr/local/bin/node

COPY requirements.txt ./
RUN pip install --no-cache-dir --no-compile -r requirements.txt

COPY ai_engine/ ./ai_engine/
COPY --from=web-build /app/web/.next/standalone/ ./web/
COPY --from=web-build /app/web/.next/static/ ./web/.next/static/
COPY --from=web-build /app/web/public/ ./web/public/
COPY start.sh ./start.sh
RUN chmod +x ./start.sh

EXPOSE 8080
CMD ["/app/start.sh"]
