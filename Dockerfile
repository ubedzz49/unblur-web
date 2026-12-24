FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_GD_SERVICE_WS_URL
ENV NEXT_PUBLIC_GD_SERVICE_WS_URL=$NEXT_PUBLIC_GD_SERVICE_WS_URL
ARG NEXT_PUBLIC_SESSIONS_RECORDED
ENV NEXT_PUBLIC_SESSIONS_RECORDED=$NEXT_PUBLIC_SESSIONS_RECORDED
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
EXPOSE 3000
CMD ["npm", "start"]
