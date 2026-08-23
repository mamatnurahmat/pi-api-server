.PHONY: dev build up down logs test

dev:
	npm run dev

build:
	npm run build

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f

test:
	@echo "--- health ---"
	curl -s http://localhost:8888/health; echo
	@echo "--- models ---"
	curl -s http://localhost:8888/v1/models | head -c 300; echo
	@echo "--- chat non-stream ---"
	curl -s -X POST http://localhost:8888/v1/chat/completions \
		-H "Content-Type: application/json" \
		-d '{"model":"pi-default","messages":[{"role":"user","content":"Balas satu kata: siap"}]}'
	@echo
