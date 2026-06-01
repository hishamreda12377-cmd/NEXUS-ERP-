/// <reference types="web-bluetooth" />
import EscPosEncoder from 'esc-pos-encoder';

export interface PrinterStatus {
  connected: boolean;
  deviceName: string | null;
}

let device: BluetoothDevice | null = null;
let characteristic: BluetoothRemoteGATTCharacteristic | null = null;

const PRINTER_SERVICE_UUID = '000018f0-0000-1000-8000-00805f9b34fb';
const PRINTER_CHARACTERISTIC_UUID = '00002af1-0000-1000-8000-00805f9b34fb';

const savePrinterToHistory = (id: string, name: string, serviceUuid?: string, characteristicUuid?: string) => {
  try {
    const listRaw = localStorage.getItem('nexus_saved_printers') || '[]';
    let list: any[] = [];
    try {
      list = JSON.parse(listRaw);
    } catch (e) {}
    
    if (!Array.isArray(list)) list = [];

    // Filter duplicates
    list = list.filter((item: any) => item.id !== id);

    // Unshift to top
    list.unshift({
      id,
      name,
      serviceUuid,
      characteristicUuid,
      lastConnected: Date.now()
    });

    localStorage.setItem('nexus_saved_printers', JSON.stringify(list));
  } catch (error) {
    console.error('Error saving printer to history:', error);
  }
};

export const connectPrinter = async (): Promise<string | null> => {
  try {
    if (!navigator.bluetooth) {
      throw new Error('متصفحك لا يدعم تقنية البلوتوث. تأكد من استخدام متصفح حديث (Chrome/Edge) عبر رابط HTTPS.');
    }

    // Try to request device with generic printer flags to be more compatible
    try {
      device = await navigator.bluetooth.requestDevice({
        filters: [
          { services: [PRINTER_SERVICE_UUID] },
          { namePrefix: 'Printer' },
          { namePrefix: 'POS' },
          { namePrefix: 'MTP' },
          { namePrefix: 'Bluetooth' }
        ],
        optionalServices: [PRINTER_SERVICE_UUID]
      });
    } catch (e: any) {
      if (e.name === 'NotFoundError' || e.message.includes('User cancelled')) return null;
      
      // Fallback: accept all devices if filtering fails, but only if it wasn't a manual cancel
      device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [PRINTER_SERVICE_UUID]
      });
    }

    if (!device) return null;

    const deviceName = await initializeConnection(device);
    if (deviceName) {
      localStorage.setItem('nexus_last_printer_id', device.id);
      localStorage.setItem('nexus_last_printer_name', deviceName);
    }
    return deviceName;
  } catch (error: any) {
    console.error('Bluetooth error:', error);
    if (error.name === 'NotFoundError') return null; // User cancelled
    if (error.name === 'SecurityError' || error.message.includes('disallowed by permissions policy')) {
      throw new Error('تم حظر الوصول للبلوتوث من قبل المتصفح. يرجى التأكد من تحديث الصفحة والموافقة على صلاحيات البلوتوث.');
    }
    throw error;
  }
};

const initializeConnection = async (bluetoothDevice: BluetoothDevice): Promise<string | null> => {
  if (!bluetoothDevice.gatt) throw new Error('لا توجد واجهة GATT في هذا الجهاز');

  // GATT Connection with custom timeout
  const server = await Promise.race([
    bluetoothDevice.gatt.connect(),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('انتهت مهلة الاتصال')), 4000))
  ]).catch(err => {
    throw new Error(`فشل الاتصال بـ GATT Server: ${err.message || err}`);
  });

  if (!server) throw new Error('فشل الحصول على GATT server');

  let service: BluetoothRemoteGATTService | null = null;
  let discoveredServiceUuid = PRINTER_SERVICE_UUID;

  try {
    service = await server.getPrimaryService(PRINTER_SERVICE_UUID);
  } catch (e) {
    const services = await server.getPrimaryServices();
    if (services && services.length > 0) {
      service = services[0];
      discoveredServiceUuid = service.uuid;
    }
  }

  if (!service) throw new Error('لم يتم العثور على خدمة الطباعة في هذا الجهاز');

  const characteristics = await service.getCharacteristics();
  const foundCharacteristic = characteristics.find(c => c.properties.write || c.properties.writeWithoutResponse) || null;

  if (!foundCharacteristic) throw new Error('هذا الجهاز لا يدعم خاصية الكتابة (الطباعة)');

  characteristic = foundCharacteristic;
  device = bluetoothDevice;

  // Add event listener for automatic/unexpected disconnection
  bluetoothDevice.removeEventListener('gattserverdisconnected', handleGattDisconnected);
  bluetoothDevice.addEventListener('gattserverdisconnected', handleGattDisconnected);

  const deviceName = bluetoothDevice.name || 'طابعة غير معروفة';
  
  // Save protocols (service and characteristics UUIDs) & name
  savePrinterToHistory(bluetoothDevice.id, deviceName, discoveredServiceUuid, foundCharacteristic.uuid);

  return deviceName;
};

const initializeConnectionWithProtocols = async (
  bluetoothDevice: BluetoothDevice, 
  serviceUuid: string, 
  characteristicUuid: string
): Promise<string | null> => {
  if (!bluetoothDevice.gatt) throw new Error('لا توجد واجهة GATT');

  const server = await Promise.race([
    bluetoothDevice.gatt.connect(),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('انتهت مهلة الاتصال')), 4000))
  ]);

  if (!server) throw new Error('فشل الحصول على GATT server');

  const service = await server.getPrimaryService(serviceUuid).catch(async () => {
    // Fallback if saved service changed/failed
    const services = await server.getPrimaryServices();
    return services[0];
  });

  if (!service) throw new Error('لم يتم العثور على خدمة الطباعة');

  const foundCharacteristic = await service.getCharacteristic(characteristicUuid).catch(async () => {
    // Fallback characteristics scanning
    const chars = await service.getCharacteristics();
    return chars.find(c => c.properties.write || c.properties.writeWithoutResponse) || null;
  });

  if (!foundCharacteristic) throw new Error('لم يتم العثور على خاصية الكتابة');

  characteristic = foundCharacteristic as BluetoothRemoteGATTCharacteristic;
  device = bluetoothDevice;

  bluetoothDevice.removeEventListener('gattserverdisconnected', handleGattDisconnected);
  bluetoothDevice.addEventListener('gattserverdisconnected', handleGattDisconnected);

  const deviceName = bluetoothDevice.name || 'طابعة متصلة';
  savePrinterToHistory(bluetoothDevice.id, deviceName, service.uuid, foundCharacteristic.uuid);

  return deviceName;
};

const handleGattDisconnected = () => {
  console.log('Bluetooth device disconnected unexpectedly.');
  device = null;
  characteristic = null;
};

export const autoConnectPrinter = async (): Promise<string | null> => {
  try {
    if (!navigator.bluetooth || !navigator.bluetooth.getDevices) return null;

    // If already connected, just return the device name
    if (device?.gatt?.connected && characteristic) {
      return device.name || 'طابعة متصلة';
    }

    const devices = await navigator.bluetooth.getDevices();
    if (!devices || devices.length === 0) return null;

    const lastPrinterId = localStorage.getItem('nexus_last_printer_id');
    const savedPrintersStr = localStorage.getItem('nexus_saved_printers') || '[]';
    let savedPrinters: any[] = [];
    try {
      savedPrinters = JSON.parse(savedPrintersStr);
    } catch (e) {}

    // Sort already authorized devices by historical recency
    const sortedDevices = [...devices].sort((a, b) => {
      // 1. High priority for last printer id
      if (a.id === lastPrinterId) return -1;
      if (b.id === lastPrinterId) return 1;

      // 2. Sort by last connected timestamp
      const aHistory = savedPrinters.find((p: any) => p.id === a.id);
      const bHistory = savedPrinters.find((p: any) => p.id === b.id);

      const aTime = aHistory?.lastConnected || 0;
      const bTime = bHistory?.lastConnected || 0;

      return bTime - aTime;
    });

    // Attempt sequential background connect
    for (const d of sortedDevices) {
      try {
        const historyEntry = savedPrinters.find((p: any) => p.id === d.id);
        let name: string | null = null;

        if (historyEntry?.serviceUuid && historyEntry?.characteristicUuid) {
          name = await initializeConnectionWithProtocols(d, historyEntry.serviceUuid, historyEntry.characteristicUuid);
        } else {
          name = await initializeConnection(d);
        }

        if (name) {
          localStorage.setItem('nexus_last_printer_id', d.id);
          localStorage.setItem('nexus_last_printer_name', name);
          return name;
        }
      } catch (err) {
        console.warn(`Auto-connect background attempt for device ${d.name || d.id} failed:`, err);
      }
    }

    return null;
  } catch (error) {
    console.error('Auto-connect error:', error);
    return null;
  }
};

export const disconnectPrinter = async () => {
  if (device) {
    device.removeEventListener('gattserverdisconnected', handleGattDisconnected);
    if (device.gatt?.connected) {
      device.gatt.disconnect();
    }
  }
  device = null;
  characteristic = null;
  localStorage.removeItem('nexus_last_printer_id');
  localStorage.removeItem('nexus_last_printer_name');
};

export const getPrinterStatus = () => {
  return {
    connected: !!(device?.gatt?.connected && characteristic),
    name: device?.name || ''
  };
};

export const isPrinterConnected = () => {
  return !!(device?.gatt?.connected && characteristic);
};

// Function to convert Arabic text to a monochrome image and print it
// This is the most reliable way to print Arabic on standard POS printers
const generateInvoiceImage = (invoiceData: any, companyInfo: any, type: 'sale' | 'purchase' = 'sale'): Promise<HTMLCanvasElement> => {
  return new Promise(async (resolve) => {
    // 80mm printers usually have 576 dots width
    const width = 576; 
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    
    // Large buffer for drawing, will be cropped later
    canvas.width = width;
    canvas.height = 4000;
    
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'black';
    ctx.textAlign = 'center';
    ctx.direction = 'rtl';

    const drawText = (text: string, fontSize: number, bold: boolean, y: number, align: 'center' | 'right' | 'left' = 'center', customX?: number) => {
      ctx.font = `${bold ? '900 ' : 'bold '}${fontSize}px "Cairo", "Arial", sans-serif`;
      ctx.textAlign = align;
      let x = align === 'center' ? width / 2 : (align === 'right' ? width - 20 : 20);
      if (customX !== undefined) x = customX;
      ctx.fillText(text, x, y);
      return fontSize + 12;
    };

    const drawLine = (y: number) => {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'black';
      ctx.beginPath();
      ctx.moveTo(10, y);
      ctx.lineTo(width - 10, y);
      ctx.stroke();
      return 15;
    };

    let currentY = 40;
    
    // 1. Header Section: Logo -> Name -> Address -> Phone -> Footer
    if (companyInfo?.logo) {
      try {
        const img = new Image();
        img.src = companyInfo.logo;
        await new Promise((res) => { 
          img.onload = res; 
          img.onerror = () => { console.error("Logo load failed"); res(null); }; 
        });
        if (img.complete && img.naturalWidth > 0) {
          const logoHeight = 160;
          const logoWidth = (img.naturalWidth / img.naturalHeight) * logoHeight;
          ctx.drawImage(img, (width - Math.min(width - 40, logoWidth)) / 2, currentY, Math.min(width - 40, logoWidth), logoHeight);
          currentY += logoHeight + 25;
        }
      } catch (e) {
        console.error("Logo render error:", e);
      }
    }

    if (companyInfo?.name?.trim()) {
      currentY += drawText(companyInfo.name, 42, true, currentY);
      currentY += 10;
    }

    if (companyInfo?.address?.trim()) {
      currentY += drawText(companyInfo.address, 28, false, currentY);
      currentY += 5;
    }

    if (companyInfo?.phone?.trim()) {
      currentY += drawText(companyInfo.phone, 28, false, currentY);
      currentY += 5;
    }

    if (companyInfo?.footer?.trim()) {
      currentY += drawText(companyInfo.footer, 28, false, currentY);
      currentY += 10;
    }

    currentY += 20;
    currentY += drawLine(currentY);
    currentY += 40;

    // Safety check for date
    let displayDate = '';
    let displayDay = '';
    let displayTime = '';

    const arabicDays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const getArabicDay = (date: Date) => arabicDays[date.getDay()];

    if (invoiceData?.date && invoiceData?.dayName && invoiceData?.time) {
      // Use stored metadata
      const parts = invoiceData.date.split('-');
      if (parts.length === 3) {
        // Format as dd/mm/yyyy as requested
        displayDate = `${parts[2]}/${parts[1]}/${parts[0]}`;
      } else {
        displayDate = invoiceData.date;
      }
      displayDay = invoiceData.dayName;
      displayTime = invoiceData.time;
    } else {
      let invoiceDate = new Date();
      if (invoiceData?.date) {
        const parsedDate = new Date(invoiceData.date);
        if (!isNaN(parsedDate.getTime())) {
          invoiceDate = parsedDate;
        }
      }
      const yyyy = invoiceDate.getFullYear();
      const mm = (invoiceDate.getMonth() + 1).toString().padStart(2, '0');
      const dd = invoiceDate.getDate().toString().padStart(2, '0');
      displayDate = `${dd}/${mm}/${yyyy}`;
      displayDay = getArabicDay(invoiceDate);
      displayTime = invoiceDate.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false });
    }

    // 2. Customer Name Header (Prominent)
    const customerName = invoiceData?.customer || invoiceData?.supplier || (type === 'sale' ? 'عميل نقدي' : 'مورد عام');
    currentY += drawText(customerName, 56, true, currentY);
    currentY += 25;

    // 2. Invoice Title & Main Info
    const title = type === 'sale' ? 'فاتورة بيع' : 'فاتورة شراء';
    currentY += drawText(`${title} ~ ${displayDay}`, 36, true, currentY);
    currentY += 35;

    ctx.font = '900 28px "Cairo", Arial';
    ctx.textAlign = 'right';
    
    // Line 1: Type and Number
    const pType = invoiceData?.paymentType || invoiceData?.paymentMethod;
    ctx.fillText(`النوع : ${pType === 'credit' ? 'آجل' : 'نقدي'}`, width - 20, currentY);
    ctx.fillText(`رقم : ${invoiceData?.id || '---'}`, width / 2 - 10, currentY);
    currentY += 50;
    
    // Line 2: Details
    ctx.font = 'bold 26px "Cairo", Arial';
    ctx.fillText(`التاريخ : ${displayDate}`, width - 20, currentY);
    ctx.fillText(`الوقت : ${displayTime}`, width / 2 - 10, currentY);
    currentY += 55;
    currentY += drawLine(currentY);
    currentY += 45;

    // 4. Table Header
    ctx.font = '900 28px "Cairo", Arial';
    ctx.textAlign = 'right';
    ctx.fillText('الصنف', width - 20, currentY);
    ctx.textAlign = 'center';
    ctx.fillText('الكمية', width - 240, currentY);
    ctx.fillText('السعر', width - 380, currentY);
    ctx.textAlign = 'left';
    ctx.fillText('الاجمالي', 20, currentY);
    currentY += 25;
    currentY += drawLine(currentY);
    currentY += 45;

    // 5. Items List
    ctx.font = 'bold 26px "Cairo", Arial';
    (invoiceData?.items || []).forEach((item: any) => {
      ctx.textAlign = 'right';
      const name = item?.name || 'صنف';
      // Word wrap or truncation for better layout
      const displayName = name.length > 22 ? name.substring(0, 20) + '..' : name;
      ctx.fillText(displayName, width - 20, currentY);
      
      ctx.textAlign = 'center';
      const qty = Number(item?.qty || item?.quantity || 0);
      ctx.fillText(qty.toString(), width - 240, currentY);
      
      const price = Number(item?.price || 0);
      ctx.fillText(price.toFixed(0), width - 380, currentY);
      
      ctx.textAlign = 'left';
      ctx.fillText((price * qty).toFixed(0), 20, currentY);
      currentY += 55;
    });

    currentY += 15;
    currentY += drawLine(currentY);
    currentY += 50;

    // 6. Summary Block
    const drawSummaryLine = (label: string, value: string | number, isFinal = false) => {
      ctx.font = isFinal ? '900 42px "Cairo", Arial' : 'bold 32px "Cairo", Arial';
      ctx.textAlign = 'right';
      ctx.fillText(`${label} :`, width - 150, currentY);
      ctx.textAlign = 'left';
      ctx.fillText(`${value}`, 150, currentY);
      currentY += isFinal ? 65 : 55;
    };

    const total = invoiceData?.total || 0;
    const discount = invoiceData?.discount || 0;
    const subtotal = invoiceData?.subtotal || (total + discount);
    const paid = invoiceData?.paidAmount ?? (pType === 'cash' ? total : 0);
    const remaining = Math.max(0, total - paid);

    if (discount > 0) {
      drawSummaryLine('الإجمالي', subtotal.toFixed(0));
      drawSummaryLine('الخصم', discount.toFixed(0));
    }
    drawSummaryLine('الصافي', total.toFixed(0), true);
    if (pType === 'credit') {
      drawSummaryLine('المدفوع', paid.toFixed(0));
      drawSummaryLine('المتبقي', remaining.toFixed(0));
    }

    // 7. Footer text
    currentY += 30;
    if (companyInfo?.footer?.trim()) {
      currentY += drawText(companyInfo.footer, 24, false, currentY);
    }

    // 8. Final Spacing
    currentY += 80; // Enough space for easy tear, but not wasteful

    // Final crop to content height (multiple of 8)
    const paddedHeight = Math.ceil(currentY / 8) * 8;
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = width;
    finalCanvas.height = paddedHeight;
    const finalCtx = finalCanvas.getContext('2d')!;
    
    finalCtx.fillStyle = 'white';
    finalCtx.fillRect(0, 0, width, paddedHeight);
    finalCtx.drawImage(canvas, 0, 0);
    
    resolve(finalCanvas);
  });
};

export const printInvoice = async (invoiceData: any, companyInfo: any, type: 'sale' | 'purchase' = 'sale') => {
  if (!characteristic) {
    throw new Error('الطابعة غير متصلة. يرجى الربط بالبلوتوث أولاً.');
  }

  const canvas = await generateInvoiceImage(invoiceData, companyInfo, type);
  const encoder = new EscPosEncoder();
  
  const result = encoder
    .initialize()
    .image(canvas, 576, canvas.height, 'threshold') // 576 for 80mm
    .newline()
    .newline()
    .newline()
    .cut()
    .encode();

  // Bluetooth MTU is usually small, need to send in chunks
  // Using 128 bytes and 40ms delay is the safest for mobile thermal printers
  const CHUNK_SIZE = 128;
  for (let i = 0; i < result.length; i += CHUNK_SIZE) {
    const chunk = result.slice(i, i + CHUNK_SIZE);
    await characteristic.writeValue(chunk);
    // Allow printer buffer to breathe
    await new Promise(res => setTimeout(res, 40));
  }
};
