# Lightweight Node.js image for performance and security
FROM node:18-alpine

# The working directory inside the container
WORKDIR /app

# Copy the package.json files into the image
COPY src/dataNode/package.json ./src/dataNode/
COPY src/reverseProxy/package.json ./src/reverseProxy/

# Install the modules
RUN cd src/dataNode && npm install
RUN cd src/reverseProxy && npm install

# Copy everything
COPY . .

# Install bash and curl
RUN apk add --no-cache bash curl