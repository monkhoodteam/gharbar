/**
 * Generate order number in format: GHB-YYMM-XXXX
 * YY = year (2 digits), MM = month (2 digits), XXXX = random alphanumeric
 */
export function generateOrderNumber(): string {
  const now = new Date()
  const yy = String(now.getFullYear()).slice(-2)
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // No 0,O,1,I to avoid confusion
  let xxxx = ''
  for (let i = 0; i < 4; i++) {
    xxxx += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return `GHB-${yy}${mm}-${xxxx}`
}
