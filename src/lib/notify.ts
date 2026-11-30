// Local notifications (browser Notification API / service worker). Production: Firebase Cloud Messaging for server push.
import { toast } from '../components/ui'
export const notifSupported = typeof window !== 'undefined' && 'Notification' in window
export async function askPermission() { if (!notifSupported) return 'unsupported'; if (Notification.permission === 'default') return await Notification.requestPermission(); return Notification.permission }
export async function notify(title: string, body: string) {
  toast(`🔔 ${title} – ${body}`, 'info')
  if (!notifSupported || Notification.permission !== 'granted') return false
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.()
    if (reg) await reg.showNotification(title, { body, icon: './logo.svg', badge: './logo.svg', tag: title })
    else new Notification(title, { body, icon: './logo.svg' })
    return true
  } catch { try { new Notification(title, { body }); return true } catch { return false } }
}
