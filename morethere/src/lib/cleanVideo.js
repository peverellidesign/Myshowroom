// A video file can carry where it was filmed. Before it leaves the phone that part is blanked: the metadata boxes of
// MP4 and MOV files become «free» (empty space for every player). Same length, so the video itself is untouched.
const NAMED = new Set(['udta', 'meta', 'uuid']);
const INSIDE = new Set(['moov', 'trak']);
/** The byte positions of the 4-letter names to blank. `read(start, end)` gives bytes, so a long video is not loaded whole. */
export async function metadataSpots(size, read) {
  const spots = [];
  const walk = async (from, to) => {
    let p = from;
    while (p + 8 <= to) {
      const h = new DataView((await read(p, Math.min(p + 16, to))).buffer); let len = h.getUint32(0); let head = 8;
      const name = String.fromCharCode(h.getUint8(4), h.getUint8(5), h.getUint8(6), h.getUint8(7));
      if (len === 1 && h.byteLength >= 16) { len = h.getUint32(8) * 2 ** 32 + h.getUint32(12); head = 16; } else if (len === 0) len = to - p;
      if (len < head || p + len > to) return;
      if (NAMED.has(name)) spots.push(p + 4); else if (INSIDE.has(name)) await walk(p + head, p + len);
      p += len;
    }
  };
  await walk(0, size); return spots;
}
export async function withoutMetadata(file) {
  const spots = await metadataSpots(file.size, async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()));
  if (!spots.length) return file;
  const parts = []; let at = 0; for (const s of spots) { parts.push(file.slice(at, s), 'free'); at = s + 4; } parts.push(file.slice(at));
  return new Blob(parts, { type: file.type });
}
