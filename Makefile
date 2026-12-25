# Local development. Needs only Docker and make. The phone uses the Mac's LAN IP;
# override with `make dev LAN_IP=192.168.1.20`.
LAN_IP ?= $(shell ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
export LAN_IP
# Reuse the host's npm and pip mirrors when set (e.g. a corporate feed); unset means the public registries.
NPM_CONFIG_REGISTRY ?= $(shell sed -n 's/^registry *= *//p' ~/.npmrc 2>/dev/null)
PIP_INDEX_URL ?= $(shell pip3 config list 2>/dev/null | sed -n "s/^global.index-url='\(.*\)'/\1/p")
ifneq ($(NPM_CONFIG_REGISTRY),)
export NPM_CONFIG_REGISTRY
endif
ifneq ($(PIP_INDEX_URL),)
export PIP_INDEX_URL
endif

.DEFAULT_GOAL := help
.PHONY: help dev stop reset logs test qr ios ios-release ios-dev

help: ## Show this help
	@awk -F':.*## ' '/^[a-z-]+:.*## /{printf "  make %-12s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

dev: ## Build and start everything in the background, then print the URLs
	docker compose up --build --detach --wait
	@echo "Web      http://localhost:8081  (users alice, bob, carol, dave; password: password)"
	@echo "API      http://localhost:8000  http://$(LAN_IP):8000"
	@echo "Bot      http://localhost:8011/health"
	@echo "Adminer  http://localhost:8080  (server db, user postgres, password postgres)"
	@$(MAKE) --no-print-directory qr

qr: ## Print the Expo Go URL and QR code for the phone
	@test -n "$(LAN_IP)" || echo "No LAN IP found: the phone cannot connect. Run: make dev LAN_IP=x.x.x.x"
	@echo "Expo Go  exp://$(LAN_IP):8082"
	-@docker compose exec mobile node -e "require('@expo/cli/build/src/utils/qr').printQRCode('exp://$(LAN_IP):8082').print()"

# Native iOS builds run on the Mac itself (Xcode, CocoaPods, Node), not in Docker. Choose the simulator with `make ios SIM="iPhone 16"` or SIM_ID.
SIM ?= iPhone 17
# Names repeat across iOS runtimes: use the first match, or pass SIM_ID=<udid> (see `xcrun simctl list devices`).
SIM_ID ?= $(shell xcrun simctl list devices available | awk -v name="$(SIM)" 'index($$0, "    " name " \050") == 1 {match($$0, /[0-9A-F]{8}-[0-9A-F-]{27}/); print substr($$0, RSTART, RLENGTH); exit}')
BUNDLE_ID = com.beccaccino.mobile.dev
IOS_BOOT = test -n "$(SIM_ID)" || { echo "No simulator named $(SIM). Pass SIM=... or SIM_ID=..."; exit 1; }; xcrun simctl boot $(SIM_ID) 2>/dev/null; true
IOS_DEPS = test -d mobile/node_modules/react-native || (cd mobile && npm ci --no-audit --no-fund)

ios: ios-release ## Same as ios-release

ios-release: ## Build the Release app (production backend, no Metro) and open it in the simulator
	@$(IOS_BOOT)
	@$(IOS_DEPS)
	cd mobile && env -u EXPO_PUBLIC_BACKEND_URL CI=1 npx expo run:ios --configuration Release --device $(SIM_ID) --no-bundler
	@xcrun simctl launch $(SIM_ID) $(BUNDLE_ID) >/dev/null
	@echo "Release app running on $(SIM), talking to production. Rebuild with make ios after code changes."

ios-dev: ## Build the Debug dev client and open it; needs make dev (Metro on :8082, local backend)
	@$(IOS_BOOT)
	@$(IOS_DEPS)
	cd mobile/ios && xcodebuild -workspace BECCADev.xcworkspace -scheme BECCADev -configuration Debug -destination id=$(SIM_ID) -quiet build
	xcrun simctl install $(SIM_ID) "$$(ls -dt $$HOME/Library/Developer/Xcode/DerivedData/BECCADev-*/Build/Products/Debug-iphonesimulator/BECCADev.app | head -1)"
	@xcrun simctl openurl $(SIM_ID) "exp+becca-mobile://expo-development-server?url=http%3A%2F%2F$(LAN_IP)%3A8082"
	@echo "Dev client open on $(SIM), connected to Metro at http://$(LAN_IP):8082"

stop: ## Stop all containers, keep data
	docker compose down

reset: ## Delete the database and node_modules volumes, then start fresh
	docker compose down --volumes
	$(MAKE) dev

logs: ## Follow the logs of all services
	docker compose logs --follow

test: ## Run backend, frontend and mobile tests inside the containers
	docker compose up --detach --wait
	docker run --rm --network container:becca-db --volumes-from becca-backend \
		--volume "$(CURDIR)/ai:/ai:ro" --workdir /app \
		node:24-alpine sh -c "npm run db:test:prepare && npm test -- --testTimeout=20000"
	docker compose exec frontend npm test
	docker compose exec mobile npm run check -- --testTimeout=20000
