default: build

# Regenerates from whichever registries are configured in ~/.jumpstart.json's
# "templatedefs" list for this project (this list itself, including "root").
# Everything below this point is stack-independent: every server/web/database/
# test/tools registry pair writes to the same ./gen/... layout, so the rest of
# this makefile never needs to change when you swap technologies.
generate:
	@jumpstart ./jumptest.csv database-pgsql
	@jumpstart ./jumptest.csv server-rust
	@jumpstart ./jumptest.csv web-nodejs
	@jumpstart ./jumptest.csv tools-rust

# Each step is guarded on its ./gen subdirectory actually existing -- not
# every generated app has every registry (tests/tools are optional add-ons,
# and a download that only ran a subset of template-defs won't have the
# rest) -- so `build` never hard-fails on a target that was simply never
# generated. Compare `database:` below, which already does the same for
# usr/database/data.
build:
	@if [ -d ./gen/server/api ]; then $(MAKE) -C ./gen/server/api; fi
	@if [ -d ./gen/server/scheduler ]; then $(MAKE) -C ./gen/server/scheduler; fi
	@if [ -d ./gen/server/scriptagent ]; then $(MAKE) -C ./gen/server/scriptagent; fi
	@if [ -d ./gen/web ]; then $(MAKE) -C ./gen/web; fi
	@if [ -d ./gen/tools/export ]; then $(MAKE) -C ./gen/tools/export; fi
	@if [ -d ./gen/tools/import ]; then $(MAKE) -C ./gen/tools/import; fi

database:
	@chmod +x ./gen/database/ddl/build.sh
	@chmod +x ./gen/database/data/load.sh
	@cd ./gen/database/ddl && ./build.sh
	@cd ./gen/database/data && ./load.sh
	@if [ -d ./usr/database/data ]; then \
		chmod +x ./usr/database/data/load-usr.sh; \
		cd ./usr/database/data && ./load-usr.sh; \
	fi

# Apply only the hand-written user seed (idempotent) to an existing database.
seed:
	@chmod +x ./usr/database/data/load-usr.sh
	@cd ./usr/database/data && ./load-usr.sh

server:
	@$(MAKE) -C ./gen/server/api
	@$(MAKE) -C ./gen/server/scheduler
	@$(MAKE) -C ./gen/server/scriptagent

api:
	@$(MAKE) -C ./gen/server/api

scheduler:
	@$(MAKE) -C ./gen/server/scheduler

scriptagent:
	@$(MAKE) -C ./gen/server/scriptagent

web:
	@$(MAKE) -C ./gen/web

test:
	@if [ -d ./gen/test/test-persist ]; then $(MAKE) -C ./gen/test/test-persist; fi

tools:
	@if [ -d ./gen/tools/export ]; then $(MAKE) -C ./gen/tools/export; fi
	@if [ -d ./gen/tools/import ]; then $(MAKE) -C ./gen/tools/import; fi

cleangen:
	@rm -rf ./gen

cleanusr:
	@rm -rf ./usr

cleanbin:
	@rm -rf ./bin

cleanweb:
	@rm -rf ./gen/web
	@rm -rf ./usr/web
	@rm -rf ./bin/web*

cleanall:
	@rm -rf ./bin
	@rm -rf ./usr
	@rm -rf ./gen
