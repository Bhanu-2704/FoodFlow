FROM node:22-bookworm AS dependencies
WORKDIR /app
COPY package*.json ./
RUN npm ci
FROM dependencies
COPY . .
RUN npm run build
CMD ["sh", "-c", "npm run migrate && node dist/seed.js && exec node dist/server.js"]
