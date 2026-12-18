// Lógica compartida entre la ruleta (/) y la administración (/admin)
const Ruleta = (() => {
  const KEY = "ruleta-v4";

  const DEFAULT_PARTICIPANTS = [
    { nombre: "Ana Torres", correo: "ana.torres@ejemplo.com", area: "Cultura" },
    { nombre: "Luis Pérez", correo: "luis.perez@ejemplo.com", area: "Comunicaciones" },
    { nombre: "María Gómez", correo: "maria.gomez@ejemplo.com", area: "Administración" },
    { nombre: "Carlos Ruiz", correo: "carlos.ruiz@ejemplo.com", area: "Cultura" },
    { nombre: "Sofía Díaz", correo: "sofia.diaz@ejemplo.com", area: "Eventos" },
    { nombre: "Jorge Ramírez", correo: "jorge.ramirez@ejemplo.com", area: "Finanzas" },
    { nombre: "Valentina Rojas", correo: "valentina.rojas@ejemplo.com", area: "Eventos" },
    { nombre: "Diego Morales", correo: "diego.morales@ejemplo.com", area: "Comunicaciones" },
  ];
  const DEFAULT_PRIZES = [
    { name: "Canasta navideña", qty: 3 },
    { name: "Audífonos inalámbricos", qty: 2 },
    { name: "Smart TV 50\"", qty: 1 },
  ];

  const VOICES = ["Puck", "Kore", "Charon", "Fenrir", "Aoede", "Zephyr", "Leda", "Orus", "Callirrhoe", "Autonoe",
    "Enceladus", "Iapetus", "Umbriel", "Algieba", "Despina", "Erinome", "Algenib", "Rasalgethi", "Laomedeia",
    "Achernar", "Alnilam", "Schedar", "Gacrux", "Pulcherrima", "Achird", "Zubenelgenubi", "Vindemiatrix",
    "Sadachbia", "Sadaltager", "Sulafat"];

  const DEFAULT_VOICE = {
    enabled: false,
    apiKey: "",
    model: "gemini-3.8-flash-tts",
    voice: "random",   // "random" = una voz distinta en cada anuncio
    style: "muy emocionado y festivo, como el presentador de un gran sorteo navideño",
    template: "¡Y el ganador de {premio} es... {nombre}, de {unidad}! ¡Muchísimas felicidades!",
    templateNoPrize: "¡Y el ganador es... {nombre}, de {unidad}! ¡Muchísimas felicidades!",
    shortName: true,   // decir solo un nombre y un apellido
  };

  const NAME_KEYS = ["nombre", "name", "nombres", "nombre_completo", "fullname", "full_name", "correo", "email", "mail", "usuario", "user", "username", "titulo", "title", "label"];
  // Frases por defecto anteriores (se actualizan solas a la versión con unidad)
  const OLD_TEMPLATES = {
    "¡Y el ganador de {premio} es... {nombre}! ¡Muchísimas felicidades!": "template",
    "¡Y el ganador es... {nombre}! ¡Muchísimas felicidades!": "templateNoPrize",
  };
  // Posibles nombres de la columna de unidad organizativa (sin tildes, espacios ni guiones)
  const UNIT_KEYS = ["unidadorganizativa", "unidadorganizacional", "unidad", "ou", "area", "departamento", "depto",
    "dependencia", "gerencia", "direccion", "division", "seccion", "oficina", "coordinacion", "department", "unit"];
  const normKey = (k) => String(k).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\s_.-]+/g, "");
  const SPEAK_KEYS = ["nombre", "name", "nombres", "nombre_completo", "fullname", "full_name"];

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  // ---------- Estado ----------
  function defaults() {
    return {
      entries: DEFAULT_PARTICIPANTS.map((d) => ({ id: uid(), label: d.nombre, data: d })),
      field: "nombre",
      unitField: "area",
      prizeMode: "random",   // "random": premio al azar entre todos | "order": en el orden de la lista
      removeWinner: true,
      prizes: DEFAULT_PRIZES.map((p) => ({ id: uid(), ...p })),
      winners: [],
      voice: { ...DEFAULT_VOICE },
    };
  }

  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch {}
    if (!s || typeof s !== "object") return defaults();
    const d = defaults();
    s.entries = Array.isArray(s.entries) ? s.entries : [];
    s.entries.forEach((e) => { if (!e.id) e.id = uid(); });
    s.prizes = Array.isArray(s.prizes) ? s.prizes : [];
    s.winners = Array.isArray(s.winners) ? s.winners : [];
    s.field = s.field || d.field;
    s.prizeMode = s.prizeMode === "order" ? "order" : "random";
    if (s.unitField === undefined) s.unitField = guessUnitField(scalarKeys(s.entries.map((e) => e.data).filter(Boolean)));
    s.voice = { ...DEFAULT_VOICE, ...(s.voice || {}) };
    for (const [old, k] of Object.entries(OLD_TEMPLATES)) if (s.voice[k] === old) s.voice[k] = DEFAULT_VOICE[k];
    // Una sola vez: si la frase personalizada no menciona la unidad, se añade después del nombre
    // Una sola vez: activar la voz aleatoria (pedido del organizador)
    if (!s.voice.randomSet) { s.voice.voice = "random"; s.voice.randomSet = true; }
    if (!s.voice.unitAdded) {
      for (const k of ["template", "templateNoPrize"]) s.voice[k] = addUnitToTemplate(s.voice[k]);
      s.voice.unitAdded = true;
    }
    // La unidad no puede ser la misma columna que el nombre
    const keys = scalarKeys(s.entries.map((e) => e.data).filter(Boolean));
    if (s.unitField && (s.unitField === s.field || !keys.includes(s.unitField))) {
      s.unitField = guessUnitField(keys.filter((k) => k !== s.field));
    }
    s.removeWinner = s.removeWinner !== false;
    return s;
  }

  function save(s) {
    localStorage.setItem(KEY, JSON.stringify(s));
  }

  function update(fn) {
    const s = load();
    const r = fn(s);
    save(s);
    return r === undefined ? s : r;
  }

  function reset() {
    localStorage.removeItem(KEY);
  }

  function onChange(cb) {
    addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) cb(load()); });
  }

  // ---------- Premios ----------
  function deliveredCount(s, prizeId) {
    return s.winners.filter((w) => w.prizeId === prizeId).length;
  }

  function prizeStatus(s) {
    return s.prizes.map((p) => {
      const given = deliveredCount(s, p.id);
      return { ...p, given, remaining: Math.max(0, p.qty - given) };
    });
  }

  // Premio que se sortea ahora: el primero (en orden) que aún tenga unidades
  function currentPrize(s) {
    if (!s.prizes.length) return { none: true };
    const st = prizeStatus(s);
    const p = st.find((x) => x.remaining > 0);
    return p ? { prize: p } : { allGone: true };
  }

  // Resumen de unidades disponibles
  function prizePool(s) {
    if (!s.prizes.length) return { none: true, remaining: 0, total: 0 };
    const st = prizeStatus(s);
    const remaining = st.reduce((a, p) => a + p.remaining, 0);
    const total = st.reduce((a, p) => a + p.qty, 0);
    return { remaining, total, allGone: remaining === 0 };
  }

  // Elige el premio del siguiente giro.
  // Al azar: como sacar un regalo de una bolsa con todas las unidades que quedan
  // (si quedan 50 canastas y 1 laptop, la canasta es 50 veces más probable).
  function drawPrize(s) {
    if (s.prizeMode === "order") return currentPrize(s).prize || null;
    const st = prizeStatus(s).filter((p) => p.remaining > 0);
    const total = st.reduce((a, p) => a + p.remaining, 0);
    if (!total) return null;
    let r = randomInt(total);
    for (const p of st) { if (r < p.remaining) return p; r -= p.remaining; }
    return null;
  }

  // ---------- Lectura de archivos ----------
  function findArray(obj) {
    if (Array.isArray(obj)) return obj;
    if (obj && typeof obj === "object") {
      for (const v of Object.values(obj)) if (Array.isArray(v)) return v;
      for (const v of Object.values(obj)) { const a = findArray(v); if (a) return a; }
    }
    return null;
  }

  function parseText(text, name = "") {
    const s = String(text).replace(/^﻿/, "").trim();
    if (!s) return null;
    if (/^[\[{]/.test(s)) {
      try { return findArray(JSON.parse(s)); } catch { return null; }
    }
    const lines = s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (/\.csv$/i.test(name) && lines.length > 1 && /[,;]/.test(lines[0])) {
      const sep = lines[0].includes(";") ? ";" : ",";
      const clean = (c) => c.trim().replace(/^"|"$/g, "");
      const headers = lines[0].split(sep).map(clean);
      return lines.slice(1).map((l) => {
        const cells = l.split(sep).map(clean), o = {};
        headers.forEach((h, i) => (o[h] = cells[i] ?? ""));
        return o;
      });
    }
    return lines;
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(parseText(r.result, file.name));
      r.onerror = () => reject(new Error("No se pudo abrir el archivo."));
      r.readAsText(file, "UTF-8");
    });
  }

  function scalarKeys(records) {
    return [...new Set(records.filter((o) => o && typeof o === "object")
      .flatMap((o) => Object.keys(o).filter((k) => o[k] !== null && typeof o[k] !== "object")))];
  }

  function guessField(keys) {
    const pref = NAME_KEYS.find((p) => keys.some((k) => k.toLowerCase() === p));
    return pref ? keys.find((k) => k.toLowerCase() === pref) : keys[0];
  }

  // Convierte cualquier lista en participantes
  function toEntries(arr, field) {
    return arr.map((x) => {
      if (x && typeof x === "object" && !Array.isArray(x)) {
        return { id: uid(), label: String(x[field] ?? "").trim(), data: x };
      }
      return { id: uid(), label: String(x).trim(), data: null };
    }).filter((e) => e.label);
  }

  function labelFor(entry, field) {
    if (entry.data && typeof entry.data === "object" && entry.data[field] != null && String(entry.data[field]).trim()) {
      return String(entry.data[field]).trim();
    }
    return entry.label;
  }

  // Convierte cualquier lista en premios con cantidad
  // Acepta: ["TV", "TV", "Canasta"], [{premio, cantidad}], líneas "Canasta navideña x10" o "Canasta, 10"
  function toPrizes(arr) {
    const map = new Map();
    const add = (name, qty) => {
      name = String(name || "").trim();
      qty = Math.max(1, parseInt(qty, 10) || 1);
      if (!name) return;
      map.set(name, (map.get(name) || 0) + qty);
    };
    for (const x of arr) {
      if (x && typeof x === "object") {
        const keys = Object.keys(x);
        const nk = keys.find((k) => /^(premio|nombre|name|prize|titulo|title|descripcion|item)$/i.test(k)) || keys.find((k) => typeof x[k] === "string");
        const qk = keys.find((k) => /^(cantidad|qty|quantity|stock|unidades|cant|total)$/i.test(k));
        add(x[nk], qk ? x[qk] : 1);
      } else {
        const t = String(x).trim();
        let m = t.match(/^(.+?)(?:\s+[x×*]|\s*[,;|:]|\s+-)\s*(\d+)$/i);
        if (m && m[1].trim()) { add(m[1], m[2]); continue; }
        m = t.match(/^(\d+)\s*[x×*]?\s+(.+)$/i);
        if (m) { add(m[2], m[1]); continue; }
        add(t, 1);
      }
    }
    return [...map.entries()].map(([name, qty]) => ({ id: uid(), name, qty }));
  }

  // ---------- Azar ----------
  function randomFloat() {
    const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] / 4294967296;
  }
  function randomInt(max) {
    const limit = Math.floor(4294967296 / max) * max;
    const b = new Uint32Array(1);
    do { crypto.getRandomValues(b); } while (b[0] >= limit);
    return b[0] % max;
  }

  // ---------- Voz ----------
  function addUnitToTemplate(tpl) {
    if (!tpl || /\{unidad\}/i.test(tpl) || !/\{nombre\}/i.test(tpl)) return tpl;
    return tpl.replace(/\{nombre\}/i, "{nombre}, de {unidad}");
  }

  function guessUnitField(keys) {
    for (const u of UNIT_KEYS) {
      const k = keys.find((k) => normKey(k) === u);
      if (k) return k;
    }
    return keys.find((k) => normKey(k).startsWith("unidad")) || "";
  }

  function unitOf(entry, unitField) {
    if (!unitField || !entry || !entry.data || typeof entry.data !== "object") return "";
    const v = entry.data[unitField];
    return v == null ? "" : String(v).trim();
  }

  // "María José Pérez Gómez" → "María Pérez"
  // Asume el formato habitual: nombre(s) + apellido paterno + apellido materno.
  // Respeta partículas: "María de los Ángeles Pérez Gómez" → "María Pérez", "Juan de la Cruz Ruiz" → "Juan de la Cruz".
  const PARTICLES = new Set(["de", "del", "la", "las", "los", "y", "da", "das", "do", "dos", "van", "von", "di", "san", "santa"]);
  function nameGroups(str) {
    const out = []; let buf = [];
    for (const w of str.split(" ").filter(Boolean)) {
      buf.push(w);
      if (!PARTICLES.has(w.toLowerCase())) { out.push(buf.join(" ")); buf = []; }
    }
    if (buf.length) { if (out.length) out[out.length - 1] += " " + buf.join(" "); else out.push(buf.join(" ")); }
    return out;
  }
  function shortName(full) {
    const str = String(full || "").replace(/\s+/g, " ").trim();
    if (!str || /@/.test(str)) return str;
    if (str.includes(",")) { // "Pérez Gómez, María José"
      const [sur, names] = str.split(",", 2).map((x) => x.trim());
      return [nameGroups(names)[0], nameGroups(sur)[0]].filter(Boolean).join(" ");
    }
    const g = nameGroups(str);
    if (g.length <= 2) return g.join(" ");
    return g[0] + " " + g[g.length - 2];
  }

  function speakableName(entry) {
    if (entry.data && typeof entry.data === "object") {
      const k = Object.keys(entry.data).find((k) => SPEAK_KEYS.includes(k.toLowerCase()));
      if (k && String(entry.data[k]).trim()) return String(entry.data[k]).trim();
    }
    const l = entry.label || "";
    if (/^[^@\s]+@[^@\s]+$/.test(l)) return l.split("@")[0].replace(/[._-]+/g, " ");
    return l;
  }

  function announcementText(voice, name, prizeName, unit = "") {
    return splitAnnouncement(voice, name, prizeName, unit).full;
  }

  // Divide la frase en dos partes:
  //  intro → lo que va antes de {nombre} (suena mientras la ruleta frena; no depende del ganador)
  //  outro → desde {nombre} en adelante (suena justo cuando aparece el ganador)
  // Artículo correcto para la unidad: "del Archivo…", "de la Biblioteca…", "de Bibliotecas"
  const MASC = new Set(["archivo", "ballet", "centro", "coro", "despacho", "museo", "parque", "palacio", "sitio", "teatro",
    "departamento", "instituto", "programa", "fondo", "consejo", "sistema", "servicio", "oficial", "comité", "festival",
    "conservatorio", "auditorio", "complejo", "área", "area", "despacho", "ministerio", "viceministerio", "equipo", "taller"]);
  const FEM = new Set(["biblioteca", "orquesta", "escuela", "dirección", "direccion", "subdirección", "unidad", "compañía",
    "compania", "editorial", "banda", "sala", "gerencia", "secretaría", "secretaria", "casa", "oficina", "coordinación",
    "coordinacion", "red", "sede", "jefatura", "división", "division", "sección", "seccion", "galería", "galeria",
    "academia", "fundación", "junta", "comisión", "oficialía", "delegación", "agencia", "gestión", "filmoteca", "fonoteca"]);
  function unitArticle(unit) {
    const words = String(unit).trim().split(/\s+/);
    let w = (words[0] || "").toLowerCase();
    if (["el", "la", "los", "las"].includes(w)) return "";
    if (w === "ex" && words[1]) w = words[1].toLowerCase();
    return MASC.has(w) ? "el" : FEM.has(w) ? "la" : "";
  }

  function splitAnnouncement(voice, name, prizeName, unit = "") {
    const tpl = (prizeName ? voice.template : voice.templateNoPrize) || "";
    const fill = (s) => {
      // sin unidad: se quita también el ", de" que la acompaña
      if (unit) {
        const art = unitArticle(unit);
        s = s.replace(/\b(de)\s+\{unidad\}/gi, (m, de) => art === "el" ? de + "l {unidad}" : art === "la" ? de + " la {unidad}" : m);
      }
      if (!unit) s = s.replace(/\s*,?\s*\b(de la|de los|de las|del|de)\s+\{unidad\}/gi, "");
      return s.replace(/\{unidad\}/gi, unit).replace(/\{premio\}/gi, prizeName || "").replace(/\s+/g, " ").replace(/\s+([,!.])/g, "$1").trim();
    };
    const full = fill(tpl.replace(/\{nombre\}/gi, name));
    const i = tpl.search(/\{nombre\}/i);
    if (i < 0) return { intro: full, outro: "", full };
    const intro = fill(tpl.slice(0, i));
    let outro = fill(tpl.slice(i).replace(/\{nombre\}/gi, name));
    // "Ana Torres! ¡Felicidades!" → "¡Ana Torres! ¡Felicidades!"
    if (!outro.startsWith("¡") && /^[^¡]*!/.test(outro)) outro = "¡" + outro;
    return { intro: /[\p{L}\p{N}]/u.test(intro) ? intro : "", outro, full };
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function findAudioData(json) {
    // Ruta documentada: steps[] (model_output) -> content[] (audio) -> data
    let found = null;
    if (Array.isArray(json.steps)) {
      for (const step of json.steps) {
        if (step.type && step.type !== "model_output") continue;
        for (const c of step.content || []) if (c && c.type === "audio" && c.data) found = c.data;
      }
    }
    if (found) return found;
    if (json.output_audio && json.output_audio.data) return json.output_audio.data;
    // Búsqueda de respaldo por si cambia la forma de la respuesta
    const walk = (o) => {
      if (!o || typeof o !== "object") return;
      const mime = o.mime_type || o.mimeType || "";
      if (typeof o.data === "string" && (o.type === "audio" || /audio/i.test(mime))) found = o.data;
      Object.values(o).forEach(walk);
    };
    walk(json);
    return found;
  }

  // Elige una voz al azar distinta de la anterior (si la configuración es "random")
  let lastRandomVoice = null;
  function pickVoice(setting) {
    if (setting && setting !== "random" && VOICES.includes(setting)) return setting;
    const pool = VOICES.filter((v) => v !== lastRandomVoice);
    lastRandomVoice = pool[randomInt(pool.length)];
    return lastRandomVoice;
  }
  const resolveVoice = (v) => (v && v !== "random" ? v : pickVoice("random"));

  async function geminiTTS(text, voice, signal) {
    if (!voice.apiKey) throw new Error("Falta la clave de Gemini.");
    const textItem = { type: "text", text };
    if (voice.style && voice.style.trim()) textItem.annotations = [{ type: "speech_metadata", style: voice.style.trim() }];
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": voice.apiKey.trim() },
      body: JSON.stringify({
        model: voice.model || DEFAULT_VOICE.model,
        input: [{ type: "user_input", content: [textItem] }],
        response_format: { type: "audio" },
        generation_config: { speech_config: [{ voice: resolveVoice(voice.voice) }] },
      }),
    });
    if (!res.ok) {
      let err = null;
      try { const j = await res.json(); err = (Array.isArray(j) ? j[0] : j)?.error || null; } catch {}
      const reason = JSON.stringify(err?.details || "");
      if (/API_KEY_INVALID/.test(reason)) throw new Error("La clave de Gemini no es válida.");
      if (res.status === 429) throw new Error("Se alcanzó el límite de uso de Gemini. Intenta en un momento.");
      if (res.status === 404) throw new Error("El modelo de voz no existe. Revisa el modelo en opciones avanzadas.");
      throw new Error(err?.message || `Gemini respondió con error ${res.status}`);
    }
    const data = findAudioData(await res.json());
    if (!data) throw new Error("Gemini no devolvió audio.");
    return base64ToBytes(data);
  }

  async function bytesToBuffer(bytes, audioCtx) {
    const isWav = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46; // "RIFF"
    if (isWav) return audioCtx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    // PCM 16 bits, 24 kHz, mono
    const samples = Math.floor(bytes.length / 2);
    const view = new DataView(bytes.buffer, bytes.byteOffset, samples * 2);
    const buf = audioCtx.createBuffer(1, samples, 24000);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < samples; i++) ch[i] = view.getInt16(i * 2, true) / 32768;
    return buf;
  }

  // Reproduce el audio y devuelve el nodo para poder detenerlo
  function playBuffer(buf, audioCtx) {
    const src = audioCtx.createBufferSource();
    const gain = audioCtx.createGain();
    gain.gain.value = 1.4;
    src.buffer = buf;
    src.connect(gain).connect(audioCtx.destination);
    src.start();
    return src;
  }

  // Voz del navegador como respaldo
  function browserSpeak(text) {
    return new Promise((resolve) => {
      if (!("speechSynthesis" in window)) return resolve();
      const u = new SpeechSynthesisUtterance(text.replace(/<[^>]+>/g, ""));
      u.lang = "es-ES";
      const v = speechSynthesis.getVoices().find((v) => /^es/i.test(v.lang));
      if (v) u.voice = v;
      u.rate = 1;
      u.pitch = 1.05;
      u.onend = u.onerror = resolve;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    });
  }

  return {
    load, save, update, reset, onChange, uid, guessUnitField, unitOf, addUnitToTemplate,
    prizeStatus, currentPrize, deliveredCount, prizePool, drawPrize, shortName,
    readFile, parseText, scalarKeys, guessField, toEntries, labelFor, toPrizes,
    randomFloat, randomInt,
    speakableName, pickVoice, announcementText, splitAnnouncement, geminiTTS, bytesToBuffer, playBuffer, browserSpeak,
    VOICES, DEFAULT_VOICE, DEFAULT_PARTICIPANTS,
  };
})();
