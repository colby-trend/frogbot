import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { runDeploy } from 'frogbot/internal'
import { dojoTarget } from './node_modules/@frogbotai/plugin-dojo/dist/deploy.js'

globalThis.fetch = () => {
  throw Error('Offline fixture')
}
const cwd = await mkdtemp(join(tmpdir(), 'dojo-preview-'))
const db = {
  name: 'sqlite',
  async snapshot({ to }) {
    const copy = new DatabaseSync(to)
    copy.exec(
      'CREATE TABLE posts (id INTEGER PRIMARY KEY); INSERT INTO posts VALUES (1)',
    )
    return {
      source: to,
      all: (sql) => copy.prepare(sql).all(),
      run: (sql) => copy.exec(sql),
      close: () => copy.close(),
    }
  },
}
const target = {
  ...dojoTarget,
  run(context) {
    if (!context.flags.dryRun) throw Error('Dry run required')
    return dojoTarget.run(context)
  },
}
const io = {
  cwd,
  program: 'frogbot',
  env: { XDG_CONFIG_HOME: cwd },
  isTTY: false,
  stdout: process.stdout,
  stderr: process.stderr,
  loadConfig: async () => ({
    db,
    collections: [
      { slug: 'posts', labels: { singular: 'Post', plural: 'Posts' } },
    ],
  }),
}
async function preview(...options) {
  const args = ['--dry-run', '--json', ...options]
  console.log('$ frogbot deploy', ...args)
  const code = await runDeploy(target, args, io, { name: 'dojo' })
  if (code !== 0) throw Error('Unexpected exit ' + code)
}
try {
  for (const file of ['package.json', 'package-lock.json', 'frogbot.config.ts'])
    await writeFile(join(cwd, file), '{}')
  await preview('--data')
  await mkdir(join(cwd, '.frogbot'))
  await writeFile(join(cwd, '.frogbot/app.json'), JSON.stringify({ appId: 42 }))
  await preview('--replace-data', '--confirm', 'demo')
  await preview('--no-data')
} finally {
  await rm(cwd, { recursive: true, force: true })
}
