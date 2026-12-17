FROM node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /opt/stunt
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit && \
    ./node_modules/.bin/playwright install --with-deps --only-shell chromium && \
    apt-get update && apt-get install -y --no-install-recommends ffmpeg curl python3 ca-certificates && \
    mkdir -p /sandbox /agent && chown node:node /sandbox /agent && \
    chmod -R a+rX /ms-playwright
COPY app ./app/
COPY engine ./engine/
COPY scripts/build.mjs scripts/build.mjs
RUN node scripts/build.mjs --engine && chmod -R a+rX app engine dist && chmod +x engine/studio.mjs && ln -s /opt/stunt/engine/studio.mjs /usr/local/bin/studio
# OpenShell supplies its own supervisor and drops the workload to UID 1000.
WORKDIR /sandbox
CMD ["sleep", "infinity"]
