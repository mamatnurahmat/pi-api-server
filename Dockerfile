# Build stage
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci || npm install
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Runtime stage
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY --from=build /app/dist ./dist

# pi agent config (auth.json mount via secret, TIDAK di-bake ke image)
# Mount: -v ~/.pi/agent:/home/node/.pi/agent
ENV PI_AGENT_DIR=/home/node/.pi/agent
EXPOSE 8888
USER node
CMD ["node", "dist/index.js"]
