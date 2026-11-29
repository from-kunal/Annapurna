// Loads src/server/.env no matter which directory the process was started
// from (repo root, src/server/, or a deploy host).
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))))

dotenv.config({ path: join(root, '.env') })
