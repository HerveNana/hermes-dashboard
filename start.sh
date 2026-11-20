#!/bin/bash
# Arrêter les processus existants
pkill -f "server.mjs" 2>/dev/null
pkill -f "vite" 2>/dev/null
sleep 1

cd "$(dirname "$0")"

# Démarrer l'API en arrière-plan
node server.mjs &
API_PID=$!

# Démarrer Vite en avant-plan
npm run dev

# Quand Vite s'arrête (Ctrl+C), arrêter aussi l'API
kill $API_PID 2>/dev/null
