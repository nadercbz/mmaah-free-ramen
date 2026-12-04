// Ausgepackt · Mmaah x Bibigo · 3D Szene
// Ein Bild entsteht nur aus t (Sekunden). Keine Uhr, kein Zufall ohne Seed.
// Dieselbe Szene läuft auf der Website (Scroll) und in HyperFrames (Bild für Bild).
//
//   import { erstellen, DAUER } from './geschenk.js';
//   const szene = await erstellen(canvas, { hintergrund: 'transparent', schnee: true });
//   await szene.bereit;
//   szene.groesse(1080, 1920);
//   szene.renderAt(2.5);

import * as THREE from './vendor/three.module.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

export const DAUER = 5.0;

const FARBE = {
  aubergine: '#4F0423',
  orange: '#FF4005',
  gelb: '#FDE233',
  weiss: '#FFFFFF',
};

const CUP_NAMEN = ['kimchi', 'kbbq', 'extraspicy', 'kchicken']; // links nach rechts

// Maße der Box (Welteinheiten, Cup Durchmesser oben = 1)
const BOX = { breite: 2.6, wand: 1.5, dicke: 0.05, boden: 0.06 };
const DECKEL = { breite: 2.74, hoehe: 0.32, ueberlapp: 0.22 };
const BAND = { breite: 0.36, dicke: 0.012 };

// ---------------------------------------------------------------- Helfer
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const bereich = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const easeInQuad = (x) => x * x;
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeInCubic = (x) => x * x * x;
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeInOutSine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
const smoother = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const fract = (x) => x - Math.floor(x);

// Seed RNG (mulberry32), damit jedes Bild exakt gleich wird
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function leinwand(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// ---------------------------------------------------------------- Texturen
function papierTextur(rand) {
  // Aubergine Geschenkpapier mit feiner Faser und leichtem Knitter
  const n = 512;
  const c = leinwand(n, n);
  const g = c.getContext('2d');
  g.fillStyle = FARBE.aubergine;
  g.fillRect(0, 0, n, n);
  // weiche Wolken
  for (let i = 0; i < 60; i++) {
    const x = rand() * n, y = rand() * n, r = 30 + rand() * 90;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    const hell = rand() < 0.5;
    grad.addColorStop(0, hell ? 'rgba(255,220,235,0.05)' : 'rgba(0,0,0,0.07)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  }
  // Fasern
  for (let i = 0; i < 2600; i++) {
    const x = rand() * n, y = rand() * n;
    const l = 3 + rand() * 14, w = rand() * Math.PI;
    g.strokeStyle = rand() < 0.5 ? `rgba(255,200,220,${0.03 + rand() * 0.05})` : `rgba(20,0,8,${0.05 + rand() * 0.08})`;
    g.lineWidth = 0.6 + rand() * 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(w) * l, y + Math.sin(w) * l);
    g.stroke();
  }
  // Körnung
  const img = g.getImageData(0, 0, n, n);
  for (let i = 0; i < img.data.length; i += 4) {
    const k = (rand() - 0.5) * 14;
    img.data[i] += k; img.data[i + 1] += k * 0.6; img.data[i + 2] += k * 0.8;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;

  // Relief (Graustufen) für bumpMap
  const b = leinwand(n, n);
  const bg = b.getContext('2d');
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, n, n);
  for (let i = 0; i < 40; i++) {
    // Knitterlinien
    bg.strokeStyle = `rgba(${rand() < 0.5 ? 255 : 0},${0},${0},0)`;
    const x = rand() * n, y = rand() * n, w = rand() * Math.PI, l = 60 + rand() * 200;
    const grad = bg.createLinearGradient(x, y, x + Math.cos(w + 1.57) * 6, y + Math.sin(w + 1.57) * 6);
    grad.addColorStop(0, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(0,0,0,0.18)');
    bg.strokeStyle = grad;
    bg.lineWidth = 2 + rand() * 3;
    bg.beginPath();
    bg.moveTo(x, y);
    bg.lineTo(x + Math.cos(w) * l, y + Math.sin(w) * l);
    bg.stroke();
  }
  const bi = bg.getImageData(0, 0, n, n);
  for (let i = 0; i < bi.data.length; i += 4) {
    const k = (rand() - 0.5) * 40;
    bi.data[i] += k; bi.data[i + 1] += k; bi.data[i + 2] += k;
  }
  bg.putImageData(bi, 0, 0);
  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map: t, bump };
}

function innenTextur(rand) {
  // Innenseite der Box: Gelb mit feiner Kartonstruktur
  const n = 256;
  const c = leinwand(n, n);
  const g = c.getContext('2d');
  g.fillStyle = FARBE.gelb;
  g.fillRect(0, 0, n, n);
  const img = g.getImageData(0, 0, n, n);
  for (let i = 0; i < img.data.length; i += 4) {
    const k = (rand() - 0.5) * 10;
    img.data[i] += k; img.data[i + 1] += k; img.data[i + 2] += k * 0.5;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function bandTextur(schriftDa) {
  // Orange Band, 선물 in Aubergine. Eine Kachel = 4 x Bandbreite lang.
  const w = 512, h = 128;
  const c = leinwand(w, h);
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  const zeichnen = () => {
    g.fillStyle = FARBE.orange;
    g.fillRect(0, 0, w, h);
    // feine Satinlinien
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.035)';
      g.fillRect(0, y, w, 1);
    }
    // Webkante
    g.fillStyle = 'rgba(79,4,35,0.55)';
    g.fillRect(0, 6, w, 3);
    g.fillRect(0, h - 9, w, 3);
    g.fillStyle = FARBE.aubergine;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // Hangul nie fetter als 400
    g.font = `400 ${Math.round(h * 0.56)}px "Seonmul", "Black Han Sans", sans-serif`;
    g.fillText('선물', w * 0.25, h * 0.53);
    g.fillText('선물', w * 0.75, h * 0.53);
    // kleine Rauten als Trenner
    for (const x of [0, w * 0.5, w]) {
      g.save();
      g.translate(x, h * 0.5);
      g.rotate(Math.PI / 4);
      g.fillRect(-5, -5, 10, 10);
      g.restore();
    }
    t.needsUpdate = true;
  };
  zeichnen();
  schriftDa.then(zeichnen);
  return t;
}

function weicherPunkt(groesse, innen, aussen) {
  const c = leinwand(groesse, groesse);
  const g = c.getContext('2d');
  const r = groesse / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, innen);
  grad.addColorStop(1, aussen);
  g.fillStyle = grad;
  g.fillRect(0, 0, groesse, groesse);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function dampfTextur(rand) {
  // weiche, leicht unregelmäßige Rauchwolke
  const n = 128;
  const c = leinwand(n, n);
  const g = c.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const x = n / 2 + (rand() - 0.5) * n * 0.35;
    const y = n / 2 + (rand() - 0.5) * n * 0.35;
    const r = n * (0.18 + rand() * 0.2);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function uvSkalieren(geo, su, sv = 1) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

// ---------------------------------------------------------------- Cup
function cupGeometrie(geo, kal, vorne) {
  // Kegelstumpf, vordere Hälfte bekommt das Foto exakt so gemappt,
  // wie die Kamera es frontal sieht: x = cx + hw * sin(theta)
  const rO = 0.5, rU = 0.5 * geo.radiusUntenZuOben, H = geo.hoeheZuDurchmesserOben;
  const segU = 40, segV = 18;
  const pos = [], uv = [], idx = [];
  const t0 = vorne ? -Math.PI / 2 : Math.PI / 2;
  const t1 = vorne ? Math.PI / 2 : (3 * Math.PI) / 2;
  for (let j = 0; j <= segV; j++) {
    const h = j / segV; // 0 unten, 1 oben
    const r = lerp(rU, rO, h);
    for (let i = 0; i <= segU; i++) {
      const th = lerp(t0, t1, i / segU);
      const s = Math.sin(th), c = Math.cos(th);
      pos.push(r * s, h * H, r * c);
      if (kal) {
        const hw = lerp(kal.hwUnten, kal.hwOben, h) * 0.992;
        const y0 = lerp(kal.yUnten, kal.yOben, h);
        const e = lerp(kal.eUnten, kal.eOben, h);
        const u = kal.cx + hw * s;
        const yv = y0 + e * Math.max(0, c);
        uv.push(u, 1 - yv);
      } else {
        uv.push(i / segU, h);
      }
    }
  }
  const zeile = segU + 1;
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * zeile + i, b = a + 1, c = a + zeile, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function baueCup(geo, kal, etikett, mats) {
  const H = geo.hoeheZuDurchmesserOben;
  const rO = 0.5, rU = 0.5 * geo.radiusUntenZuOben;
  const gruppe = new THREE.Group();

  const frontMat = new THREE.MeshStandardMaterial({
    map: etikett,
    roughness: 0.42,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveMap: etikett,
    emissiveIntensity: 0.22, // hält die echten Farben lesbar, ohne umzufärben
  });
  const front = new THREE.Mesh(cupGeometrie(geo, kal, true), frontMat);
  const back = new THREE.Mesh(cupGeometrie(geo, null, false), mats.cupRueck);
  front.castShadow = back.castShadow = true;
  front.receiveShadow = back.receiveShadow = true;
  gruppe.add(front, back);

  // weißer Papierrand oben
  const band = new THREE.Mesh(new THREE.CylinderGeometry(rO + 0.014, rO + 0.004, 0.04, 48, 1, true), mats.papierWeiss);
  band.position.y = H + 0.018;
  const lippe = new THREE.Mesh(new THREE.TorusGeometry(rO + 0.016, 0.017, 10, 56), mats.papierWeiss);
  lippe.rotation.x = Math.PI / 2;
  lippe.position.y = H + 0.04;
  band.castShadow = lippe.castShadow = true;
  // Deckel (dunkelgrüne Folie)
  const deckel = new THREE.Mesh(new THREE.CircleGeometry(rO + 0.012, 48), mats.cupDeckel);
  deckel.rotation.x = -Math.PI / 2;
  deckel.position.y = H + 0.05;
  // Boden
  const boden = new THREE.Mesh(new THREE.CircleGeometry(rU, 32), mats.cupRueck);
  boden.rotation.x = Math.PI / 2;
  boden.position.y = 0.001;
  gruppe.add(band, lippe, deckel, boden);
  gruppe.userData.hoehe = H + 0.06;
  return gruppe;
}

// ---------------------------------------------------------------- Szene
export async function erstellen(canvas, optionen = {}) {
  const opt = {
    hintergrund: 'transparent',
    schnee: false,
    bucket: false,
    pixelRatio: Math.min(globalThis.devicePixelRatio || 1, 2),
    antialias: true,
    belichtung: 1.0,
    toneMapping: 'neutral', // 'neutral' (Standard, Produktfarben bleiben echt) | 'aces' | 'agx'
    schattenAufloesung: 2048,
    ...optionen,
  };
  const basis = (p) => new URL(p, import.meta.url).href;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: opt.antialias,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(opt.pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping }[opt.toneMapping] ?? THREE.NeutralToneMapping;
  renderer.toneMappingExposure = opt.belichtung;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = true;

  const scene = new THREE.Scene();
  const setzeHintergrund = (h) => {
    if (!h || h === 'transparent') {
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
    } else {
      scene.background = new THREE.Color(h);
      renderer.setClearColor(new THREE.Color(h), 1);
    }
  };
  setzeHintergrund(opt.hintergrund);

  // Umgebung: RoomEnvironment über PMREM
  const pmrem = new THREE.PMREMGenerator(renderer);
  const raum = new RoomEnvironment();
  scene.environment = pmrem.fromScene(raum, 0.04).texture;
  scene.environmentIntensity = 0.55;
  raum.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 120);

  // Licht: warmes Hauptlicht, orange Kante, sanfte Aufhellung
  const haupt = new THREE.DirectionalLight(0xfff0dc, 2.0);
  haupt.position.set(-4.5, 8, 6);
  haupt.castShadow = true;
  haupt.shadow.mapSize.set(opt.schattenAufloesung, opt.schattenAufloesung);
  const sc = haupt.shadow.camera;
  sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 1; sc.far = 30;
  haupt.shadow.radius = 5;
  haupt.shadow.normalBias = 0.02;
  haupt.shadow.bias = -0.0002;
  haupt.shadow.intensity = 0.85;
  scene.add(haupt, haupt.target);

  const kante = new THREE.DirectionalLight(0xff5a1f, 3.2);
  kante.position.set(5, 1.6, -6);
  scene.add(kante);
  const kante2 = new THREE.DirectionalLight(0xff7a3a, 1.4);
  kante2.position.set(-6, 1.4, -5);
  scene.add(kante2);
  const aufheller = new THREE.HemisphereLight(0xfff1e6, 0x3a0a1c, 0.5);
  scene.add(aufheller);

  // Boden: nur Schatten, damit Seite und Video ihren Hintergrund setzen
  const bodenMat = new THREE.ShadowMaterial({ opacity: 0.38 });
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), bodenMat);
  boden.rotation.x = -Math.PI / 2;
  boden.receiveShadow = true;
  scene.add(boden);

  // ------------------------------------------------ Laden
  const schrift = new FontFace('Seonmul', `url(${basis('./tex/seonmul.ttf')})`, { weight: '400' });
  const schriftDa = schrift.load().then((f) => { document.fonts.add(f); }).catch(() => {});

  const rand = rng(20261215);
  const papier = papierTextur(rand);
  const innen = innenTextur(rand);
  const band = bandTextur(schriftDa);

  const lader = new THREE.TextureLoader();
  const kalDa = fetch(basis('./tex/cups.json')).then((r) => r.json());
  const etikettenDa = Promise.all(
    CUP_NAMEN.map((n) => lader.loadAsync(basis(`./tex/cup_${n}.webp`)).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    }))
  );

  // Logo für die vordere Klappe (Innenseite, liegt am Ende wie eine Bühnenschürze)
  const logoDa = new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = basis('./tex/logo.svg');
  });

  // ------------------------------------------------ Materialien
  const mats = {
    papier: new THREE.MeshStandardMaterial({ color: 0xc9b2d6, map: papier.map, bumpMap: papier.bump, bumpScale: 0.6, roughness: 0.7, metalness: 0 }),
    innen: new THREE.MeshStandardMaterial({ map: innen, roughness: 0.8 }),
    band: new THREE.MeshStandardMaterial({ color: 0xe6e6e6, map: band, roughness: 0.62, metalness: 0, transparent: true, side: THREE.DoubleSide }),
    papierWeiss: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.55 }),
    cupRueck: new THREE.MeshStandardMaterial({ color: 0x0f1f13, roughness: 0.5 }),
    cupDeckel: new THREE.MeshStandardMaterial({ color: 0x24603a, roughness: 0.7, metalness: 0.0 }),
  };
  const papierFuer = (w, h) => {
    const m = mats.papier.clone();
    m.map = papier.map.clone();
    m.map.repeat.set(w / 1.3, h / 1.3);
    m.bumpMap = papier.bump.clone();
    m.bumpMap.repeat.copy(m.map.repeat);
    return m;
  };

  // ------------------------------------------------ Geschenk
  const geschenk = new THREE.Group(); // fällt und staucht
  scene.add(geschenk);
  const huelle = new THREE.Group(); // Stauchung um den Boden
  geschenk.add(huelle);

  // Boden der Box
  const bodenPlatte = new THREE.Mesh(
    new THREE.BoxGeometry(BOX.breite - 2 * BOX.dicke, BOX.boden, BOX.breite - 2 * BOX.dicke),
    [mats.papier, mats.papier, mats.innen, mats.papier, mats.papier, mats.papier]
  );
  bodenPlatte.position.y = BOX.boden / 2;
  bodenPlatte.castShadow = bodenPlatte.receiveShadow = true;
  huelle.add(bodenPlatte);

  // vier Wände, jede in eigener Scharnier Gruppe
  const waende = [];
  const wandPapier = papierFuer(BOX.breite, BOX.wand);
  for (let k = 0; k < 4; k++) {
    const seite = new THREE.Group();
    seite.rotation.y = (k * Math.PI) / 2;
    const scharnier = new THREE.Group();
    scharnier.position.set(0, 0, BOX.breite / 2);
    const breite = k % 2 === 0 ? BOX.breite : BOX.breite - 2 * BOX.dicke;
    const innenMat = k === 0 ? mats.innen.clone() : mats.innen; // vorne bekommt das Logo
    const wand = new THREE.Mesh(
      new THREE.BoxGeometry(breite, BOX.wand, BOX.dicke),
      [wandPapier, wandPapier, wandPapier, wandPapier, wandPapier, innenMat]
    );
    wand.position.set(0, BOX.wand / 2, -BOX.dicke / 2);
    wand.castShadow = wand.receiveShadow = true;
    scharnier.add(wand);
    seite.add(scharnier);
    huelle.add(seite);
    waende.push({ scharnier, wand, innenMat });
  }

  // Logo auf die Innenseite der vorderen Wand
  logoDa.then((img) => {
    if (!img) return;
    const w = 1024, h = 590;
    const c = leinwand(w, h);
    const g = c.getContext('2d');
    g.drawImage(innen.image, 0, 0, w, h);
    const lw = w * 0.62, lh = (lw * 159.71) / 509.47;
    g.drawImage(img, (w - lw) / 2, h * 0.5 - lh / 2, lw, lh);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    // Innenseite (-z) der Wand: u läuft gespiegelt, deshalb flipX über repeat
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(-1, -1);
    t.offset.set(1, 1);
    waende[0].innenMat.map = t;
    waende[0].innenMat.needsUpdate = true;
  });

  // Deckel
  const deckelGruppe = new THREE.Group();
  const deckelY = BOX.wand - DECKEL.ueberlapp;
  deckelGruppe.position.y = deckelY;
  huelle.add(deckelGruppe);
  const deckelMesh = new THREE.Mesh(
    new THREE.BoxGeometry(DECKEL.breite, DECKEL.hoehe, DECKEL.breite),
    papierFuer(DECKEL.breite, DECKEL.breite)
  );
  deckelMesh.position.y = DECKEL.hoehe / 2;
  deckelMesh.castShadow = deckelMesh.receiveShadow = true;
  deckelGruppe.add(deckelMesh);
  const deckelOben = DECKEL.hoehe;

  // Bänder: zwei Bänder über Kreuz, je 5 Stücke (Deckel oben, 2 Deckelseiten, 2 Wände)
  function bandStueck(laenge) {
    const geo = new THREE.BoxGeometry(laenge, BAND.dicke, BAND.breite);
    uvSkalieren(geo, laenge / (BAND.breite * 4));
    const m = new THREE.Mesh(geo, mats.band);
    m.castShadow = true;
    return m;
  }
  const baender = [];
  for (let b = 0; b < 2; b++) {
    const g = new THREE.Group();
    g.rotation.y = b * Math.PI / 2;
    const oben = bandStueck(DECKEL.breite + 0.02);
    oben.position.set(0, deckelY + deckelOben + BAND.dicke / 2 + b * 0.003, 0);
    g.add(oben);
    for (const s of [-1, 1]) {
      const dSeite = bandStueck(DECKEL.hoehe + 0.02);
      dSeite.rotation.z = Math.PI / 2;
      dSeite.position.set(s * (DECKEL.breite / 2 + BAND.dicke / 2), deckelY + DECKEL.hoehe / 2, 0);
      g.add(dSeite);
      const wSeite = bandStueck(deckelY + 0.01);
      wSeite.rotation.z = Math.PI / 2;
      wSeite.position.set(s * (BOX.breite / 2 + BAND.dicke / 2), deckelY / 2, 0);
      g.add(wSeite);
    }
    huelle.add(g);
    baender.push(g);
  }

  // Schleife
  const schleife = new THREE.Group();
  schleife.position.y = deckelY + deckelOben + BAND.dicke;
  huelle.add(schleife);
  const schlaufen = [];
  for (const s of [-1, 1]) {
    const halter = new THREE.Group(); // Drehpunkt am Knoten
    const geo = new THREE.CylinderGeometry(0.3, 0.3, BAND.breite * 0.95, 40, 1, true);
    // Schrift auf der Schlaufe aufrecht: u spiegeln, v umdrehen
    const uvs = geo.attributes.uv;
    for (let i = 0; i < uvs.count; i++) uvs.setXY(i, -uvs.getX(i) * 2, 1 - uvs.getY(i));
    const schlaufe = new THREE.Mesh(geo, mats.band);
    schlaufe.rotation.x = Math.PI / 2; // Achse in z, Band läuft im Kreis in xy
    schlaufe.scale.set(1.35, 1, 0.62);
    schlaufe.position.set(s * 0.4, 0.22, 0);
    schlaufe.castShadow = true;
    halter.add(schlaufe);
    halter.rotation.z = s * -0.38; // nach außen hochgestellt
    halter.rotation.y = s * 0.22;
    schleife.add(halter);
    schlaufen.push({ halter, s });
  }
  const knoten = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, BAND.breite * 0.9, 24), mats.band);
  knoten.rotation.x = Math.PI / 2;
  knoten.position.y = 0.09;
  knoten.scale.set(1, 1, 1);
  knoten.castShadow = true;
  schleife.add(knoten);
  const enden = [];
  for (const s of [-1, 1]) {
    const geo = new THREE.BoxGeometry(0.75, BAND.dicke, BAND.breite * 0.85);
    uvSkalieren(geo, 0.75 / (BAND.breite * 4));
    const ende = new THREE.Mesh(geo, mats.band);
    ende.position.set(s * 0.32, 0.012, s * 0.28);
    ende.rotation.y = s * 0.75;
    ende.castShadow = true;
    schleife.add(ende);
    enden.push(ende);
  }

  // ------------------------------------------------ Cups
  const cups = [];
  const cupsDa = Promise.all([kalDa, etikettenDa]).then(([kal, etiketten]) => {
    CUP_NAMEN.forEach((n, i) => {
      const cup = baueCup(kal.geometrie, kal.cups[n], etiketten[i], mats);
      geschenk.add(cup);
      cups[i] = cup;
    });
    dampfBauen();
  });

  // Start im Karton (2 x 2), Ende im Bogen
  const CUP_START = [
    [-0.6, -0.55], [-0.6, 0.55], [0.6, -0.55], [0.6, 0.55],
  ];
  const CUP_ENDE = [
    { x: -1.95, z: -0.3, ry: 0.24 },
    { x: -0.65, z: 0.22, ry: 0.08 },
    { x: 0.65, z: 0.22, ry: -0.08 },
    { x: 1.95, z: -0.3, ry: -0.24 },
  ];
  const CUP_SCHEITEL = [2.0, 2.45, 2.45, 2.0];

  // Dampf: deterministische Sprites je Cup
  const dampfTex = dampfTextur(rng(77));
  const dampf = [];
  const DAMPF_PRO_CUP = 14;
  function dampfBauen() {
    const r = rng(4242);
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < DAMPF_PRO_CUP; k++) {
        const m = new THREE.SpriteMaterial({ map: dampfTex, transparent: true, depthWrite: false, opacity: 0, color: 0xfff8f0 });
        const s = new THREE.Sprite(m);
        s.renderOrder = 5;
        s.userData = { cup: i, phase: k / DAMPF_PRO_CUP + r() * 0.08, seed: r() * 10, dreh: (r() - 0.5) * 2 };
        m.rotation = r() * Math.PI * 2;
        scene.add(s);
        dampf.push(s);
      }
    }
  }

  // Bucket (optional), steht am Ende hinter den Cups
  let bucket = null;
  let bucketDa = Promise.resolve();
  if (opt.bucket) {
    const t = new THREE.Texture();
    t.colorSpace = THREE.SRGBColorSpace;
    bucketDa = lader.loadAsync(basis('./tex/bucket_voll.webp')).then((geladen) => {
      t.image = geladen.image;
      t.needsUpdate = true;
    });
    const breite = 2.2, hoehe = (breite * 1105) / 815;
    bucket = new THREE.Mesh(
      new THREE.PlaneGeometry(breite, hoehe),
      new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.02, roughness: 0.7 })
    );
    bucket.geometry.translate(0, hoehe / 2, 0);
    bucket.position.set(0, 0.06, -1.05);
    scene.add(bucket);
  }

  // Schnee (optional): Positionen aus Seed, Bewegung nur aus t
  let schnee = null;
  const SCHNEE_N = 320;
  const schneeDaten = [];
  {
    const r = rng(1312);
    for (let i = 0; i < SCHNEE_N; i++) {
      schneeDaten.push({ x: (r() - 0.5) * 16, y: r() * 11, z: -6 + r() * 11, v: 0.35 + r() * 0.45, a: r() * 6.28, w: 0.15 + r() * 0.3 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SCHNEE_N * 3), 3));
    const mat = new THREE.PointsMaterial({
      map: weicherPunkt(64, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
      size: 0.1,
      sizeAttenuation: true,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    schnee = new THREE.Points(geo, mat);
    schnee.frustumCulled = false;
    schnee.visible = !!opt.schnee;
    scene.add(schnee);
  }

  // ------------------------------------------------ Kamera
  const ziel = new THREE.Vector3();
  function kameraSetzen(t) {
    const aspect = camera.aspect;
    // Bogen 3,0 bis 4,5: Azimut -35° auf 0°, Höhe 30° auf 8°, Push in
    const k = easeInOutSine(bereich(t, 3.0, 4.5));
    const vor = bereich(t, 0, 3.0);
    const az = THREE.MathUtils.degToRad(lerp(lerp(-38, -35, vor), 0, k));
    const el = THREE.MathUtils.degToRad(lerp(lerp(31, 28, vor), 11, k));
    // Inhalt, der ins Bild muss (halbe Breite, halbe Höhe), und Ziel
    const auf = easeInOutCubic(bereich(t, 1.2, 2.0));
    const hoch = easeInOutCubic(bereich(t, 2.0, 3.0));
    let halbB = lerp(1.95, 2.9, auf);
    let halbH = lerp(1.55, 1.75, auf);
    let zy = lerp(0.85, 0.75, auf);
    halbH = lerp(halbH, 2.05, hoch);
    zy = lerp(zy, 1.45, hoch);
    halbB = lerp(halbB, 2.75, k);
    halbH = lerp(halbH, 1.12, k);
    zy = lerp(zy, 0.62, k);
    const push = lerp(1.0, 0.94, k);
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(halbH / tanV, halbB / (tanV * aspect)) * push + 1.2;
    ziel.set(0, zy, 0);
    camera.position.set(
      Math.sin(az) * Math.cos(el) * d,
      zy + Math.sin(el) * d,
      Math.cos(az) * Math.cos(el) * d
    );
    camera.lookAt(ziel);
  }

  // ------------------------------------------------ renderAt
  const tmpQ = new THREE.Quaternion();
  function aktualisieren(tRoh) {
    const t = Math.min(DAUER, Math.max(0, tRoh));

    // 0,0 bis 0,6: Fall und Stauchen
    const fall = easeInQuad(bereich(t, 0, 0.42));
    geschenk.position.y = lerp(7.5, 0, fall);
    geschenk.rotation.y = lerp(-0.5, 0, easeOutCubic(bereich(t, 0, 0.45)));
    const st = bereich(t, 0.42, 0.62);
    const stauch = st > 0 ? Math.sin(st * Math.PI) * (1 - st * 0.4) : 0;
    huelle.scale.set(1 + stauch * 0.07, 1 - stauch * 0.14, 1 + stauch * 0.07);

    // 0,6 bis 1,0: Schleife geht auf
    const sAuf = easeInOutCubic(bereich(t, 0.6, 1.08));
    for (const { halter, s } of schlaufen) {
      halter.rotation.z = s * lerp(-0.38, -2.0, sAuf);
      halter.rotation.y = s * lerp(0.22, 1.1, sAuf);
      const sk = 1 - easeInCubic(bereich(t, 0.78, 1.12));
      halter.scale.setScalar(Math.max(0.0001, sk));
    }
    const kn = 1 - easeInCubic(bereich(t, 0.9, 1.12));
    knoten.scale.setScalar(Math.max(0.0001, kn));
    const enAus = easeInCubic(bereich(t, 0.82, 1.12));
    enden.forEach((e, i) => {
      e.scale.set(Math.max(0.0001, 1 - enAus), 1, 1);
    });
    schleife.visible = t < 1.13;

    // 0,75 bis 1,2: Bänder gleiten seitlich weg
    const bWeg = easeInCubic(bereich(t, 0.86, 1.2));
    baender[0].position.z = bWeg * 3.2;
    baender[1].position.x = -bWeg * 3.2;
    mats.band.opacity = 1 - easeInQuad(bereich(t, 0.95, 1.2));
    baender.forEach((b) => { b.visible = t < 1.2; });

    // 1,2 bis 2,0: Deckel fliegt weg, Wände klappen auf
    const dk = bereich(t, 1.2, 1.9);
    deckelGruppe.position.set(lerp(0, -1.6, easeInQuad(dk)), deckelY + easeInQuad(dk) * 7.5 + easeOutCubic(dk) * 0.6, lerp(0, -2.6, easeInQuad(dk)));
    deckelGruppe.rotation.set(-easeInQuad(dk) * 1.3, easeInQuad(dk) * 0.6, easeInQuad(dk) * 0.5);
    deckelGruppe.visible = t < 1.95;
    waende.forEach((w, k) => {
      const a = easeOutCubic(bereich(t, 1.32 + k * 0.05, 1.98));
      // kleines Nachfedern, bleibt über dem Boden
      const feder = Math.sin(bereich(t, 1.75 + k * 0.05, 2.15) * Math.PI) * 0.06;
      w.scharnier.rotation.x = a * (Math.PI / 2) - feder;
    });

    // Cups
    cups.forEach((cup, i) => {
      if (!cup) return;
      const [sx, sz] = CUP_START[i];
      const e = CUP_ENDE[i];
      // 2,0 bis 3,0: aufsteigen und fächern
      const h = easeInOutCubic(bereich(t, 2.0 + i * 0.06, 2.82 + i * 0.06));
      const scheitel = { x: e.x * 0.88, y: CUP_SCHEITEL[i], z: e.z * 0.6 + 0.15 };
      let x = lerp(sx, scheitel.x, h);
      let y = lerp(BOX.boden, scheitel.y, h) + Math.sin(h * Math.PI) * 0.25;
      let z = lerp(sz, scheitel.z, h);
      let ry = lerp(0, e.ry * 1.3, h);
      let rz = lerp(0, -Math.sign(e.x) * (Math.abs(e.x) > 1 ? 0.16 : 0.07), h);
      // 3,0 bis 4,5: sanft landen
      const l = smoother(bereich(t, 3.0 + i * 0.05, 4.35 + i * 0.03));
      x = lerp(x, e.x, l);
      y = lerp(y, BOX.boden - 0.005, l);
      z = lerp(z, e.z, l);
      ry = lerp(ry, e.ry, l);
      rz = lerp(rz, 0, l);
      cup.position.set(x, y, z);
      cup.rotation.set(0, ry, rz);
    });

    // Dampf
    const dHuelle = smoother(bereich(t, 2.15, 2.9)) * lerp(1, 0.7, bereich(t, 3.5, 5));
    for (const s of dampf) {
      const cup = cups[s.userData.cup];
      if (!cup) continue;
      const { phase, seed, dreh } = s.userData;
      const alter = fract((t - 2.0) / 1.7 + phase);
      const top = cup.position.y + cup.userData.hoehe;
      s.position.set(
        cup.position.x + Math.sin(alter * 3.1 + seed) * 0.12 * alter,
        top - 0.12 + alter * 0.9,
        cup.position.z + Math.cos(alter * 2.3 + seed) * 0.08 * alter
      );
      const g = 0.26 + alter * 0.62;
      s.scale.set(g, g, 1);
      s.material.rotation = seed + dreh * alter;
      // schnell sichtbar, langsam weg: Maximum im unteren Drittel
      s.material.opacity = dHuelle * Math.pow(Math.sin(Math.PI * Math.pow(alter, 0.6)), 1.4) * 0.26;
      s.visible = s.material.opacity > 0.002;
    }

    // Bucket
    if (bucket) {
      const b = easeOutCubic(bereich(t, 3.3, 4.4));
      bucket.scale.set(lerp(0.6, 1, b), Math.max(0.0001, b), 1);
      bucket.material.opacity = b;
      bucket.visible = b > 0.001;
    }

    // Schnee
    if (schnee && schnee.visible) {
      const p = schnee.geometry.attributes.position;
      for (let i = 0; i < SCHNEE_N; i++) {
        const f = schneeDaten[i];
        const y = ((f.y - f.v * t) % 11 + 11) % 11 - 1;
        p.setXYZ(i, f.x + Math.sin(t * 0.7 + f.a) * f.w, y, f.z + Math.cos(t * 0.5 + f.a) * f.w * 0.6);
      }
      p.needsUpdate = true;
    }

    kameraSetzen(t);
  }

  let breiteAkt = canvas.width || 1, hoeheAkt = canvas.height || 1;
  function groesse(w, h, stilSetzen = false) {
    breiteAkt = Math.max(1, Math.round(w));
    hoeheAkt = Math.max(1, Math.round(h));
    renderer.setSize(breiteAkt, hoeheAkt, stilSetzen);
    camera.aspect = breiteAkt / hoeheAkt;
    camera.updateProjectionMatrix();
  }
  groesse(canvas.clientWidth || canvas.width || 800, canvas.clientHeight || canvas.height || 1000);

  function renderAt(t) {
    aktualisieren(t);
    renderer.render(scene, camera);
  }

  const bereit = Promise.all([schriftDa, cupsDa, logoDa, bucketDa]).then(() => {
    // einmal alles kompilieren, damit das erste echte Bild nicht hakt
    renderer.compile(scene, camera);
    return true;
  });

  return {
    renderAt,
    groesse,
    bereit,
    dauer: DAUER,
    setzeHintergrund,
    setzeSchnee: (an) => { if (schnee) schnee.visible = !!an; },
    setzePixelRatio: (pr) => { renderer.setPixelRatio(pr); groesse(breiteAkt, hoeheAkt); },
    renderer,
    scene,
    camera,
  };
}
