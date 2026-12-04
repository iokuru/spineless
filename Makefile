.PHONY: up down logs design codegen lint test ci

up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f

design:
	cd design && npm run build

codegen:
	cd api && sqlc generate && oapi-codegen -config oapi-codegen.yaml openapi.yaml
	cd web && npm run codegen
	cd extension && npm run codegen

lint:
	cd api && go vet ./... && staticcheck ./... && golangci-lint run --config ../.golangci.yml
	cd web && npm run lint
	cd extension && npm run lint

test:
	cd api && go test -race ./...
	cd web && npm run test
	cd extension && npm run test
