VERSION ?= 0.1.0-dev

.PHONY: web build test clean dev-backend dev-web

web:
	cd web && npm run build

build: web
	go build -ldflags="-s -w -X main.version=$(VERSION)" -o kirimlan ./cmd/kirimlan

test:
	go test -race ./...

clean:
	rm -f kirimlan kirimlan.exe
	rm -rf internal/server/dist/*
	touch internal/server/dist/.gitkeep

dev-backend:
	go run ./cmd/kirimlan --port 8080 --no-open

dev-web:
	cd web && npm run dev
