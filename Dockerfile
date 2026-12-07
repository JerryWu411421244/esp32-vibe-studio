# Build & Runtime image with Node.js + arduino-cli + ESP32 Core
FROM node:22-bookworm-slim

# Install curl, python3, ca-certificates for arduino-cli & esptool
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    python3 \
    python3-pip \
    && rm -rf /var/lib/apt/lists/*

# Install arduino-cli
RUN curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | BINDIR=/usr/local/bin sh

# Install ESP32 Arduino Core & pre-cache common libraries
RUN arduino-cli config init \
    && arduino-cli config add board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json \
    && arduino-cli core update-index \
    && arduino-cli core install esp32:esp32 \
    && arduino-cli lib install "DHT sensor library" "Adafruit Unified Sensor" "Adafruit SSD1306" "Adafruit GFX Library" "ArduinoJson" "ESP32Servo" "FastLED" "PubSubClient"

WORKDIR /app

# Install root, server, and client dependencies
COPY package*.json ./
COPY server/package*.json ./server/
COPY client/package*.json ./client/

RUN npm install --omit=dev \
    && npm --prefix server install --omit=dev \
    && npm --prefix client install

# Copy source and build frontend
COPY . .
RUN npm --prefix client run build

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

CMD ["node", "server/index.js"]
