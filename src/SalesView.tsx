import React, { useState, useEffect, useRef } from 'react';
import { 
  ShoppingCart, Plus, Minus, Filter, Trash2, Printer, ChevronRight, Search, UserPlus, Package, ShoppingBag, Calculator, FileText, X, AlertTriangle, Download, ChevronUp, ChevronDown, Eye, MoreVertical, Share2, Camera, Tag, RotateCcw, Banknote, Users, Save,
  Bluetooth, BluetoothOff, Calendar
} from 'lucide-react';
import { Card, Button, Input, Badge, Modal, ConfirmModal, ThreeDotsMenu, DateFilter } from './BrutalUI';
import { motion, AnimatePresence } from 'motion/react';
import { exportToPDF } from './lib/pdfExport';
import { printReceipt, generateInvoiceImage, generateInvoicePDF, getInvoiceHTML } from './lib/printer';
import { useNotifications } from './NotificationProvider';
import * as printerService from './services/printerService';
import { playAddItemSound } from './lib/sounds';

export const SalesView = ({ 
  invoices = [], setInvoices, items = [], setItems, customers = [], setCustomers, companyInfo,
  externalShowAdd = false, onExternalShowAddClose,
  viewInvoiceId, onViewInvoiceClose,
  onDeleteInvoice
}: any) => {
  const [showNewInvoice, setShowNewInvoice] = useState(false);

  React.useEffect(() => {
    if (externalShowAdd) {
      setEditingInvoice(null);
      setShowNewInvoice(true);
      if (onExternalShowAddClose) onExternalShowAddClose();
    }
  }, [externalShowAdd]);

  React.useEffect(() => {
    if (viewInvoiceId) {
      const inv = invoices.find((i: any) => i.id === viewInvoiceId);
      if (inv) {
        setEditingInvoice(inv);
        setShowNewInvoice(true);
      }
      if (onViewInvoiceClose) onViewInvoiceClose();
    }
  }, [viewInvoiceId, invoices]);
  const [editingInvoice, setEditingInvoice] = useState<any>(null);
  const [printerStatus, setPrinterStatus] = useState({ connected: false, name: '' });
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    const checkPrinter = setInterval(() => {
      const status = printerService.getPrinterStatus();
      setPrinterStatus({
        connected: status.connected,
        name: status.name
      });
    }, 2000);
    return () => clearInterval(checkPrinter);
  }, []);

  const handleConnectPrinter = async () => {
    try {
      const deviceName = await printerService.connectPrinter();
      if (deviceName) {
        addNotification("متصل", `تم الربط بنجاح مع: ${deviceName}`, "success");
      }
    } catch (error: any) {
      addNotification("خطأ في الاتصال", error.message || "فشل الربط مع الطابعة", "error");
    }
  };

  const handleBluetoothPrint = async (invoice: any) => {
    if (!printerService.isPrinterConnected()) {
      addNotification("تنبيه", "يرجى توصيل طابعة البلوتوث أولاً", "warning");
      return;
    }

    setIsPrinting(true);
    try {
      addNotification("جاري الطباعة", "يتم الآن إرسال البيانات للطابعة...", "info");
      await printerService.printInvoice(invoice, companyInfo, 'sale');
      addNotification("نجاح", "تمت عملية الطباعة بنجاح", "success");
    } catch (error: any) {
      addNotification("خطأ في الطباعة", error.message || "حدث خطأ أثناء الاتصال بالطابعة", "error");
    } finally {
      setIsPrinting(false);
    }
  };
  const [invoiceToDelete, setInvoiceToDelete] = useState<any>(null);
  const [selectedInvoices, setSelectedInvoices] = useState<string[]>([]);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' | null }>({ key: '', direction: null });
  const { addNotification } = useNotifications();

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const handleExportPDF = async () => {
    const headers = ['رقم الفاتورة', 'العميل', 'التاريخ', 'الإجمالي'];
    const data = invoices.map((inv: any) => [
      `#${inv.id}`,
      inv.customer || 'عميل نقدي',
      inv.date,
      `${(inv.total || 0).toLocaleString()} ج.م`
    ]);
    
    await exportToPDF('تقرير المبيعات', headers, data, 'sales_report');
    addNotification("نجاح", "تم تصدير تقرير المبيعات بنجاح", "success");
  };

  const handleExportSingleInvoicePDF = async (inv: any) => {
    await generateInvoicePDF(inv, 'بيع', companyInfo);
    addNotification("نجاح", "تم تصدير الفاتورة PDF بنجاح", "success");
  };

  const handleAddInvoice = (newInvoice: any) => {
    if (editingInvoice) {
      setInvoices((prev: any) => prev.map((inv: any) => inv.id === newInvoice.id ? newInvoice : inv));
      setEditingInvoice(null);
    } else {
      // Sequential IDs: Find max ID and add 1
      const maxId = invoices.reduce((max: number, inv: any) => Math.max(max, parseInt(inv.id) || 0), 0);
      newInvoice.id = (maxId + 1).toString();
      newInvoice.createdAt = new Date().toISOString();

      setInvoices((prev: any) => [newInvoice, ...prev]);
    }

    setItems((prev: any) => {
      let updatedInventory = [...prev];
      
      if (editingInvoice) {
        // 1. Undo stock impact of the old invoice version
        editingInvoice.items.forEach((oldItem: any) => {
          updatedInventory = updatedInventory.map((item: any) => {
            if (item.id === oldItem.id) {
              const reversalChange = editingInvoice.isReturn ? -oldItem.qty : oldItem.qty;
              return { ...item, qty: Math.max(0, (item.qty || 0) + reversalChange) };
            }
            return item;
          });
        });
      }

      // 2. Apply stock impact of the new invoice version
      newInvoice.items.forEach((newItem: any) => {
        updatedInventory = updatedInventory.map((item: any) => {
          if (item.id === newItem.id) {
            const change = newInvoice.isReturn ? newItem.qty : -newItem.qty;
            const newQty = Math.max(0, (item.qty || 0) + change);
            const oldStockQty = item.oldStockQty || 0;
            const remainingOldStock = Math.max(0, oldStockQty + change);
            return { ...item, qty: newQty, oldStockQty: remainingOldStock };
          }
          return item;
        });
      });
      
      return updatedInventory;
    });

    setShowNewInvoice(false);
    addNotification("نجاح", `تم حفظ الفاتورة وتحديث المخزون لعدد ${newInvoice.items.length} صنف تلقائياً`, "success");
  };

  const handleShareInvoiceImage = async (inv: any) => {
    try {
      const element = document.createElement('div');
      element.style.position = 'absolute';
      element.style.left = '-9999px';
      element.style.top = '0';
      element.style.width = '400px';
      element.style.background = 'white';
      element.dir = 'rtl';
      
      const { getInvoiceHTML } = await import('./lib/printer');
      element.innerHTML = (getInvoiceHTML as any)(inv, 'بيع', companyInfo);
      document.body.appendChild(element);

      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(element, {
        scale: 3, // High quality
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: 400
      });
      
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      document.body.removeChild(element);

      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const file = new File([blob], `invoice-${inv.id}.jpg`, { type: 'image/jpeg' });

      if (navigator.share) {
        await navigator.share({
          files: [file],
          title: `فاتورة بيع #${inv.id}`,
          text: `فاتورة بيع من ${companyInfo?.name || 'نظام المبيعات'}`
        });
      } else {
        const link = document.createElement('a');
        link.download = `invoice-${inv.id}.jpg`;
        link.href = dataUrl;
        link.click();
      }
      addNotification("تمت المشاركة", "تمت معالجة الفاتورة بنجاح", "success");
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error(err);
      addNotification("خطأ", "تعذر مشاركة الفاتورة", "error");
    }
  };

  const handleShareJPG = async (invoiceId: string) => {
    const inv = invoices.find((i: any) => i.id === invoiceId);
    if (!inv) return;
    handleShareInvoiceImage(inv);
  };

  const parseDate = (dateStr: string) => {
    if (!dateStr) return new Date(0);
    // Handle Arabic digits
    const westernDigits = dateStr.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
    
    // Try DD/MM/YYYY
    const parts = westernDigits.split(/[/.-]/);
    if (parts.length === 3) {
      const d = parseInt(parts[0]);
      const m = parseInt(parts[1]);
      const y = parseInt(parts[2]);
      
      // Check if it's YYYY-MM-DD
      if (y > 1000 && d <= 31) {
        return new Date(y, m - 1, d);
      }
      // Check if it's DD-MM-YYYY or MM-DD-YYYY (assume DD-MM-YYYY for en-GB)
      if (d > 1000) {
        return new Date(d, m - 1, y);
      }
    }
    
    const d = new Date(westernDigits);
    return isNaN(d.getTime()) ? new Date(0) : d;
  };

  const filteredInvoices = (invoices || []).filter((inv: any) => {
    if (!inv) return false;

    // Date Filtering
    if (dateFilter !== 'all') {
      const invDate = parseDate(inv.date);
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      if (dateFilter === 'today') {
        if (invDate.getTime() !== now.getTime()) return false;
      } else if (dateFilter === 'yesterday') {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        if (invDate.getTime() !== yesterday.getTime()) return false;
      } else if (dateFilter === 'month') {
        if (invDate.getMonth() !== now.getMonth() || invDate.getFullYear() !== now.getFullYear()) return false;
      } else if (dateFilter === 'custom') {
        if (customDateRange.start) {
          const start = new Date(customDateRange.start);
          start.setHours(0, 0, 0, 0);
          if (invDate < start) return false;
        }
        if (customDateRange.end) {
          const end = new Date(customDateRange.end);
          end.setHours(23, 59, 59, 999);
          if (invDate > end) return false;
        }
      }
    }

    const searchStr = (query || '').toLowerCase();
    const idMatch = inv.id?.toString().toLowerCase().includes(searchStr);
    const customerMatch = (inv.customer || 'عميل نقدي').toLowerCase().includes(searchStr);
    const dateMatch = inv.date?.toLowerCase().includes(searchStr);
    return idMatch || customerMatch || dateMatch;
  }).sort((a: any, b: any) => {
    if (!sortConfig.key || !sortConfig.direction) {
      return (b.createdAt || b.id) > (a.createdAt || a.id) ? 1 : -1;
    }
    
    let aValue = a[sortConfig.key];
    let bValue = b[sortConfig.key];

    // Handle nested or special fields if needed
    if (sortConfig.key === 'id') {
      aValue = parseInt(aValue) || 0;
      bValue = parseInt(bValue) || 0;
    }

    if (sortConfig.key === 'date') {
      // Use createdAt for better time-based sorting
      aValue = a.createdAt || a.date;
      bValue = b.createdAt || b.date;
    }

    if (aValue < bValue) {
      return sortConfig.direction === 'asc' ? -1 : 1;
    }
    if (aValue > bValue) {
      return sortConfig.direction === 'asc' ? 1 : -1;
    }
    return 0;
  });

  const handleDeleteInvoice = () => {
    if (!invoiceToDelete) return;
    if (onDeleteInvoice) {
      onDeleteInvoice(invoiceToDelete);
    } else {
      // Manual deletion with stock reversal
      setItems((prevItems: any) => {
        let updatedItems = [...prevItems];
        invoiceToDelete.items.forEach((oldItem: any) => {
          updatedItems = updatedItems.map((item: any) => {
            if (item.id === oldItem.id) {
              const reversalChange = invoiceToDelete.isReturn ? -oldItem.qty : oldItem.qty;
              return { ...item, qty: Math.max(0, (item.qty || 0) + reversalChange) };
            }
            return item;
          });
        });
        return updatedItems;
      });

      setInvoices((prev: any) => prev.filter((i: any) => i.id !== invoiceToDelete.id));
      addNotification("تم الحذف", "تم حذف الفاتورة وتحديث المخزون بنجاح", "info");
    }
    setSelectedInvoices(prev => prev.filter(id => id !== invoiceToDelete.id));
    setInvoiceToDelete(null);
  };

  const handleBulkDelete = () => {
    if (onDeleteInvoice) {
      selectedInvoices.forEach(id => {
        const inv = invoices.find((i: any) => i.id === id);
        if (inv) onDeleteInvoice(inv);
      });
    } else {
      setInvoices((prev: any) => prev.filter((inv: any) => !selectedInvoices.includes(inv.id)));
      addNotification("تم الحذف", `تم حذف ${selectedInvoices.length} فاتورة بنجاح`, "info");
    }
    setSelectedInvoices([]);
    setShowBulkDeleteConfirm(false);
  };

  const handleBulkExport = async () => {
    const selectedData = invoices.filter((inv: any) => selectedInvoices.includes(inv.id));
    const headers = ['رقم الفاتورة', 'العميل', 'التاريخ', 'الإجمالي'];
    const data = selectedData.map((inv: any) => [
      `#${inv.id}`,
      inv.customer || 'عميل نقدي',
      inv.date,
      `${(inv.total || 0).toLocaleString()} ج.م`
    ]);
    
    await exportToPDF('تقرير مبيعات محددة', headers, data, 'selected_sales_report');
    addNotification("نجاح", "تم تصدير الفواتير المحددة بنجاح", "success");
  };

  const toggleSelectAll = () => {
    if (selectedInvoices.length === filteredInvoices.length) {
      setSelectedInvoices([]);
    } else {
      setSelectedInvoices(filteredInvoices.map((inv: any) => inv.id));
    }
  };

  const toggleSelectInvoice = (id: string) => {
    setSelectedInvoices(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const stats = React.useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const todayInvoices = invoices.filter((inv: any) => {
      const d = parseDate(inv.date);
      return d.getTime() === today.getTime();
    });
    
    const todaySales = todayInvoices.reduce((acc: number, inv: any) => acc + (inv.total || 0), 0);
    const totalSales = filteredInvoices.reduce((acc: number, inv: any) => acc + (inv.total || 0), 0);
    
    return {
      todaySales,
      todayCount: todayInvoices.length,
      totalCount: filteredInvoices.length,
      totalSales
    };
  }, [invoices, filteredInvoices]);

  if (showNewInvoice || editingInvoice) return (
    <NewInvoiceView 
      onBack={() => { setShowNewInvoice(false); setEditingInvoice(null); }} 
      onSave={handleAddInvoice} 
      items={items} 
      setItems={setItems}
      customers={customers}
      setCustomers={setCustomers}
      initialInvoice={editingInvoice} 
      companyInfo={companyInfo}
      handleShareInvoiceImage={handleShareInvoiceImage}
      handleBluetoothPrint={handleBluetoothPrint}
    />
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 md:px-0">
      {/* Header & Stats Overview */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">سجل المبيعات</h2>
            <p className="text-slate-500 mt-1">عرض وإدارة فواتير المبيعات والمرتجعات</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
             <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
              printerStatus.connected ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-gray-50 text-gray-400 border-gray-200'
            }`}>
              <Bluetooth size={14} />
              <span>{printerStatus.connected ? `متصل: ${printerStatus.name}` : 'الطابعة غير متصلة'}</span>
              {!printerStatus.connected && (
                <button 
                  onClick={handleConnectPrinter}
                  className="p-1 hover:bg-indigo-50 text-indigo-600 rounded-full transition-colors"
                >
                  <Plus size={12} />
                </button>
              )}
            </div>

            <Button onClick={() => setShowNewInvoice(true)} className="rounded-xl px-5 py-2.5 text-sm h-auto shadow-sm">
              <Plus size={18} /> فاتورة جديدة
            </Button>
          </div>
        </div>

        {/* Stats Summary Bento */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-4 bg-white border-transparent shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">مبيعات اليوم</span>
            <div className="flex items-end gap-2 mt-1">
              <span className="text-2xl font-bold text-slate-900 tracking-tighter">{stats.todaySales.toLocaleString()}</span>
              <span className="text-xs font-medium text-slate-400 pb-1">ج.م</span>
            </div>
          </Card>
          <Card className="p-4 bg-white border-transparent shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">فواتير اليوم</span>
            <div className="flex items-end gap-2 mt-1">
              <span className="text-2xl font-bold text-slate-900 tracking-tighter">{stats.todayCount}</span>
              <span className="text-xs font-medium text-slate-400 pb-1">فاتورة</span>
            </div>
          </Card>
          <Card className="p-4 bg-white border-transparent shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">العدد في القائمة</span>
            <div className="flex items-end gap-2 mt-1">
              <span className="text-2xl font-bold text-slate-900 tracking-tighter">{stats.totalCount}</span>
              <span className="text-xs font-medium text-slate-400 pb-1">فاتورة</span>
            </div>
          </Card>
          <Card className="p-4 bg-slate-900 border-transparent shadow-lg text-white">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">إجمالي القائمة</span>
            <div className="flex items-end gap-2 mt-1">
              <span className="text-2xl font-bold tracking-tighter text-indigo-300">{stats.totalSales.toLocaleString()}</span>
              <span className="text-xs font-medium text-slate-500 pb-1">ج.م</span>
            </div>
          </Card>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row items-center gap-4 py-2">
        <div className="relative flex-1 w-full">
          <Input 
            showSearch={true}
            showVoice={true}
            onVoiceResult={(text: string) => setQuery(text)}
            onVoiceError={(err: string) => addNotification("خطأ في البحث الصوتي", err, "error")}
            placeholder="البحث برقم الفاتورة، اسم العميل، أو التاريخ..." 
            value={query}
            onChange={(e: any) => setQuery(e.target.value)}
            className="w-full bg-white border-gray-100 h-12 shadow-sm rounded-xl pr-12 focus:border-indigo-500 focus:bg-white transition-all text-sm" 
          />
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
          <DateFilter 
            activeFilter={dateFilter}
            onFilterChange={setDateFilter}
            customRange={customDateRange}
            onCustomRangeChange={setCustomDateRange}
          />

          <AnimatePresence>
            {selectedInvoices.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex gap-2"
              >
                <Button 
                  variant="danger" 
                  className="rounded-xl px-4 py-2 h-10 text-xs shadow-sm"
                  onClick={() => setShowBulkDeleteConfirm(true)}
                >
                  <Trash2 size={16} /> حذف ({selectedInvoices.length})
                </Button>
                <Button 
                  variant="secondary" 
                  className="rounded-xl px-4 py-2 h-10 text-xs shadow-sm"
                  onClick={handleBulkExport}
                >
                  <Download size={16} /> تصدير ({selectedInvoices.length})
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          <ThreeDotsMenu 
            options={[
              { label: 'تصدير الكل PDF', icon: FileText, onClick: handleExportPDF },
              { label: 'تصدير للطباعة الحرارية', icon: Bluetooth, onClick: () => addNotification("معلومات", "اختر فواتير محددة للطباعة الجماعية", "info") },
            ]}
          />
        </div>
      </div>

      {/* Modern Invoice Table */}
      <Card className="p-0 border-transparent shadow-[0_5px_15px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right" dir="rtl">
            <thead className="bg-slate-50/50 border-b border-gray-100">
              <tr>
                <th className="px-6 py-4 text-center w-12">
                  <input 
                    type="checkbox" 
                    className="w-4 h-4 accent-indigo-600 cursor-pointer rounded"
                    checked={filteredInvoices.length > 0 && selectedInvoices.length === filteredInvoices.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th 
                  className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider cursor-pointer group"
                  onClick={() => handleSort('id')}
                >
                  <div className="flex items-center gap-1.5 transition-colors group-hover:text-slate-900">
                    رقم الفاتورة
                    <div className={`transition-all ${sortConfig.key === 'id' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'}`}>
                      {sortConfig.key === 'id' && sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </div>
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider cursor-pointer group"
                  onClick={() => handleSort('customer')}
                >
                  <div className="flex items-center gap-1.5 transition-colors group-hover:text-slate-900">
                    العميل
                    <div className={`transition-all ${sortConfig.key === 'customer' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'}`}>
                      {sortConfig.key === 'customer' && sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </div>
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider cursor-pointer group"
                  onClick={() => handleSort('date')}
                >
                  <div className="flex items-center gap-1.5 transition-colors group-hover:text-slate-900">
                    التاريخ
                    <div className={`transition-all ${sortConfig.key === 'date' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'}`}>
                      {sortConfig.key === 'date' && sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </div>
                  </div>
                </th>
                <th 
                  className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider cursor-pointer group"
                  onClick={() => handleSort('total')}
                >
                  <div className="flex items-center gap-1.5 transition-colors group-hover:text-slate-900">
                    الإجمالي
                    <div className={`transition-all ${sortConfig.key === 'total' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'}`}>
                      {sortConfig.key === 'total' && sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </div>
                  </div>
                </th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">النوع / الحالة</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center">
                    <div className="flex flex-col items-center gap-3 text-slate-300">
                      <div className="p-4 bg-slate-50 rounded-full">
                        <ShoppingBag size={48} strokeWidth={1.5} />
                      </div>
                      <p className="font-medium text-slate-500">لا توجد فواتير مطابقة لخيارات البحث</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv: any, idx: number) => (
                  <tr 
                    key={inv.id || `invoice-${idx}`} 
                    id={`invoice-row-${inv.id}`} 
                    className={`hover:bg-slate-50/80 transition-all group cursor-pointer ${selectedInvoices.includes(inv.id) ? 'bg-indigo-50/40' : ''}`} 
                    onClick={() => setEditingInvoice(inv)}
                  >
                    <td className="px-6 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                      <input 
                        type="checkbox" 
                        className="w-4 h-4 accent-indigo-600 cursor-pointer rounded"
                        checked={selectedInvoices.includes(inv.id)}
                        onChange={() => toggleSelectInvoice(inv.id)}
                      />
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-bold text-slate-900">#{inv.id}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-800">{inv.customer || 'عميل نقدي'}</span>
                        <span className="text-[10px] font-medium text-slate-400">{inv.phone || 'بدون هاتف'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-slate-600">{inv.date}</span>
                        <span className="text-[10px] text-slate-300 uppercase tracking-widest">{inv.time}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-left">
                      <div className="flex flex-col items-end">
                        <span className="font-bold text-lg text-slate-900 tracking-tighter">{(inv.total || 0).toLocaleString()}</span>
                        <span className="text-[10px] font-bold text-slate-300 uppercase">ج.م</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex flex-col items-center gap-1.5">
                        <Badge color={inv.isReturn ? 'red' : 'green'}>
                          {inv.isReturn ? 'مرتجع' : 'بيع'}
                        </Badge>
                        <span className={`text-[10px] font-black uppercase ${inv.paymentType === 'cash' ? 'text-emerald-500' : 'text-amber-500'}`}>
                          {inv.paymentType === 'cash' ? 'نقدي' : 'آجل'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-center">
                        <ThreeDotsMenu 
                          align="right"
                          options={[
                            { label: 'عرض / تعديل', icon: Eye, onClick: () => setEditingInvoice(inv) },
                            { label: 'تصدير PDF', icon: FileText, onClick: () => handleExportSingleInvoicePDF(inv) },
                            { label: 'طباعة حرارية', icon: Bluetooth, onClick: () => handleBluetoothPrint(inv) },
                            { label: 'طباعة عادية', icon: Printer, onClick: () => printReceipt(inv, 'بيع', companyInfo) },
                            { label: 'مشاركة كصورة', icon: Share2, onClick: () => handleShareInvoiceImage(inv) },
                            { label: 'حذف', icon: Trash2, onClick: () => setInvoiceToDelete(inv), variant: 'danger' },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmModal 
        isOpen={!!invoiceToDelete}
        onClose={() => setInvoiceToDelete(null)}
        onConfirm={handleDeleteInvoice}
        title="تأكيد حذف الفاتورة"
        message={`هل أنت متأكد من حذف الفاتورة رقم #${invoiceToDelete?.id}؟ هذا الإجراء لا يمكن التراجع عنه.`}
      />

      <ConfirmModal 
        isOpen={showBulkDeleteConfirm}
        onClose={() => setShowBulkDeleteConfirm(false)}
        onConfirm={handleBulkDelete}
        title="تأكيد حذف الفواتير المحددة"
        message={`هل أنت متأكد من حذف ${selectedInvoices.length} فاتورة؟ هذا الإجراء لا يمكن التراجع عنه.`}
      />
    </div>
  );
};

function NewInvoiceView({ onBack, onSave, items, setItems, customers, setCustomers, initialInvoice, companyInfo, handleShareInvoiceImage, handleBluetoothPrint }: any) {
  const [invoiceItems, setInvoiceItems] = useState<any[]>(initialInvoice?.items || []);
  const [customer, setCustomer] = useState(initialInvoice?.customer || '');
  const [discount, setDiscount] = useState(initialInvoice?.discount || '');
  const [showPurchasePrices, setShowPurchasePrices] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState(initialInvoice?.notes || '');
  const [paymentType, setPaymentType] = useState(initialInvoice?.paymentType || 'cash'); // 'cash' | 'credit'
  const [paidAmount, setPaidAmount] = useState(initialInvoice?.paidAmount || '');
  const [isReturn, setIsReturn] = useState(initialInvoice?.isReturn || false);
  const [invoiceDate, setInvoiceDate] = useState(() => {
    if (initialInvoice?.date) {
      // Ensure we extract YYYY-MM-DD
      const d = new Date(initialInvoice.date);
      return !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  });

  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<any>(null);

  const handleOpenPrintPreview = () => {
    const inv = {
      id: initialInvoice?.id || 'pending',
      customer,
      items: invoiceItems,
      total,
      discount: Number(discount) || 0,
      subtotal,
      date: invoiceDate || initialInvoice?.date || new Date().toISOString(),
      paymentType,
      paidAmount: paymentType === 'cash' ? total : (Number(paidAmount) || 0),
      notes
    };
    setPreviewInvoice(inv);
    setIsPrintPreviewOpen(true);
  };

  const handleSaveAndPrint = () => {
    // 1. Save
    handleSave();
    // 2. Print
    if (handleBluetoothPrint && previewInvoice) {
      handleBluetoothPrint(previewInvoice);
    }
    setIsPrintPreviewOpen(false);
  };
  const [showItemDropdown, setShowItemDropdown] = useState(false);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [editModalData, setEditModalData] = useState<any>({ qty: 0, price: 0, notes: '' });

  const [newItem, setNewItem] = useState({ name: '', qty: '', price: '', purchasePrice: '', barcode: '', category: 'عام', notes: '', images: [] });
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', address: '', type: 'customer' });
  const [searchTerm, setSearchTerm] = useState('');

  const { addNotification } = useNotifications();

  // Sync with App Header
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('nexusComposerToggle', { detail: true }));
    window.dispatchEvent(new CustomEvent('nexusComposerDataSync', { detail: { paymentType, isReturn } }));

    const handlePaymentType = (e: any) => setPaymentType(e.detail);
    const handleIsReturn = (e: any) => setIsReturn(e.detail);
    
    window.addEventListener('paymentTypeChange', handlePaymentType);
    window.addEventListener('isReturnChange', handleIsReturn);

    return () => {
      window.dispatchEvent(new CustomEvent('nexusComposerToggle', { detail: false }));
      window.removeEventListener('paymentTypeChange', handlePaymentType);
      window.removeEventListener('isReturnChange', handleIsReturn);
    };
  }, [paymentType, isReturn]);

  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef<any>(null);

  const startScanner = async () => {
    setIsScanning(true);
    setTimeout(async () => {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
        const html5QrCode = new Html5Qrcode("scanner-container");
        scannerRef.current = html5QrCode;
        await html5QrCode.start(
          { facingMode: "environment" },
          { 
            fps: 10, 
            qrbox: { width: 250, height: 150 },
            aspectRatio: 1.777778
          },
          (decodedText) => {
            const foundItem = items.find((i: any) => i.barcode === decodedText);
            if (foundItem) {
              addItem(foundItem);
              addNotification("تم المسح", `تم إضافة: ${foundItem.name}`, "success");
              stopScanner();
            } else {
              addNotification("غير موجود", `الباركود ${decodedText} غير مسجل`, "error");
              stopScanner();
            }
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
      scannerRef.current = null;
      try {
        await scanner.stop();
      } catch (err: any) {
        if (!err?.message?.includes("Cannot stop")) {
          console.error("Scanner stop error:", err);
        }
      }
    }
    setIsScanning(false);
  };

  React.useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const addItem = (item: any) => {
    playAddItemSound();
    const existing = invoiceItems.find(i => i.id === item.id);
    if (existing) {
      setInvoiceItems((prev: any) => prev.map((i: any) => i.id === item.id ? { ...i, qty: i.qty + 1 } : i));
    } else {
      setInvoiceItems((prev: any) => [...prev, { ...item, qty: 1, notes: '', purchasePrice: item.purchasePrice || 0 }]);
    }
    setSearchTerm('');
    setShowItemDropdown(false);
  };

  const handleEditItem = (item: any) => {
    setEditingItem(item);
    setEditModalData({
      qty: item.qty || 0,
      price: item.price || 0,
      notes: item.notes || ''
    });
  };

  const saveEditItem = () => {
    const originalItem = items.find((item: any) => item.id === editingItem.id);
    if (originalItem && editModalData.price < originalItem.purchasePrice) {
      addNotification("تنبيه", "سعر البيع أقل من سعر التكلفة", "warning");
    }

    setInvoiceItems((prev: any) => prev.map((i: any) => 
      i.id === editingItem.id 
        ? { ...i, qty: editModalData.qty, price: editModalData.price, notes: editModalData.notes } 
        : i
    ));
    setEditingItem(null);
  };

  const toggleSelectItem = (id: string) => {
    setSelectedItems(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const deleteSelected = () => {
    setInvoiceItems(prev => prev.filter(item => !selectedItems.includes(item.id)));
    setSelectedItems([]);
    setShowBulkDeleteConfirm(false);
    addNotification("تم الحذف", "تم حذف الأصناف المختارة", "info");
  };

  const updateQty = (id: string, qty: number) => {
    setInvoiceItems((prev: any) => prev.map((i: any) => {
      if (i.id === id) {
        const originalItem = items.find((item: any) => item.id === id);
        const newQty = Math.max(0, qty);
        return { ...i, qty: newQty };
      }
      return i;
    }));
  };

  const updatePrice = (id: string, price: number) => {
    const originalItem = items.find((item: any) => item.id === id);
    if (originalItem && price < originalItem.purchasePrice) {
      addNotification("تنبيه", "سعر البيع أقل من سعر التكلفة", "warning");
    }
    setInvoiceItems((prev: any) => prev.map((i: any) => i.id === id ? { ...i, price } : i));
  };

  const updateTotal = (id: string, total: number) => {
    setInvoiceItems((prev: any) => prev.map((i: any) => {
      if (i.id === id) {
        const newPrice = i.qty > 0 ? total / i.qty : 0;
        const originalItem = items.find((item: any) => item.id === id);
        if (originalItem && newPrice < originalItem.purchasePrice) {
          addNotification("تنبيه", "سعر البيع أقل من سعر التكلفة", "warning");
        }
        return { ...i, price: newPrice };
      }
      return i;
    }));
  };

  const removeItem = (id: string) => {
    setInvoiceItems((prev: any) => prev.filter((i: any) => i.id !== id));
  };

  const subtotal = invoiceItems.reduce((acc, item) => acc + (item.price * item.qty), 0);
  const total = subtotal - (Number(discount) || 0);
  const remainingAmount = total - (Number(paidAmount) || 0);

  const filteredItems = items.filter((item: any) => 
    (item.name?.toLowerCase().includes((searchTerm || '').toLowerCase()) || 
    item.barcode?.includes(searchTerm))
  );

  const filteredCustomers = customers.filter((c: any) => 
    c.name?.toLowerCase().includes((customer || '').toLowerCase()) ||
    c.phone?.includes(customer)
  );

  const handleSave = () => {
    if (invoiceItems.length === 0) return;
    const subtotal = invoiceItems.reduce((acc, item) => acc + (item.price * item.qty), 0);
    const discountValue = Number(discount) || 0;
    const finalTotal = subtotal - discountValue;

    const now = new Date();
    // Use the manual date
    const d = new Date(invoiceDate);
    const arabicDays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    // Recalculate dayName if date has changed or if it's new
    const dayName = arabicDays[d.getDay()];
    const time = initialInvoice?.time || now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

    onSave({
      id: initialInvoice?.id || 'pending',
      customer,
      date: invoiceDate,
      dayName,
      time,
      total: finalTotal,
      discount: discountValue,
      subtotal,
      notes,
      paymentType,
      paidAmount: paymentType === 'cash' ? finalTotal : (Number(paidAmount) || 0),
      remainingAmount: paymentType === 'cash' ? 0 : (finalTotal - (Number(paidAmount) || 0)),
      isReturn,
      createdAt: initialInvoice?.createdAt || now.toISOString(),
      items: invoiceItems.map(item => {
        const itemTotal = item.price * item.qty;
        const proportionalDiscount = subtotal > 0 ? (itemTotal / subtotal) * discountValue : 0;
        const discountPerPiece = item.qty > 0 ? proportionalDiscount / item.qty : 0;
        return {
          ...item,
          discountPerPiece,
          total: itemTotal - proportionalDiscount
        };
      })
    });
  };

  const handleBack = () => {
    if (invoiceItems.length > 0) {
      handleSave();
    } else {
      onBack();
    }
  };

  const handleAddNewItem = () => {
    if (!newItem.name || !newItem.price) return;
    
    // Check if barcode already exists in inventory
    if (newItem.barcode) {
      const existing = items.find((i: any) => i.barcode === newItem.barcode);
      if (existing) {
        addNotification("موجود بالفعل", "هذا الباركود مسجل مسبقاً لصنف آخر", "warning");
        addItem(existing);
        setIsAddingItem(false);
        return;
      }
    }

    const itemToAdd = {
      ...newItem,
      id: Date.now().toString(),
      qty: Number(newItem.qty) || 0,
      price: Number(newItem.price),
      purchasePrice: Number(newItem.purchasePrice) || 0
    };
    setItems((prev: any) => [...prev, itemToAdd]);
    addItem(itemToAdd);
    setIsAddingItem(false);
    setNewItem({ name: '', qty: '', price: '', purchasePrice: '', barcode: '', category: 'عام', notes: '', images: [] });
    addNotification("تمت الإضافة", "تم إضافة الصنف الجديد للمخزن تلقائياً", "success");
  };

  const handleAddNewCustomer = () => {
    if (!newCustomer.name) return;
    const customerToAdd = {
      ...newCustomer,
      id: Date.now().toString()
    };
    setCustomers((prev: any) => [...prev, customerToAdd]);
    setCustomer(customerToAdd.name);
    setIsAddingCustomer(false);
    setNewCustomer({ name: '', phone: '', address: '', type: 'customer' });
    addNotification("تمت الإضافة", "تم إضافة العميل الجديد للدليل", "success");
  };

  return (
    <div className="space-y-6">
      <div 
        className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/50 backdrop-blur-sm p-4 rounded-[2rem] border border-white shadow-sm"
        style={{ borderWidth: '10px', backgroundColor: '#ffffff', borderStyle: 'none', fontWeight: 'normal' }}
      >
        <div className="flex items-center gap-4">
          <Button 
            variant="secondary" 
            onClick={handleBack} 
            className="w-12 h-12 p-0 rounded-2xl shadow-sm border-gray-100 shrink-0"
            style={{ color: '#000000', borderColor: '#000000', backgroundColor: '#ffffff' }}
          >
            <ChevronRight size={20} />
          </Button>
          <div>
            <h2 className="text-xl font-bold text-slate-800 leading-tight">
              {isReturn ? 'مرتجع بيع' : (initialInvoice ? 'تعديل الفاتورة' : 'فاتورة جديدة')}
            </h2>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">تجهيز وإصدار الفاتورة</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            variant="secondary" 
            onClick={handleOpenPrintPreview}
            className="h-11 px-4 rounded-xl text-sm border-gray-200 bg-white"
            style={{ borderWidth: '2px' }}
          >
            <Printer size={18} /> <span className="hidden sm:inline">طباعة</span>
          </Button>
          <Button 
            variant="primary" 
            onClick={handleSave}
            disabled={invoiceItems.length === 0}
            className="h-11 px-6 rounded-xl text-sm shadow-indigo-100"
            style={{ borderWidth: '2px' }}
          >
            <Save size={18} /> <span className="hidden sm:inline">حفظ الفاتورة</span>
          </Button>
        </div>
      </div>

      <Modal 
        isOpen={isPrintPreviewOpen && !!previewInvoice} 
        onClose={() => setIsPrintPreviewOpen(false)} 
        title="معاينة الفاتورة قبل الطباعة"
        maxWidth="max-w-[460px]"
      >
        <div className="space-y-6">
          <div className="bg-slate-50 p-4 md:p-8 rounded-3xl overflow-hidden flex justify-center max-h-[70vh] overflow-y-auto">
            <div 
              className="transform scale-[0.85] md:scale-100 origin-top shadow-[0_20px_50px_rgba(0,0,0,0.1)]"
              style={{ padding: '0px', width: '380px' }}
              dangerouslySetInnerHTML={{ __html: previewInvoice ? getInvoiceHTML(previewInvoice, isReturn ? 'مرتجع' : 'بيع', companyInfo) : '' }}
            />
          </div>
          
          <div className="flex flex-col gap-3">
            <Button 
              variant="success" 
              className="w-full py-5 text-xl flex items-center justify-center gap-3 shadow-lg"
              onClick={handleSaveAndPrint}
            >
              <Bluetooth size={24} /> حفظ وطباعة الفاتورة
            </Button>
            <Button 
              variant="secondary" 
              className="w-full py-4 font-bold border-rose-200 text-rose-600 hover:bg-rose-50"
              onClick={() => setIsPrintPreviewOpen(false)}
            >
              إلغاء التعديلات والرجوع
            </Button>
          </div>
        </div>
      </Modal>

      <div className="grid grid-cols-1 gap-10 pb-32">
        <div className="space-y-8">
          {/* Customer & Search */}
          <Card className="space-y-6 border-gray-100 shadow-xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3 relative">
                <label className="font-bold text-slate-700 text-lg flex items-center gap-2">
                  <UserPlus size={26} className="text-indigo-600" /> العميل
                </label>
                <div className="relative">
                  <Input 
                    placeholder="اسم العميل أو رقم الهاتف..." 
                    value={customer}
                    onChange={(e: any) => {
                      setCustomer(e.target.value);
                      setShowCustomerDropdown(true);
                    }}
                    onFocus={() => setShowCustomerDropdown(true)}
                    showSearch={true}
                    showVoice={true}
                    onVoiceResult={(text: string) => {
                      setCustomer(text);
                      setShowCustomerDropdown(true);
                    }}
                  />
                  {showCustomerDropdown && (
                    <div className="absolute z-50 w-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-2xl max-h-60 overflow-y-auto">
                      {filteredCustomers.map((c: any, idx: number) => (
                        <button
                           key={c.id || `customer-dropdown-${idx}`}
                          type="button"
                          className="w-full text-right p-4 hover:bg-slate-50 font-bold text-lg border-b border-gray-50 last:border-0 transition-colors text-slate-700"
                          onClick={() => {
                            setCustomer(c.name);
                            setShowCustomerDropdown(false);
                          }}
                        >
                          {c.name} {c.phone && <span className="text-xs text-slate-400 font-medium">({c.phone})</span>}
                        </button>
                      ))}
                      {customer && !customers.some((c: any) => c.name === customer) && (
                        <button
                          key="add-new-customer-dropdown-btn"
                          type="button"
                          className="w-full text-right p-4 bg-emerald-50 hover:bg-emerald-100 font-bold text-lg text-emerald-700 flex items-center justify-between transition-colors"
                          onClick={() => {
                            setNewCustomer({ ...newCustomer, name: customer });
                            setIsAddingCustomer(true);
                            setShowCustomerDropdown(false);
                          }}
                        >
                          <span className="font-bold">تسجيل "{customer}" كعميل جديد</span>
                          <Plus size={20} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-3 relative">
                <label className="font-bold text-slate-700 text-lg flex items-center gap-2">
                  <Package size={20} className="text-indigo-600" /> إضافة منتجات
                </label>
                <div className="relative">
                  <Input 
                    placeholder="ابحث بالاسم أو الباركود..." 
                    className="pr-12" 
                    value={searchTerm}
                    onChange={(e: any) => {
                      setSearchTerm(e.target.value);
                      setShowItemDropdown(true);
                    }}
                    onFocus={() => setShowItemDropdown(true)}
                    showSearch={true}
                    showVoice={true}
                    onVoiceResult={(text: string) => {
                      setSearchTerm(text);
                      setShowItemDropdown(true);
                    }}
                    showScanner={true}
                    onScanClick={startScanner}
                  />
                  <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                  
                  {showItemDropdown && (
                    <div className="absolute z-50 w-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-2xl max-h-64 overflow-y-auto divide-y divide-gray-100">
                      {filteredItems.slice(0, 50).map((item: any, idx: number) => (
                        <button
                          key={item.id || `item-dropdown-${idx}`}
                          onClick={() => addItem(item)}
                          className="w-full p-4 hover:bg-slate-50 transition-colors text-right flex justify-between items-center group"
                        >
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800" style={{ fontSize: '24px' }}>{item.name}</span>
                            <span className="font-bold text-indigo-500" style={{ fontSize: '18px' }}>المتوفر: {item.qty}</span>
                          </div>
                          <div className="text-right flex flex-col items-end">
                            <span className="font-bold text-emerald-600" style={{ fontSize: '15px', color: '#53575e' }}>{item.price}</span>
                            <span className="font-bold" style={{ fontSize: '15px' }}>جنيه</span>
                          </div>
                        </button>
                      ))}
                      {searchTerm && !items.some((i: any) => i.name === searchTerm || i.barcode === searchTerm) && (
                        <button
                          key="add-new-item-dropdown-btn"
                          type="button"
                          className="w-full text-right p-4 bg-emerald-50 hover:bg-emerald-100 font-bold text-lg text-emerald-700 flex items-center justify-between transition-colors"
                          onClick={() => {
                            setNewItem({ ...newItem, name: searchTerm });
                            setIsAddingItem(true);
                            setShowItemDropdown(false);
                          }}
                        >
                          <span className="font-bold">تسجيل "{searchTerm}" كصنف جديد</span>
                          <Plus size={20} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <label className="font-bold text-slate-700 text-lg flex items-center gap-2">
                <FileText size={20} className="text-indigo-600" /> ملاحظات الفاتورة
              </label>
              <textarea 
                placeholder="اكتب أي ملاحظات إضافية هنا..."
                className="w-full p-4 rounded-xl border border-gray-200 font-bold text-slate-800 focus:bg-white focus:border-indigo-500 outline-none min-h-[100px] transition-all bg-gray-50/50 shadow-sm"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </Card>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-2xl font-black text-slate-800 tracking-tight">أصناف الفاتورة</h3>
            {selectedItems.length > 0 && (
              <Button variant="danger" onClick={() => setShowBulkDeleteConfirm(true)} className="flex items-center gap-2">
                <Trash2 size={18} /> حذف المختار ({selectedItems.length})
              </Button>
            )}
          </div>
          <Card className="p-0 overflow-hidden border-gray-100 shadow-xl">
            <table className="w-full text-right" dir="rtl">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="p-4 w-10">
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 accent-indigo-600 cursor-pointer rounded-lg"
                      checked={selectedItems.length === invoiceItems.length && invoiceItems.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedItems(invoiceItems.map(i => i.id));
                        } else {
                          setSelectedItems([]);
                        }
                      }}
                    />
                  </th>
                  <th className="p-4 font-bold uppercase tracking-widest text-[10px]">المنتج</th>
                  <th className="p-4 font-bold uppercase tracking-widest text-[10px] text-center">الكمية</th>
                  <th className="p-4 font-bold uppercase tracking-widest text-[10px] text-center">السعر</th>
                  <th className="p-4 font-bold uppercase tracking-widest text-[10px] text-center">الإجمالي</th>
                  <th className="p-4 w-[178px]"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 italic">
                {invoiceItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-16 text-center text-slate-300 font-bold italic text-xl">
                      سلة المبيعات فارغة
                    </td>
                  </tr>
                ) : (
                  invoiceItems.map((item, idx) => (
                    <tr 
                      key={item.id || `invoice-item-${idx}`} 
                      className={`hover:bg-slate-50 cursor-pointer transition-colors ${selectedItems.includes(item.id) ? 'bg-indigo-50/50' : ''}`}
                      onClick={() => handleEditItem(item)}
                    >
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <input 
                          type="checkbox" 
                          className="w-5 h-5 accent-indigo-600 cursor-pointer rounded-lg"
                          checked={selectedItems.includes(item.id)}
                          onChange={() => toggleSelectItem(item.id)}
                        />
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800">{item.name}</span>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowPurchasePrices(prev => ({ ...prev, [item.id]: !prev[item.id] }));
                              }}
                              className={`p-1.5 rounded-lg transition-all ${showPurchasePrices[item.id] ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-800 hover:bg-slate-100'}`}
                              title="عرض سعر الشراء"
                            >
                              <Eye size={16} />
                            </button>
                            {/* Pricing Alert */}
                            {item.price < (item.purchasePrice || 0) && (
                               <div className="flex items-center gap-1 text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                                  <AlertTriangle size={12} strokeWidth={3} />
                                  <span className="text-[10px] font-black uppercase tracking-tighter">خسـارة</span>
                               </div>
                            )}
                          </div>
                          {showPurchasePrices[item.id] && (
                            <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg w-fit mt-1">
                              سعر الشراء: {item.purchasePrice || 0} ج.م
                            </span>
                          )}
                          {item.notes && <span className="text-xs text-slate-400 font-medium">{item.notes}</span>}
                        </div>
                      </td>
                      <td className="p-4 text-center font-bold text-lg text-slate-600" style={{ color: '#000000' }}>
                        {item.qty}
                      </td>
                      <td className="p-4 text-center font-bold text-lg text-slate-700">
                        <span style={{ fontSize: '20px' }}>{(item.price || 0).toLocaleString()}</span>
                      </td>
                      <td className="p-4 text-center font-bold text-xl text-emerald-600">
                        {((item.price || 0) * (item.qty || 0)).toLocaleString()}
                      </td>
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2">
                          <button onClick={() => removeItem(item.id)} className="text-rose-500 hover:bg-rose-50 p-2.5 rounded-xl transition-all">
                            <Trash2 size={20} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>

          <div className="mt-8 mb-24" style={{ height: '245px' }}>
            <Card className="p-6 md:p-8 bg-slate-900 border-transparent shadow-2xl rounded-[40px] text-white h-full">
              <div className="flex flex-col lg:flex-row items-center gap-12 h-full">
                {/* Totals Section - Aligned Right */}
                <div className="flex flex-wrap items-center justify-end gap-6 flex-1 w-full order-1 lg:order-2">
                  {/* Total Final */}
                  <div 
                    className="flex flex-col items-end justify-center px-10 py-6 bg-white/10 backdrop-blur-md border border-white/20 rounded-[32px]"
                    style={{ color: '#000000', fontSize: '19px', borderColor: '#000000', width: '220px', height: '95px' }}
                  >
                    <span className="font-black uppercase tracking-[0.3em] mb-2" style={{ fontSize: '15px', color: 'inherit' }}>الصافي النهائي</span>
                    <span className="font-black text-4xl tracking-tighter" style={{ color: '#000000' }}>
                      {(total || 0).toLocaleString()} <span className="text-sm opacity-50" style={{ color: 'inherit' }}>ج.م</span>
                    </span>
                  </div>

                  {paymentType === 'credit' && (
                    <>
                      {/* Remaining */}
                      <div className="flex flex-col items-end justify-center px-8 py-5 border border-rose-500/30 bg-rose-500/10 rounded-[28px] min-w-[160px]" style={{ height: '95px', borderColor: '#000000' }}>
                        <span className="font-black text-[10px] text-rose-400 uppercase tracking-widest mb-1">المتبقي</span>
                        <span className="font-black text-2xl text-rose-400 tracking-tighter">
                          {(remainingAmount || 0).toLocaleString()}
                        </span>
                      </div>

                      {/* Paid */}
                      <div className="flex flex-col items-end justify-center px-8 py-5 border border-emerald-500/30 bg-emerald-500/10 rounded-[28px] min-w-[160px]" style={{ height: '95px', borderColor: '#000000' }}>
                        <span className="font-black text-[10px] text-emerald-400 uppercase tracking-widest mb-1">المدفوع</span>
                        <div className="w-full flex items-center justify-end">
                          <Input 
                            type="number" 
                            className="h-8 text-right font-black text-emerald-400 border-none bg-transparent focus:ring-0 p-0 w-32 text-2xl" 
                            placeholder="0" 
                            value={paidAmount}
                            onChange={(e: any) => setPaidAmount(e.target.value)}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Discount */}
                  <div 
                    className="flex flex-col items-end justify-center px-8 py-5 border border-white/10 rounded-[28px]"
                    style={{ width: '220px', color: '#000000', borderStyle: 'solid', borderColor: '#000000', height: '95px' }}
                  >
                    <span className="font-black text-[10px] text-slate-400 uppercase tracking-widest mb-1" style={{ fontSize: '15px', color: 'inherit' }}>الخصم</span>
                    <div className="w-full flex items-center justify-end">
                      <Input 
                        type="number" 
                        className="h-8 text-right font-black text-white border-none bg-transparent focus:ring-0 p-0 w-24 text-2xl" 
                        style={{ color: '#000000' }}
                        placeholder="0" 
                        value={discount}
                        onChange={(e: any) => setDiscount(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Subtotal */}
                  <div 
                    className="flex flex-col items-end justify-center px-8 py-5 border border-white/10 rounded-[28px]"
                    style={{ borderColor: '#000000', height: '95px', color: '#000000', width: '196.594px' }}
                  >
                    <span className="font-black text-[10px] text-slate-400 uppercase tracking-widest mb-1" style={{ fontSize: '15px', color: 'inherit' }}>الإجمالي الفرعي</span>
                    <span className="font-black text-2xl text-slate-300 tracking-tighter" style={{ color: 'inherit', fontSize: '27px' }}>
                      {(subtotal || 0).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Info Section - Aligned Left */}
                <div className="flex items-center gap-6 order-2 lg:order-1 shrink-0" style={{ paddingLeft: '0px', marginLeft: '0px', borderWeight: '0px' }}>
                   <div className="w-16 h-16 rounded-full bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30">
                      <Tag size={32} className="text-indigo-400" />
                   </div>
                   <div>
                      <p className="font-bold text-white text-lg" style={{ color: '#000000' }}>تجهيز الفاتورة</p>
                      <p className="text-slate-400 text-xs">تأكد من مراجعة الأصناف قبل الحفظ</p>
                   </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>

      <Modal
        isOpen={isScanning}
        onClose={stopScanner}
        title="مسح باركود الصنف"
      >
        <div className="space-y-6">
          <div id="scanner-container" className="w-full aspect-square bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border-4 border-slate-800"></div>
          <p className="text-center font-bold text-slate-500">وجه الكاميرا نحو الباركود لإضافته للفاتورة</p>
          <Button variant="secondary" className="w-full py-4 rounded-2xl" onClick={stopScanner}>إلغاء</Button>
        </div>
      </Modal>

      {/* Edit Item Modal */}
      <Modal 
        isOpen={!!editingItem} 
        onClose={() => setEditingItem(null)} 
        title={`تعديل: ${editingItem?.name}`}
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="font-bold text-slate-600 text-sm">الكمية</label>
              <Input 
                type="number" 
                value={editModalData.qty ?? 0}
                onChange={(e: any) => setEditModalData({ ...editModalData, qty: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <label className="font-bold text-slate-600 text-sm">السعر</label>
              <Input 
                type="number" 
                value={editModalData.price ?? 0}
                onChange={(e: any) => setEditModalData({ ...editModalData, price: parseFloat(e.target.value) || 0 })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="font-bold text-slate-600 text-sm italic">الإجمالي (تعديل الإجمالي يغير السعر تلقائياً)</label>
            <Input 
              type="number" 
              value={(editModalData.qty * editModalData.price).toFixed(2)}
              onChange={(e: any) => {
                const newTotal = parseFloat(e.target.value) || 0;
                const newPrice = editModalData.qty > 0 ? newTotal / editModalData.qty : 0;
                setEditModalData({ ...editModalData, price: newPrice });
              }}
              className="bg-emerald-50 border-emerald-200 font-black text-emerald-700 text-2xl text-center"
            />
          </div>
          <div className="space-y-2">
            <label className="font-bold text-slate-600 text-sm">ملاحظات</label>
            <Input 
              placeholder="أضف ملاحظات لهذا الصنف..." 
              value={editModalData.notes}
              onChange={(e: any) => setEditModalData({ ...editModalData, notes: e.target.value })}
            />
          </div>
          <Button variant="success" className="w-full py-5 text-xl rounded-2xl shadow-lg" onClick={saveEditItem}>
            حفظ التعديلات
          </Button>
        </div>
      </Modal>

      {/* Add New Item Modal */}
      <Modal isOpen={isAddingItem} onClose={() => setIsAddingItem(false)} title="إضافة صنف جديد للمخزن">
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="font-black text-sm">اسم الصنف</label>
            <Input 
              placeholder="  " 
              value={newItem.name}
              onChange={(e: any) => setNewItem({...newItem, name: e.target.value})}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="font-black text-sm">سعر البيع</label>
              <Input 
                type="number" 
                placeholder="سعر البيع..." 
                value={newItem.price}
                onChange={(e: any) => setNewItem({...newItem, price: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="font-black text-sm">سعر الشراء</label>
              <Input 
                type="number" 
                placeholder="سعر الشراء..." 
                value={newItem.purchasePrice}
                onChange={(e: any) => setNewItem({...newItem, purchasePrice: e.target.value})}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="font-black text-sm">الكمية الافتتاحية</label>
              <Input 
                type="number" 
                placeholder="0" 
                value={newItem.qty}
                onChange={(e: any) => setNewItem({...newItem, qty: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="font-black text-sm">الباركود (اختياري)</label>
              <Input 
                placeholder="الباركود..." 
                value={newItem.barcode}
                onChange={(e: any) => setNewItem({...newItem, barcode: e.target.value})}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="font-black text-sm">ملاحظات</label>
            <Input 
              placeholder="أضف ملاحظات هنا..." 
              value={newItem.notes}
              onChange={(e: any) => setNewItem({...newItem, notes: e.target.value})}
            />
          </div>
          <Button variant="success" className="w-full py-4 text-xl flex items-center justify-center gap-2" onClick={handleAddNewItem}>
            <Save size={24} />
          </Button>
        </div>
      </Modal>

      {/* Add New Customer Modal */}
      <Modal isOpen={isAddingCustomer} onClose={() => setIsAddingCustomer(false)} title="إضافة عميل جديد للدليل">
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="font-black text-sm">اسم العميل</label>
            <Input 
              placeholder="الاسم بالكامل..." 
              value={newCustomer.name}
              onChange={(e: any) => setNewCustomer({...newCustomer, name: e.target.value})}
            />
          </div>
          <div className="space-y-2">
            <label className="font-black text-sm">رقم الهاتف</label>
            <Input 
              placeholder="رقم الهاتف..." 
              value={newCustomer.phone}
              onChange={(e: any) => setNewCustomer({...newCustomer, phone: e.target.value})}
            />
          </div>
          <div className="space-y-2">
            <label className="font-black text-sm">العنوان</label>
            <Input 
              placeholder="العنوان..." 
              value={newCustomer.address}
              onChange={(e: any) => setNewCustomer({...newCustomer, address: e.target.value})}
            />
          </div>
          <Button variant="success" className="w-full py-4 text-xl flex items-center justify-center gap-2" onClick={handleAddNewCustomer}>
            <Save size={24} />
          </Button>
        </div>
      </Modal>

      {/* Backdrop for dropdowns */}
      {(showItemDropdown || showCustomerDropdown) && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => {
            setShowItemDropdown(false);
            setShowCustomerDropdown(false);
          }}
        />
      )}
      <ConfirmModal 
        isOpen={showBulkDeleteConfirm}
        onClose={() => setShowBulkDeleteConfirm(false)}
        onConfirm={deleteSelected}
        title="تأكيد الحذف الجماعي"
        message={`هل أنت متأكد من حذف ${selectedItems.length} أصناف من الفاتورة؟`}
      />
    </div>
  );
}

