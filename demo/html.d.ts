// The demo bundles a few HTML files as text (esbuild's text loader): the key report record's markup.
declare module '*.html' { const text: string; export default text }
