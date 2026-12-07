import { Capacitor } from '@capacitor/core'

export function passwordRecoveryRedirect() {
  const base = Capacitor.isNativePlatform() ? 'https://fragatadosaber.online/' : window.location.origin + window.location.pathname
  return base + '?reset=password'
}
