PORT ?= 3000

all: install start

install:
	npm install

start:
	PORT=$(PORT) npm start

# Example: make start-port PORT=3030
start-port:
	PORT=$(PORT) npm start

clean:
	rm -rf node_modules package-lock.json data-node.zip

dist: clean
	cd ..; rm -f data-node.zip; zip -r data-node.zip dn

.PHONY: all install start start-port clean dist
