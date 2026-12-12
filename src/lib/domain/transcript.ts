// A meeting transcript, as Teams, Zoom or Google Meet export it (WebVTT, SRT or
// plain text), turned into readable lines: "Speaker: what they said", with the
// timings and cue numbers gone and one speaker's consecutive lines joined.

export type TranscriptLine = { speaker: string | null, text: string }

const TIMING = /^\s*(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}\s*-->\s*(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}/
const PLAIN_TIME = /^\s*\[?\(?(\d{1,2}:)?\d{1,2}:\d{2}\)?\]?\s*$/

export function parseTranscript (raw: string): TranscriptLine[] {
  const lines = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n')
  const cues: TranscriptLine[] = []
  let block: string[] = []
  const flush = () => {
    const text = block.join(' ').replace(/\s+/g, ' ').trim(); block = []
    if (!text) return
    // <v Speaker Name>words</v> (WebVTT), "Speaker Name: words", or a speaker on its own line before the words.
    const v = text.match(/^<v(?:\.[^ >]*)?\s+([^>]+)>(.*)$/)
    if (v) return void cues.push({ speaker: v[1].trim(), text: strip(v[2]) })
    const named = text.match(/^([A-Z][\w'’.-]*(?: [A-Z][\w'’.-]*){0,3}):\s+(.+)$/)
    if (named) return void cues.push({ speaker: named[1], text: strip(named[2]) })
    cues.push({ speaker: null, text: strip(text) })
  }
  for (const line of lines) {
    const t = line.trim()
    if (/^WEBVTT\b/.test(t) || /^(NOTE|STYLE|REGION)\b/.test(t)) { flush(); continue }
    if (!t) { flush(); continue }
    // A WebVTT cue's identifier is the line just before its timing: dropped, not read as words.
    if (TIMING.test(t)) { if (block.length === 1 && !block[0].startsWith('<v')) block = []; flush(); continue }
    if (PLAIN_TIME.test(t) || /^\d+$/.test(t)) { flush(); continue }
    block.push(t)
  }
  flush()
  // A speaker's name on a line of its own (Teams .txt exports): carry it onto the next words.
  const named: TranscriptLine[] = []
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i]; const next = cues[i + 1]
    if (!c.speaker && next && !next.speaker && /^[A-Z][\w'’.-]*(?: [A-Z][\w'’.-]*){0,3}$/.test(c.text) && c.text.split(' ').length <= 4 && !/[.?!]$/.test(c.text)) { named.push({ speaker: c.text, text: next.text }); i++; continue }
    named.push(c)
  }
  // One speaker's consecutive lines read as one turn.
  const out: TranscriptLine[] = []
  for (const c of named.filter(x => x.text)) {
    const last = out.at(-1)
    if (last && c.speaker && last.speaker === c.speaker) last.text = `${last.text} ${c.text}`
    else out.push({ ...c })
  }
  return out
}

const strip = (s: string) => s.replace(/<\/?[^>]+>/g, '').replace(/\s+/g, ' ').trim()

/** The transcript as text to keep and draft from. */
export const transcriptText = (lines: TranscriptLine[]) => lines.map(l => l.speaker ? `${l.speaker}: ${l.text}` : l.text).join('\n')

export const TRANSCRIPT_FILE = /\.(vtt|srt|txt)$/i
export const MAX_TRANSCRIPT = 200_000
