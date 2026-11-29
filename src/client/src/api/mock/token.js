// Fake JWT for the mock backend. Shape is irrelevant to the UI — the app
// only ever stores the string and sends it as `Authorization: Bearer …`.
// The real backend issues a real JWT with the same payload: { id, role }.

const DAY = 86_400_000

function encode(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj))
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

function decode(b64) {
  const binary = atob(b64)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes))
}

export function sign(user) {
  return `mock.${encode({ id: user._id, role: user.role, exp: Date.now() + DAY })}.sig`
}

export function verify(token) {
  try {
    const payload = decode(token.split('.')[1])
    if (!payload?.exp || payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}
