FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node src ./src
COPY --chown=node:node migrations ./migrations

ENV NODE_ENV=production
EXPOSE 4000

USER node

CMD ["node", "src/server.js"]
