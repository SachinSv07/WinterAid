// HACKATHON DEMO ONLY. Hardcoded credentials and a localStorage flag are NOT real authentication.
export const COORDINATOR_USERNAME = 'coordinator'
export const COORDINATOR_PASSWORD = 'winteraid123'

const KEY = 'winteraid.coordinator.session'

export const checkCoordinatorCredentials = (username: string, password: string) =>
  username.trim().toLowerCase() === COORDINATOR_USERNAME && password === COORDINATOR_PASSWORD

export function readCoordinatorSession(): string | null {
  try { return localStorage.getItem(KEY) } catch { return null }
}

export function writeCoordinatorSession(username: string | null) {
  try {
    if (username) localStorage.setItem(KEY, username)
    else localStorage.removeItem(KEY)
  } catch { /* ignore */ }
}
