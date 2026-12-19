FROM node:24-alpine
WORKDIR /app
COPY frontend-v2/package.json frontend-v2/package-lock.json ./frontend-v2/
RUN npm ci --prefix frontend-v2
COPY . .
RUN npm run build --prefix frontend-v2 && npm prune --omit=dev --prefix frontend-v2
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 MAHJONG_DATA_DIR=/data
EXPOSE 8080
CMD ["node", "frontend-v2/server/index.mjs"]
