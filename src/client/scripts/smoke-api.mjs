// Runs the same API.md assertions against the live Express backend.
//
//   npm run seed                       # once, from the repo root
//   npm run dev:server                 # in another terminal
//   npm run test:api                   # from the repo root
//
// Override the target with API_URL:
//   API_URL=https://annapurna-api.onrender.com/api npm run test:api

const BASE = (process.env.API_URL || 'http://localhost:5000/api').replace(/\/+$/, '')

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

const { runContract } = await import('./contract.mjs')

console.log(`Contract checks against ${BASE}\n`)
// A unique suffix keeps the registration checks repeatable on a real database.
const failures = await runContract(call, { suffix: `-${Date.now()}` })

if (failures) {
  console.error(`\n${failures} check(s) failed.`)
  process.exit(1)
}
console.log('\nAll live API contract checks passed.')
