.PHONY: install dev build preview docker-build docker-up docker-down clean lint

## ── Development ──────────────────────────────────────────────────────────────
install:            ## Install dependencies
	npm install

dev:                ## Start dev server with hot reload
	npm run dev

build:              ## Build for production
	npm run build

preview:            ## Preview production build locally
	npm run preview

lint:               ## Run ESLint
	npm run lint

## ── Docker ───────────────────────────────────────────────────────────────────
docker-build:       ## Build Docker image
	docker compose build

docker-up:          ## Start all containers
	docker compose up -d

docker-down:        ## Stop all containers
	docker compose down

docker-logs:        ## Tail container logs
	docker compose logs -f app

## ── Misc ─────────────────────────────────────────────────────────────────────
clean:              ## Remove build artifacts and node_modules
	rm -rf .nuxt .output node_modules

data-dir:           ## Ensure data directory exists
	mkdir -p data

help:               ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
	  | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'
