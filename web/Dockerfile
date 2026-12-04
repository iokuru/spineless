FROM node:22-alpine AS builder
WORKDIR /app
COPY api/openapi.yaml ./api/openapi.yaml
COPY lexicon/lexicon.json ./lexicon/lexicon.json
COPY design ./design
COPY web/package.json web/package-lock.json ./web/
RUN cd web && npm ci
COPY web ./web
RUN cd web && npm run codegen && npm run build

FROM nginx:1.27-alpine
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/web/dist /usr/share/nginx/html
EXPOSE 80
