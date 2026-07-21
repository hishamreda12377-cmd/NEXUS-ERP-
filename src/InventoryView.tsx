import React, { useState, useEffect, useRef } from 'react';
import { Search, Package, Plus, Minus, AlertTriangle, Barcode, Trash2, Edit3, TrendingUp, TrendingDown, Filter, Upload, X, FileText, Scan, Printer, ChevronUp, ChevronDown, Camera, Download, AlertCircle, Calendar, User, RefreshCw, Database, Share2, MoreVertical, QrCode } from 'lucide-react';
import { Card, Button, Input, Modal, Badge, ConfirmModal, Select, ThreeDotsMenu } from './BrutalUI';
import { useNotifications } from './NotificationProvider';
import { motion, AnimatePresence } from 'motion/react';
import { exportToPDF, exportStockLogToPDF } from './lib/pdfExport';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import html2canvas from 'html2canvas';
import QRCode from 'qrcode';

export const InventoryView = ({ 
  items, setItems, setRecycleBin, invoices = [], purchases = [],
  externalShowAdd = false, onExternalShowAddClose,
  onViewInvoice, onViewPurchase
}: any) => {
  const [query, setQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    if (externalShowAdd) {
      setEditingItem(null);
      setNewItem((prev: any) => ({ 
        name: '', 
        qty: '', 
        price: '', 
        purchasePrice: '', 
        barcode: prev.barcode || query || '', 
        category: 'عام', 
        notes: '', 
        images: [] 
      }));
      setIsAdding(true);
      if (onExternalShowAddClose) onExternalShowAddClose();
    }
  }, [externalShowAdd]);
  const [isScanning, setIsScanning] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<any>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [itemToDelete, setItemToDelete] = useState<any>(null);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [showStockLog, setShowStockLog] = useState<any>(null);
  const [logSearch, setLogSearch] = useState('');
  const [fullImage, setFullImage] = useState<string | null>(null);
  const [newItem, setNewItem] = useState<any>({ name: '', qty: '', price: '', purchasePrice: '', barcode: '', category: 'عام', notes: '', images: [] as string[] });
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' | null }>({ key: '', direction: null });
  const { addNotification } = useNotifications();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedQRItem, setSelectedQRItem] = useState<any>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  useEffect(() => {
    if (selectedQRItem) {
      const baseUrl = window.location.origin + window.location.pathname;
      const content = `${baseUrl}?product=${selectedQRItem.id}`;
      
      QRCode.toDataURL(content, {
        width: 300,
        margin: 2,
        color: {
          dark: '#0f172a', // slate-900
          light: '#ffffff'
        }
      }, (err, url) => {
        if (err) {
          console.error(err);
          addNotification("خطأ", "تعذر توليد رمز QR", "error");
        } else {
          setQrCodeDataUrl(url);
        }
      });
    } else {
      setQrCodeDataUrl('');
    }
  }, [selectedQRItem, addNotification]);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const productId = urlParams.get('product');
    if (productId && items && items.length > 0) {
      const foundItem = items.find((i: any) => i.id === productId);
      if (foundItem) {
        setSelectedQRItem(foundItem);
        const newUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, newUrl);
        addNotification("تم المسح", `تم عرض تفاصيل: ${foundItem.name}`, "success");
      }
    }
  }, [items, addNotification]);

  const handleScannedResult = (decodedText: string) => {
    let productId = '';
    
    if (decodedText.includes('?product=')) {
      try {
        const url = new URL(decodedText);
        productId = url.searchParams.get('product') || '';
      } catch (e) {
        const match = decodedText.match(/[?&]product=([^&]+)/);
        if (match) productId = match[1];
      }
    }

    if (productId) {
      const item = items.find((i: any) => i.id === productId);
      if (item) {
        setSelectedQRItem(item);
        addNotification("تم العثور على المنتج", `عرض تفاصيل: ${item.name}`, "success");
        return;
      }
    }

    const matchedItem = items.find((i: any) => 
      i.id === decodedText || 
      (i.barcode && i.barcode.trim() === decodedText.trim())
    );

    if (matchedItem) {
      setSelectedQRItem(matchedItem);
      addNotification("تم العثور على المنتج", `عرض تفاصيل: ${matchedItem.name}`, "success");
      return;
    }

    setQuery(decodedText);
    addNotification("البحث عن الباركود", `تم البحث عن: ${decodedText}`, "info");
  };

  const handleDownloadQR = () => {
    if (!qrCodeDataUrl || !selectedQRItem) return;
    const link = document.createElement('a');
    link.download = `QR-${selectedQRItem.name}.png`;
    link.href = qrCodeDataUrl;
    link.click();
    addNotification("نجاح", "تم تحميل رمز QR بنجاح", "success");
  };

  const barcodeFormats = [
    Html5QrcodeSupportedFormats.QR_CODE,
    Html5QrcodeSupportedFormats.EAN_13,
    Html5QrcodeSupportedFormats.EAN_8,
    Html5QrcodeSupportedFormats.UPC_A,
    Html5QrcodeSupportedFormats.UPC_E,
    Html5QrcodeSupportedFormats.CODE_128,
    Html5QrcodeSupportedFormats.CODE_39,
  ];

  const startScanner = async (onResult?: (text: string) => void) => {
    setIsScanning(true);
    setTimeout(async () => {
      try {
        const html5QrCode = new Html5Qrcode("scanner-container", {
          formatsToSupport: barcodeFormats,
          verbose: false
        });
        scannerRef.current = html5QrCode;
        await html5QrCode.start(
          { facingMode: "environment" },
          { 
            fps: 10, 
            qrbox: { width: 500, height: 150 },
            aspectRatio: 1.777778
          },
          (decodedText) => {
            if (onResult) {
              onResult(decodedText);
            } else {
              setQuery(decodedText);
              setNewItem((prev: any) => ({ ...prev, barcode: decodedText }));
            }
            stopScanner();
            addNotification("تم المسح", `تم العثور على باركود: ${decodedText}`, "success");
          },
          () => {}
        );
      } catch (err) {
        console.error(err);
        addNotification("خطأ في الكاميرا", "تعذر تشغيل الكاميرا للمسح", "error");
        setIsScanning(false);
      }
    }, 100);
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      const scanner = scannerRef.current;
      scannerRef.current = null; // Clear immediately to prevent race conditions
      try {
        await scanner.stop();
      } catch (err: any) {
        // Only log if it's not the common "not running" error
        if (!err?.message?.includes("Cannot stop")) {
          console.error("Scanner stop error:", err);
        }
      }
    }
    setIsScanning(false);
  };

  const startCamera = async () => {
    setIsCapturing(true);
    setTimeout(async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Camera error:", err);
        addNotification("خطأ", "تعذر الوصول للكاميرا", "error");
        setIsCapturing(false);
      }
    }, 100);
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    setIsCapturing(false);
  };

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setNewItem((prev: any) => ({ ...prev, images: [...prev.images, dataUrl] }));
        stopCamera();
      }
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.forEach((file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewItem(prev => ({ 
          ...prev, 
          images: [...prev.images, reader.result as string] 
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  // Check for low stock on mount or when items change
  useEffect(() => {
    const lowStockItems = items.filter((item: any) => item.qty <= 5);
    if (lowStockItems.length > 0) {
      addNotification(
        "تنبيه مخزون منخفض",
        `هناك ${lowStockItems.length} أصناف أوشكت على النفاد!`,
        "warning"
      );
    }
  }, [items, addNotification]);

  // Separate effect for scanner cleanup on unmount
  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {
          // Silent catch for cleanup
        });
      }
    };
  }, []);

  const handleExportPDF = async (filterType: 'all' | 'available' | 'outOfStock' = 'all') => {
    let itemsToExport = filtered;
    let title = 'تقرير المخزن - جميع الأصناف';

    if (filterType === 'available') {
      itemsToExport = filtered.filter((item: any) => item.qty > 0);
      title = 'تقرير المخزن - الأصناف المتاحة';
    } else if (filterType === 'outOfStock') {
      itemsToExport = filtered.filter((item: any) => item.qty <= 0);
      title = 'تقرير المخزن - الأصناف غير المتوفرة';
    }

    const headers = ['الصنف', 'التصنيف', 'الكمية', 'سعر الشراء', 'سعر البيع', 'قيمة (شراء)', 'قيمة (بيع)'];
    const data = itemsToExport.map((item: any) => [
      item.name,
      item.category || 'عام',
      item.qty,
      item.purchasePrice || 0,
      item.price || 0,
      ((item.qty || 0) * (item.purchasePrice || 0)).toLocaleString(),
      ((item.qty || 0) * (item.price || 0)).toLocaleString()
    ]);
    
    await exportToPDF(title, headers, data, 'inventory_report');
    addNotification("نجاح", "تم تصدير تقرير المخزن بنجاح", "success");
    setShowExportModal(false);
  };

  const handleAddItem = () => {
    const qty = Number(newItem.qty);
    const price = Number(newItem.price);
    const purchasePrice = Number(newItem.purchasePrice);

    if (!newItem.name || newItem.qty === '' || isNaN(qty) || qty < 0 || newItem.price === '' || isNaN(price) || price < 0) {
      addNotification("خطأ في البيانات", "يرجى التأكد من إدخال الاسم والكمية والسعر بشكل صحيح", "error");
      return;
    }

    // Check for duplicate barcode
    if (newItem.barcode && newItem.barcode.trim() !== '') {
      const duplicate = items.find((i: any) => i.barcode === newItem.barcode.trim() && i.id !== editingItem?.id);
      if (duplicate) {
        addNotification("باركود مكرر", `هذا الباركود مسجل مسبقاً للصنف: ${duplicate.name}`, "error");
        return;
      }
    }

    const item = { 
      ...newItem, 
      qty,
      price,
      purchasePrice: isNaN(purchasePrice) ? 0 : purchasePrice,
      id: Date.now().toString(),
      createdAt: new Date().toISOString()
    };
    setItems(prev => [item, ...prev]);
    setNewItem({ name: '', qty: '', price: '', purchasePrice: '', barcode: '', category: 'عام', notes: '', images: [] });
    // Keep internal state for continuous recording if not editing
    if (editingItem) {
      setIsAdding(false);
    }
    addNotification("تمت الإضافة", `تمت إضافة ${item.name} للمخزن بنجاح`, "success");
  };

  const handleEditItem = (item: any) => {
    setEditingItem(item);
    setNewItem({ 
      ...item, 
      qty: item.qty || 0,
      price: item.price || 0,
      purchasePrice: item.purchasePrice || 0,
      images: item.images || (item.image ? [item.image] : []) 
    });
    setIsAdding(true);
  };

  const handleSaveEdit = () => {
    const qty = Number(newItem.qty);
    const price = Number(newItem.price);
    const purchasePrice = Number(newItem.purchasePrice);

    if (!newItem.name || newItem.qty === '' || isNaN(qty) || qty < 0 || newItem.price === '' || isNaN(price) || price < 0) {
      addNotification("خطأ في البيانات", "يرجى التأكد من إدخال الاسم والكمية والسعر بشكل صحيح", "error");
      return;
    }

    // Check for duplicate barcode
    if (newItem.barcode && newItem.barcode.trim() !== '') {
      const duplicate = items.find((i: any) => i.barcode === newItem.barcode.trim() && i.id !== editingItem.id);
      if (duplicate) {
        addNotification("باركود مكرر", `هذا الباركود مسجل مسبقاً للصنف: ${duplicate.name}`, "error");
        return;
      }
    }

    const updatedItem = {
      ...newItem,
      qty,
      price,
      purchasePrice: isNaN(purchasePrice) ? 0 : purchasePrice,
      id: editingItem.id
    };
    setItems(prev => prev.map((i: any) => i.id === editingItem.id ? updatedItem : i));
    setNewItem({ name: '', qty: '', price: '', purchasePrice: '', barcode: '', category: 'عام', notes: '', images: [] });
    setEditingItem(null);
    setIsAdding(false);
    addNotification("تم التعديل", "تم تحديث بيانات الصنف بنجاح", "success");
  };

  const handleDeleteItem = () => {
    if (!itemToDelete) return;
    
    const deletedItem = {
      id: Date.now().toString(),
      type: 'item',
      data: itemToDelete,
      deletedAt: new Date().toISOString()
    };
    
    setRecycleBin((prev: any) => [deletedItem, ...prev]);
    setItems(prev => prev.filter((i: any) => i.id !== itemToDelete.id));
    addNotification("تم الحذف", "تم نقل الصنف إلى سلة المحذوفات", "info");
    setItemToDelete(null);
    setSelectedItems(prev => prev.filter(id => id !== itemToDelete.id));
  };

  const handleBulkDelete = () => {
    const itemsToDelete = items.filter((item: any) => selectedItems.includes(item.id));
    
    const deletedItems = itemsToDelete.map((item: any) => ({
      id: Date.now().toString() + Math.random(),
      type: 'item',
      data: item,
      deletedAt: new Date().toISOString()
    }));
    
    setRecycleBin((prev: any) => [...deletedItems, ...prev]);
    setItems(prev => prev.filter((i: any) => !selectedItems.includes(i.id)));
    addNotification("تم الحذف", `تم نقل ${selectedItems.length} أصناف إلى سلة المحذوفات`, "info");
    setSelectedItems([]);
    setShowBulkDeleteConfirm(false);
  };

  const toggleSelectItem = (id: string) => {
    setSelectedItems(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedItems.length === filtered.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(filtered.map((item: any) => item.id));
    }
  };

  const handleUpdateQty = (id: string, delta: number) => {
    setItems(prev => prev.map((item: any) => {
      if (item.id === id) {
        const newQty = Math.max(0, item.qty + delta);
        return { ...item, qty: newQty };
      }
      return item;
    }));
  };

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const filtered = items.filter((item: any) => {
    const trimmedQuery = (query || '').trim().toLowerCase();
    const matchesSearch = 
      item.name?.toLowerCase().includes(trimmedQuery) || 
      item.barcode?.toLowerCase().includes(trimmedQuery) ||
      item.category?.toLowerCase().includes(trimmedQuery);

    return matchesSearch;
  }).sort((a: any, b: any) => {
    if (!sortConfig.key || !sortConfig.direction) {
      if (a.createdAt && b.createdAt) {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return (b.id || 0) > (a.id || 0) ? 1 : -1;
    }
    
    let aValue = a[sortConfig.key];
    let bValue = b[sortConfig.key];

    if (sortConfig.key === 'createdAt') {
      aValue = aValue ? new Date(aValue).getTime() : 0;
      bValue = bValue ? new Date(bValue).getTime() : 0;
    }

    if (aValue < bValue) {
      return sortConfig.direction === 'asc' ? -1 : 1;
    }
    if (aValue > bValue) {
      return sortConfig.direction === 'asc' ? 1 : -1;
    }
    return 0;
  });

  const totalValue = items.reduce((acc: number, item: any) => acc + ((item.purchasePrice || 0) * item.qty), 0);
  const totalSellingValue = items.reduce((acc: number, item: any) => acc + ((item.price || 0) * item.qty), 0);
  const lowStockCount = items.filter((item: any) => item.qty <= 5).length;

  const handleShareJPG = async (item: any) => {
    const element = document.createElement('div');
    element.style.padding = '40px';
    element.style.background = 'white';
    element.style.width = '500px';
    element.style.fontFamily = 'Arial, sans-serif';
    element.style.direction = 'rtl';
    element.style.border = '10px solid black';
    element.style.textAlign = 'center';
    element.style.position = 'absolute';
    element.style.left = '-9999px';

    const imageUrl = item.images?.[0] || item.image;
    
    element.innerHTML = `
      <div style="margin-bottom: 30px;">
        ${imageUrl ? `<img src="${imageUrl}" style="width: 100%; max-height: 400px; object-fit: contain; border: 4px solid black; margin-bottom: 20px; border-radius: 2px;" />` : ''}
        <h1 style="font-size: 42px; font-weight: 900; margin: 0; border-bottom: 6px solid black; padding-bottom: 15px; color: #000;">${item.name}</h1>
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; text-align: right;">
        <div style="border: 3px solid black; padding: 20px; background: #fffde7; border-radius: 2px;">
          <div style="font-weight: 900; font-size: 16px; color: #555; margin-bottom: 5px;">سعر البيع</div>
          <div style="font-size: 28px; font-weight: 900; color: #000;">${(item.price || 0).toLocaleString()} ج.م</div>
        </div>
        <div style="border: 3px solid black; padding: 20px; background: #f5f5f5; border-radius: 2px;">
          <div style="font-weight: 900; font-size: 16px; color: #555; margin-bottom: 5px;">سعر الشراء</div>
          <div style="font-size: 28px; font-weight: 900; color: #000;">${(item.purchasePrice || 0).toLocaleString()} ج.م</div>
        </div>
        <div style="border: 3px solid black; padding: 20px; background: #e3f2fd; border-radius: 2px;">
          <div style="font-weight: 900; font-size: 16px; color: #555; margin-bottom: 5px;">الكمية المتوفرة</div>
          <div style="font-size: 28px; font-weight: 900; color: #000;">${item.qty} وحدة</div>
        </div>
        <div style="border: 3px solid black; padding: 20px; background: #f1f8e9; border-radius: 2px;">
          <div style="font-weight: 900; font-size: 16px; color: #555; margin-bottom: 5px;">التصنيف</div>
          <div style="font-size: 28px; font-weight: 900; color: #000;">${item.category || 'عام'}</div>
        </div>
      </div>
      ${item.notes ? `
        <div style="margin-top: 25px; border: 3px solid black; padding: 20px; text-align: right; background: #fff9c4; border-radius: 2px;">
          <div style="font-weight: 900; font-size: 16px; color: #555; margin-bottom: 5px;">ملاحظات</div>
          <div style="font-size: 20px; font-weight: bold; color: #333;">${item.notes}</div>
        </div>
      ` : ''}
      <div style="margin-top: 40px; font-size: 14px; color: #777; font-weight: 900; border-top: 2px solid #eee; pt: 20px;">تم الإنشاء بواسطة نظام إدارة المخزن الرقمي</div>
    `;

    document.body.appendChild(element);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(element, { 
        useCORS: true,
        scale: 3,
        backgroundColor: '#ffffff',
        logging: false
      });
      const dataUrl = canvas.toDataURL('image/jpeg');
      setPreviewImage(dataUrl);
      setPreviewItem(item);
    } catch (err) {
      console.error(err);
      addNotification("خطأ", "تعذر إنشاء الصورة", "error");
    } finally {
      document.body.removeChild(element);
    }
  };

  const handleDownloadPreview = () => {
    if (!previewImage || !previewItem) return;
    const link = document.createElement('a');
    link.download = `item-${previewItem.name}.jpg`;
    link.href = previewImage;
    link.click();
    addNotification("نجاح", "تم تحميل الصورة بنجاح", "success");
  };

  const handleSharePreview = async () => {
    if (!previewImage || !previewItem) return;
    try {
      const response = await fetch(previewImage);
      const blob = await response.blob();
      const file = new File([blob], `item-${previewItem.name}.jpg`, { type: 'image/jpeg' });
      
      if (navigator.share) {
        await navigator.share({
          files: [file],
          title: previewItem.name,
          text: `تفاصيل المنتج: ${previewItem.name}`
        });
      } else {
        handleDownloadPreview();
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error(err);
      handleDownloadPreview();
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 md:gap-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-3xl md:text-5xl font-black tracking-tighter flex items-center gap-3 md:gap-4 text-slate-800">
            <Package size={32} className="text-slate-400 md:w-12 md:h-12" /> المخزن 
          </h2>
        </div>
        <div className="flex flex-wrap gap-2 md:gap-4 w-full md:w-auto">
          <Button 
            variant="secondary" 
            className="flex-1 md:flex-none shadow-sm flex items-center justify-center gap-2"
            onClick={() => setShowExportModal(true)}
          >
            <FileText size={20} className="md:w-[26px] md:h-[34px]" /> <span className="text-sm md:text-base">تصدير PDF</span>
          </Button>
          <Button 
            onClick={() => {
              setEditingItem(null);
              setNewItem((prev: any) => ({ 
                name: '', 
                qty: '', 
                price: '', 
                purchasePrice: '', 
                barcode: prev.barcode || query || '', 
                category: 'عام', 
                notes: '', 
                images: [] 
              }));
              setIsAdding(true);
            }} 
            className="flex-1 md:flex-none py-3 md:py-4 px-4 md:px-8 text-base md:text-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
          >
            <Plus size={20} className="md:w-6 md:h-6" /> <span className="text-sm md:text-base whitespace-nowrap">إضافة صنف جديد</span>
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <Card className="bg-white border-gray-100 shadow-sm transition-shadow hover:shadow-md p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest">إجمالي الأصناف</p>
              <p className="text-3xl md:text-4xl font-black mt-1 text-slate-800">{items.length}</p>
            </div>
            <div className="p-3 bg-blue-50 rounded-xl text-blue-600"><Package size={24} className="md:w-8 md:h-8" /></div>
          </div>
        </Card>

        <Card className="bg-white border-gray-100 shadow-sm transition-shadow hover:shadow-md p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest">قيمة المخزون (شراء)</p>
              <p className="text-2xl md:text-3xl font-black mt-1 text-slate-800">{(totalValue || 0).toLocaleString()} <span className="text-xs opacity-50 font-bold">ج.م</span></p>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600"><TrendingUp size={24} className="md:w-8 md:h-8" /></div>
          </div>
        </Card>

        <Card className="bg-white border-gray-100 shadow-sm transition-shadow hover:shadow-md p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest">القيمة البيعية للمخزون</p>
              <p className="text-2xl md:text-3xl font-black mt-1 text-slate-800">{(totalSellingValue || 0).toLocaleString()} <span className="text-xs opacity-50 font-bold">ج.م</span></p>
            </div>
            <div className="p-3 bg-amber-50 rounded-xl text-amber-600"><TrendingUp size={24} className="md:w-8 md:h-8" /></div>
          </div>
        </Card>

        <Card className={`${lowStockCount > 0 ? 'bg-rose-500 text-white animate-pulse' : 'bg-white border-gray-100 shadow-sm'} transition-all p-4 md:p-6`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`${lowStockCount > 0 ? 'text-black/80' : 'text-slate-500'} font-bold text-[10px] uppercase tracking-widest`}>أصناف منخفضة</p>
              <p className="text-3xl md:text-4xl font-black mt-1">{lowStockCount}</p>
            </div>
            <div className={`p-3 rounded-xl ${lowStockCount > 0 ? 'bg-white/20' : 'bg-slate-100 text-rose-500'}`}><AlertTriangle size={24} className="md:w-8 md:h-8" /></div>
          </div>
        </Card>
      </div>

      {/* Search and Filters */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-center">
          <div className="flex-1 w-full flex gap-2 md:gap-4">
            <div className="flex-1">
              <Input 
                showVoice={true}
                showScanner={true}
                showSearch={true}
                onVoiceResult={(text: string) => setQuery(text)}
                onVoiceError={(err: string) => addNotification("خطأ في البحث الصوتي", err, "error")}
                onScanClick={() => startScanner(handleScannedResult)}
                placeholder="ابحث بالاسم، الباركود، أو التصنيف..."
                value={query}
                onChange={(e: any) => setQuery(e.target.value)}
                className="py-3 md:py-4 text-base md:text-lg"
              />
            </div>
            <AnimatePresence>
              {selectedItems.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="flex items-center"
                >
                  <Button 
                    variant="danger" 
                    className="py-3 md:py-4 px-4 md:px-6 flex items-center gap-2 whitespace-nowrap shadow-lg text-sm md:text-base"
                    onClick={() => setShowBulkDeleteConfirm(true)}
                  >
                    <Trash2 size={16} className="md:w-5 md:h-5" /> {selectedItems.length}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Inventory Table */}
      <Card className="p-0 overflow-hidden border-gray-100 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right" dir="rtl">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="p-4 md:p-6 w-12 text-center">
                  <input 
                    type="checkbox" 
                    className="w-5 h-5 border-2 border-white/20 rounded-lg bg-transparent cursor-pointer accent-amber-400"
                    checked={filtered.length > 0 && selectedItems.length === filtered.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] cursor-pointer hover:bg-white/10 transition-colors"
                  style={{ height: '69.1042px', width: '250px' }}
                  onClick={() => handleSort('name')}
                >
                  <div className="flex items-center gap-1.5 justify-center">
                    الصنف
                    {sortConfig.key === 'name' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center cursor-pointer hover:bg-white/10 transition-colors"
                  style={{ height: '69.1042px', width: '130px' }}
                  onClick={() => handleSort('createdAt')}
                >
                  <div className="flex items-center gap-1.5 justify-center">
                    التاريخ
                    {sortConfig.key === 'createdAt' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center cursor-pointer hover:bg-white/10 transition-colors"
                  style={{ height: '69.1042px', width: '130px' }}
                  onClick={() => handleSort('purchasePrice')}
                >
                  <div className="flex items-center gap-1.5 justify-center">
                    سعر الشراء
                    {sortConfig.key === 'purchasePrice' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center cursor-pointer hover:bg-white/10 transition-colors"
                  style={{ height: '69.1042px', width: '130px' }}
                  onClick={() => handleSort('price')}
                >
                  <div className="flex items-center gap-1.5 justify-center">
                    سعر البيع
                    {sortConfig.key === 'price' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center cursor-pointer hover:bg-white/10 transition-colors"
                  style={{ height: '69.1042px', width: '130px' }}
                  onClick={() => handleSort('qty')}
                >
                  <div className="flex items-center gap-1.5 justify-center">
                    الكمية
                    {sortConfig.key === 'qty' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
                <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center" style={{ height: '69.1042px', width: '130px' }}>الإجمالي</th>
                <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center" style={{ height: '69.1042px', width: '120px' }}>الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 italic text-sm md:text-base">
              <AnimatePresence>
                {filtered.map((item: any, idx: number) => (
                  <motion.tr 
                    key={item.id || `inventory-item-${idx}`}
                    id={`item-row-${item.id}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => handleEditItem(item)}
                    className={`hover:bg-slate-50 transition-colors group cursor-pointer ${selectedItems.includes(item.id) ? 'bg-amber-50/50' : ''}`}
                  >
                    <td className="p-4 md:p-6 text-center" onClick={(e) => e.stopPropagation()}>
                      <input 
                         type="checkbox" 
                         className="w-4 h-4 md:w-5 md:h-5 border-2 border-slate-200 rounded-lg bg-white cursor-pointer accent-amber-400"
                         checked={selectedItems.includes(item.id)}
                         onChange={() => toggleSelectItem(item.id)}
                       />
                     </td>
                     <td className="p-4 md:p-6 font-bold text-slate-800">
                       <div className="flex items-center gap-2">
                         <span>{item.name}</span>
                         <button 
                           onClick={(e) => { e.stopPropagation(); setSelectedQRItem(item); }}
                           className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
                           title="عرض رمز QR والتفاصيل"
                         >
                           <QrCode size={16} />
                         </button>
                       </div>
                     </td>
                     <td className="p-4 md:p-6 text-center text-slate-500 text-xs">
                       {item.createdAt ? new Date(item.createdAt).toLocaleDateString('ar-EG') : '---'}
                     </td>
                     <td className="p-4 md:p-6 text-center font-bold text-slate-700">{(item.purchasePrice || 0).toLocaleString()}</td>
                     <td className="p-4 md:p-6 text-center font-bold text-slate-700">{(item.price || 0).toLocaleString()}</td>
                     <td className="p-4 md:p-6 text-center">
                        <div className="flex items-center justify-center gap-2 md:gap-3">
                          <motion.span 
                            key={item.qty}
                            initial={{ scale: 1.2 }}
                            animate={{ scale: 1 }}
                            className={`font-black text-base md:text-xl tracking-tighter ${item.qty <= 5 ? 'text-rose-600' : 'text-slate-800'}`}
                          >
                            {item.qty}
                          </motion.span>
                        </div>
                     </td>
                     <td className="p-4 md:p-6 text-center font-bold text-emerald-600">
                        {((item.price || 0) * (item.qty || 0)).toLocaleString()}
                     </td>
                     <td className="p-4 md:p-6" onClick={(e) => e.stopPropagation()}>
                       <div className="flex justify-center">
                         <ThreeDotsMenu 
                           options={[
                             { label: 'تعديل الصنف', icon: Edit3, onClick: () => handleEditItem(item) },
                             { label: 'رمز QR وتفاصيل المنتج', icon: QrCode, onClick: () => setSelectedQRItem(item) },
                             { label: 'سجل حركة الصنف', icon: AlertCircle, onClick: () => setShowStockLog(item) },
                             { label: 'مشاركة المنتج كصورة', icon: Share2, onClick: () => handleShareJPG(item) },
                             { label: 'حذف الصنف', icon: Trash2, onClick: () => setItemToDelete(item), variant: 'danger' }
                           ]}
                         />
                       </div>
                     </td>
                   </motion.tr>
                 ))}
               </AnimatePresence>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-20 text-center">
                    <div className="flex flex-col items-center gap-4 text-slate-200">
                      <Search size={80} strokeWidth={1} />
                      <p className="text-3xl font-bold">لم يتم العثور على نتائج</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal 
        isOpen={isAdding} 
        onClose={() => {
          setIsAdding(false);
          setEditingItem(null);
          setNewItem({ name: '', qty: '', price: '', purchasePrice: '', barcode: '', category: 'عام', notes: '', images: [] });
        }} 
        title={editingItem ? "تعديل صنف" : "إضافة صنف جديد للمخزن"}
        fullScreen={!editingItem}
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-4 justify-center">
              <AnimatePresence>
                {newItem.images.map((img: string, idx: number) => (
                  <motion.div 
                    key={`new-item-image-${idx}-${img.substring(0, 20)}`}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.8, opacity: 0 }}
                    className="w-24 h-24 border-2 border-gray-100 rounded-xl relative overflow-hidden bg-slate-50 group shadow-sm"
                  >
                    <img src={img} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    <button 
                      onClick={() => setNewItem({ ...newItem, images: newItem.images.filter((_, i) => i !== idx) })}
                      className="absolute top-1 right-1 bg-rose-500 text-white p-1 rounded-lg border-2 border-white shadow-lg z-10"
                      title="إزالة الصورة"
                    >
                      <X size={14} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
              {newItem.images.length === 0 && (
                <div className="w-24 h-24 border-2 border-gray-100 border-dashed rounded-xl flex items-center justify-center bg-slate-50">
                  <Package size={32} className="text-slate-200" />
                </div>
              )}
            </div>
            <div className="flex justify-center gap-3">
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*" 
                multiple
                onChange={handleImageUpload} 
              />
              <Button 
                variant="secondary" 
                className="text-xs py-2 px-4 flex items-center gap-2 border-gray-100 shadow-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={16} /> رفع صور
              </Button>
              <Button 
                variant="secondary" 
                className="text-xs py-2 px-4 flex items-center gap-2 border-gray-100 shadow-sm"
                onClick={startCamera}
              >
                <Camera size={16} /> التقاط صورة
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <label className="font-bold text-slate-700 text-xs uppercase tracking-wider">اسم الصنف</label>
            <Input 
              placeholder=" " 
              value={newItem.name}
              onChange={(e: any) => setNewItem({...newItem, name: e.target.value})}
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="font-bold text-slate-700 text-xs uppercase tracking-wider">الكمية</label>
              <Input 
                type="number" 
                placeholder=" " 
                value={newItem.qty ?? ''}
                onChange={(e: any) => setNewItem({...newItem, qty: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="font-bold text-slate-700 text-xs uppercase tracking-wider">سعر الشراء</label>
              <Input 
                type="number" 
                placeholder="0.00" 
                value={newItem.purchasePrice ?? ''}
                onChange={(e: any) => setNewItem({...newItem, purchasePrice: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="font-bold text-slate-700 text-xs uppercase tracking-wider">سعر البيع</label>
              <Input 
                type="number" 
                placeholder="0.00" 
                value={newItem.price ?? ''}
                onChange={(e: any) => setNewItem({...newItem, price: e.target.value})}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="font-bold text-slate-700 text-xs uppercase tracking-wider">الباركود (اختياري)</label>
              <div className="flex gap-2">
                <Input 
                  placeholder="622..." 
                  value={newItem.barcode}
                  onChange={(e: any) => setNewItem({...newItem, barcode: e.target.value})}
                />
                <Button 
                  variant="secondary" 
                  className="px-4 border-gray-100 shadow-sm"
                  onClick={() => startScanner((text) => setNewItem({...newItem, barcode: text}))}
                >
                  <Scan size={18} />
                </Button>
              </div>
            </div>
          </div>
          <div className="flex flex-col md:flex-row gap-4 pt-2">
            <Button 
              variant="success" 
              className="flex-1 py-4 text-xl shadow-lg hover:shadow-xl transition-all" 
              onClick={editingItem ? handleSaveEdit : handleAddItem}
            >
              {editingItem ? "حفظ التعديلات" : "إضافة للمخزن"}
            </Button>
            <Button variant="secondary" className="py-4 px-8 font-bold text-lg" onClick={() => {
              setIsAdding(false);
              setEditingItem(null);
              setNewItem({ name: '', qty: '', price: '', purchasePrice: '', barcode: '', category: 'عام', notes: '', images: [] });
            }}>
              إلغاء
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmModal 
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleDeleteItem}
        title="تأكيد الحذف"
        message={`هل أنت متأكد من حذف الصنف "${itemToDelete?.name}"؟ سيتم نقله إلى سلة المحذوفات.`}
      />

      <ConfirmModal 
        isOpen={showBulkDeleteConfirm}
        onClose={() => setShowBulkDeleteConfirm(false)}
        onConfirm={handleBulkDelete}
        title="تاكيد الحذف المتعدد"
        message={`هل أنت متأكد من حذف ${selectedItems.length} أصناف؟ سيتم نقلها جميعاً إلى سلة المحذوفات.`}
      />

      <Modal
        isOpen={!!previewImage}
        onClose={() => { setPreviewImage(null); setPreviewItem(null); }}
        title="تصدير صورة الصنف"
      >
        <div className="space-y-6">
          <div className="border border-gray-100 rounded-2xl overflow-hidden shadow-2xl">
            <img src={previewImage!} className="w-full h-auto" alt="Preview" />
          </div>
          <div className="flex gap-4">
            <Button variant="success" className="flex-1 py-4 text-xl shadow-lg" onClick={handleDownloadPreview}>
              <Download size={24} /> تحميل
            </Button>
            <Button variant="secondary" className="flex-1 py-4 text-xl shadow-md" onClick={handleSharePreview}>
              <Share2 size={24} /> مشاركة
            </Button>
          </div>
          <Button variant="black" className="w-full py-4 rounded-xl" onClick={() => { setPreviewImage(null); setPreviewItem(null); }}>
            إغلاق
          </Button>
        </div>
      </Modal>

      <Modal
        isOpen={!!selectedQRItem}
        onClose={() => setSelectedQRItem(null)}
        title="تفاصيل الصنف ورمز QR"
      >
        <div className="space-y-6">
          {/* Main Info Columns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            
            {/* Right: The Printable/Viewable QR Label Card */}
            <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50 relative group">
              <div className="absolute top-3 left-3 flex gap-1">
                <Badge color="accent" className="text-[10px]">ملصق قابل للطباعة</Badge>
              </div>
              <div className="w-full bg-white p-6 border border-slate-200 rounded-xl shadow-md text-center flex flex-col items-center justify-center gap-2">
                <span className="text-sm font-black text-slate-500 uppercase tracking-widest">{selectedQRItem?.category || 'عام'}</span>
                <h3 className="text-xl font-bold text-slate-800 tracking-tight line-clamp-2">{selectedQRItem?.name}</h3>
                <span className="text-2xl font-black text-emerald-600">{(selectedQRItem?.price || 0).toLocaleString()} ج.م</span>
                
                <div className="w-48 h-48 bg-white border border-slate-100 p-2 rounded-xl flex items-center justify-center shadow-inner mt-2">
                  {qrCodeDataUrl ? (
                    <img src={qrCodeDataUrl} className="w-full h-full object-contain" alt="QR Code" />
                  ) : (
                    <div className="animate-pulse w-full h-full bg-slate-100 rounded-lg" />
                  )}
                </div>
                
                <span className="text-[10px] font-mono text-slate-400 mt-2">ID: {selectedQRItem?.id}</span>
              </div>
            </div>

            {/* Left: Detailed Info and Quick Stats */}
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl space-y-3">
                <div className="flex justify-between items-center pb-2 border-b border-slate-200/50">
                  <span className="text-xs font-bold text-slate-400 uppercase">الاسم</span>
                  <span className="font-bold text-slate-800 text-sm">{selectedQRItem?.name}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-200/50">
                  <span className="text-xs font-bold text-slate-400 uppercase">التصنيف</span>
                  <span className="font-bold text-slate-600 text-xs">{selectedQRItem?.category || 'عام'}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-200/50">
                  <span className="text-xs font-bold text-slate-400 uppercase">الكمية المتاحة</span>
                  <Badge color={selectedQRItem?.qty <= 5 ? 'danger' : 'success'} className="font-black">
                    {selectedQRItem?.qty} وحدة
                  </Badge>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-200/50">
                  <span className="text-xs font-bold text-slate-400 uppercase">سعر الشراء</span>
                  <span className="font-bold text-slate-700 text-sm">{(selectedQRItem?.purchasePrice || 0).toLocaleString()} ج.م</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-200/50">
                  <span className="text-xs font-bold text-slate-400 uppercase">سعر البيع</span>
                  <span className="font-bold text-emerald-600 text-sm">{(selectedQRItem?.price || 0).toLocaleString()} ج.م</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-200/50">
                  <span className="text-xs font-bold text-slate-400 uppercase">الباركود</span>
                  <span className="font-mono text-xs text-slate-600 flex items-center gap-1">
                    <Barcode size={14} className="text-slate-400" /> {selectedQRItem?.barcode || 'بدون باركود'}
                  </span>
                </div>
              </div>

              {selectedQRItem?.notes && (
                <div className="p-3 bg-amber-50 border border-amber-100/50 rounded-xl">
                  <p className="text-[10px] font-bold text-amber-600 uppercase mb-1">ملاحظات المنتج</p>
                  <p className="text-xs font-medium text-slate-700">{selectedQRItem.notes}</p>
                </div>
              )}
            </div>
          </div>

          {/* Actions Button Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Button 
              variant="success" 
              className="py-3 px-4 text-base shadow-sm flex items-center justify-center gap-2 font-bold cursor-pointer"
              onClick={handleDownloadQR}
            >
              <Download size={18} /> تحميل الرمز
            </Button>
            <Button 
              variant="secondary" 
              className="py-3 px-4 text-base shadow-sm flex items-center justify-center gap-2 font-bold border-slate-200 hover:bg-slate-100 cursor-pointer text-slate-700"
              onClick={() => {
                window.print();
              }}
            >
              <Printer size={18} /> طباعة الملصق
            </Button>
            <Button 
              variant="secondary" 
              className="py-3 px-4 text-base shadow-sm flex items-center justify-center gap-2 font-bold border-slate-200 hover:bg-slate-100 cursor-pointer text-slate-700"
              onClick={async () => {
                if (!qrCodeDataUrl || !selectedQRItem) return;
                try {
                  const baseUrl = window.location.origin + window.location.pathname;
                  const shareUrl = `${baseUrl}?product=${selectedQRItem.id}`;
                  
                  if (navigator.share) {
                    await navigator.share({
                      title: selectedQRItem.name,
                      text: `تفاصيل منتج: ${selectedQRItem.name} - سعر البيع: ${selectedQRItem.price} ج.م`,
                      url: shareUrl
                    });
                  } else {
                    await navigator.clipboard.writeText(shareUrl);
                    addNotification("تم النسخ", "تم نسخ رابط المنتج لمشاركته", "success");
                  }
                } catch (err) {
                  console.error(err);
                }
              }}
            >
              <Share2 size={18} /> مشاركة الرابط
            </Button>
          </div>

          <Button 
            variant="black" 
            className="w-full py-3.5 rounded-xl text-base font-bold cursor-pointer" 
            onClick={() => setSelectedQRItem(null)}
          >
            إغلاق النافذة
          </Button>
        </div>
      </Modal>

      {/* Real-time Printable QR Label designed for receipt/label printers, visible ONLY during printing */}
      <div className="hidden print:flex fixed inset-0 bg-white z-[99999] flex-col items-center justify-center text-center p-8">
        <div className="border-4 border-black p-8 w-[72mm] flex flex-col items-center justify-center gap-3">
          <span className="text-xs font-black uppercase text-gray-500 tracking-wider">{selectedQRItem?.category || 'عام'}</span>
          <h1 className="text-2xl font-black text-black leading-tight">{selectedQRItem?.name}</h1>
          <p className="text-3xl font-black text-black">{(selectedQRItem?.price || 0).toLocaleString()} ج.م</p>
          
          {qrCodeDataUrl && (
            <div className="w-56 h-56 bg-white p-2 border border-black flex items-center justify-center mt-2">
              <img src={qrCodeDataUrl} className="w-full h-full object-contain" alt="QR Code" />
            </div>
          )}
          
          <p className="text-xs font-bold text-black mt-2">امسح الكود لعرض تفاصيل المنتج</p>
        </div>
      </div>

      <Modal
        isOpen={isScanning}
        onClose={stopScanner}
        title="مسح الباركود"
      >
        <div className="space-y-6">
          <div id="scanner-container" className="w-full aspect-square bg-slate-900 rounded-2xl overflow-hidden shadow-inner"></div>
          <p className="text-center font-bold text-slate-500 italic">وجه الكاميرا نحو الباركود للمسح التلقائي</p>
          <Button variant="secondary" className="w-full py-4 text-lg font-bold" onClick={stopScanner}>إلغاء</Button>
        </div>
      </Modal>

      <Modal
        isOpen={isCapturing}
        onClose={stopCamera}
        title="التقاط صورة للمنتج"
      >
        <div className="space-y-6">
          <div className="relative w-full aspect-square bg-slate-900 rounded-2xl overflow-hidden shadow-inner">
            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <canvas ref={canvasRef} className="hidden" />
          </div>
          <div className="flex gap-4">
            <Button variant="success" className="flex-1 py-4 text-xl shadow-lg" onClick={captureImage}>التقاط</Button>
            <Button variant="secondary" className="flex-1 py-4 font-bold" onClick={stopCamera}>إلغاء</Button>
          </div>
        </div>
      </Modal>

      <Modal 
        isOpen={showExportModal} 
        onClose={() => setShowExportModal(false)} 
        title="خيارات تصدير PDF"
      >
        <div className="space-y-4">
          <Button 
            className="w-full py-4 text-xl bg-slate-900 text-white shadow-lg" 
            onClick={() => handleExportPDF('all')}
          >
            تصدير جميع الأصناف
          </Button>
          <Button 
            className="w-full py-4 text-xl bg-emerald-500 text-white shadow-lg" 
            onClick={() => handleExportPDF('available')}
          >
            تصدير الأصناف المتاحة
          </Button>
          <Button 
            className="w-full py-4 text-xl bg-rose-500 text-white shadow-lg" 
            onClick={() => handleExportPDF('outOfStock')}
          >
            تصدير الأصناف الغير متوفرة
          </Button>
          <Button 
            variant="secondary" 
            className="w-full py-4 font-bold text-lg" 
            onClick={() => setShowExportModal(false)}
          >
            إلغاء
          </Button>
        </div>
      </Modal>

      {/* Stock Movement Log Modal */}
      <Modal 
        isOpen={!!showStockLog} 
        onClose={() => { setShowStockLog(null); setLogSearch(''); }}
        title={`سجل حركة المخزون: ${showStockLog?.name}`}
        maxWidth="max-w-5xl"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <Input 
                placeholder="بحث في السجل..." 
                value={logSearch}
                onChange={(e: any) => setLogSearch(e.target.value)}
                showSearch={true}
              />
            </div>
          </div>

          <div className="border border-gray-100 rounded-2xl overflow-hidden shadow-xl">
            <table className="w-full text-right" dir="rtl">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="p-4 font-bold">البيان</th>
                  <th className="p-4 font-bold text-center">التاريخ</th>
                  <th className="p-4 font-bold">الإسم</th>
                  <th className="p-4 font-bold text-center">وارد</th>
                  <th className="p-4 font-bold text-center">منصرف</th>
                  <th className="p-4 font-bold text-center">رصيد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 italic">
                {(() => {
                  if (!showStockLog) return null;
                  
                  const movements: any[] = [];
                  
                  // 1. Initial Stock
                  movements.push({
                    type: 'initial',
                    statement: 'الكمية الافتتاحية',
                    date: showStockLog.createdAt || '---',
                    name: 'النظام',
                    in: showStockLog.initialQty || showStockLog.qty || 0,
                    out: 0
                  });

                  // 2. Purchases (In)
                  purchases.forEach((p: any) => {
                    const itemInPurchase = p.items.find((i: any) => i.id === showStockLog.id);
                    if (itemInPurchase) {
                      movements.push({
                        type: 'purchase',
                        statement: `فاتورة شراء #${p.id}`,
                        date: p.date,
                        name: p.supplier || 'مورد عام',
                        in: itemInPurchase.qty,
                        out: 0
                      });
                    }
                  });

                  // 3. Sales (Out)
                  invoices.forEach((inv: any) => {
                    const itemInInvoice = inv.items.find((i: any) => i.id === showStockLog.id);
                    if (itemInInvoice) {
                      movements.push({
                        type: 'sale',
                        statement: `فاتورة بيع #${inv.id}`,
                        date: inv.date,
                        name: inv.customer || 'عميل نقدي',
                        in: 0,
                        out: itemInInvoice.qty
                      });
                    }
                  });

                  // Sort by date with fallback for Arabic dates and ensuring initial stock is first
                  const parseDate = (dateStr: string, type?: string) => {
                    if (!dateStr || dateStr === '---') return 0;
                    let d = new Date(dateStr);
                    
                    // If it's initial stock, force it to the start of the day to ensure it's oldest
                    if (type === 'initial' && !isNaN(d.getTime())) {
                      d.setHours(0, 0, 0, 0);
                    }

                    if (isNaN(d.getTime())) {
                      // Basic fallback for common formats if new Date() fails
                      const parts = dateStr.match(/\d+/g);
                      if (parts && parts.length >= 3) {
                        const year = parts[0].length === 4 ? parseInt(parts[0]) : parseInt(parts[2]);
                        const month = parts[0].length === 4 ? parseInt(parts[1]) - 1 : parseInt(parts[1]) - 1;
                        const day = parts[0].length === 4 ? parseInt(parts[2]) : parseInt(parts[0]);
                        d = new Date(year, month, day);
                        if (type === 'initial') d.setHours(0, 0, 0, 0);
                      }
                    }
                    return isNaN(d.getTime()) ? 0 : d.getTime();
                  };

                  const sortedMovements = movements.sort((a, b) => {
                    const timeA = parseDate(a.date, a.type);
                    const timeB = parseDate(b.date, b.type);
                    
                    if (timeA !== timeB) return timeA - timeB;
                    
                    // If same time, initial stock always comes first
                    if (a.type === 'initial') return -1;
                    if (b.type === 'initial') return 1;
                    
                    // Maintain stable order for same-day transactions
                    return 0;
                  });
                  
                  let runningBalance = 0;
                  const finalMovements = sortedMovements.map(m => {
                    runningBalance += (m.in - m.out);
                    return { ...m, balance: runningBalance };
                  }).reverse(); // Show newest first

                  const filteredMovements = finalMovements.filter(m => 
                    m.statement.includes(logSearch) || 
                    m.name.includes(logSearch) || 
                    m.date.includes(logSearch)
                  );

                  if (filteredMovements.length === 0) {
                    return (
                      <tr>
                        <td colSpan={6} className="p-12 text-center text-slate-300 font-bold italic">
                          لا توجد حركات مسجلة لهذا الصنف
                        </td>
                      </tr>
                    );
                  }

                  return filteredMovements.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 font-bold text-blue-600">{m.statement}</td>
                      <td className="p-4 text-center font-medium text-slate-500">{m.date}</td>
                      <td className="p-4 font-bold text-slate-700">{m.name}</td>
                      <td className="p-4 text-center font-black text-emerald-600">{m.in || '-'}</td>
                      <td className="p-4 text-center font-black text-rose-600">{m.out || '-'}</td>
                      <td className="p-4 text-center font-black bg-slate-50 text-slate-900 border-x border-slate-100">{m.balance}</td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    </div>
  );
};
