import type { AgreementData } from './rentalAgreement'

/** Generate and download agreement PDF (client-side only) */
export function generateAgreementPdf(data: AgreementData, orderNumber: string) {
  if (typeof window === 'undefined') return
  // Dynamic import to avoid SSR issues with jspdf
  import('jspdf').then(({ default: jsPDF }) => {
    const doc = new jsPDF()
    const lineHeight = 6
    let y = 20
    const pageWidth = doc.internal.pageSize.getWidth()
    const margin = 20

    doc.setFontSize(16)
    doc.text('RENTAL AGREEMENT', margin, y)
    y += lineHeight * 2

    doc.setFontSize(10)
    doc.text(`Order: ${orderNumber}`, margin, y)
    y += lineHeight

    doc.text(`Customer: ${data.customerName}`, margin, y)
    y += lineHeight
    doc.text(`Email: ${data.customerEmail}`, margin, y)
    y += lineHeight
    doc.text(`Delivery Address: ${data.deliveryAddress}`, margin, y)
    y += lineHeight * 2

    doc.text('Rented Items:', margin, y)
    y += lineHeight
    data.items.forEach((i) => {
      doc.text(`  - ${i.name}: ₹${i.rent}/mo × ${i.qty} = ₹${i.subtotal}/mo`, margin, y)
      y += lineHeight
    })
    y += lineHeight

    doc.text(`Total Monthly Rent: ₹${data.totalMonthlyRent}`, margin, y)
    y += lineHeight
    doc.text(`Security Deposit: ₹${data.securityDeposit}`, margin, y)
    y += lineHeight
    doc.text(`Rental Start Date: ${data.rentalStartDate}`, margin, y)
    y += lineHeight
    doc.text(`Monthly Rent Due Date: ${data.monthlyDueDate}th of each month`, margin, y)
    y += lineHeight
    doc.text(`Tenure: ${data.tenureMonths} months`, margin, y)
    y += lineHeight * 2

    doc.text('Terms & Conditions:', margin, y)
    y += lineHeight

    const terms = [
      'The Lessee shall pay monthly rent by the due date.',
      'Security deposit is refundable upon return of items in good condition.',
      'The Lessee is responsible for normal wear and tear.',
      'Items cannot be sublet without written consent of Gharbar.',
      'Early termination may incur charges as per the rental terms.',
    ]
    terms.forEach((t) => {
      if (y > 270) {
        doc.addPage()
        y = 20
      }
      doc.text(`• ${t}`, margin, y)
      y += lineHeight
    })

    doc.save(`gharbar-agreement-${orderNumber}.pdf`)
  })
}
