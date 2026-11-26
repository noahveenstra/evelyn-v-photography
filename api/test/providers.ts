import type { Providers } from '../worker.ts'

export function fakeProviders(): Providers & { notifications: string[] } {
  const notifications: string[] = []
  return {
    notifications,
    async verifyChallenge(token) { return token === 'synthetic-pass' },
    async notifyInquiry(id) { notifications.push(id) }
  }
}
