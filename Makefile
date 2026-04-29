# IICT Inventory Management System - Makefile

# Variables
COMPOSE        = docker compose
COMPOSE_DEV    = docker compose -f docker-compose.dev.yml
SERVICES       = postgres backend frontend
PROJECT        = iict_inventory_management

# Default target
.PHONY: help
help: ## Show this help message
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

# ----------------------- Development -----------------------
.PHONY: dev-up
dev-up: ## Start development environment (always clean)
	$(COMPOSE_DEV) down 2>/dev/null || true
	$(COMPOSE_DEV) up -d

.PHONY: dev-down
dev-down: ## Stop development environment
	$(COMPOSE_DEV) down

.PHONY: dev-restart
dev-restart: ## Restart development environment
	$(COMPOSE_DEV) restart

.PHONY: dev-logs
dev-logs: ## Follow logs for all services
	$(COMPOSE_DEV) logs -f

.PHONY: dev-logs-backend
dev-logs-backend: ## Follow backend logs
	$(COMPOSE_DEV) logs -f backend

.PHONY: dev-logs-frontend
dev-logs-frontend: ## Follow frontend logs
	$(COMPOSE_DEV) logs -f frontend

.PHONY: dev-build
dev-build: ## Rebuild development containers
	$(COMPOSE_DEV) build --no-cache

# ----------------------- Production -----------------------
.PHONY: prod-up
prod-up: ## Start production environment (always clean)
	$(COMPOSE) down 2>/dev/null || true
	$(COMPOSE) up -d

.PHONY: prod-down
prod-down: ## Stop production environment
	$(COMPOSE) down -v

.PHONY: prod-restart
prod-restart: ## Restart production environment
	$(COMPOSE) restart

.PHONY: prod-build
prod-build: ## Build production images
	$(COMPOSE) build --no-cache

# ----------------------- Database -----------------------
.PHONY: db-migrate
db-migrate: ## Run database migrations
	$(COMPOSE_DEV) --profile migration run --rm migrate

.PHONY: db-rollback
db-rollback: ## Rollback last migration
	$(COMPOSE_DEV) --profile migration run --rm migrate npm run db:rollback

.PHONY: db-shell
db-shell: ## Open psql shell
	$(COMPOSE_DEV) exec postgres psql -U $${POSTGRES_USER:-postgres} -d $${POSTGRES_DB:-iict_inventory}

.PHONY: db-status
db-status: ## Show migration status
	$(COMPOSE_DEV) exec postgres psql -U $${POSTGRES_USER:-postgres} -d $${POSTGRES_DB:-iict_inventory} -c "SELECT name, executed_at FROM _migrations ORDER BY name;"

# ----------------------- Shell Access -----------------------
.PHONY: shell-backend
shell-backend: ## Open shell in backend container
	$(COMPOSE_DEV) exec backend sh

.PHONY: shell-frontend
shell-frontend: ## Open shell in frontend container
	$(COMPOSE_DEV) exec frontend sh

# ----------------------- Cleanup -----------------------
.PHONY: clean
clean: ## Remove all containers, volumes, and images
	$(COMPOSE_DEV) down -v --rmi local

.PHONY: clean-all
clean-all: ## Remove everything including unused images
	$(COMPOSE_DEV) down -v --rmi all --remove-orphans
