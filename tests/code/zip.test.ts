import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { crc32, readZip, writeZip, ZipError } from '../../src/lib/code/zip.ts';

interface Entry { name: string; body?: Uint8Array; method?: number; size?: number; crc?: number; mode?: number; flags?: number }
/** A ZIP as anyone may write it, with what it says of itself not always true. */
function forged(entries: Entry[]): ArrayBuffer {
  const parts: Buffer[] = []; const central: Buffer[] = []; let at = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name); const plain = Buffer.from(e.body ?? Buffer.from('oi')); const body = e.method === 8 ? deflateRawSync(plain) : plain;
    const common = Buffer.alloc(22); common.writeUInt16LE(e.flags ?? 0x0800, 0); common.writeUInt16LE(e.method ?? 0, 2); common.writeUInt32LE(e.crc ?? crc32(plain), 8); common.writeUInt32LE(body.length, 12); common.writeUInt32LE(e.size ?? plain.length, 16); common.writeUInt16LE(name.length, 20);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); common.copy(local, 6);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); common.copy(c, 8); c.writeUInt32LE(((e.mode ?? 0) << 16) >>> 0, 38); c.writeUInt32LE(at, 42);
    parts.push(local, name, body); central.push(c, name); at += 30 + name.length + body.length;
  }
  const dir = Buffer.concat(central); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  const all = Buffer.concat([...parts, dir, end]); return all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer;
}
const why = async (data: ArrayBuffer) => { try { await readZip(data); return 'read'; } catch (e) { return e instanceof ZipError ? e.why : String(e); } };

test('what goes out comes back: text, folders, an image, an accent', async () => {
  const png = new Uint8Array([137, 80, 0, 255]);
  const out = await readZip(await writeZip([{ path: 'src/ação.py', text: 'print("é")\n' }, { path: 'img/a.png', text: '', bytes: png }, { path: 'vazio.txt', text: '' }], ['nada']).arrayBuffer());
  assert.deepEqual(out.files.map((f) => [f.path, f.text]), [['src/ação.py', 'print("é")\n'], ['img/a.png', ''], ['vazio.txt', '']]);
  assert.deepEqual([...out.files[1]!.bytes!], [...png]);
  assert.deepEqual(out.left, []);
});
test('no name leaves the project: climbing, absolute, links and repeats are left out and said', async () => {
  const names = ['../a.py', 'x/../../b.py', '/etc/passwd', 'C:\\w\\c.py', '..\\d.py', 'x/../e.py'];
  const { files, left } = await readZip(forged([...names.map((name) => ({ name })), { name: 'ok.py' }, { name: 'OK.py' }, { name: 'link.py', mode: 0o120777 }, { name: 'con.py' }, { name: 'bin.dat', body: new Uint8Array([1, 0, 2]) }, { name: '__MACOSX/a' }]));
  assert.deepEqual(files.map((f) => f.path), ['ok.py']);
  assert.deepEqual(left, [...names, 'OK.py', 'link.py', 'con.py', 'bin.dat']);
});
test('a bomb stops while it opens; what is broken, locked or endless is refused whole', async () => {
  const zeros = new Uint8Array(30 * 1024 * 1024).fill(65);
  assert.equal(await why(forged([{ name: 'a.txt', body: zeros, method: 8, size: 100 }])), 'too-big', 'it says 100 bytes and holds 30 MB');
  assert.deepEqual((await readZip(forged([{ name: 'a.txt', body: zeros.subarray(0, 600 * 1024), method: 8 }]))).left, ['a.txt'], 'honest, but over the limit of a file');
  assert.equal(await why(forged(Array.from({ length: 20 }, (_, i) => ({ name: `f${i}.txt`, body: zeros.subarray(0, 500 * 1024), method: 8 })))), 'too-big');
  assert.equal(await why(forged(Array.from({ length: 1001 }, (_, i) => ({ name: `f${i}` })))), 'too-many');
  assert.equal(await why(forged(Array.from({ length: 201 }, (_, i) => ({ name: `f${i}` })))), 'too-many');
  assert.equal(await why(forged([{ name: 'a', crc: 1 }])), 'broken');
  assert.equal(await why(forged([{ name: 'a', flags: 1 }])), 'encrypted');
  assert.equal(await why(new ArrayBuffer(100)), 'not-a-zip');
  assert.equal(await why(new ArrayBuffer(9 * 1024 * 1024)), 'too-big');
  const cut = new Uint8Array(forged([{ name: 'a.py' }])); new DataView(cut.buffer).setUint32(cut.length - 6, 5, true);
  assert.equal(await why(cut.buffer), 'broken', 'a list that is not where it says');
});
