FROM golang:1.26-alpine AS builder
WORKDIR /src
COPY api/go.mod api/go.sum ./api/
RUN cd api && go mod download
COPY api ./api
COPY lexicon ./lexicon
RUN cd api && CGO_ENABLED=0 GOOS=linux go build -o /out/server ./cmd/server

FROM alpine:3.21
WORKDIR /app
RUN apk add --no-cache tzdata ca-certificates
COPY --from=builder /out/server /app/server
COPY lexicon ./lexicon
EXPOSE 8080
CMD ["/app/server"]
