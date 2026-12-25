import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { zipSync, unzipSync } from 'fflate'
import assert from 'node:assert/strict'

const entries = {}
async function collect(directory) {
  for (const file of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, file.name)
    if (file.isDirectory()) await collect(path)
    else entries[relative('dist', path).split(sep).join('/')] = await readFile(path)
  }
}
await collect('dist')
const manifest = JSON.parse(entries['manifest.json'])
for (const file of [manifest.action.default_popup, manifest.background.service_worker,
  ...Object.values(manifest.icons), ...manifest.content_scripts.flatMap(script => script.js)]) {
  assert.ok(entries[file]?.length, 'Missing extension resource ' + file)
}
const filename = 'AdSkip-Pro-' + manifest.version + '.zip'
await writeFile(filename, zipSync(entries, { level: 9 }))
const verified = unzipSync(await readFile(filename))
for (const [path, bytes] of Object.entries(entries)) assert.deepEqual(Buffer.from(verified[path]), bytes)
console.log('Verified ' + filename + ' (' + Object.keys(entries).length + ' files)')
