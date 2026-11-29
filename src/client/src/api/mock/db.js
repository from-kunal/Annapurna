// In-memory mock database, persisted to localStorage so a demo survives a
// refresh. Re-seeded when the schema version changes or after 2 hours, so
// pickup countdowns never go stale between demos.

import { buildSeed } from './seed'

const STORAGE_KEY = 'annapurna.mockdb.v1'
const SCHEMA_VERSION = 1
const RESEED_AFTER_MS = 2 * 60 * 60 * 1000

function persist(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    /* storage full / disabled — mock still works in memory */
  }
}

function freshData() {
  return { version: SCHEMA_VERSION, seededAt: Date.now(), ...buildSeed() }
}

function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.version !== SCHEMA_VERSION) return null
    if (Date.now() - (parsed.seededAt || 0) > RESEED_AFTER_MS) return null
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.listings)) return null
    return parsed
  } catch {
    return null
  }
}

const loaded = readStored()
export const db = loaded || freshData()
if (!loaded) persist(db)

export function save() {
  persist(db)
}

export function resetDb() {
  Object.assign(db, freshData())
  save()
  return db
}

let counter = 0
export function newId(prefix) {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}${counter}${Math.random().toString(36).slice(2, 6)}`
}
