#!/bin/bash
# ─── Environnement de TEST ────────────────────────────────────────────────────
# API  : port 3002  (production = 3001)
# Vite : port 5174  (production = 5173)
# ─────────────────────────────────────────────────────────────────────────────

# Arrêter uniquement les processus de test (par port)
lsof -ti:3002 | xargs kill -9 2>/dev/null
lsof -ti:5174 | xargs kill -9 2>/dev/null
sleep 1

cd "$(dirname "$0")"

# Démarrer l'API de test en arrière-plan
API_PORT=3002 node server.mjs &
API_PID=$!

# Démarrer Vite sur le port de test en avant-plan
npm run dev -- --port 5174

# Quand Vite s'arrête (Ctrl+C), arrêter aussi l'API de test
kill $API_PID 2>/dev/null
