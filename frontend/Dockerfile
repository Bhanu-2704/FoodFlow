FROM node:22-bookworm AS dependencies
WORKDIR /app
COPY package*.json ./
RUN npm ci
FROM dependencies
COPY . .
RUN npm run build
CMD ["npm","start"]
