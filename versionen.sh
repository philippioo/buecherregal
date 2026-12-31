#!/bin/sh
# Vor jeder Veröffentlichung: ./versionen.sh 5 – damit nie alte und neue Dateien gemischt werden
sed -i -E "s/\.js\?v=[0-9]+/.js?v=$1/g; s/regal-v[0-9]+/regal-v$1/" index.html sw.js
