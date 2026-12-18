import { runDojo } from './node_modules/@frogbotai/plugin-dojo/dist/cli/commands.js'
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const cwd = await mkdtemp(join(tmpdir(), 'dojo-status-'))
await mkdir(join(cwd, '.frogbot'))
await writeFile(join(cwd, '.frogbot/app.json'), JSON.stringify({ appId: 12 }))
const failed = {
  id: 119,
  status: 'failed',
  createdAt: '2026-12-17T18:31:00Z',
  logTail: ['Build failed for cedar-crm'],
  error: 'Missing export in Deals.ts',
}
const fixtures = {
  '/api/users/me': { user: { id: 1 } },
  '/api/apps/cedar-crm/cli': {
    id: 24,
    slug: 'cedar-crm',
    status: 'live',
    deployment: 118,
    started: true,
  },
  '/api/apps/12/cli': {
    id: 12,
    slug: 'elm-portal',
    status: 'live',
    deployment: 52,
    started: true,
  },
  '/api/apps': { docs: [] },
  '/api/apps/12/logs': {
    lines: [{ at: '18:32', message: 'elm-portal started' }],
    next: null,
  },
}
globalThis.fetch = async (url) => {
  const { pathname, searchParams } = new URL(url)
  if (pathname === '/api/deployments')
    return Response.json({
      docs:
        searchParams.get('where[app][equals]') === '24'
          ? [failed]
          : [{ id: 52, status: 'ready' }],
    })
  if (!(pathname in fixtures)) throw Error(pathname)
  return Response.json(fixtures[pathname])
}
try {
  for (const args of [
    ['status', 'cedar-crm'],
    ['logs'],
    ['logs', 'cedar-crm'],
    ['status', 'cedar-crm', '--json'],
  ]) {
    console.log('$ frogbot dojo', ...args)
    const code = await runDojo(args, {
      program: 'frogbot dojo',
      cwd,
      stdout: process.stdout,
      stderr: process.stderr,
      isTTY: false,
      env: {
        FROGBOT_DOJO_TOKEN: 'fake',
        FROGBOT_DOJO_URL: 'https://fixture.invalid',
      },
    })
    console.log('exit', code)
  }
} finally {
  await rm(cwd, { recursive: true, force: true })
}
