/**
 * Cart business rules and calculations
 * GST = 18% (on delivery charges and rent only, NOT on security deposit)
 */

const GST_RATE = 0.18

export function getDeliveryCharge(totalMonthlyRent: number): number {
  if (totalMonthlyRent <= 1000) return 399
  if (totalMonthlyRent <= 3000) return 599
  return 699
}

export function getSecurityDeposit(totalMonthlyRent: number): number {
  return 2 * totalMonthlyRent
}

export function getProRataRent(
  totalMonthlyRent: number,
  deliveryDate: Date
): { amount: number; remainingDays: number; totalDaysInMonth: number } {
  const year = deliveryDate.getFullYear()
  const month = deliveryDate.getMonth()
  const day = deliveryDate.getDate()

  const totalDaysInMonth = new Date(year, month + 1, 0).getDate()
  const remainingDays = totalDaysInMonth - day + 1

  const amount = Math.round(
    (totalMonthlyRent / totalDaysInMonth) * remainingDays
  )

  return { amount, remainingDays, totalDaysInMonth }
}

export function calculateGst(amount: number): number {
  return Math.round(amount * GST_RATE)
}

export function getMinDeliveryDate(): Date {
  const d = new Date()
  d.setDate(d.getDate() + 2)
  d.setHours(0, 0, 0, 0)
  return d
}

export function getMaxDeliveryDate(): Date {
  const d = new Date()
  d.setDate(d.getDate() + 15)
  d.setHours(0, 0, 0, 0)
  return d
}
