import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

export const printReceipt = (invoiceData: any, type: 'بيع' | 'شراء' | 'مرتجع' = 'بيع', companyInfo?: any) => {
  if (!invoiceData) return;
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  let displayDate = '';
  let displayDay = '';
  let displayTime = '';

  const arabicDays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const getArabicDay = (date: Date) => arabicDays[date.getDay()];

  if (invoiceData?.date && invoiceData?.dayName && invoiceData?.time) {
    const parts = invoiceData.date.split('-');
    displayDate = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : invoiceData.date;
    displayDay = invoiceData.dayName;
    displayTime = invoiceData.time;
  } else {
    const date = invoiceData.date ? new Date(invoiceData.date) : new Date();
    const validDate = isNaN(date.getTime()) ? new Date() : date;
    displayDay = getArabicDay(validDate);
    const dd = validDate.getDate().toString().padStart(2, '0');
    const mm = (validDate.getMonth() + 1).toString().padStart(2, '0');
    const yyyy = validDate.getFullYear();
    displayDate = `${dd}/${mm}/${yyyy}`;
    displayTime = validDate.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  const html = `
    <html dir="rtl">
      <head>
        <title>طباعة فاتورة</title>
        <style>
          @page { size: 80mm auto; margin: 0; }
          body { 
            width: 76mm; 
            font-family: 'Cairo', 'Arial', sans-serif; 
            padding: 0; 
            margin: 0 auto;
            font-size: 18px;
            line-height: 1.2;
            color: black;
            background: white;
          }
          .header { text-align: center; margin-bottom: 5px; padding-top: 5mm; }
          .header img { max-width: 100%; max-height: none; margin-bottom: 5px; }
          .header h2 { margin: 5px 0; font-size: 28px; font-weight: 900; }
          .header .company-name { font-size: 26px; font-weight: 900; margin-bottom: 2px; }
          .header .company-info-text { font-size: 16px; font-weight: bold; margin-bottom: 2px; }
          .info { display: flex; justify-content: space-between; margin-bottom: 8px; flex-wrap: wrap; border-bottom: 2px dashed #000; padding-bottom: 5px; font-size: 15px; }
          .info div { width: 48%; margin-bottom: 3px; font-weight: bold; }
          .customer { text-align: center; font-weight: 900; margin: 8px 0; padding: 8px 0; font-size: 32px; border: 4px solid black; }
          table { width: 100%; border-collapse: collapse; margin-top: 5px; }
          th { border-bottom: 4px solid black; text-align: right; padding: 8px 2px; font-weight: 900; font-size: 22px; }
          td { padding: 12px 2px; vertical-align: top; font-weight: 900; border-bottom: 1px solid #000; font-size: 22px; }
          .total-section { border: 4px solid black; margin-top: 20px; padding: 20px; text-align: center; font-weight: 900; font-size: 36px; background: white; }
          .footer { text-align: center; margin-top: 20px; font-size: 18px; font-weight: bold; border-top: 3px dashed #000; padding-top: 15px; padding-bottom: 2mm; margin-bottom: 2mm; overflow: hidden; }
        </style>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet">
      </head>
      <body>
        <div class="header">
          ${companyInfo?.logo ? `<img src="${companyInfo.logo}" alt="Logo" />` : ''}
          ${companyInfo?.name ? `<div class="company-name">${companyInfo.name}</div>` : ''}
          ${companyInfo?.address ? `<div class="company-info-text">${companyInfo.address}</div>` : ''}
          ${companyInfo?.phone ? `<div class="company-info-text">${companyInfo.phone}</div>` : ''}
          ${companyInfo?.footer ? `<div class="company-info-text">${companyInfo.footer}</div>` : ''}
          <div style="margin-top: 10px; border-bottom: 2px solid black; padding-bottom: 10px;"></div>
          <h2>فاتورة ${type} ~ ${displayDay}</h2>
        </div>
        <div class="info">
          <div>رقم : ${invoiceData.id || '---'}</div>
          <div>النوع : ${invoiceData.paymentType === 'credit' ? 'آجل' : 'نقدي'}</div>
          <div>تاريخ: ${displayDate}</div>
          <div>الوقت: ${displayTime}</div>
        </div>
        <div class="customer">
          ${invoiceData.customer || invoiceData.supplier || (type === 'بيع' ? 'عميل نقدي' : 'مورد عام')}
        </div>
        <table>
          <thead>
            <tr>
              <th style="text-align: right">الصنف</th>
              <th style="text-align: center">الكمية</th>
              <th style="text-align: center">السعر</th>
              <th style="text-align: left">الاجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${invoiceData.items.map((item: any) => `
              <tr class="item-row">
                <td style="text-align: right">${item.name}</td>
                <td style="text-align: center">${item.qty}</td>
                <td style="text-align: center">${(item.price || item.cost).toFixed(0)}</td>
                <td style="text-align: left">${((item.price || item.cost) * item.qty).toFixed(0)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ${invoiceData.discount > 0 ? `
          <div style="margin-top: 10px; border-top: 1px dashed #ccc; padding-top: 5px; font-weight: bold; text-align: left;">
            الإجمالي قبل الخصم: ${(invoiceData.subtotal || (invoiceData.total + invoiceData.discount) || 0).toLocaleString()} ج.م
          </div>
          <div style="text-align: left; font-weight: bold; color: red;">
            الخصم: ${(invoiceData.discount || 0).toLocaleString()} ج.م
          </div>
        ` : ''}
        <div class="total-section">
          الصافي : ${(invoiceData.total || 0).toLocaleString()} جنيه
        </div>
        ${invoiceData.paymentType === 'credit' ? `
          <div style="margin-top: 10px; border: 2px solid black; padding: 10px; font-weight: 900; font-size: 24px; text-align: center;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
              <span>المدفوع:</span>
              <span>${(invoiceData.paidAmount || 0).toLocaleString()} ج.م</span>
            </div>
            <div style="display: flex; justify-content: space-between; color: red;">
              <span>المتبقي:</span>
              <span>${(invoiceData.remainingAmount || 0).toLocaleString()} ج.م</span>
            </div>
          </div>
        ` : ''}
        <div class="footer">
          ${companyInfo?.footer ? `<div>${companyInfo.footer}</div>` : ''}
          ${companyInfo?.address ? `<div>${companyInfo.address}</div>` : ''}
        </div>
        <script>
          window.onload = () => {
            window.print();
            setTimeout(() => window.close(), 500);
          };
        </script>
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
};

export const getInvoiceHTML = (invoiceData: any, type: 'بيع' | 'شراء' | 'مرتجع' = 'بيع', companyInfo?: any) => {
  if (!invoiceData) return '<div class="p-4 text-center">لا توجد بيانات للمعاينة</div>';
  
  let displayDate = '';
  let displayDay = '';
  let displayTime = '';

  if (invoiceData?.date && invoiceData?.dayName && invoiceData?.time) {
    const parts = invoiceData.date.split('-');
    displayDate = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : invoiceData.date;
    displayDay = invoiceData.dayName;
    displayTime = invoiceData.time;
  } else {
    const dateStr = invoiceData.date || new Date().toISOString();
    const date = new Date(dateStr);
    const validDate = isNaN(date.getTime()) ? new Date() : date;
    displayDay = new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(validDate);
    const dd = validDate.getDate().toString().padStart(2, '0');
    const mm = (validDate.getMonth() + 1).toString().padStart(2, '0');
    const yyyy = validDate.getFullYear();
    displayDate = `${dd}/${mm}/${yyyy}`;
    displayTime = validDate.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  return `
    <div style="width: 380px; background: white; padding: 20px; direction: rtl; font-family: 'Cairo', Arial, sans-serif; color: black; box-shadow: 0 0 40px rgba(0,0,0,0.1); border-radius: 2px;">
      <div style="text-align: center; margin-bottom: 20px;">
        ${companyInfo?.logo ? `<img src="${companyInfo.logo}" style="max-width: 100%; max-height: none; margin-bottom: 15px; object-fit: contain; filter: grayscale(1);" />` : ''}
        ${companyInfo?.name ? `<div style="font-size: 28px; font-weight: 900; margin-bottom: 5px;">${companyInfo.name}</div>` : ''}
        ${companyInfo?.address ? `<div style="font-size: 14px; font-weight: bold; color: #333;">${companyInfo.address}</div>` : ''}
        ${companyInfo?.phone ? `<div style="font-size: 14px; font-weight: bold; color: #333;">${companyInfo.phone}</div>` : ''}
      </div>
      
      <div style="border-top: 2px solid black; border-bottom: 2px solid black; padding: 10px 0; margin-bottom: 15px; text-align: center;">
        <h2 style="margin: 0; font-size: 22px; font-weight: 900;">فاتورة ${type}</h2>
        <div style="font-size: 14px; font-weight: bold; margin-top: 5px;">${displayDay} | ${displayDate} | ${displayTime}</div>
      </div>

      <div style="margin-bottom: 15px; font-size: 14px; font-weight: bold;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>رقم الفاتورة:</span>
          <span>${invoiceData.id || '---'}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>الطرف الثاني:</span>
          <span>${invoiceData.customer || invoiceData.supplier || (type === 'بيع' ? 'عميل نقدي' : 'مورد عام')}</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <span>طريقة الدفع:</span>
          <span>${invoiceData.paymentType === 'credit' ? 'آجل' : 'نقدي'}</span>
        </div>
      </div>

      <div style="border-top: 1px dashed black; padding-top: 10px; margin-bottom: 10px;">
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="border-bottom: 2px solid black;">
              <th style="padding: 5px 0; text-align: right; font-size: 14px;">الصنف</th>
              <th style="padding: 5px 0; text-align: center; font-size: 14px;">ق</th>
              <th style="padding: 5px 0; text-align: center; font-size: 14px;">سعر</th>
              <th style="padding: 5px 0; text-align: left; font-size: 14px;">إجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${invoiceData.items.map((item: any) => `
              <tr style="border-bottom: 1px dotted #ccc;">
                <td style="padding: 8px 0; font-size: 14px; font-weight: bold;">${item.name}</td>
                <td style="padding: 8px 0; font-size: 14px; font-weight: bold; text-align: center;">${item.qty}</td>
                <td style="padding: 8px 0; font-size: 14px; font-weight: bold; text-align: center;">${(item.price || item.cost).toLocaleString()}</td>
                <td style="padding: 8px 0; font-size: 14px; font-weight: bold; text-align: left;">${((item.price || item.cost) * item.qty).toLocaleString()}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="border-top: 2px solid black; padding-top: 10px;">
        <div style="display: flex; justify-content: space-between; font-size: 14px; font-weight: bold;">
          <span>الإجمالي الفرعي:</span>
          <span>${(invoiceData.subtotal || (invoiceData.total + invoiceData.discount) || 0).toLocaleString()} ج.م</span>
        </div>
        ${invoiceData.discount > 0 ? `
          <div style="display: flex; justify-content: space-between; font-size: 14px; font-weight: bold; color: red;">
            <span>الخصم:</span>
            <span>${(invoiceData.discount || 0).toLocaleString()} ج.م</span>
          </div>
        ` : ''}
        
        <div style="margin-top: 10px; padding: 15px 0; border: 2px solid black; text-align: center; font-size: 32px; font-weight: 900;">
          <span style="font-size: 16px; display: block; margin-bottom: -10px;">الصافي</span>
          ${(invoiceData.total || 0).toLocaleString()} جنيه
        </div>

        ${invoiceData.paymentType === 'credit' ? `
          <div style="margin-top: 10px; font-size: 14px; font-weight: bold; border-top: 1px dashed black; padding-top: 10px;">
            <div style="display: flex; justify-content: space-between;">
              <span>المدفوع:</span>
              <span>${(invoiceData.paidAmount || 0).toLocaleString()} ج.م</span>
            </div>
            <div style="display: flex; justify-content: space-between; color: red;">
              <span>المتبقي:</span>
              <span>${(invoiceData.remainingAmount || 0).toLocaleString()} ج.م</span>
            </div>
          </div>
        ` : ''}
      </div>

      <div style="text-align: center; margin-top: 30px; border-top: 1px dashed black; padding-top: 15px; font-size: 12px; font-weight: bold;">
        ${companyInfo?.footer ? `<div style="margin-bottom: 5px;">${companyInfo.footer}</div>` : ''}
        <div>شكراً لتعاملكم معنا</div>
        <div style="margin-top: 10px; font-size: 10px; color: #666;">NEXUS ERP - نظام المبيعات الذكي</div>
      </div>
    </div>
  `;
};

export const generateInvoiceImage = async (invoiceData: any, type: 'بيع' | 'شراء' | 'مرتجع' = 'بيع', companyInfo?: any) => {
  if (!invoiceData) return;
  const container = document.createElement('div');
  container.style.position = 'absolute';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '400px';
  container.style.background = 'white';
  container.dir = 'rtl';

  container.innerHTML = getInvoiceHTML(invoiceData, type, companyInfo);
  document.body.appendChild(container);
  
  try {
    await new Promise(resolve => setTimeout(resolve, 200));

    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      width: 400
    });
    
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const link = document.createElement('a');
    link.download = `invoice-${invoiceData.id || 'new'}.jpg`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error('Error generating invoice image:', error);
  } finally {
    document.body.removeChild(container);
  }
};

export const generateInvoicePDF = async (invoiceData: any, type: 'بيع' | 'شراء' | 'مرتجع' = 'بيع', companyInfo?: any) => {
  if (!invoiceData) return;
  const container = document.createElement('div');
  container.style.position = 'absolute';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '400px';
  container.style.background = 'white';
  container.dir = 'rtl';

  container.innerHTML = getInvoiceHTML(invoiceData, type, companyInfo);
  document.body.appendChild(container);
  
  try {
    await new Promise(resolve => setTimeout(resolve, 200));

    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      width: 400
    });
    
    const imgData = canvas.toDataURL('image/jpeg', 1.0);
    
    // Calculate dimensions in px
    const imgWidthPx = 400;
    const imgHeightPx = canvas.height / 2; // Since scale was 2
    
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'px',
      format: [imgWidthPx, imgHeightPx + 20] 
    });

    pdf.addImage(imgData, 'JPEG', 0, 0, imgWidthPx, imgHeightPx);
    pdf.save(`invoice-${invoiceData.id || 'new'}.pdf`);
  } catch (error) {
    console.error('Error generating invoice PDF:', error);
  } finally {
    document.body.removeChild(container);
  }
};
