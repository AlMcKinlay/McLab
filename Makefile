#!make
MAKEFLAGS += --silent

buildBingo:
	cd bingo && npm run build

buildPokemonList:
	cd pokemon-list && npm run build

buildPokemonDexSort:
	cd pokemon-dex-sort && npm run build

buildSwitch:
	cd switch && npm run build

buildGameDraft:
	cd game-draft && npm run build

buildTicTacToe:
	cd tic-tac-toe && npm run build

buildRanker:
	cd ranker && npm run build

buildAll:
	$(MAKE) -j8 buildBingo buildPokemonList buildPokemonDexSort buildSwitch buildGameDraft buildTicTacToe buildRanker

copyBuilds: buildAll
	rm -rf build
	mkdir -p build
	mv bingo/build build/bingo
	mv pokemon-list/build build/pokemon-list
	mv pokemon-dex-sort/build build/pokemon-dex-sort
	mv switch/build build/switch
	mv game-draft/build build/game-draft
	mv tic-tac-toe/build build/tic-tac-toe
	mv ranker/build build/ranker
	mkdir -p build/anniversaries
	cp anniversaries/*.html anniversaries/*.js anniversaries/*.css build/anniversaries/
	cp homepage/* build/
	cp shared/theme-variables.css build/

build: copyBuilds

.PHONY: build buildAll copyBuilds
