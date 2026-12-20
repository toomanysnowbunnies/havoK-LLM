import { createRequire } from "node:module";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => { data += chunk; });
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", reject);
  });
}

function pathToFileUrl(filePath) {
  const resolved = path.resolve(filePath).replace(/\\/g, "/");
  return `file:///${resolved.replace(/^\/+/, "")}`;
}

// Packages live in the portable TTS runtime (app/tts-runtime/node_modules).
// Without a runtime, fall back to a normal import so a dev install still works.
function resolveRuntimeModule(name, entry) {
  const runtime = process.env.TTS_RUNTIME || "";
  if (runtime) {
    return pathToFileUrl(path.join(runtime, "node_modules", name, entry));
  }
  return name;
}

// Kokoro truncates one call at ~510 tokens, so long text is spoken a sentence at a time.
// Sentence-sized parts also give the player exact start/end times for word highlighting.
const MAX_CHUNK_CHARS = 300;
const SENTENCE_PAUSE_SECONDS = 0.12;
const PARAGRAPH_PAUSE_SECONDS = 0.5;
const HEADING_PAUSE_SECONDS = 0.35;
const SAMPLE_RATE = 24000;

function splitLongSentence(sentence) {
  const pieces = [];
  let rest = sentence;
  while (rest.length > MAX_CHUNK_CHARS) {
    const window = rest.slice(0, MAX_CHUNK_CHARS);
    let cut = Math.max(window.lastIndexOf(", "), window.lastIndexOf("; "));
    if (cut < MAX_CHUNK_CHARS / 3) cut = window.lastIndexOf(" ");
    if (cut <= 0) cut = MAX_CHUNK_CHARS;
    pieces.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}

function splitParagraph(paragraph) {
  const sentences = paragraph
    .replace(/\s+/g, " ")
    .match(/[^.!?。！？]+(?:[.!?。！？]+["')\]]*|$)/g)
    ?.map((sentence) => sentence.trim())
    .filter(Boolean) || [paragraph];
  const chunks = [];
  let current = "";
  for (const sentence of sentences) {
    // A single overlong sentence is cut at commas or spaces so no piece gets truncated
    const pieces = sentence.length <= MAX_CHUNK_CHARS ? [sentence] : splitLongSentence(sentence);
    for (const piece of pieces) {
      // Very short fragments ("Okay.") ride along with the next sentence for smoother speech
      if (current && current.length < 24) {
        current = `${current} ${piece}`;
      } else {
        if (current) chunks.push(current);
        current = piece;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

// Paragraph breaks become real pauses, which matters a lot for books.
function splitIntoChunks(text) {
  const paragraphs = String(text || "")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return [];

  const chunks = [];
  paragraphs.forEach((paragraph, paragraphIndex) => {
    const isHeading = paragraph.length <= 90 && !/[.!?。！？:;,]$/.test(paragraph) && !/\n/.test(paragraph);
    const pieces = splitParagraph(paragraph);
    pieces.forEach((piece, pieceIndex) => {
      const lastOfParagraph = pieceIndex === pieces.length - 1;
      let pauseAfter = SENTENCE_PAUSE_SECONDS;
      if (lastOfParagraph && paragraphIndex < paragraphs.length - 1) {
        pauseAfter = isHeading ? HEADING_PAUSE_SECONDS + PARAGRAPH_PAUSE_SECONDS : PARAGRAPH_PAUSE_SECONDS;
      }
      chunks.push({ text: piece, pauseAfter });
    });
  });
  return chunks;
}

// Progress lines go to stderr with a marker; serve.cjs picks them out and keeps the rest as logs
function reportProgress(update) {
  process.stderr.write(`@@progress ${JSON.stringify(update)}\n`);
}

function floatToPcm16Buffer(samples) {
  const buffer = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i += 1) {
    const value = Number(samples[i]);
    const clamped = Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0));
    buffer.writeInt16LE(clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767), i * 2);
  }
  return buffer;
}

// Pitch shaping without a lossy pitch-shifter: Kokoro speaks at speed / pitch, then the
// audio is resampled by pitch. The two cancel out in duration, so only the pitch changes.
function resample(input, ratio) {
  if (!Number.isFinite(ratio) || Math.abs(ratio - 1) < 0.01) return input;
  const length = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const position = i * ratio;
    const index = Math.floor(position);
    const fraction = position - index;
    const a = input[index] || 0;
    const b = input[Math.min(index + 1, input.length - 1)] || 0;
    output[i] = a * (1 - fraction) + b * fraction;
  }
  return output;
}

function writeWavHeader(buffer, dataBytes) {
  buffer.write("RIFF", 0, "ascii");
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write("WAVE", 8, "ascii");
  buffer.write("fmt ", 12, "ascii");
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36, "ascii");
  buffer.writeUInt32LE(dataBytes, 40);
}

// Spanish voices are not in kokoro-js's English-only voice table, so the worker drives the
// same ONNX model directly: eSpeak phonemizes the text and the Spanish voice pack provides
// the style vector. This mirrors what kokoro-js does internally for English.
async function loadSpanishVoice(filePath) {
  const buffer = await fs.readFile(filePath);
  const copy = new Float32Array(buffer.byteLength / 4);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  for (let i = 0; i < copy.length; i += 1) copy[i] = view.getFloat32(i * 4, true);
  return copy;
}

async function main() {
  const payload = JSON.parse(await readStdin());
  process.env.TRANSFORMERS_CACHE = payload.cacheDir || process.env.TRANSFORMERS_CACHE || "";
  process.env.HF_HOME = payload.cacheDir || process.env.HF_HOME || "";

  const language = payload.language === "es" ? "es" : "en";
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 1));
  const speed = clamp(payload.speed, 0.5, 2);
  const pitch = clamp(payload.pitch, 0.5, 2);
  // Kokoro handles the tempo half of the pitch shift, resample() the other half.
  const modelSpeed = clamp(speed / pitch, 0.5, 2);
  const chunks = splitIntoChunks(payload.text);
  if (chunks.length === 0) throw new Error("There is no text to speak.");
  reportProgress({ phase: "loading", done: 0, total: chunks.length });

  const kokoro = await import(resolveRuntimeModule("kokoro-js", "dist/kokoro.js"));
  const { KokoroTTS } = kokoro;

  const tts = await KokoroTTS.from_pretrained(payload.modelId, {
    dtype: payload.dtype || "q8",
    device: "cpu",
  });

  let phonemizeSpanish = null;
  let spanishVoice = null;
  if (language === "es") {
    const { default: ESpeakNg } = await import(resolveRuntimeModule("espeak-ng", "dist/espeak-ng.js"));
    // The espeak-ng build is a one-shot CLI compiled to WASM: phonemize one chunk per instance.
    phonemizeSpanish = async (text) => {
      const espeak = await ESpeakNg({
        arguments: ["--phonout", "phonemes.txt", "-q", "--ipa=3", "-v", "es", text],
      });
      return espeak.FS.readFile("phonemes.txt", { encoding: "utf8" })
        .replace(/\s*\n\s*/g, " ")
        .trim();
    };
    if (!payload.voicePath) throw new Error("The Spanish voice file is missing.");
    spanishVoice = await loadSpanishVoice(payload.voicePath);
  }

  const outputPath = payload.output;
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const fd = fsSync.openSync(outputPath, "w");
  fsSync.writeSync(fd, Buffer.alloc(44));
  let dataBytes = 0;
  const segments = [];

  const speak = async (text) => {
    if (language === "es") {
      const phonemes = await phonemizeSpanish(text);
      const { input_ids } = tts.tokenizer(phonemes, { truncation: true });
      const Tensor = input_ids.constructor;
      const start = 256 * Math.min(Math.max(input_ids.dims.at(-1) - 2, 0), 509);
      const style = new Tensor("float32", spanishVoice.slice(start, start + 256), [1, 256]);
      const speedTensor = new Tensor("float32", [modelSpeed], [1]);
      const { waveform } = await tts.model({ input_ids, style, speed: speedTensor });
      return waveform.data;
    }
    const audio = await tts.generate(text, {
      voice: payload.voice || "af_heart",
      speed: modelSpeed,
    });
    return audio.audio;
  };

  try {
    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i];
      reportProgress({ phase: "speaking", done: i, total: chunks.length });
      const samples = resample(await speak(chunk.text), pitch);
      const start = dataBytes / 2 / SAMPLE_RATE;
      const buffer = floatToPcm16Buffer(samples);
      fsSync.writeSync(fd, buffer);
      dataBytes += buffer.length;
      segments.push({
        text: chunk.text,
        start: Number(start.toFixed(3)),
        end: Number((dataBytes / 2 / SAMPLE_RATE).toFixed(3)),
      });
      if (i < chunks.length - 1) {
        const pauseSamples = Math.round(SAMPLE_RATE * chunk.pauseAfter);
        if (pauseSamples > 0) {
          const silence = Buffer.alloc(pauseSamples * 2);
          fsSync.writeSync(fd, silence);
          dataBytes += silence.length;
        }
      }
    }

    reportProgress({ phase: "saving", done: chunks.length, total: chunks.length });
    const header = Buffer.alloc(44);
    writeWavHeader(header, dataBytes);
    fsSync.writeSync(fd, header, 0, 44, 0);
  } finally {
    fsSync.closeSync(fd);
  }

  process.stdout.write(JSON.stringify({
    ok: true,
    output: outputPath,
    sampleRate: SAMPLE_RATE,
    durationMs: Math.round((dataBytes / 2 / SAMPLE_RATE) * 1000),
    chunks: chunks.length,
    language,
    segments,
  }));
}

main().catch((err) => {
  process.stderr.write(err?.stack || err?.message || String(err));
  process.exit(1);
});
