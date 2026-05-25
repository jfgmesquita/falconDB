FROM node:18-alpine

WORKDIR /app

RUN apk add --no-cache bash curl

COPY src/dataNode/package*.json ./src/dataNode/

RUN cd src/dataNode && npm install

COPY src/dataNode/ ./src/dataNode/

COPY src/lib/ ./src/lib/

RUN npm install -g forever

CMD ["forever", "src/dataNode/bin/www"]