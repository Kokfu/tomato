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
  // Phone speed (docs/perf-phone/NOTES.md): the sky's parts tone mapped and encoded for the canvas path, worked out
  // once per frame on the CPU (updateFogOutputs, main.ts) instead of in every vertex of every hazed draw.
  /** The horizon, tone mapped and encoded. */
  fogHOut: { value: { x: 0, y: 0, z: 0 } },
  /** The zenith, tone mapped and encoded. */
  fogZOut: { value: { x: 0, y: 0, z: 0 } },
  /** The glow at full strength: (horizon + glow) tone mapped and encoded, less fogHOut. */
  fogGOut: { value: { x: 0, y: 0, z: 0 } },
  /** The cloud deck, tone mapped and encoded. */
  fogKOut: { value: { x: 0, y: 0, z: 0 } },
};

/** Mean cover and brightness of the sky dome's clouds for a cloud cover uCover (WorldManager SKY_FRAG, measured offline). */
export function meanClouds(cover: number): { weight: number; lit: number } {
  const W = [0.138, 0.413, 0.736, 0.941, 0.996], L = [0.821, 0.772, 0.75, 0.744, 0.743];
  const t = Math.min(4, Math.max(0, cover * 4)), i = Math.min(3, Math.floor(t)), f = t - i;
  return { weight: (W[i] + (W[i + 1] - W[i]) * f) * (0.85 + 0.15 * cover), lit: L[i] + (L[i + 1] - L[i]) * f };
}

type V3 = [number, number, number];
/** three.js's NeutralToneMapping (tonemapping_pars_fragment), in JS. */
function neutralTone(c: V3, exposure: number): V3 {
  let [r, g, b] = [c[0] * exposure, c[1] * exposure, c[2] * exposure];
  const x = Math.min(r, g, b), off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  r -= off; g -= off; b -= off;
  const peak = Math.max(r, g, b), start = 0.8 - 0.04;
  if (peak < start) return [r, g, b];
  const d = 1 - start, np = 1 - (d * d) / (peak + d - start), k = np / peak;
  r *= k; g *= k; b *= k;
  const w = 1 - 1 / (0.15 * (peak - np) + 1);
  return [r + (np - r) * w, g + (np - g) * w, b + (np - b) * w];
}
// column-major mat3 * v, as GLSL
const mul = (m: number[], v: V3): V3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
const SRGB_TO_2020 = [0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956];
const R2020_TO_SRGB = [1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187];
const AGX_IN = [0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859];
const AGX_OUT = [1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405];
/** three.js's AgXToneMapping, in JS. */
function agxTone(c: V3, exposure: number): V3 {
  const minEv = -12.47393, maxEv = 4.026069;
  let v = mul(AGX_IN, mul(SRGB_TO_2020, [c[0] * exposure, c[1] * exposure, c[2] * exposure]));
  const sig = (x: number) => { const x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; };
  v = v.map((x) => sig(Math.min(1, Math.max(0, (Math.log2(Math.max(x, 1e-10)) - minEv) / (maxEv - minEv))))) as V3;
  // the "punchy" look that v5/pipeline.ts patches into the shader chunk, when it has
  if (THREE.ShaderChunk.tonemapping_pars_fragment.includes('kPunch')) {
    v = v.map((x) => Math.pow(Math.max(x, 0), 1.16)) as V3;
    const p = v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
    v = v.map((x) => Math.max(0, p + 1.2 * (x - p))) as V3;
  }
  v = mul(AGX_OUT, v).map((x) => Math.pow(Math.max(0, x), 2.2)) as V3;
  return mul(R2020_TO_SRGB, v).map((x) => Math.min(1, Math.max(0, x))) as V3;
}
/** What the fog_pars_vertex kFogOutput does to a colour: the renderer's tone mapping, then sRGB encoding. */
export function fogOutput(c: V3, toneMapping: number, exposure: number): V3 {
  const t = toneMapping === THREE.AgXToneMapping ? agxTone(c, exposure) : toneMapping === THREE.NeutralToneMapping ? neutralTone(c, exposure) : c;
  return t.map((x) => (x <= 0.0031308 ? x * 12.92 : Math.pow(x, 0.41666) * 1.055 - 0.055)) as V3;
}
/** Once per frame, after the sky's uniforms (WorldManager) and the renderer's tone mapping and exposure are set. */
export function updateFogOutputs(toneMapping: number, exposure: number): void {
  const f = SKY_FOG, h = f.fogHorizon.value, z = f.fogZenith.value, k = f.fogDeck.value, g = f.fogSunCol.value;
  const set = (o: { x: number; y: number; z: number }, v: V3) => { o.x = v[0]; o.y = v[1]; o.z = v[2]; };
  const hOut = fogOutput([h.x, h.y, h.z], toneMapping, exposure);
  set(f.fogHOut.value, hOut);
  set(f.fogZOut.value, fogOutput([z.x, z.y, z.z], toneMapping, exposure));
  const hg = fogOutput([h.x + g.x * 0.41, h.y + g.y * 0.41, h.z + g.z * 0.41], toneMapping, exposure);
  set(f.fogGOut.value, [hg[0] - hOut[0], hg[1] - hOut[1], hg[2] - hOut[2]]);
  set(f.fogKOut.value, fogOutput([k.x, k.y, k.z], toneMapping, exposure));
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
/** Bench switch (phone A/B only): `?fogcpu=0` brings back the haze vertex code before the phone-speed pass. */
const FOG_CPU = typeof location === 'undefined' || new URLSearchParams(location.search).get('fogcpu') !== '0';
/**
 * Phone speed: the haze hands the fragment shader one half-precision vec4 (colour, distance) instead of three full
 * precision varyings (28 bytes a vertex down to 8; Mali stores every vertex's varyings in memory). The vertex shader
 * learns which colour the fragment shader wants (tone mapped on the canvas, linear into a target) from fogTone.y,
 * set before each render (trackFogPath). Bench switch: `?fogpack=0`.
 */
const FOG_PACK = FOG_CPU && (typeof location === 'undefined' || new URLSearchParams(location.search).get('fogpack') !== '0');

/** Keeps fogTone.y = 1 while a render draws to the canvas with tone mapping (three.js's TONE_MAPPING define), else 0. */
export function trackFogPath(renderer: THREE.WebGLRenderer): void {
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, camera) => {
    const t = renderer.getRenderTarget();
    SKY_FOG.fogTone.value.y = (t === null || (t as { isXRRenderTarget?: boolean }).isXRRenderTarget === true) && renderer.toneMapping !== THREE.NoToneMapping ? 1 : 0;
    render(scene, camera);
  };
}

THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  ${FOG_PACK ? 'varying mediump vec4 vFogP;' : 'varying float vFogDepth;\n  varying vec3 vFogSky;\n  varying vec3 vFogOut;'}
  uniform vec2 fogTone;
  #include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  uniform vec3 fogColor;
  uniform vec3 fogHorizon;
  uniform vec4 fogZenith;
  uniform vec4 fogDeck;
  uniform vec3 fogSunCol;
  uniform vec3 fogSunDir;
  uniform vec3 fogHOut;
  uniform vec3 fogZOut;
  uniform vec3 fogGOut;
  uniform vec3 fogKOut;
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
  // The weights of kFogSkyOf for the direction d, once for both colour sets: x zenith (vs horizon), y glow, z cloud deck.
  vec3 kFogSkyW( vec3 d ) {
    if ( d.y <= 0.0 ) return vec3( 0.0 );
    float up = 1.0 - exp( - d.y * 2.6 );
    float s = max( dot( d, fogSunDir ), 1e-4 ), s2 = s * s, s4 = s2 * s2, s8 = s4 * s4, s16 = s8 * s8, s64 = s16 * s16 * s16 * s16;
    return vec3( up * up * ( 3.0 - 2.0 * up ), ( s4 * s2 * 0.16 * exp( - d.y * 2.0 ) + s64 * 0.25 ) / 0.41,
      fogDeck.a * smoothstep( 0.03 - 0.03 * fogZenith.a, 0.24 - 0.2 * fogZenith.a, d.y ) );
  }
  vec3 kFogSkyAt( vec3 w, vec3 h, vec3 z, vec3 g, vec3 k ) { return mix( mix( h, z, w.x ) + g * w.y, k, w.z ); }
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
${FOG_PACK ? `  varying mediump vec4 vFogP;` : `  varying float vFogDepth;
  #ifdef TONE_MAPPING
    varying vec3 vFogOut;
  #else
    varying vec3 vFogSky;
  #endif`}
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
THREE.ShaderChunk.fog_vertex = FOG_PACK ? /* glsl */ `
#ifdef USE_FOG
  float kFogD = length( mvPosition.xyz );
  #ifdef FOG_EXP2
    bool kFogNear = fogDensity * kFogD < 0.1;
  #else
    bool kFogNear = fogNear * kFogD < 0.1 && kFogD < fogFar * 0.6;
  #endif
  ${SKY_HAZE === 'all' ? 'kFogNear = false;' : SKY_HAZE === 'off' ? 'kFogNear = true;' : ''}
  // the colour the fragment shader wants: tone mapped and encoded on the canvas (fogTone.y = 1), else linear; a program
  // without the sky uniforms keeps the old haze
  bool kFogCanvas = fogTone.y > 0.5;
  vec3 kFogC;
  if ( fogHorizon.r + fogHorizon.g + fogHorizon.b <= 0.0 ) kFogC = kFogCanvas ? kFogOutput( fogColor ) : fogColor;
  else if ( kFogNear ) kFogC = kFogCanvas ? fogHOut : fogHorizon;
  else {
    vec3 d = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz / max( kFogD, 1e-4 );
    vec3 w = kFogSkyW( d );
    kFogC = kFogCanvas ? kFogSkyAt( w, fogHOut, fogZOut, fogGOut, fogKOut ) : kFogSkyAt( w, fogHorizon, fogZenith.rgb, fogSunCol * 0.41, fogDeck.rgb );
  }
  vFogP = vec4( kFogC, kFogD );
#endif
` : /* glsl */ `
#ifdef USE_FOG
  vFogDepth = length( mvPosition.xyz );
  #ifdef FOG_EXP2
    bool kFogNear = fogDensity * vFogDepth < 0.1;
  #else
    bool kFogNear = fogNear * vFogDepth < 0.1 && vFogDepth < fogFar * 0.6;
  #endif
  ${SKY_HAZE === 'all' ? 'kFogNear = false;' : SKY_HAZE === 'off' ? 'kFogNear = true;' : ''}
${FOG_CPU ? `  // A program without the sky uniforms keeps the old haze. The canvas path's colours come tone mapped and encoded
  // from the CPU (updateFogOutputs): no tone mapping in the vertex shader at all, near or far.
  bool kFogOld = fogHorizon.r + fogHorizon.g + fogHorizon.b <= 0.0;
  vFogSky = kFogOld ? fogColor : fogHorizon;
  if ( kFogOld ) vFogOut = kFogOutput( fogColor ); else vFogOut = fogHOut;
  if ( ! kFogNear && ! kFogOld ) {
    vec3 d = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz / max( vFogDepth, 1e-4 );
    vec3 w = kFogSkyW( d );
    vFogSky = kFogSkyAt( w, fogHorizon, fogZenith.rgb, fogSunCol * 0.41, fogDeck.rgb );
    vFogOut = kFogSkyAt( w, fogHOut, fogZOut, fogGOut, fogKOut );
  }
` : `  // Uniform-only parts first (worked out once per draw); a program without the sky uniforms keeps the old haze.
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
`}#endif
`;
// three.js mixes the fog colour in after tone mapping and output encoding, so a fog colour never matched the sky dome
// (which is tone mapped): the far ground ended in a band of a different colour. Here the fog colour goes through the
// same tone mapping and encoding as the surface it covers, in both render paths (straight to the canvas, or into the
// HDR target where neither is applied yet), so fogged ground and the sky's horizon are the same colour.
// On the canvas path the tone mapping and encoding of the haze colour are done per vertex (vFogOut): per pixel, on a
// colour that varies (since R1-b), they cost the real phone 39-44 % of p95 frame time on route A, where on the old
// uniform fogColor the GPU did them once per draw (docs/realism/phone-check/NOTES.md). The HDR target path encodes
// linearly, which costs nothing.
THREE.ShaderChunk.fog_fragment = FOG_PACK ? /* glsl */ `
#ifdef USE_FOG
  float kFogDepth = vFogP.a;
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * kFogDepth * kFogDepth );
  #else
    float fogFactor = max( 1.0 - exp( - fogNear * fogNear * kFogDepth * kFogDepth ), smoothstep( fogFar * 0.6, fogFar, kFogDepth ) );
  #endif
  #ifdef TONE_MAPPING
    vec3 kFogColor = vFogP.rgb;
  #else
    vec3 kFogColor = linearToOutputTexel( vec4( vFogP.rgb, 1.0 ) ).rgb;
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, kFogColor, fogFactor );
#endif
` : /* glsl */ `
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
