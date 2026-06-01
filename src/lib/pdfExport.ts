import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export const exportToPDF = async (title: string, headers: string[], data: any[][], fileName: string, footer?: string) => {
  // Create a temporary container for rendering the table
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '800px';
  container.style.padding = '40px';
  container.style.backgroundColor = 'white';
  container.style.fontFamily = 'Cairo, sans-serif';
  container.dir = 'rtl';

  const { default: reshaper } = await import('arabic-reshaper');
  
  const reshapeText = (text: string) => {
    if (!text) return '';
    return reshaper.reshape(text);
  };

  container.innerHTML = `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap');
    </style>
    <div style="text-align: center; margin-bottom: 40px; border: 8px solid black; padding: 30px; box-shadow: 12px 12px 0px 0px rgba(0,0,0,1);">
      <h1 style="font-size: 48px; font-weight: 900; margin-bottom: 10px;">${reshapeText(title)}</h1>
      <p style="color: black; font-weight: 900; font-size: 20px;">تاريخ التصدير: ${new Date().toLocaleString('ar-EG')}</p>
    </div>
    <table style="width: 100%; border-collapse: collapse; border: 4px solid black; font-size: 18px; margin-top: 20px;">
      <thead>
        <tr style="background-color: black; color: white;">
          ${headers.map(h => `<th style="padding: 20px; border: 2px solid black; text-align: right; font-weight: 900; font-size: 20px;">${reshapeText(h)}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${data.map((row, i) => `
          <tr style="background-color: white;">
            ${row.map(cell => `<td style="padding: 15px; border: 2px solid black; text-align: right; font-weight: bold; font-size: 18px;">${reshapeText(cell.toString())}</td>`).join('')}
          </tr>
        `).join('')}
      </tbody>
    </table>
    ${footer ? `
      <div style="margin-top: 50px; text-align: center; border: 4px solid black; padding: 30px; background: #f8fafc;">
        <p style="font-size: 26px; font-weight: 900; margin: 0;">${reshapeText(footer)}</p>
      </div>
    ` : ''}
    <div style="margin-top: 60px; text-align: center; font-weight: 900; font-size: 16px; border-top: 4px dashed black; padding-top: 30px;">
      NEXUS ERP - نظام إدارة المؤسسات الذكي
    </div>
  `;

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      logging: false,
      onclone: (clonedDoc) => {
        // Fix for html2canvas crashing on oklch() colors in Tailwind 4
        // Be more aggressive and use a robust regex for multi-line or complex oklch values
        const oklchRegex = /oklch\([^)]+\)/g;
        
        const styleTags = clonedDoc.getElementsByTagName('style');
        for (const tag of Array.from(styleTags)) {
          tag.innerHTML = tag.innerHTML.replace(oklchRegex, 'rgb(0,0,0)');
        }

        const allElements = clonedDoc.getElementsByTagName('*');
        for (const el of Array.from(allElements)) {
          const element = el as HTMLElement;
          if (element.style) {
            // Check common color properties
            const colorProps = ['color', 'backgroundColor', 'borderColor', 'outlineColor', 'fill', 'stroke'];
            colorProps.forEach(prop => {
              const val = (element.style as any)[prop];
              if (val && typeof val === 'string' && val.includes('oklch')) {
                (element.style as any)[prop] = prop.includes('background') ? 'white' : 'black';
              }
            });
          }
        }
      }
    });
    
    const imgData = canvas.toDataURL('image/jpeg', 1.0);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'px',
      format: 'a4'
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = canvas.width;
    const imgHeight = canvas.height;
    const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
    
    const finalWidth = imgWidth * ratio;
    const finalHeight = imgHeight * ratio;
    
    pdf.addImage(imgData, 'JPEG', (pdfWidth - finalWidth) / 2, 20, finalWidth, finalHeight);
    pdf.save(`${fileName}.pdf`);
  } catch (error) {
    console.error('PDF Export Error:', error);
  } finally {
    document.body.removeChild(container);
  }
};

export const exportCurrentViewToPDF = async (elementId: string, fileName: string) => {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element with id ${elementId} not found`);
    return;
  }

  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: element.scrollWidth,
      windowHeight: element.scrollHeight,
      onclone: (clonedDoc) => {
        const oklchRegex = /oklch\([^)]+\)/g;
        const styleTags = clonedDoc.getElementsByTagName('style');
        for (const tag of Array.from(styleTags)) {
          tag.innerHTML = tag.innerHTML.replace(oklchRegex, 'rgb(0,0,0)');
        }

        const allElements = clonedDoc.getElementsByTagName('*');
        for (const el of Array.from(allElements)) {
          const element = el as HTMLElement;
          if (element.style) {
            const colorProps = ['color', 'backgroundColor', 'borderColor', 'outlineColor', 'fill', 'stroke'];
            colorProps.forEach(prop => {
              const val = (element.style as any)[prop];
              if (val && typeof val === 'string' && val.includes('oklch')) {
                (element.style as any)[prop] = prop.includes('background') ? 'white' : 'black';
              }
            });
          }
        }
      }
    });
    
    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const pdf = new jsPDF({
      orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
      unit: 'px',
      format: [canvas.width, canvas.height]
    });

    pdf.addImage(imgData, 'JPEG', 0, 0, canvas.width, canvas.height);
    pdf.save(`${fileName}.pdf`);
  } catch (error) {
    console.error('Screenshot PDF Export Error:', error);
  }
};

export const exportStockLogToPDF = async (itemName: string, movements: any[]) => {
  const headers = ['البيان', 'التاريخ', 'الإسم', 'وارد', 'منصرف', 'رصيد'];
  const data = movements.map(m => [
    m.statement,
    m.date,
    m.name,
    m.in || '0',
    m.out || '0',
    m.balance
  ]);
  await exportToPDF(`سجل حركة المخزون: ${itemName}`, headers, data, `stock_log_${itemName}`);
};
