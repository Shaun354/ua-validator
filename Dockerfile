# --- build stage ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# --- runtime stage ---
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./dist

EXPOSE 3000

# Default: run the HTTP API.
# To run the CLI instead (e.g. for a file-based / stdin test harness):
#   docker build -t ua-validator .
#   docker run -i ua-validator node dist/cli.js < emails.txt
CMD ["node", "dist/server.js"]
