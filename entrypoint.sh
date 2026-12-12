#!/usr/bin/env bash
# Démarre Ollama, FastAPI (uvicorn) et nginx dans le même conteneur.
set -euo pipefail

OLLAMA_MODEL="${OLLAMA_MODEL:-qwen3.5:9b}"
BACKEND_MODULE="${BACKEND_MODULE:-app.main:app}"
BACKEND_PORT="${BACKEND_PORT:-8000}"
PRELOAD_MODEL="${PRELOAD_MODEL:-true}"
OLLAMA_KEEP_ALIVE="${OLLAMA_KEEP_ALIVE:-30m}"

log() { echo "[entrypoint] $*"; }

PIDS=()

shutdown() {
  log "Arrêt des services..."
  for pid in "${PIDS[@]:-}"; do
    [ -n "${pid:-}" ] && kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
}
trap 'shutdown; exit 0' TERM INT

wait_for_http() {
  # $1 = URL, $2 = nom, $3 = timeout (s)
  local url="$1" name="$2" timeout="${3:-120}" i
  for i in $(seq 1 "$timeout"); do
    if curl -fs "$url" > /dev/null 2>&1; then
      log "$name prêt (${i}s)."
      return 0
    fi
    sleep 1
  done
  log "ERREUR: $name n'a pas démarré après ${timeout}s."
  return 1
}

wait_for_port() {
  # $1 = port, $2 = nom, $3 = timeout (s)
  local port="$1" name="$2" timeout="${3:-60}" i
  for i in $(seq 1 "$timeout"); do
    if (echo > "/dev/tcp/127.0.0.1/${port}") 2>/dev/null; then
      log "$name prêt (${i}s)."
      return 0
    fi
    sleep 1
  done
  log "ERREUR: $name n'écoute pas sur le port ${port} après ${timeout}s."
  return 1
}

# --- 1. Ollama ---------------------------------------------------------------
log "Démarrage d'Ollama..."
ollama serve &
PIDS+=($!)
wait_for_http "http://127.0.0.1:11434/api/tags" "Ollama" 120

# Le modèle est déjà dans l'image (pull au build). Fallback si OLLAMA_MODEL a
# été changé à l'exécution sans rebuild.
MODEL_CHECK="$OLLAMA_MODEL"
case "$MODEL_CHECK" in
  *:*) ;;
  *) MODEL_CHECK="${MODEL_CHECK}:latest" ;;
esac

if ollama list | awk 'NR>1 {print $1}' | grep -Fxq "$MODEL_CHECK"; then
  log "Modèle '${OLLAMA_MODEL}' déjà présent dans l'image."
else
  log "Modèle '${OLLAMA_MODEL}' absent : téléchargement (connexion Internet requise)..."
  ollama pull "$OLLAMA_MODEL"
fi

# Préchargement en mémoire pour accélérer la première requête.
# "disown" retire ce processus de la surveillance : sa fin normale
# ne doit pas arrêter le conteneur.
if [ "$PRELOAD_MODEL" = "true" ]; then
  log "Préchargement du modèle en arrière-plan..."
  (
    curl -fs http://127.0.0.1:11434/api/generate \
      -d "{\"model\":\"${OLLAMA_MODEL}\",\"keep_alive\":\"${OLLAMA_KEEP_ALIVE}\"}" \
      > /dev/null 2>&1 || true
  ) &
  disown $!
fi

# --- 2. Backend FastAPI -------------------------------------------------------
log "Démarrage de FastAPI (${BACKEND_MODULE}) sur 127.0.0.1:${BACKEND_PORT}..."
cd /app/backend
uvicorn "$BACKEND_MODULE" \
  --host 127.0.0.1 \
  --port "$BACKEND_PORT" \
  --proxy-headers &
PIDS+=($!)
wait_for_port "$BACKEND_PORT" "FastAPI" 90

# --- 3. nginx (frontend statique + proxy /api) -------------------------------
log "Vérification de la configuration nginx..."
nginx -t

log "Démarrage de nginx sur le port 80..."
nginx -g 'daemon off;' &
PIDS+=($!)
wait_for_port 80 "nginx" 30

log "Tous les services sont démarrés. Application disponible sur le port 80."

# --- Supervision : si un des 3 services s'arrête, on arrête tout ------------
set +e
while true; do
  for pid in "${PIDS[@]}"; do
    if ! kill -0 "$pid" 2>/dev/null; then
      log "Le service (PID ${pid}) s'est arrêté. Arrêt du conteneur."
      shutdown
      exit 1
    fi
  done
  sleep 5
done