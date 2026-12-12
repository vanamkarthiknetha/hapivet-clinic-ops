FROM node:26-slim
WORKDIR /app

# Dependencies first, so this layer is cached until package*.json changes.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
EXPOSE 4000
# TypeScript runs directly through tsx - no build step. The worker uses the same image (see docker-compose.yml).
CMD ["npm", "start"]
