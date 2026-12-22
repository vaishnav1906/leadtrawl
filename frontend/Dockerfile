FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The backend address the Next server proxies /api to (override at build time).
ARG LEADTRAWL_BACKEND_URL=http://backend:8000
ENV LEADTRAWL_BACKEND_URL=$LEADTRAWL_BACKEND_URL
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME="0.0.0.0"
ENV PORT=3002
COPY --from=builder /app ./
EXPOSE 3002
CMD ["npm", "start", "--", "-p", "3002"]
