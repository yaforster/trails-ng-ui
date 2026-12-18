FROM node:24.24.0-alpine3.25@sha256:0d186abc3143c15dc17d47aa1847239c08805082fb3265c8e6baef926abfcdd4 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG TRAILS_SERVICE_LOCATION
RUN npm run build

FROM nginx/nginx-unprivileged:1.30.9-alpine-slim@sha256:2f4941bde3c236817a85477f838e0a327cca4f221a20d01bcd49d5b34153636f
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 docker/validate-config.sh /docker-entrypoint.d/05-validate-trails-config.sh
COPY --from=build /app/dist/trails-ng-ui/browser/ /usr/share/nginx/html/
