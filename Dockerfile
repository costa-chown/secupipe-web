# Secupipe-Web als Container: baut die Angular-App und liefert sie mit nginx aus. nginx leitet /v1 und
# /healthz an die API weiter, so laufen App und API unter einer Adresse (Selbstbetrieb mit Docker Compose).
#
#   docker build -t secupipe-web .
#   API_UPSTREAM=api:8090 (Standard) legt fest, wo die API erreichbar ist.

FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

FROM nginxinc/nginx-unprivileged:1.29-alpine
ARG VERSION=dev
LABEL org.opencontainers.image.title="secupipe-web" \
      org.opencontainers.image.source="https://github.com/costa-chown/secupipe-web" \
      org.opencontainers.image.licenses="AGPL-3.0-only" \
      org.opencontainers.image.version="${VERSION}"
ENV API_UPSTREAM=api:8090
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist/secupipe/browser /usr/share/nginx/html
EXPOSE 8080
