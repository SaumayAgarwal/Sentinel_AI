FROM node:20-bookworm-slim

# Install OpenSSL & CA certificates required by Prisma and TLS (Groq / Neon / Upstash)
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Hugging Face Spaces runs containers as uid 1000
RUN useradd -m -u 1000 user
WORKDIR /app

# Copy workspace manifests first for layer caching
COPY --chown=user:user package.json package-lock.json ./
COPY --chown=user:user frontend/package.json ./frontend/
COPY --chown=user:user services/shared/package.json ./services/shared/
COPY --chown=user:user services/user-service/package.json ./services/user-service/
COPY --chown=user:user services/order-service/package.json ./services/order-service/
COPY --chown=user:user services/payment-service/package.json ./services/payment-service/
COPY --chown=user:user services/inventory-service/package.json ./services/inventory-service/
COPY --chown=user:user services/banking-services/package.json ./services/banking-services/
COPY --chown=user:user services/monitoring-service/package.json ./services/monitoring-service/
COPY --chown=user:user services/incident-service/package.json ./services/incident-service/
COPY --chown=user:user services/recovery-service/package.json ./services/recovery-service/
COPY --chown=user:user services/notification-service/package.json ./services/notification-service/
COPY --chown=user:user services/websocket-gateway/package.json ./services/websocket-gateway/
COPY --chown=user:user services/sentinel-ai/package.json ./services/sentinel-ai/
COPY --chown=user:user services/incident-service/prisma ./services/incident-service/prisma

USER user

RUN npm install --omit=dev --ignore-scripts && npm run db:generate

# Copy source files
COPY --chown=user:user . .

# Hugging Face Spaces exposes port 7860
ENV NODE_ENV=production \
    PORT=7860 \
    PORT_USER=3001 \
    PORT_ORDER=3002 \
    PORT_PAYMENT=3003 \
    PORT_INVENTORY=3004 \
    PORT_MONITORING=3005 \
    PORT_INCIDENT=3006 \
    PORT_RECOVERY=3007 \
    PORT_NOTIFICATION=3008 \
    PORT_AI=3011 \
    PORT_BANKING_AUTH=3021 \
    PORT_BANKING_ACCOUNT=3022 \
    PORT_BANKING_TRANSACTION=3023 \
    PORT_BANKING_FRAUD=3024 \
    PORT_BANKING_NOTIFICATION=3025

EXPOSE 7860

CMD ["npm", "start"]
