// Citywide atmosphere (N1-M2): the sun's position for Kuching's latitude and the humid haze that every material shares.
import * as THREE from 'three';

/** Kuching, 1.56 degrees north of the equator. */
export const KUCHING_LAT = 1.56;

/**
 * Unit vector from the ground toward the sun (+X east, +Y up, -Z north) for a latitude, a solar declination (both in
 * degrees) and a local solar time in hours (12 = the sun crosses the meridian).
 */
export function sunDirection(latDeg: number, declDeg: number, solarHour: number): [number, number, number] {
  const rad = Math.PI / 180, lat = latDeg * rad, dec = declDeg * rad, h = (solarHour - 12) * 15 * rad;
  const east = -Math.cos(dec) * Math.sin(h);
  const north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(h);
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h);
  return [east, up, -north];
}

/** Solar declination in degrees on a day of the year (1 = 1 January); Cooper's formula, good to about half a degree. */
export function solarDeclination(dayOfYear: number): number {
  return 23.44 * Math.sin(((2 * Math.PI) / 365) * (284 + dayOfYear));
}

/**
 * Humid tropical haze. Two parts: an exponential-squared haze of fixed density (the moisture in the air, the same on
 * every graphics preset) and a ramp that closes completely at `reach`, the edge of the streamed world, so the last
 * chunks dissolve into the sky instead of ending in a visible line.
 *
 * It is a THREE.Fog so that three.js feeds `near` / `far` to the shaders; here they carry the density and the reach
 * (see the fog_fragment chunk below).
 */
export class Haze extends THREE.Fog {
  constructor(color: THREE.ColorRepresentation, density: number, reach: number) { super(color, density, reach); }
  get density(): number { return this.near; }
  set density(v: number) { this.near = v; }
  get reach(): number { return this.far; }
  set reach(v: number) { this.far = v; }
}

/**
 * R1-b: the haze takes the colour of the sky dome behind it. Distant towers that stood above the horizon line showed
 * as pale flat slabs, for two reasons: three.js hands `fogColor` to the shaders sRGB-encoded when it draws straight to
 * the canvas (Low and Medium), so the fog chunk below encoded it twice and fully hazed geometry came out brighter than
 * the sky's own horizon (which gets the same colour linear); and the dome turns bluer and cloudier above the horizon
 * while the haze kept one colour. Now the haze is the dome's colour in the direction you look, from the linear
 * horizon: its horizon-to-zenith gradient, the broad glow around the sun and the mean of its clouds (not the disc,
 * the stars or single clouds). Below the horizon it is the horizon colour. Distant towers fade into the sky behind them.
 *
 * These values are shared by reference by every program that draws with haze (the loop below puts them in every
 * built-in shader's uniforms and in UniformsLib.fog): WorldManager writes them with the sky's uniforms. Plain objects,
 * not THREE.Color / Vector4, because three.js clones those per material. A program whose uniforms lack them reads
 * zeros, and then falls back to `fogColor` (the old haze).
 */
export const SKY_FOG = {
  /** The dome's horizon colour, linear (three.js hands fogColor to the shaders sRGB-encoded when drawing to the canvas). */
  fogHorizon: { value: { x: 0, y: 0, z: 0 } },
  /** rgb: the dome's zenith colour; w: its cloud cover (uCover). */
  fogZenith: { value: { x: 0, y: 0, z: 0, w: 0 } },
  /** rgb: the mean colour of the dome's clouds; w: their mean weight. */
  fogDeck: { value: { x: 0, y: 0, z: 0, w: 0 } },
  /** rgb: the sun's (or moon's) glow colour, already dimmed by cloud cover. */
  fogSunCol: { value: { x: 0, y: 0, z: 0 } },
  fogSunDir: { value: { x: 0, y: 1, z: 0 } },
  /** x: the renderer's toneMapping for the frame being drawn (the haze colour is tone mapped per vertex; main.ts). */
  fogTone: { value: { x: 0, y: 0 } },
};

/** Mean cover and brightness of the sky dome's clouds for a cloud cover uCover (WorldManager SKY_FRAG, measured offline). */
export function meanClouds(cover: number): { weight: number; lit: number } {
  const W = [0.138, 0.413, 0.736, 0.941, 0.996], L = [0.821, 0.772, 0.75, 0.744, 0.743];
  const t = Math.min(4, Math.max(0, cover * 4)), i = Math.min(3, Math.floor(t)), f = t - i;
  return { weight: (W[i] + (W[i + 1] - W[i]) * f) * (0.85 + 0.15 * cover), lit: L[i] + (L[i + 1] - L[i]) * f };
}

// Every built-in shader that draws with haze, and every ShaderMaterial made later from UniformsLib.fog, carries them.
for (const lib of [THREE.UniformsLib.fog, ...Object.values(THREE.ShaderLib).map((s) => s.uniforms)]) {
  if (lib && 'fogColor' in lib) Object.assign(lib, SKY_FOG);
}

/**
 * Bench switch for the haze colour (phone A/B only, not a feature flag): `?skyhaze=all` works the sky colour out for
 * every vertex (the R1 fix round as first built), `?skyhaze=off` uses the horizon colour everywhere (only the
 * double-encode fix); anything else is the shipped behaviour (hazed vertices only).
 */
const SKY_HAZE = typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('skyhaze') ?? '';

THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogSky;
  varying vec3 vFogOut;
  uniform vec2 fogTone;
  #include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  uniform vec3 fogColor;
  uniform vec3 fogHorizon;
  uniform vec4 fogZenith;
  uniform vec4 fogDeck;
  uniform vec3 fogSunCol;
  uniform vec3 fogSunDir;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  // The sky dome's colour in the world direction d (unit), without its disc, stars and single clouds, from its parts in
  // one colour space: h the horizon, z the zenith, g the sun's (or moon's) glow at full strength, k the cloud deck.
  // Built from the parts so that the canvas path can blend parts that were tone mapped once per draw (fog_vertex).
  vec3 kFogSkyOf( vec3 d, vec3 h, vec3 z, vec3 g, vec3 k ) {
    if ( d.y <= 0.0 ) return h;
    float up = 1.0 - exp( - d.y * 2.6 );
    vec3 col = mix( h, z, up * up * ( 3.0 - 2.0 * up ) );
    float s = max( dot( d, fogSunDir ), 1e-4 ), s2 = s * s, s4 = s2 * s2, s8 = s4 * s4, s16 = s8 * s8, s64 = s16 * s16 * s16 * s16;
    // glow weight 0..1: the broad glow (pow 6, 0.16) and the tight one round the disc (pow 64, 0.25), out of 0.41
    col += g * ( ( s4 * s2 * 0.16 * exp( - d.y * 2.0 ) + s64 * 0.25 ) / 0.41 );
    return mix( col, k, fogDeck.a * smoothstep( 0.03 - 0.03 * fogZenith.a, 0.24 - 0.2 * fogZenith.a, d.y ) );
  }
  // three.js's own tone mapping and sRGB encoding (the fragment chunks, included in the vertex shader for this): what
  // the canvas path does to a colour per pixel. Called on uniforms only, so the GPU can work it out once per draw. fogTone.x is renderer.toneMapping (Neutral on Low and
  // Medium, AgX while the V5 look draws straight to the canvas), written before each frame (main.ts).
  vec3 kFogOutput( vec3 color ) {
    color = fogTone.x == ${THREE.AgXToneMapping}.0 ? AgXToneMapping( color ) : fogTone.x == ${THREE.NeutralToneMapping}.0 ? NeutralToneMapping( color ) : color;
    return sRGBTransferOETF( vec4( color, 1.0 ) ).rgb;
  }
#endif
`;
THREE.ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  #ifdef TONE_MAPPING
    varying vec3 vFogOut;
  #else
    varying vec3 vFogSky;
  #endif
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif
`;
// Distance from the eye, not depth along the view axis: the haze must close at the same range in the corners of the screen.
// The haze colour for the direction is worked out per vertex (it changes slowly over the screen; R1-b), and only where
// there is haze to colour: on the real phone (Mali-G51) working it out for every vertex cost 19-37 % of p95 frame time
// (docs/realism/phone-check/NOTES.md). Below 1 % haze (density x distance < 0.1, inside 0.6 of the reach) the colour
// cannot show, and the vertex takes the horizon colour without the work. That is about 80 m in clear daytime air.
// On the canvas path no colour is tone mapped per vertex either: the parts of the sky (horizon, zenith, glow, cloud
// deck) are tone mapped and encoded from uniforms only, which the GPU works out once per draw, and blended per vertex.
THREE.ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = length( mvPosition.xyz );
  #ifdef FOG_EXP2
    bool kFogNear = fogDensity * vFogDepth < 0.1;
  #else
    bool kFogNear = fogNear * vFogDepth < 0.1 && vFogDepth < fogFar * 0.6;
  #endif
  ${SKY_HAZE === 'all' ? 'kFogNear = false;' : SKY_HAZE === 'off' ? 'kFogNear = true;' : ''}
  // Uniform-only parts first (worked out once per draw); a program without the sky uniforms keeps the old haze.
  bool kFogOld = fogHorizon.r + fogHorizon.g + fogHorizon.b <= 0.0;
  vec3 kFogH = kFogOld ? fogColor : fogHorizon, kFogHOut = kFogOutput( kFogH );
  vFogSky = kFogH;
  vFogOut = kFogHOut;
  if ( ! kFogNear && ! kFogOld ) {
    vec3 d = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz / max( vFogDepth, 1e-4 );
    vec3 g = fogSunCol * 0.41;
    vFogSky = kFogSkyOf( d, fogHorizon, fogZenith.rgb, g, fogDeck.rgb );
    // the canvas path blends the parts after tone mapping (no tone mapping per vertex): on the real phone that cost
    // +26 % p95 on route A (docs/realism/phone-check/NOTES.md)
    vFogOut = kFogSkyOf( d, kFogHOut, kFogOutput( fogZenith.rgb ), kFogOutput( fogHorizon + g ) - kFogHOut, kFogOutput( fogDeck.rgb ) );
  }
#endif
`;
// three.js mixes the fog colour in after tone mapping and output encoding, so a fog colour never matched the sky dome
// (which is tone mapped): the far ground ended in a band of a different colour. Here the fog colour goes through the
// same tone mapping and encoding as the surface it covers, in both render paths (straight to the canvas, or into the
// HDR target where neither is applied yet), so fogged ground and the sky's horizon are the same colour.
// On the canvas path the tone mapping and encoding of the haze colour are done per vertex (vFogOut): per pixel, on a
// colour that varies (since R1-b), they cost the real phone 39-44 % of p95 frame time on route A, where on the old
// uniform fogColor the GPU did them once per draw (docs/realism/phone-check/NOTES.md). The HDR target path encodes
// linearly, which costs nothing.
THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = max( 1.0 - exp( - fogNear * fogNear * vFogDepth * vFogDepth ), smoothstep( fogFar * 0.6, fogFar, vFogDepth ) );
  #endif
  #ifdef TONE_MAPPING
    vec3 kFogColor = vFogOut;
  #else
    vec3 kFogColor = linearToOutputTexel( vec4( vFogSky, 1.0 ) ).rgb;
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, kFogColor, fogFactor );
#endif
`;
