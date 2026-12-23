FROM node:24-bookworm-slim
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY api ./api
COPY checker ./checker
COPY lab ./lab

USER node
CMD ["node", "api/server.js"]