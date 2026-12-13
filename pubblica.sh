#!/bin/sh
# Costruisce il sito da sorgente/ e mette il risultato nella radice, che è quello che GitHub Pages pubblica.
# Poi: git add -A && git commit && git push
set -e
cd "$(dirname "$0")/sorgente"
[ -d node_modules ] || npm ci
npm run build
cd ..
rm -rf assets
cp -R sorgente/dist/assets ./assets
cp sorgente/dist/index.html ./index.html
# la musica dell'Arena (public/audio): senza questa copia online non suonerebbe
rm -rf audio && cp -R sorgente/dist/audio ./audio
echo "Sito aggiornato nella radice del repository."
