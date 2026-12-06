// Form Coach: turn the phone's fragmented ("streamed") MP4 recording into a normal MP4.
// Phones record MP4 in fragments with the length set to 0, which many players, email apps
// and gallery apps treat as broken. This rebuilds a standard file (moov first, one mdat,
// full sample tables, real duration). Video-only, one track: what Form Coach records.
(function (root) {
  const rd32 = (d, o) => d.getUint32(o), rd64 = (d, o) => d.getUint32(o) * 4294967296 + d.getUint32(o + 4);
  const str = (u, o) => String.fromCharCode(u[o], u[o + 1], u[o + 2], u[o + 3]);
  const CONT = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf', 'moof', 'traf', 'mvex']);
  function parse(u, start, end) {
    const d = new DataView(u.buffer, u.byteOffset, u.byteLength), out = [];
    let o = start;
    while (o + 8 <= end) {
      let size = rd32(d, o), type = str(u, o + 4), hdr = 8;
      if (size === 1) { size = rd64(d, o + 8); hdr = 16 } else if (size === 0) size = end - o;
      if (size < hdr || o + size > end) break;
      const box = { type, start: o, hdr, size, data: u.subarray(o + hdr, o + size) };
      if (CONT.has(type)) box.kids = parse(u, o + hdr, o + size);
      out.push(box); o += size;
    }
    return out;
  }
  const find = (boxes, path) => { let cur = boxes; let b = null; for (const t of path.split('/')) { b = (cur || []).find(x => x.type === t); if (!b) return null; cur = b.kids } return b };
  const all = (boxes, t) => boxes.filter(b => b.type === t);
  // serialisation
  const be32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  function box(type, payload) { const p = payload instanceof Uint8Array ? payload : Uint8Array.from(payload); const o = new Uint8Array(8 + p.length); o.set(be32(8 + p.length)); for (let i = 0; i < 4; i++)o[4 + i] = type.charCodeAt(i); o.set(p, 8); return o }
  const cat = arrs => { const n = arrs.reduce((a, x) => a + x.length, 0), o = new Uint8Array(n); let k = 0; for (const a of arrs) { o.set(a, k); k += a.length } return o };
  const full = (v, f, body) => cat([Uint8Array.from([v, (f >> 16) & 255, (f >> 8) & 255, f & 255]), Uint8Array.from(body)]);
  function setDur(type, raw, dur) { // raw = box payload (version/flags first)
    const p = raw.slice(), d = new DataView(p.buffer), v = p[0];
    const off = type === 'tkhd' ? (v ? 28 : 20) : (v ? 24 : 16);
    if (v) { d.setUint32(off, Math.floor(dur / 4294967296)); d.setUint32(off + 4, dur >>> 0) } else d.setUint32(off, Math.min(dur, 4294967295));
    return p;
  }
  function timescaleOf(type, raw) { const d = new DataView(raw.buffer, raw.byteOffset, raw.byteLength); return rd32(d, raw[0] ? 20 : 12) }

  function fix(buf) {
    const u = new Uint8Array(buf), top = parse(u, 0, u.length);
    const moov = find(top, 'moov'); if (!moov || !all(top, 'moof').length) return null; // already a normal file
    const traks = all(moov.kids, 'trak'); if (traks.length !== 1) return null;
    const trak = traks[0], mdhd = find(trak.kids, 'mdia/mdhd'), mvhd = find(moov.kids, 'mvhd');
    const trex = find(moov.kids, 'mvex/trex'); let dDur = 0, dSize = 0, dFlags = 0;
    if (trex) { const d = new DataView(trex.data.buffer, trex.data.byteOffset); dDur = rd32(d, 12); dSize = rd32(d, 16); dFlags = rd32(d, 20) }
    const S = []; // {pos,size,dur,flags,cto,dts}
    for (const moof of all(top, 'moof')) for (const traf of all(moof.kids, 'traf')) {
      const tfhd = find(traf.kids, 'tfhd'), dv = new DataView(tfhd.data.buffer, tfhd.data.byteOffset), tf = rd32(dv, 0) & 0xffffff;
      let o = 8, base = moof.start, fDur = dDur, fSize = dSize, fFlags = dFlags;
      if (tf & 1) { base = rd64(dv, o); o += 8 } if (tf & 2) o += 4; if (tf & 8) { fDur = rd32(dv, o); o += 4 } if (tf & 0x10) { fSize = rd32(dv, o); o += 4 } if (tf & 0x20) { fFlags = rd32(dv, o); o += 4 }
      const tfdt = find(traf.kids, 'tfdt'); let dts = null;
      if (tfdt) { const d = new DataView(tfdt.data.buffer, tfdt.data.byteOffset); dts = tfdt.data[0] ? rd64(d, 4) : rd32(d, 4) }
      for (const trun of all(traf.kids, 'trun')) {
        const d = new DataView(trun.data.buffer, trun.data.byteOffset), fl = rd32(d, 0) & 0xffffff, n = rd32(d, 4); let q = 8, pos = base, first = null;
        if (fl & 1) { pos = base + (d.getInt32(q)); q += 4 } if (fl & 4) { first = rd32(d, q); q += 4 }
        for (let i = 0; i < n; i++) {
          const dur = fl & 0x100 ? rd32(d, (q += 4) - 4) : fDur, size = fl & 0x200 ? rd32(d, (q += 4) - 4) : fSize;
          let flags = fl & 0x400 ? rd32(d, (q += 4) - 4) : fFlags; if (i === 0 && first !== null) flags = first;
          const cto = fl & 0x800 ? d.getInt32((q += 4) - 4) : 0;
          S.push({ pos, size, dur, flags, cto, dts }); pos += size; if (dts !== null) dts += dur;
        }
      }
    }
    if (!S.length) return null;
    // timing: trust the decode times, make them strictly increasing, derive durations from them
    let t = S[0].dts ?? 0; for (const s of S) { if (s.dts === null) s.dts = t; t = s.dts + Math.max(1, s.dur) }
    for (let i = 1; i < S.length; i++) if (S[i].dts <= S[i - 1].dts) S[i].dts = S[i - 1].dts + 1;
    const t0 = S[0].dts; for (const s of S) s.dts -= t0;
    for (let i = 0; i < S.length - 1; i++) S[i].dur = S[i + 1].dts - S[i].dts;
    S[S.length - 1].dur = S.length > 1 ? S[S.length - 2].dur : Math.max(1, S[0].dur);
    const mediaDur = S[S.length - 1].dts + S[S.length - 1].dur, mts = timescaleOf('mdhd', mdhd.data), vts = timescaleOf('mvhd', mvhd.data);
    const movDur = Math.round(mediaDur * vts / mts);
    // sample tables
    const stts = []; for (const s of S) { const l = stts[stts.length - 1]; if (l && l[1] === s.dur) l[0]++; else stts.push([1, s.dur]) }
    const sync = []; S.forEach((s, i) => { if (!(s.flags & 0x10000)) sync.push(i + 1) });
    const hasCto = S.some(s => s.cto), ctts = []; if (hasCto) for (const s of S) { const l = ctts[ctts.length - 1]; if (l && l[1] === s.cto) l[0]++; else ctts.push([1, s.cto]) }
    const tbl = (type, rows, cols, v = 0) => box(type, full(v, 0, [...be32(rows.length), ...rows.flatMap(r => (cols === 1 ? [r] : r).flatMap(x => be32(x >>> 0)))]));
    const build = mdatStart => {
      const stco = []; let off = mdatStart + 8; for (const s of S) { stco.push(off); off += s.size }
      const stbl = find(trak.kids, 'mdia/minf/stbl'), keep = stbl.kids.filter(b => b.type === 'stsd').map(b => u.subarray(b.start, b.start + b.size));
      const newStbl = box('stbl', cat([...keep, tbl('stts', stts, 2), ...(hasCto ? [tbl('ctts', ctts, 2, 1)] : []), ...(sync.length && sync.length < S.length ? [tbl('stss', sync, 1)] : []),
        box('stsc', full(0, 0, [...be32(1), ...be32(1), ...be32(1), ...be32(1)])), box('stsz', full(0, 0, [...be32(0), ...be32(S.length), ...S.flatMap(s => be32(s.size))])), tbl('stco', stco, 1)]));
      const rebuild = (b, path) => { // copy the tree, swapping the parts that change
        if (b.type === 'stbl') return newStbl;
        if (b.type === 'mvhd' || b.type === 'tkhd' || b.type === 'mdhd') return box(b.type, setDur(b.type, b.data, b.type === 'mdhd' ? mediaDur : movDur));
        if (b.kids) return box(b.type, cat(b.kids.filter(k => k.type !== 'mvex' && k.type !== 'edts').map(k => rebuild(k))));
        return u.subarray(b.start, b.start + b.size);
      };
      return rebuild(moov);
    };
    const ftyp = find(top, 'ftyp'), head = ftyp ? box('ftyp', Uint8Array.from([..."isom"].map(c => c.charCodeAt(0)).concat(be32(512), ...["isom", "iso2", "avc1", "mp41"].map(s => [...s].map(c => c.charCodeAt(0)))))) : new Uint8Array(0);
    let mv = build(head.length + 0); mv = build(head.length + mv.length); // second pass: offsets now account for the moov size
    const dataLen = S.reduce((a, s) => a + s.size, 0), mdat = new Uint8Array(8 + dataLen); mdat.set(be32(8 + dataLen)); mdat.set([109, 100, 97, 116], 4);
    let k = 8; for (const s of S) { mdat.set(u.subarray(s.pos, s.pos + s.size), k); k += s.size }
    return { bytes: cat([head, mv, mdat]), seconds: mediaDur / mts, samples: S.length };
  }
  async function fixBlob(blob) {
    try { if (!blob || !/mp4/.test(blob.type)) return blob; const r = fix(await blob.arrayBuffer()); return r ? new Blob([r.bytes], { type: 'video/mp4' }) : blob }
    catch (e) { console.warn('mp4 fix skipped', e); return blob }
  }
  const api = { fix, fixBlob };
  if (typeof module !== 'undefined') module.exports = api; else root.FormCoachMP4 = api;
})(typeof window !== 'undefined' ? window : globalThis);
