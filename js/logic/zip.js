// 讀 zip（不用外部套件）：Claude 打包的是「不壓縮（stored）」的 zip，直接切出每個檔案。
// 遇到有壓縮的檔案，才用瀏覽器內建的 DecompressionStream 解開。
export async function readZip(file) {
  const tailLen = Math.min(file.size, 65557);
  const tail = new DataView(await file.slice(file.size - tailLen).arrayBuffer());
  let eocd = -1;
  for (let i = tailLen - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error(`${file.name} 不是有效的 zip 檔`);
  let count = tail.getUint16(eocd + 10, true), cdSize = tail.getUint32(eocd + 12, true), cdOff = tail.getUint32(eocd + 16, true);
  if (cdOff === 0xffffffff || count === 0xffff) { // ZIP64
    const loc = new DataView(await file.slice(file.size - tailLen + eocd - 20, file.size - tailLen + eocd).arrayBuffer());
    const z64 = Number(loc.getBigUint64(8, true));
    const r = new DataView(await file.slice(z64, z64 + 56).arrayBuffer());
    count = Number(r.getBigUint64(32, true)); cdSize = Number(r.getBigUint64(40, true)); cdOff = Number(r.getBigUint64(48, true));
  }
  const cd = new DataView(await file.slice(cdOff, cdOff + cdSize).arrayBuffer());
  const dec = new TextDecoder('utf-8');
  const out = [];
  let p = 0;
  for (let n = 0; n < count && p < cd.byteLength; n++) {
    if (cd.getUint32(p, true) !== 0x02014b50) break;
    const method = cd.getUint16(p + 10, true);
    let csize = cd.getUint32(p + 20, true);
    const nameLen = cd.getUint16(p + 28, true), extraLen = cd.getUint16(p + 30, true), commLen = cd.getUint16(p + 32, true);
    let lho = cd.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(cd.buffer, p + 46, nameLen));
    if (csize === 0xffffffff || lho === 0xffffffff) { // ZIP64 extra
      let q = p + 46 + nameLen; const end = q + extraLen;
      while (q < end) {
        const id = cd.getUint16(q, true), sz = cd.getUint16(q + 2, true); let r = q + 4;
        if (id === 1) {
          if (cd.getUint32(p + 24, true) === 0xffffffff) r += 8;
          if (csize === 0xffffffff) { csize = Number(cd.getBigUint64(r, true)); r += 8; }
          if (lho === 0xffffffff) lho = Number(cd.getBigUint64(r, true));
        }
        q += 4 + sz;
      }
    }
    p += 46 + nameLen + extraLen + commLen;
    if (name.endsWith('/')) continue;
    out.push({
      name,
      async blob() {
        const lh = new DataView(await file.slice(lho, lho + 30).arrayBuffer());
        const start = lho + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
        const raw = file.slice(start, start + csize);
        if (method === 0) return raw;
        if (method === 8 && 'DecompressionStream' in window) return new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
        throw new Error(`${name} 的壓縮格式不支援`);
      },
      async text() { return (await this.blob()).text(); }
    });
  }
  return out;
}
