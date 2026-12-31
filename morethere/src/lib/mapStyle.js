// One map, from the whole world to the street, in the colours of morethere: paper, a grey-blue for water, thin white
// roads. No shops, no signs: the only places on it are yours and your friends'. From afar the world is drawn from the
// phone; closer in come the tiles of OpenFreeMap (OpenMapTiles schema, OpenStreetMap data).
export const TILES = 'https://tiles.openfreemap.org/planet';
const latin = ['coalesce', ['get', 'name:it'], ['get', 'name:latin'], ['get', 'name']];
const street = ['coalesce', ['get', 'name:latin'], ['get', 'name']];
const wide = (...z) => ['interpolate', ['exponential', 1.5], ['zoom'], ...z];
const road = (id, classes, color, width, extra = {}) => ({ id, type: 'line', source: 'm', 'source-layer': 'transportation', filter: ['match', ['get', 'class'], classes, true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width }, ...extra });
const BIG = ['motorway', 'trunk', 'primary'], MID = ['secondary', 'tertiary'], SMALL = ['minor', 'service'], WALK = ['path', 'track'];
const text = (id, layer, filter, size, color, extra = {}, field = latin) => ({ id, type: 'symbol', source: 'm', 'source-layer': layer, filter, layout: { 'text-field': field, 'text-font': ['Noto Sans Regular'], 'text-size': size, 'text-max-width': 8, 'text-letter-spacing': 0.01, ...(extra.layout || {}) }, paint: { 'text-color': color, 'text-halo-color': '#fff', 'text-halo-width': 1.4, ...(extra.paint || {}) }, ...(extra.minzoom ? { minzoom: extra.minzoom } : {}), ...(extra.maxzoom ? { maxzoom: extra.maxzoom } : {}) });
/** From here on the pieces of the map come from the network; before, nothing is asked to anyone. */
export const TILES_FROM = 4.6;
const EMPTY = { type: 'FeatureCollection', features: [] };
const zoom = (...z) => ['interpolate', ['linear'], ['zoom'], ...z];
const is = (...c) => ['match', ['get', 'class'], c, true, false];
export const NAMES = ['n-city', 'n-town', 'n-village', 'n-hamlet'];
const NAME_CLASS = { 'n-city': ['city'], 'n-town': ['town'], 'n-village': ['village'], 'n-hamlet': ['hamlet', 'isolated_dwelling'] };
/** The names of every town but the ones already marked as yours; the same name somewhere else stays. */
export const nameFilter = (id, mine = []) => { const kind = is(...NAME_CLASS[id]); if (!mine.length) return kind;
  const box = ({ lat, lng }) => { const h = .16, w = h / Math.max(.2, Math.cos(lat * Math.PI / 180)); return [[[lng - w, lat - h], [lng + w, lat - h], [lng + w, lat + h], [lng - w, lat + h], [lng - w, lat - h]]]; };
  return ['all', kind, ['!', ['all', ['in', latin, ['literal', mine.map(t => t.city)]], ['within', { type: 'MultiPolygon', coordinates: mine.map(box) }]]]]; };
const place = (id, size, color, extra) => text(id, 'place', nameFilter(id), size, color, { ...extra, layout: { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99], 'text-padding': 6, ...(extra.layout || {}) } });
export const worldStyle = () => ({
  version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', projection: { type: 'globe' },
  sources: { m: { type: 'vector', url: TILES }, land: { type: 'geojson', data: EMPTY, tolerance: .2 }, lines: { type: 'geojson', data: EMPTY }, lit: { type: 'geojson', data: EMPTY, tolerance: .2 } },
  layers: [
    { id: 'sea', type: 'background', paint: { 'background-color': zoom(5, '#f1f3f7', 6.2, '#f6f6f8') } },
    { id: 'land', type: 'fill', source: 'land', maxzoom: 6.4, paint: { 'fill-color': zoom(3.4, '#e4e7ed', 5.4, '#f6f6f8'), 'fill-antialias': true } },
    { id: 'green', type: 'fill', source: 'm', 'source-layer': 'landcover', minzoom: 8, filter: is('wood', 'grass'), paint: { 'fill-color': '#eef1ef', 'fill-opacity': zoom(8, 0, 10, .9) } },
    { id: 'park', type: 'fill', source: 'm', 'source-layer': 'park', minzoom: 9, paint: { 'fill-color': '#ebf0ed', 'fill-opacity': zoom(9, 0, 10.5, .9) } },
    { id: 'water', type: 'fill', source: 'm', 'source-layer': 'water', minzoom: TILES_FROM, paint: { 'fill-color': '#d9dfe9', 'fill-opacity': zoom(TILES_FROM, 0, 5.4, 1) } },
    { id: 'lit', type: 'fill', source: 'lit', maxzoom: 6.6, paint: { 'fill-color': ['case', ['get', 'mine'], '#a1adc6', '#ccd4e3'], 'fill-opacity': zoom(3.2, 1, 4.8, .55, 6.4, 0) } },
    { id: 'lines', type: 'line', source: 'lines', maxzoom: 5.4, paint: { 'line-color': '#fff', 'line-width': zoom(1, .5, 4, 1.1), 'line-opacity': zoom(4.6, 1, 5.4, 0) } },
    { id: 'frontier', type: 'line', source: 'm', 'source-layer': 'boundary', minzoom: 5, filter: ['all', ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': ['match', ['get', 'admin_level'], 2, '#c3c9d6', '#dfe2e9'], 'line-width': ['match', ['get', 'admin_level'], 2, 1.1, .8], 'line-opacity': zoom(5, 0, 5.8, 1) } },
    { id: 'river', type: 'line', source: 'm', 'source-layer': 'waterway', minzoom: 9, paint: { 'line-color': '#d9dfe9', 'line-width': wide(10, .6, 16, 5) } },
    { id: 'house', type: 'fill', source: 'm', 'source-layer': 'building', minzoom: 14.5, paint: { 'fill-color': '#eeeef1', 'fill-opacity': zoom(14.5, 0, 15.5, 1) } },
    road('walk', WALK, '#e6e6ea', wide(14, .5, 18, 2.4), { minzoom: 14.5 }),
    road('small-edge', SMALL, '#e4e4e9', wide(13, 1, 18, 13), { minzoom: 13 }),
    road('mid-edge', MID, '#e0e0e6', wide(11, 1, 18, 20), { minzoom: 11 }),
    road('big-edge', BIG, '#d8d9e1', wide(8, .8, 12, 3.2, 18, 26), { minzoom: 7.5 }),
    road('small', SMALL, '#fff', wide(13, .5, 18, 11), { minzoom: 13 }),
    road('mid', MID, '#fff', wide(11, .5, 18, 17.5), { minzoom: 11 }),
    road('big', BIG, '#fff', wide(8, .3, 12, 2, 18, 23), { minzoom: 9 }),
    road('rail', ['rail'], '#dcdce2', wide(11, .6, 17, 1.8), { minzoom: 11 }),
    text('sea-name', 'water_name', is('ocean', 'sea', 'bay', 'strait'), 11.5, '#93a0ba', { minzoom: 5, paint: { 'text-halo-width': 0 } }),
    text('lake-name', 'water_name', is('lake'), 11.5, '#93a0ba', { minzoom: 8, maxzoom: 12.5, paint: { 'text-halo-width': 0 } }), // lakes, not the fountains one meets closer in
    text('street-name', 'transportation_name', is(...BIG, ...MID, ...SMALL), zoom(14, 10.5, 17, 12.5), '#8e8e95', { minzoom: 14, layout: { 'symbol-placement': 'line', 'text-max-width': 99 } }, street),
    text('quarter', 'place', is('suburb', 'quarter', 'neighbourhood'), 11.5, '#a0a0a7', { minzoom: 12.5, maxzoom: 15.5 }),
    // Every name can be touched, down to the hamlets.
    place('n-hamlet', zoom(11, 11, 14, 12.5), '#85858c', { minzoom: 11.4, maxzoom: 16 }),
    place('n-village', zoom(9, 11.5, 13, 14), '#6e6e75', { minzoom: 9, maxzoom: 16 }),
    place('n-town', zoom(7, 12, 12, 15), '#5b5b62', { minzoom: 6.6, maxzoom: 15.5 }),
    place('n-city', zoom(5, 12.5, 10, 15.5), '#48484d', { minzoom: TILES_FROM, maxzoom: 14 }),
  ],
});
