// Contract smoke test for the mock backend.
//
//   npm run test:mock
//
// Exercises every endpoint in API.md — happy paths, role guards, and the
// status codes the real Express server must reproduce. The assertions live in
// scripts/contract.mjs so the same suite can run against the live API with
// `npm run test:api`.

import { setupServer } from 'msw/node'

// Minimal localStorage so the mock db module can load outside a browser.
const store = new Map()
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear(),
}

// MSW resolves relative handler paths against location.href, which Node lacks.
globalThis.location = { href: 'http://localhost/' }

const { handlers } = await import('../src/api/mock/handlers.js')
const { runContract } = await import('./contract.mjs')

const server = setupServer(...handlers)
server.listen({ onUnhandledRequest: 'error' })

const BASE = 'http://localhost/api'

async function call(method, path, { token, body } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

const failures = await runContract(call)

server.close()

if (failures) {
  console.error(`\n${failures} check(s) failed.`)
  process.exit(1)
}
console.log('\nAll mock contract checks passed.')
