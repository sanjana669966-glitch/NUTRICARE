/** Renders an existing DOM report to a PDF image so all five Unicode scripts work. */
export async function downloadReportPdf(element, fileName = 'nutricare-report.pdf') {
  const html2canvas = (await import('html2canvas')).default;
  const { jsPDF } = await import('jspdf');

  // Capture at a fixed A4-like width so mobile and desktop exports match.
  const previousWidth = element.style.width;
  const previousMaxWidth = element.style.maxWidth;
  element.style.width = '794px';
  element.style.maxWidth = '794px';

  let canvas;
  try {
    canvas = await html2canvas(element, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      windowWidth: 794,
    });
  } finally {
    element.style.width = previousWidth;
    element.style.maxWidth = previousMaxWidth;
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const usableWidth = pageWidth - margin * 2;
  const imageHeight = (canvas.height * usableWidth) / canvas.width;
  const image = canvas.toDataURL('image/png');

  let y = margin;
  let remaining = imageHeight;
  while (remaining > 0) {
    if (y > margin) pdf.addPage();
    pdf.addImage(image, 'PNG', margin, margin - y, usableWidth, imageHeight, undefined, 'FAST');
    remaining -= pageHeight - margin * 2;
    y += pageHeight - margin * 2;
  }

  pdf.save(fileName);
}
