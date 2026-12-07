/**
 * Draws the artwork: the number 42 as a constellation in a night sky.
 *
 * The image is described as SVG (vector shapes), then rendered to a PNG, the
 * format wallets and explorers display most reliably. The digits are drawn
 * with lines, not with a font, so the result does not depend on the fonts
 * installed on the machine. The random background stars come from a seeded
 * generator, so every run draws exactly the same sky.
 *
 * Usage: npm run generate-art
 * Writes mint/42-constellation.svg and mint/42-constellation.png.
 */

import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { ARTWORK_PNG_PATH, ARTWORK_SVG_PATH } from "./config.js";
import { runScript } from "./wallet.js";

/** Width and height of the square image, in pixels. */
const CANVAS_SIZE = 1200;

/** Seed of the background sky. 42, of course. */
const SKY_SEED = 42;

type Point = readonly [x: number, y: number];

/** The digit 4: a diagonal and a crossbar, then the vertical stroke. */
const DIGIT_FOUR_STROKES: Point[][] = [
  [
    [440, 290],
    [330, 495],
    [215, 705],
    [440, 705],
    [560, 705],
  ],
  [
    [440, 290],
    [440, 500],
    [440, 705],
    [440, 910],
  ],
];

/** The digit 2: a hook, a long diagonal, then the base. */
const DIGIT_TWO_STROKES: Point[][] = [
  [
    [665, 425],
    [705, 335],
    [795, 290],
    [890, 305],
    [955, 375],
    [960, 470],
    [905, 575],
    [785, 735],
    [665, 910],
    [830, 910],
    [995, 910],
  ],
];

const DIGIT_STROKES = [...DIGIT_FOUR_STROKES, ...DIGIT_TWO_STROKES];

/**
 * Small deterministic random number generator (mulberry32).
 * Returns a function producing numbers in [0, 1), always the same sequence
 * for the same seed.
 */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function toPolylinePoints(stroke: Point[]): string {
  return stroke.map(([x, y]) => `${x},${y}`).join(" ");
}

/** The scattered background stars: many faint ones, a few brighter. */
function drawBackgroundStars(random: () => number): string {
  const starColors = ["#ffffff", "#cfe3ff", "#ffe9c4", "#b9c8ff"];
  const stars: string[] = [];
  for (let index = 0; index < 420; index++) {
    const x = (random() * CANVAS_SIZE).toFixed(1);
    const y = (random() * CANVAS_SIZE).toFixed(1);
    // Squaring the random value makes small stars far more common.
    const radius = (0.4 + random() ** 2 * 2.2).toFixed(2);
    const opacity = (0.25 + random() * 0.65).toFixed(2);
    const color = starColors[Math.floor(random() * starColors.length)];
    stars.push(
      `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" opacity="${opacity}"/>`,
    );
  }
  return stars.join("\n    ");
}

/** A four-pointed sparkle marking a star of the constellation. */
function drawConstellationStar([x, y]: Point, isMajor: boolean): string {
  const rayLength = isMajor ? 34 : 20;
  const rayWidth = isMajor ? 5 : 3.5;
  const coreRadius = isMajor ? 9 : 6;
  const sparkle =
    `M ${x} ${y - rayLength} L ${x + rayWidth} ${y - rayWidth} ` +
    `L ${x + rayLength} ${y} L ${x + rayWidth} ${y + rayWidth} ` +
    `L ${x} ${y + rayLength} L ${x - rayWidth} ${y + rayWidth} ` +
    `L ${x - rayLength} ${y} L ${x - rayWidth} ${y - rayWidth} Z`;
  return (
    `<circle cx="${x}" cy="${y}" r="${coreRadius * 3}" fill="url(#starHalo)"/>` +
    `<path d="${sparkle}" fill="#ffffff"/>` +
    `<circle cx="${x}" cy="${y}" r="${coreRadius}" fill="#ffffff"/>`
  );
}

/** Builds the complete SVG document. */
export function buildArtworkSvg(): string {
  const random = createSeededRandom(SKY_SEED);

  const digitLines = DIGIT_STROKES.map(
    (stroke) => `<polyline points="${toPolylinePoints(stroke)}"/>`,
  ).join("\n      ");

  // The first and last point of each stroke get a larger star.
  const constellationStars = DIGIT_STROKES.flatMap((stroke) =>
    stroke.map((point, index) =>
      drawConstellationStar(point, index === 0 || index === stroke.length - 1),
    ),
  ).join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" viewBox="0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}">
  <title>42 Constellation</title>
  <defs>
    <radialGradient id="sky" cx="50%" cy="46%" r="75%">
      <stop offset="0%" stop-color="#16224f"/>
      <stop offset="55%" stop-color="#0a1030"/>
      <stop offset="100%" stop-color="#03040f"/>
    </radialGradient>
    <radialGradient id="starHalo">
      <stop offset="0%" stop-color="#bfe0ff" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#bfe0ff" stop-opacity="0"/>
    </radialGradient>
    <!-- Canvas coordinates (userSpaceOnUse): a gradient sized to each line's
         own box would be undefined for the perfectly vertical bar of the 4. -->
    <linearGradient id="lineColor" gradientUnits="userSpaceOnUse" x1="200" y1="290" x2="1000" y2="910">
      <stop offset="0%" stop-color="#8fd3ff"/>
      <stop offset="50%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#c9a6ff"/>
    </linearGradient>
    <filter id="nebulaBlur" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="90"/>
    </filter>
    <filter id="lineGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="14"/>
    </filter>
  </defs>

  <rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="url(#sky)"/>

  <!-- Nebula: large blurred clouds of colour behind the stars. -->
  <g filter="url(#nebulaBlur)" opacity="0.55">
    <ellipse cx="330" cy="560" rx="300" ry="210" fill="#3a2a8c"/>
    <ellipse cx="860" cy="640" rx="280" ry="230" fill="#0f5f8f"/>
    <ellipse cx="640" cy="250" rx="260" ry="120" fill="#7a2f7f" opacity="0.6"/>
    <ellipse cx="600" cy="1010" rx="330" ry="110" fill="#1b3f9c" opacity="0.7"/>
  </g>

  <g>
    ${drawBackgroundStars(random)}
  </g>

  <!-- The number 42: a soft glow first, then the sharp lines on top. -->
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="#7fc4ff" stroke-width="30" opacity="0.6" filter="url(#lineGlow)">
      ${digitLines}
    </g>
    <g stroke="url(#lineColor)" stroke-width="11">
      ${digitLines}
    </g>
  </g>

  <g>
    ${constellationStars}
  </g>

  <!-- Thin frame. -->
  <rect x="36" y="36" width="${CANVAS_SIZE - 72}" height="${CANVAS_SIZE - 72}" rx="18" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="2"/>
</svg>
`;
}

/** Renders an SVG document to PNG bytes at its natural size. */
export function renderSvgToPng(svg: string): Buffer {
  return new Resvg(svg).render().asPng();
}

async function main(): Promise<void> {
  const svg = buildArtworkSvg();
  fs.writeFileSync(ARTWORK_SVG_PATH, svg);
  fs.writeFileSync(ARTWORK_PNG_PATH, renderSvgToPng(svg));
  console.log(`Wrote ${ARTWORK_SVG_PATH}`);
  console.log(`Wrote ${ARTWORK_PNG_PATH}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runScript(main);
}
