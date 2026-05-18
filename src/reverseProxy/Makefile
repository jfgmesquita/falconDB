PORT ?= 4000

all: install start

install:
	npm install

start:
	PORT=$(PORT) npm start

# Example: make start-port PORT=4040
start-port:
	PORT=$(PORT) npm start

clean:
	rm -rf node_modules package-lock.json reverse-proxy.zip

dist: clean
	cd ..; rm -f reverse-proxy.zip; zip -r reverse-proxy.zip rp

.PHONY: all install start start-port clean dist