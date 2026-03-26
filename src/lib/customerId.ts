/**
 * Generate a customer reference ID in format GBRU-mmyy-xxxx
 * mmyy = current month (2 digits) + current year last 2 digits
 * xxxx = 4 random alphanumeric (uppercase + digits)
 */
export function generateCustomerId(): string {
  const now = new Date()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const yy = String(now.getFullYear()).slice(-2)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let xxxx = ''
  for (let i = 0; i < 4; i++) {
    xxxx += chars[Math.floor(Math.random() * chars.length)]
  }
  return `GBRU-${mm}${yy}-${xxxx}`
}
