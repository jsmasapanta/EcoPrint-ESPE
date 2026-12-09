# Compila la versión web de la app (Expo) y la sirve con Caddy junto con la API
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Vacío = la web llama a la API en su mismo dominio (/api, /mapa, /kiosk)
ARG API_URL=""
ENV EXPO_PUBLIC_API_URL=$API_URL
RUN npx expo export -p web

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
