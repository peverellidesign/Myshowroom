// The streets, in the colours of morethere: paper, a grey-blue for water, thin white roads. No shops, no signs:
// the only places on this map are yours and your friends'. Tiles: OpenFreeMap (OpenMapTiles schema, OpenStreetMap data).
export const TILES = 'https://tiles.openfreemap.org/planet';
const latin = ['coalesce', ['get', 'name:it'], ['get', 'name:latin'], ['get', 'name']];
const street = ['coalesce', ['get', 'name:latin'], ['get', 'name']];
const wide = (...z) => ['interpolate', ['exponential', 1.5], ['zoom'], ...z];
const road = (id, classes, color, width, extra = {}) => ({ id, type: 'line', source: 'm', 'source-layer': 'transportation', filter: ['match', ['get', 'class'], classes, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width }, ...extra });
const BIG = ['motorway', 'trunk', 'primary'], MID = ['secondary', 'tertiary'], SMALL = ['minor', 'service'], WALK = ['path', 'track'];
const text = (id, layer, filter, size, color, extra = {}, field = latin) => ({ id, type: 'symbol', source: 'm', 'source-layer': layer, filter, layout: { 'text-field': field, 'text-font': ['Noto Sans Regular'], 'text-size': size, 'text-max-width': 8, 'text-letter-spacing': 0.01, ...(extra.layout || {}) }, paint: { 'text-color': color, 'text-halo-color': '#fff', 'text-halo-width': 1.4, ...(extra.paint || {}) }, ...(extra.minzoom ? { minzoom: extra.minzoom } : {}), ...(extra.maxzoom ? { maxzoom: extra.maxzoom } : {}) });
export const cityStyle = {
  version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { m: { type: 'vector', url: TILES } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#f6f6f8' } },
    { id: 'green', type: 'fill', source: 'm', 'source-layer': 'landcover', filter: ['match', ['get', 'class'], ['wood', 'grass'], true, false], paint: { 'fill-color': '#eef1ef', 'fill-opacity': .9 } },
    { id: 'park', type: 'fill', source: 'm', 'source-layer': 'park', paint: { 'fill-color': '#ebf0ed', 'fill-opacity': .9 } },
    { id: 'water', type: 'fill', source: 'm', 'source-layer': 'water', paint: { 'fill-color': '#d9dfe9' } },
    { id: 'river', type: 'line', source: 'm', 'source-layer': 'waterway', paint: { 'line-color': '#d9dfe9', 'line-width': wide(10, .6, 16, 5) } },
    { id: 'house', type: 'fill', source: 'm', 'source-layer': 'building', minzoom: 14.5, paint: { 'fill-color': '#eeeef1', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.5, 1] } },
    road('walk', WALK, '#e6e6ea', wide(14, .5, 18, 2.4), { minzoom: 14.5 }),
    road('small-edge', SMALL, '#e4e4e9', wide(13, 1, 18, 13), { minzoom: 13 }),
    road('mid-edge', MID, '#e0e0e6', wide(11, 1, 18, 20), { minzoom: 11 }),
    road('big-edge', BIG, '#d8d9e1', wide(8, .8, 12, 3.2, 18, 26)),
    road('small', SMALL, '#fff', wide(13, .5, 18, 11), { minzoom: 13 }),
    road('mid', MID, '#fff', wide(11, .5, 18, 17.5), { minzoom: 11 }),
    road('big', BIG, '#fff', wide(8, .3, 12, 2, 18, 23), { minzoom: 9 }),
    road('rail', ['rail'], '#dcdce2', wide(11, .6, 17, 1.8), { minzoom: 11 }),
    text('sea-name', 'water_name', ['match', ['get', 'class'], ['ocean', 'sea', 'bay', 'strait'], true, false], 11.5, '#93a0ba', { paint: { 'text-halo-width': 0 } }),
    text('lake-name', 'water_name', ['==', ['get', 'class'], 'lake'], 11.5, '#93a0ba', { maxzoom: 12.5, paint: { 'text-halo-width': 0 } }), // lakes, not the fountains one meets closer in
    text('street-name', 'transportation_name', ['match', ['get', 'class'], [...BIG, ...MID, ...SMALL], true, false], ['interpolate', ['linear'], ['zoom'], 14, 10.5, 17, 12.5], '#8e8e95', { minzoom: 14, layout: { 'symbol-placement': 'line', 'text-max-width': 99 } }, street),
    text('quarter', 'place', ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood'], true, false], 11.5, '#8e8e95', { minzoom: 11.5, maxzoom: 15.5 }),
    text('town', 'place', ['match', ['get', 'class'], ['town', 'village'], true, false], 12, '#77777e', { minzoom: 9, maxzoom: 14 }),
    text('city', 'place', ['==', ['get', 'class'], 'city'], 15, '#48484d', { maxzoom: 12 }),
  ],
};
