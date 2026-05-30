FROM node:22-bookworm-slim

# Install Playwright system dependencies + Chromium
RUN apt-get update && apt-get install -y \
  chromium \
  libnss3 libnspr4 libatk1.0-0t64 libatk-bridge2.0-0t64 \
  libcups2t64 libdrm2 libdbus-1-3 libxkbcommon0 \
  libxcomposite1 libxdamage1 libxrandr2 \
  libgbm1 libpango-1.0-0 libcairo2 \
  --no-install-recommends \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install npm deps
COPY package*.json ./
RUN npm install --production

# Copy source
COPY src/ ./src/

# Playwright uses system Chromium
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
ENV CHROMIUM_PATH=/usr/bin/chromium

EXPOSE 3117
CMD ["node", "src/index.js"]
