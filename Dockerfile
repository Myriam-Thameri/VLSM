# syntax=docker/dockerfile:1.6

ARG NODE_VERSION=20
ARG OLLAMA_VERSION=latest

# ---------------------------------------------------------------------------
# Étape 1 : build statique du frontend React
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS frontend-build

WORKDIR /frontend

COPY frontend/package*.json ./
RUN npm install --legacy-peer-deps

COPY frontend/ ./

# L'API est servie sur le même domaine, sous /api (proxy nginx)
ARG VITE_API_URL=/api
ARG REACT_APP_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL} \
    REACT_APP_API_URL=${REACT_APP_API_URL}

RUN npm run build \
 && mkdir -p /out \
 && if [ -d dist ]; then cp -r dist/. /out/; \
    elif [ -d build ]; then cp -r build/. /out/; \
    else echo "ERREUR: ni dist/ ni build/ après npm run build" && exit 1; fi

# ---------------------------------------------------------------------------
# Étape 2 : image finale (Ollama + Python/FastAPI + nginx)
# ---------------------------------------------------------------------------
FROM ollama/ollama:${OLLAMA_VERSION}

SHELL ["/bin/bash", "-o", "pipefail", "-c"]

ARG OLLAMA_MODEL=qwen3.5:9b
ARG BACKEND_MODULE=app.main:app

ENV DEBIAN_FRONTEND=noninteractive \
    OLLAMA_MODEL=${OLLAMA_MODEL} \
    OLLAMA_MODELS=/opt/ollama/models \
    OLLAMA_HOST=127.0.0.1:11434 \
    OLLAMA_BASE_URL=http://127.0.0.1:11434 \
    BACKEND_MODULE=${BACKEND_MODULE} \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    VIRTUAL_ENV=/opt/venv \
    PATH=/opt/venv/bin:$PATH

# Paquets système : Python, nginx, curl, tini (init propre)
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      python3 python3-venv python3-pip \
      nginx curl ca-certificates tini \
 && rm -rf /var/lib/apt/lists/* \
 && rm -f /etc/nginx/sites-enabled/default /etc/nginx/conf.d/default.conf

# ---------------------------------------------------------------------------
# Pré-téléchargement du modèle Ollama PENDANT le build.
# Placé avant l'installation des dépendances Python pour que cette couche
# (la plus lourde) reste en cache tant que OLLAMA_MODEL ne change pas.
# ---------------------------------------------------------------------------
RUN set -eux; \
    mkdir -p "${OLLAMA_MODELS}"; \
    ollama serve > /tmp/ollama-build.log 2>&1 & \
    OLLAMA_PID=$!; \
    ready=0; \
    for i in $(seq 1 90); do \
      if curl -fs http://127.0.0.1:11434/api/tags > /dev/null; then ready=1; break; fi; \
      sleep 1; \
    done; \
    if [ "$ready" -ne 1 ]; then cat /tmp/ollama-build.log; exit 1; fi; \
    ollama pull "${OLLAMA_MODEL}"; \
    ollama list; \
    kill "$OLLAMA_PID"; \
    wait "$OLLAMA_PID" || true; \
    rm -f /tmp/ollama-build.log; \
    du -sh "${OLLAMA_MODELS}"

# Environnement Python
RUN python3 -m venv "${VIRTUAL_ENV}"

WORKDIR /app/backend

COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip \
 && pip install --no-cache-dir -r /app/backend/requirements.txt \
 && pip install --no-cache-dir fastapi "uvicorn[standard]"

# Code backend
COPY backend/ /app/backend/

# Frontend statique + config nginx
COPY --from=frontend-build /out/ /var/www/app/
COPY nginx.conf /etc/nginx/nginx.conf

# Script de démarrage
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

# Seul nginx est exposé ; Ollama (11434) et FastAPI (8000) restent internes
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=180s --retries=5 \
  CMD curl -fs http://127.0.0.1/ > /dev/null \
   && curl -fs http://127.0.0.1:11434/api/tags > /dev/null || exit 1

# On neutralise l'ENTRYPOINT/CMD hérités de l'image ollama/ollama
ENTRYPOINT ["/usr/bin/tini", "--", "/entrypoint.sh"]
CMD []

