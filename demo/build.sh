#!/bin/sh
# Builds the static demo into demo/dist: index.html (with the app's CSS) and app.js.
set -e
cd "$(dirname "$0")/.."
mkdir -p demo/dist
npx esbuild demo/app.tsx --bundle --minify --format=iife --outfile=demo/dist/app.js --jsx=automatic --define:process.env.NODE_ENV='"production"' --define:process.env='{}' --alias:node:crypto=./demo/shims/crypto.ts --log-level=warning --tsconfig=demo/tsconfig.json --alias:next/navigation=./demo/shims/navigation.ts --alias:next/link=./demo/shims/link.tsx --alias:next/headers=./demo/shims/headers.ts --alias:next/server=./demo/shims/server.ts --loader:.json=json --loader:.html=text
{
  printf '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Perfirma demo</title>\n<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet">\n'
  printf '<meta name="claude:search" content="A clickable demo of Perfirma, a governance and controls platform. Follow one example control through its record, process flowchart, step-by-step workflow, IT system, AI use and each signed-off period. All data is made up.">\n<style>'
  cat src/app/globals.css demo/demo.css demo/home.css demo/welcome.css demo/doc.css demo/exec.css demo/flow.css
  printf '</style></head><body><div id="root"></div><script src="app.js"></script></body></html>\n'
} > demo/dist/index.html
cp demo/workflow.html demo/dist/workflow.html
cp demo/ownerHome.html demo/dist/ownerHome.html
mkdir -p demo/dist/ipe && cp demo/ipe/*.png demo/dist/ipe/
ls -la demo/dist
