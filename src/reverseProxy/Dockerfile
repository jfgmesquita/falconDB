FROM node:18-alpine

WORKDIR /app

RUN apk add --no-cache bash curl

COPY src/reverseProxy/package*.json ./src/reverseProxy/

RUN cd src/reverseProxy && npm install

COPY src/reverseProxy/ ./src/reverseProxy/

COPY src/lib/ ./src/lib/

RUN npm install -g forever

CMD ["forever", "src/reverseProxy/app.js"]