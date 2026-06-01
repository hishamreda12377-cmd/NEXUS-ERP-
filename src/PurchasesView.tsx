import React, { useState, useEffect, useRef } from 'react';
import { ShoppingCart, Plus, Minus, Filter, Trash2, Printer, ChevronRight, Search, UserPlus, Package, Calculator, FileText, X, AlertTriangle, Download, ChevronUp, ChevronDown, Eye, MoreVertical, Share2, Camera, ShoppingBag, RotateCcw, Banknote, Users, Save, Bluetooth, BluetoothOff, Calendar } from 'lucide-react';
import { Card, Button, Input, Badge, Modal, ConfirmModal, ThreeDotsMenu, DateFilter } from './BrutalUI';
import { motion, AnimatePresence } from 'motion/react';
import { useNotifications } from './NotificationProvider';
import { exportToPDF } from './lib/pdfExport';
import { printReceipt, generateInvoiceImage, generateInvoicePDF, getInvoiceHTML } from './lib/printer';
import * as printerService from './services/printerService';
import { playAddItemSound } from './lib/sounds';

export const PurchasesView = ({ 
  items, setItems, purchases = [], setPurchases, suppliers = [], setSuppliers, companyInfo,
  externalShowAdd = false, onExternalShowAddClose,
  viewPurchaseId, onViewPurchaseClose,
  onDeletePurchase
}: any) => {
  const [showNewPurchase, setShowNewPurchase] = useState(false);

  React.useEffect(() => {
    if (externalShowAdd) {
      setEditingPurchase(null);
      setShowNewPurchase(true);
      if (onExternalShowAddClose) onExternalShowAddClose();
    }
  }, [externalShowAdd]);

  React.useEffect(() => {
    if (viewPurchaseId) {
      const p = purchases.find((i: any) => i.id === viewPurchaseId);
      if (p) {
        setEditingPurchase(p);
        setShowNewPurchase(true);
      }
      if (onViewPurchaseClose) onViewPurchaseClose();
    }
  }, [viewPurchaseId, purchases]);
  const [editingPurchase, setEditingPurchase] = useState<any>(null);
  const [purchaseToDelete, setPurchaseToDelete] = useState<any>(null);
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

  const handleBluetoothPrint = async (purchase: any) => {
    if (!printerService.isPrinterConnected()) {
      addNotification("تنبيه", "يرجى توصيل طابعة البلوتوث أولاً", "warning");
      return;
    }

    setIsPrinting(true);
    try {
      addNotification("جاري الطباعة", "يتم الآن إرسال البيانات للطابعة...", "info");
      await printerService.printInvoice(purchase, companyInfo, 'purchase');
      addNotification("نجاح", "تمت عملية الطباعة بنجاح", "success");
    } catch (error: any) {
      addNotification("خطأ في الطباعة", error.message || "حدث خطأ أثناء الاتصال بالطابعة", "error");
    } finally {
      setIsPrinting(false);
    }
  };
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
    const headers = ['رقم الفاتورة', 'المورد', 'التاريخ', 'الإجمالي'];
    const data = purchases.map((p: any) => [
      `#${p.id}`,
      p.supplier || 'مورد عام',
      p.date,
      `${(p.total || 0).toLocaleString()} ج.م`
    ]);
    
    await exportToPDF('تقرير المشتريات', headers, data, 'purchases_report');
    addNotification("نجاح", "تم تصدير تقرير المشتريات بنجاح", "success");
  };

  const handleAddPurchase = (newPurchase: any) => {
    let updatedItems = [...items];

    if (editingPurchase) {
      // 1. Undo stock impact of the old purchase version
      editingPurchase.items.forEach((oldItem: any) => {
        updatedItems = updatedItems.map((item: any) => {
          if (item.id === oldItem.id) {
            // If old was return: it subtracted stock, so we add it back.
            // If old was purchase: it added stock, so we subtract it back.
            const reversalChange = editingPurchase.isReturn ? oldItem.qty : -oldItem.qty;
            return { ...item, qty: Math.max(0, (item.qty || 0) + reversalChange) };
          }
          return item;
        });
      });
      
      // 2. Apply stock impact of the new purchase version
      newPurchase.items.forEach((newItem: any) => {
        updatedItems = updatedItems.map((item: any) => {
          if (item.id === newItem.id) {
            // If new is return: we subtract stock. If new is purchase: we add stock.
            const newImpact = newPurchase.isReturn ? -newItem.qty : newItem.qty;
            const oldQty = Math.max(0, item.qty || 0);
            const oldCost = item.purchasePrice || 0;
            const newQtyValue = newItem.qty;
            const newCost = newItem.cost;
            
            let finalQty = Math.max(0, oldQty + newImpact);
            let updatedCost = oldCost;

            if (!newPurchase.isReturn) {
              // Only update average cost if it's a purchase (not a return)
              if (oldQty <= 0) {
                updatedCost = newCost;
              } else {
                updatedCost = (oldQty * oldCost + newQtyValue * newCost) / (oldQty + newQtyValue);
              }
            }

            return { 
              ...item, 
              qty: finalQty, 
              purchasePrice: updatedCost,
              lastPurchasePrice: newCost
            };
          }
          return item;
        });
      });

      setPurchases((prev: any) => prev.map((p: any) => p.id === newPurchase.id ? newPurchase : p));
      setEditingPurchase(null);
    } else {
      // New purchase: handle quantity with return logic
      // Sequential IDs
      const maxId = purchases.reduce((max: number, p: any) => Math.max(max, parseInt(p.id) || 0), 0);
      newPurchase.id = (maxId + 1).toString();

      setPurchases((prev: any) => [newPurchase, ...prev]);
    }

    setItems((prev: any) => {
      let updatedItems = [...prev];

      if (editingPurchase) {
        // 1. Undo stock impact of the old purchase version
        editingPurchase.items.forEach((oldItem: any) => {
          updatedItems = updatedItems.map((item: any) => {
            if (item.id === oldItem.id) {
              // If old was return: it subtracted stock, so we add it back.
              // If old was purchase: it added stock, so we subtract it back.
              const reversalChange = editingPurchase.isReturn ? oldItem.qty : -oldItem.qty;
              return { ...item, qty: Math.max(0, (item.qty || 0) + reversalChange) };
            }
            return item;
          });
        });
      }
      
      // 2. Apply stock impact of the new purchase version
      newPurchase.items.forEach((newItem: any) => {
        updatedItems = updatedItems.map((item: any) => {
          if (item.id === newItem.id) {
            // If new is return: we subtract stock. If new is purchase: we add stock.
            const newImpact = newPurchase.isReturn ? -newItem.qty : newItem.qty;
            const oldQty = Math.max(0, item.qty || 0);
            const oldCost = item.purchasePrice || 0;
            const newQtyValue = newItem.qty;
            const newCost = newItem.cost;
            
            let finalQty = Math.max(0, oldQty + newImpact);
            let updatedCost = oldCost;

            if (!newPurchase.isReturn) {
              // Only update average cost if it's a purchase (not a return)
              if (oldQty <= 0) {
                updatedCost = newCost;
              } else {
                updatedCost = (oldQty * oldCost + newQtyValue * newCost) / (oldQty + newQtyValue);
              }
            }

            return { 
              ...item, 
              qty: finalQty, 
              purchasePrice: updatedCost,
              lastPurchasePrice: newCost
            };
          }
          return item;
        });
      });
      return updatedItems;
    });

    setShowNewPurchase(false);
    addNotification(editingPurchase ? "تم التعديل" : "تم تسجيل الشراء", editingPurchase ? "تم تعديل فاتورة الشراء بنجاح" : "تم تحديث المخزون بنجاح", "success");
  };

  const handleExportSinglePurchasePDF = async (pur: any) => {
    await generateInvoicePDF(pur, 'شراء', companyInfo);
    addNotification("نجاح", "تم تصدير الفاتورة PDF بنجاح", "success");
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
      element.innerHTML = (getInvoiceHTML as any)(inv, 'شراء', companyInfo);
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
      const file = new File([blob], `purchase-${inv.id}.jpg`, { type: 'image/jpeg' });

      if (navigator.share) {
        await navigator.share({
          files: [file],
          title: `فاتورة شراء #${inv.id}`,
          text: `فاتورة شراء من ${companyInfo?.name || 'نظام المشتريات'}`
        });
      } else {
        const link = document.createElement('a');
        link.download = `purchase-${inv.id}.jpg`;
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

  const handleShareJPG = async (purchaseId: string) => {
    const pur = purchases.find((p: any) => p.id === purchaseId);
    if (!pur) return;
    handleShareInvoiceImage(pur);
  };

  const parseDate = (dateStr: string) => {
    if (!dateStr) return new Date(0);
    // Handle Arabic digits
    const westernDigits = dateStr.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
    
    // Check for ISO format
    if (westernDigits.includes('T')) {
      const d = new Date(westernDigits);
      if (!isNaN(d.getTime())) return d;
    }

    // Try DD/MM/YYYY
    const parts = westernDigits.split(/[/.-]/);
    if (parts.length === 3) {
      const p1 = parseInt(parts[0]);
      const p2 = parseInt(parts[1]);
      const p3 = parseInt(parts[2]);
      
      // YYYY-MM-DD
      if (p1 > 1000) return new Date(p1, p2 - 1, p3);
      // DD/MM/YYYY
      if (p3 > 1000) return new Date(p3, p2 - 1, p1);
    }
    
    const d = new Date(westernDigits);
    return isNaN(d.getTime()) ? new Date(0) : d;
  };

  const filteredPurchases = (purchases || []).filter((pur: any) => {
    if (!pur) return false;

    // Date Filtering
    if (dateFilter !== 'all') {
      const purDate = parseDate(pur.date);
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      if (dateFilter === 'today') {
        if (purDate.getTime() !== now.getTime()) return false;
      } else if (dateFilter === 'yesterday') {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        if (purDate.getTime() !== yesterday.getTime()) return false;
      } else if (dateFilter === 'month') {
        if (purDate.getMonth() !== now.getMonth() || purDate.getFullYear() !== now.getFullYear()) return false;
      } else if (dateFilter === 'custom') {
        if (customDateRange.start) {
          const start = new Date(customDateRange.start);
          start.setHours(0, 0, 0, 0);
          if (purDate < start) return false;
        }
        if (customDateRange.end) {
          const end = new Date(customDateRange.end);
          end.setHours(23, 59, 59, 999);
          if (purDate > end) return false;
        }
      }
    }

    const searchStr = (query || '').toLowerCase();
    const idMatch = pur.id?.toString().toLowerCase().includes(searchStr);
    const supplierMatch = (pur.supplier || 'مورد عام').toLowerCase().includes(searchStr);
    const dateMatch = pur.date?.toLowerCase().includes(searchStr);
    return idMatch || supplierMatch || dateMatch;
  }).sort((a: any, b: any) => {
    if (!sortConfig.key || !sortConfig.direction) {
      const aId = parseInt(a.id) || 0;
      const bId = parseInt(b.id) || 0;
      return bId - aId;
    }
    
    let aValue = a[sortConfig.key];
    let bValue = b[sortConfig.key];

    if (sortConfig.key === 'id' || sortConfig.key === 'total') {
      aValue = parseFloat(aValue) || 0;
      bValue = parseFloat(bValue) || 0;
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

  const handleDeletePurchase = () => {
    if (!purchaseToDelete) return;
    if (onDeletePurchase) {
      onDeletePurchase(purchaseToDelete);
    } else {
      // Manual deletion with stock reversal
      setItems((prevItems: any) => {
        let updatedItems = [...prevItems];
        purchaseToDelete.items.forEach((oldItem: any) => {
          updatedItems = updatedItems.map((item: any) => {
            if (item.id === oldItem.id) {
              // Reverse impact: Purchase adds stock -> we SUBTRACT it back. Return subtracts stock -> we ADD it back.
              const reversalChange = purchaseToDelete.isReturn ? oldItem.qty : -oldItem.qty;
              return { ...item, qty: Math.max(0, (item.qty || 0) + reversalChange) };
            }
            return item;
          });
        });
        return updatedItems;
      });

      setPurchases((prev: any) => prev.filter((p: any) => p.id !== purchaseToDelete.id));
      addNotification("تم الحذف", "تم حذف فاتورة الشراء وتحديث المخزون بنجاح", "info");
    }
    setPurchaseToDelete(null);
  };

  const stats = React.useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const todayPurchases = purchases.filter((p: any) => {
      const d = parseDate(p.date);
      return d.getTime() === today.getTime();
    });
    
    const todaySpend = todayPurchases.reduce((acc: number, p: any) => acc + (p.total || 0), 0);
    const totalSpend = filteredPurchases.reduce((acc: number, p: any) => acc + (p.total || 0), 0);
    
    return {
      todaySpend,
      todayCount: todayPurchases.length,
      totalCount: filteredPurchases.length,
      totalSpend
    };
  }, [purchases, filteredPurchases]);

  if (showNewPurchase || editingPurchase) return (
    <NewPurchaseView 
      onBack={() => { setShowNewPurchase(false); setEditingPurchase(null); }} 
      onSave={handleAddPurchase} 
      items={items} 
      setItems={setItems}
      suppliers={suppliers}
      setSuppliers={setSuppliers}
      initialPurchase={editingPurchase} 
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
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">سجل المشتريات</h2>
            <p className="text-slate-500 mt-1">عرض وإدارة فواتير الشراء وتوريد المخزون</p>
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

            <Button onClick={() => setShowNewPurchase(true)} className="rounded-xl px-5 py-2.5 text-sm h-auto shadow-sm">
              <Plus size={18} /> فاتورة شراء جديدة
            </Button>
          </div>
        </div>

        {/* Stats Summary Bento */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-4 bg-white border-transparent shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">مشتريات اليوم</span>
            <div className="flex items-end gap-2 mt-1">
              <span className="text-2xl font-bold text-slate-900 tracking-tighter">{stats.todaySpend.toLocaleString()}</span>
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
              <span className="text-2xl font-bold tracking-tighter text-orange-300">{stats.totalSpend.toLocaleString()}</span>
              <span className="text-xs font-medium text-slate-500 pb-1">ج.م</span>
            </div>
          </Card>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 py-2">
        <div className="relative flex-1 w-full">
          <Input 
            showSearch={true}
            showVoice={true}
            onVoiceResult={(text: string) => setQuery(text)}
            onVoiceError={(err: string) => addNotification("خطأ في البحث الصوتي", err, "error")}
            placeholder="ابحث برقم الفاتورة أو المورد..." 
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
          <ThreeDotsMenu 
            options={[
              { label: 'تصدير الكل PDF', icon: FileText, onClick: handleExportPDF },
            ]}
          />
        </div>
      </div>

      <Card className="p-0 overflow-hidden border-gray-100 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right" dir="rtl">
            <thead className="bg-slate-900 text-white text-[10px] md:text-xs">
              <tr>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest cursor-pointer hover:bg-white/10 transition-colors min-w-[80px]"
                  onClick={() => handleSort('id')}
                >
                  <div className="flex items-center gap-2">
                    رقم الفاتورة
                    {sortConfig.key === 'id' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest cursor-pointer hover:bg-white/10 transition-colors min-w-[150px]"
                  onClick={() => handleSort('supplier')}
                >
                  <div className="flex items-center gap-2">
                    المورد
                    {sortConfig.key === 'supplier' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest cursor-pointer hover:bg-white/10 transition-colors min-w-[100px]"
                  onClick={() => handleSort('date')}
                >
                  <div className="flex items-center gap-2">
                    التاريخ
                    {sortConfig.key === 'date' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest cursor-pointer hover:bg-white/10 transition-colors min-w-[120px]"
                  onClick={() => handleSort('total')}
                >
                  <div className="flex items-center gap-2">
                    الإجمالي
                    {sortConfig.key === 'total' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />
                    )}
                  </div>
                </th>
                <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-center min-w-[80px]">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-24 text-center">
                    <div className="flex flex-col items-center gap-4 text-slate-200">
                      <ShoppingCart size={80} strokeWidth={1} />
                      <p className="font-bold text-2xl">لا توجد فواتير شراء مطابقة للبحث</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredPurchases.map((pur: any) => (
                  <tr key={pur.id} id={`purchase-row-${pur.id}`} className="hover:bg-slate-50 transition-colors group cursor-pointer" onClick={() => setEditingPurchase(pur)}>
                    <td className="p-6 font-bold text-slate-500 text-sm">#{pur.id || '---'}</td>
                    <td className="p-6">
                      <div className="flex flex-col">
                        <span className="font-bold text-lg text-slate-800">{pur.supplier || 'مورد عام'}</span>
                      </div>
                    </td>
                    <td className="p-6 font-medium text-slate-500 italic">{pur.date || '---'}</td>
                    <td className="p-6">
                      <span className="font-bold text-2xl tracking-tighter text-slate-800">
                        {(pur.total || 0).toLocaleString()}
                      </span>
                      <span className="text-xs font-bold text-slate-400 mr-1">جنيه</span>
                    </td>
                    <td className="p-6" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-center">
                        <ThreeDotsMenu 
                          align="right"
                          options={[
                            { label: 'عرض / تعديل', icon: Eye, onClick: () => setEditingPurchase(pur) },
                            { label: 'تصدير PDF', icon: FileText, onClick: () => handleExportSinglePurchasePDF(pur) },
                            { label: 'طباعة حرارية', icon: Bluetooth, onClick: () => handleBluetoothPrint(pur) },
                            { label: 'طباعة عادية', icon: Printer, onClick: () => printReceipt(pur, 'شراء', companyInfo) },
                            { label: 'مشاركة كصورة', icon: Share2, onClick: () => handleShareInvoiceImage(pur) },
                            { label: 'حذف', icon: Trash2, onClick: () => setPurchaseToDelete(pur), variant: 'danger' },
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
        isOpen={!!purchaseToDelete}
        onClose={() => setPurchaseToDelete(null)}
        onConfirm={handleDeletePurchase}
        title="تأكيد حذف فاتورة الشراء"
        message={`هل أنت متأكد من حذف فاتورة الشراء رقم #${purchaseToDelete?.id}؟ هذا الإجراء لا يمكن التراجع عنه.`}
      />
    </div>
  );
};

function NewPurchaseView({ onBack, onSave, items, setItems, suppliers, setSuppliers, initialPurchase, companyInfo, handleShareInvoiceImage, handleBluetoothPrint }: any) {
  const [purchaseItems, setPurchaseItems] = useState<any[]>(initialPurchase?.items || []);
  const [supplier, setSupplier] = useState(initialPurchase?.supplier || '');
  const [discount, setDiscount] = useState(initialPurchase?.discount || '');
  const [notes, setNotes] = useState(initialPurchase?.notes || '');
  const [paymentType, setPaymentType] = useState(initialPurchase?.paymentType || 'cash'); // 'cash' | 'credit'
  const [paidAmount, setPaidAmount] = useState(initialPurchase?.paidAmount || '');
  const [isReturn, setIsReturn] = useState(initialPurchase?.isReturn || false);
  const [purchaseDate, setPurchaseDate] = useState(() => {
    if (initialPurchase?.date) {
      const d = new Date(initialPurchase.date);
      return !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [previewPurchase, setPreviewPurchase] = useState<any>(null);

  const handleOpenPrintPreview = () => {
    const inv = {
      id: initialPurchase?.id || 'pending',
      supplier,
      items: purchaseItems,
      total,
      discount: Number(discount) || 0,
      subtotal,
      date: purchaseDate || initialPurchase?.date || new Date().toISOString(),
      paymentType,
      paidAmount: paymentType === 'cash' ? total : (Number(paidAmount) || 0),
      notes
    };
    setPreviewPurchase(inv);
    setIsPrintPreviewOpen(true);
  };

  const handleSaveAndPrint = () => {
    // 1. Save
    handleSave();
    // 2. Print
    if (handleBluetoothPrint && previewPurchase) {
      handleBluetoothPrint(previewPurchase);
    }
    setIsPrintPreviewOpen(false);
  };
  
  const [showItemDropdown, setShowItemDropdown] = useState(false);
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [isAddingSupplier, setIsAddingSupplier] = useState(false);
  
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [editModalData, setEditModalData] = useState<any>({ qty: 0, cost: 0, notes: '' });

  const [newItem, setNewItem] = useState({ name: '', qty: '', price: '', purchasePrice: '', barcode: '', category: 'عام', notes: '', images: [] });
  const [newSupplier, setNewSupplier] = useState({ name: '', phone: '', address: '', type: 'supplier' });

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

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const addItem = (item: any) => {
    playAddItemSound();
    const existing = purchaseItems.find(i => i.id === item.id);
    if (existing) {
      setPurchaseItems((prev: any) => prev.map((i: any) => i.id === item.id ? { ...i, qty: i.qty + 1 } : i));
    } else {
      setPurchaseItems((prev: any) => [...prev, { ...item, qty: 1, cost: item.purchasePrice || 0, notes: '' }]);
    }
    setSearchTerm('');
    setShowItemDropdown(false);
  };

  const handleEditItem = (item: any) => {
    setEditingItem(item);
    setEditModalData({
      qty: item.qty || 0,
      cost: item.cost || 0,
      notes: item.notes || ''
    });
  };

  const saveEditItem = () => {
    setPurchaseItems((prev: any) => prev.map((i: any) => 
      i.id === editingItem.id 
        ? { ...i, qty: editModalData.qty, cost: editModalData.cost, notes: editModalData.notes } 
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
    setPurchaseItems(prev => prev.filter(item => !selectedItems.includes(item.id)));
    setSelectedItems([]);
    setShowBulkDeleteConfirm(false);
    addNotification("تم الحذف", "تم حذف الأصناف المختارة", "info");
  };

  const updateQty = (id: string, qty: number) => {
    setPurchaseItems((prev: any) => prev.map((i: any) => i.id === id ? { ...i, qty: Math.max(0, qty) } : i));
  };

  const updateCost = (id: string, cost: number) => {
    setPurchaseItems((prev: any) => prev.map((i: any) => i.id === id ? { ...i, cost } : i));
  };

  const updateTotal = (id: string, total: number) => {
    setPurchaseItems((prev: any) => prev.map((i: any) => {
      if (i.id === id) {
        const newCost = i.qty > 0 ? total / i.qty : 0;
        return { ...i, cost: newCost };
      }
      return i;
    }));
  };

  const removeItem = (id: string) => {
    setPurchaseItems((prev: any) => prev.filter((i: any) => i.id !== id));
  };

  const subtotal = purchaseItems.reduce((acc, item) => acc + (item.cost * item.qty), 0);
  const total = subtotal - (Number(discount) || 0);
  const remainingAmount = total - (Number(paidAmount) || 0);

  const filteredItems = items.filter((item: any) => 
    (item.name?.toLowerCase().includes((searchTerm || '').toLowerCase()) || 
    item.barcode?.includes(searchTerm))
  );

  const filteredSuppliers = suppliers.filter((s: any) => 
    s.name?.toLowerCase().includes((supplier || '').toLowerCase()) ||
    s.phone?.includes(supplier)
  );

  const handleSave = () => {
    if (purchaseItems.length === 0 || !supplier) return;
    const now = new Date();
    const d = new Date(purchaseDate);
    const arabicDays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    // Recalculate dayName to match the date
    const dayName = arabicDays[d.getDay()];
    const time = initialPurchase?.time || now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

    onSave({
      id: initialPurchase?.id || 'pending',
      supplier,
      date: purchaseDate,
      dayName,
      time,
      subtotal,
      discount: Number(discount) || 0,
      total,
      paymentType,
      paidAmount: paymentType === 'cash' ? total : (Number(paidAmount) || 0),
      remainingAmount: paymentType === 'cash' ? 0 : (total - (Number(paidAmount) || 0)),
      isReturn,
      createdAt: initialPurchase?.createdAt || now.toISOString(),
      notes,
      items: purchaseItems
    });
  };

  const handleBack = () => {
    if (purchaseItems.length > 0) {
      handleSave();
    } else {
      onBack();
    }
  };

  const handleAddNewItem = () => {
    if (!newItem.name || !newItem.purchasePrice) {
      addNotification("خطأ", "يرجى إدخال اسم الصنف وسعر الشراء", "error");
      return;
    }

    // Check if barcode already exists in inventory
    if (newItem.barcode) {
      const existing = items.find((i: any) => i.barcode === newItem.barcode);
      if (existing) {
        addNotification("موجود بالفعل", "هذا الباركود مسجل مسبقاً لصنف آخر", "warning");
        const purchaseQty = Number(newItem.qty) || 1;
        setPurchaseItems((prev: any) => [...prev, { ...existing, qty: purchaseQty, cost: existing.purchasePrice, notes: '' }]);
        setIsAddingItem(false);
        return;
      }
    }

    const itemToAdd = {
      ...newItem,
      id: Date.now().toString(),
      qty: 0, // Start with 0 in inventory, purchase will add the quantity
      price: Number(newItem.price) || 0,
      purchasePrice: Number(newItem.purchasePrice)
    };
    setItems((prev: any) => [...prev, itemToAdd]);
    
    // Add to purchase with the quantity specified in the modal
    const purchaseQty = Number(newItem.qty) || 1;
    setPurchaseItems((prev: any) => [...prev, { ...itemToAdd, qty: purchaseQty, cost: itemToAdd.purchasePrice, notes: '' }]);
    
    setIsAddingItem(false);
    setNewItem({ name: '', qty: '', price: '', purchasePrice: '', barcode: '', category: 'عام', notes: '', images: [] });
    addNotification("تمت الإضافة", "تم إضافة الصنف الجديد للمخزن والفاتورة تلقائياً", "success");
  };

  const handleAddNewSupplier = () => {
    if (!newSupplier.name) return;
    const supplierToAdd = {
      ...newSupplier,
      id: Date.now().toString()
    };
    setSuppliers((prev: any) => [...prev, supplierToAdd]);
    setSupplier(supplierToAdd.name);
    setIsAddingSupplier(false);
    setNewSupplier({ name: '', phone: '', address: '', type: 'supplier' });
    addNotification("تمت الإضافة", "تم إضافة المورد الجديد للدليل", "success");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/50 backdrop-blur-sm p-4 rounded-[2rem] border border-white shadow-sm">
        <div className="flex items-center gap-4">
          <Button variant="secondary" onClick={handleBack} className="w-12 h-12 p-0 rounded-2xl shadow-sm border-gray-100 shrink-0">
            <ChevronRight size={20} />
          </Button>
          <div>
            <h2 className="text-xl font-bold text-slate-800 leading-tight">
              {isReturn ? 'مرتجع شراء' : (initialPurchase ? 'تعديل فاتورة الشراء' : 'فاتورة شراء جديدة')}
            </h2>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">تجهيز وإصدار فاتورة الموارد</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            variant="secondary" 
            onClick={() => {}} // Handle preview if needed
            className="h-11 px-4 rounded-xl text-sm border-gray-200 bg-white"
          >
            <Printer size={18} /> <span className="hidden sm:inline">طباعة</span>
          </Button>
          <Button 
            variant="primary" 
            onClick={handleSave}
            disabled={purchaseItems.length === 0}
            className="h-11 px-6 rounded-xl text-sm shadow-indigo-100"
          >
            <Save size={18} /> <span className="hidden sm:inline">حفظ الفاتورة</span>
          </Button>
        </div>
      </div>

      <Modal 
        isOpen={isPrintPreviewOpen && !!previewPurchase} 
        onClose={() => setIsPrintPreviewOpen(false)} 
        title="معاينة الفاتورة قبل الطباعة"
        maxWidth="max-w-[460px]"
      >
        <div className="space-y-6">
          <div className="bg-slate-50 p-4 md:p-8 rounded-3xl overflow-hidden flex justify-center max-h-[70vh] overflow-y-auto">
            <div 
              className="transform scale-[0.85] md:scale-100 origin-top shadow-[0_20px_50px_rgba(0,0,0,0.1)]"
              style={{ padding: '0px', width: '380px' }}
              dangerouslySetInnerHTML={{ __html: previewPurchase ? getInvoiceHTML(previewPurchase, isReturn ? 'مرتجع' : 'شراء', companyInfo) : '' }}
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
          <Card className="space-y-6 border-gray-100 shadow-xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3 relative">
                <label className="font-bold text-slate-700 text-lg flex items-center gap-2">
                  <UserPlus size={20} className="text-indigo-600" /> المورد
                </label>
                <div className="relative">
                  <Input 
                    placeholder="اسم الشركة أو المورد..." 
                    value={supplier}
                    onChange={(e: any) => {
                      setSupplier(e.target.value);
                      setShowSupplierDropdown(true);
                    }}
                    onFocus={() => setShowSupplierDropdown(true)}
                    showSearch={true}
                    showVoice={true}
                    onVoiceResult={(text: string) => {
                      setSupplier(text);
                      setShowSupplierDropdown(true);
                    }}
                  />
                  {showSupplierDropdown && (
                    <div className="absolute z-50 w-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-2xl max-h-60 overflow-y-auto">
                      {filteredSuppliers.map((s: any, idx: number) => (
                        <button
                          key={s.id || `supplier-${idx}`}
                          type="button"
                          className="w-full text-right p-4 hover:bg-slate-50 font-bold text-lg border-b border-gray-50 last:border-0 transition-colors text-slate-700"
                          onClick={() => {
                            setSupplier(s.name);
                            setShowSupplierDropdown(false);
                          }}
                        >
                          {s.name} {s.phone && <span className="text-xs text-slate-400 font-medium">({s.phone})</span>}
                        </button>
                      ))}
                      {supplier && !suppliers.some((s: any) => s.name === supplier) && (
                        <button
                          key="add-new-supplier-btn"
                          type="button"
                          className="w-full text-right p-4 bg-emerald-50 hover:bg-emerald-100 font-bold text-lg text-emerald-700 flex items-center justify-between transition-colors"
                          onClick={() => {
                            setNewSupplier({ ...newSupplier, name: supplier });
                            setIsAddingSupplier(true);
                            setShowSupplierDropdown(false);
                          }}
                        >
                          <span className="font-bold">تسجيل "{supplier}" كمورد جديد</span>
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
                            <span className="font-bold text-lg text-slate-800">{item.name}</span>
                            <span className="text-xs font-bold text-indigo-500">المتوفر: {item.qty}</span>
                          </div>
                          <div className="text-lg font-bold text-orange-600">{item.purchasePrice || 0} جنيه</div>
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

          {/* Purchase Items Table */}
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
                      checked={selectedItems.length === purchaseItems.length && purchaseItems.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedItems(purchaseItems.map(i => i.id));
                        } else {
                          setSelectedItems([]);
                        }
                      }}
                    />
                  </th>
                  <th className="p-4 font-bold uppercase tracking-widest text-[10px]">المنتج</th>
                  <th className="p-4 font-bold uppercase tracking-widest text-[10px] text-center">الكمية</th>
                  <th className="p-4 font-bold uppercase tracking-widest text-[10px] text-center">تكلفة الوحدة</th>
                  <th className="p-4 font-bold uppercase tracking-widest text-[10px] text-center">الإجمالي</th>
                  <th className="p-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 italic">
                {purchaseItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-16 text-center text-slate-300 font-bold italic text-xl">
                      قائمة الشراء فارغة
                    </td>
                  </tr>
                ) : (
                  purchaseItems.map((item, idx) => (
                    <tr 
                      key={item.id || `purchase-item-${idx}`} 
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
                          <span className="font-bold text-slate-800">{item.name}</span>
                          {item.notes && <span className="text-xs text-slate-400 font-medium">{item.notes}</span>}
                        </div>
                      </td>
                      <td className="p-4 text-center font-bold text-lg text-slate-600">
                        {item.qty}
                      </td>
                      <td className="p-4 text-center font-bold text-lg text-slate-700">
                        {(item.cost || 0).toLocaleString()}
                      </td>
                      <td className="p-4 text-center font-bold text-xl text-orange-600">
                        {((item.cost || 0) * (item.qty || 0)).toLocaleString()}
                      </td>
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => removeItem(item.id)} className="text-rose-500 hover:bg-rose-50 p-2.5 rounded-xl transition-all">
                          <Trash2 size={20} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>

          {/* Summary Card */}
          <div className="mt-8 mb-24">
            <Card className="p-6 md:p-8 bg-slate-900 border-transparent shadow-2xl rounded-[40px] text-white">
              <div className="flex flex-col lg:flex-row items-center gap-12">
                {/* Totals Section - Aligned Right */}
                <div className="flex flex-wrap items-center justify-end gap-6 flex-1 w-full order-1 lg:order-2">
                  {/* Total Final */}
                  <div className="flex flex-col items-end justify-center px-10 py-6 bg-white/10 backdrop-blur-md border border-white/20 rounded-[32px] min-w-[220px]">
                    <span className="font-black text-[10px] text-emerald-300 uppercase tracking-[0.3em] mb-2">إجمالي الشراء</span>
                    <span className="font-black text-4xl text-white tracking-tighter">
                      {(total || 0).toLocaleString()} <span className="text-sm opacity-50">ج.م</span>
                    </span>
                  </div>

                  {paymentType === 'credit' && (
                    <>
                      {/* Remaining */}
                      <div className="flex flex-col items-end justify-center px-8 py-5 border border-rose-500/30 bg-rose-500/10 rounded-[28px] min-w-[160px]">
                        <span className="font-black text-[10px] text-rose-400 uppercase tracking-widest mb-1">المتبقي</span>
                        <span className="font-black text-2xl text-rose-400 tracking-tighter">
                          {(remainingAmount || 0).toLocaleString()}
                        </span>
                      </div>

                      {/* Paid */}
                      <div className="flex flex-col items-end justify-center px-8 py-5 border border-emerald-500/30 bg-emerald-500/10 rounded-[28px] min-w-[160px]">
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
                  <div className="flex flex-col items-end justify-center px-8 py-5 border border-white/10 rounded-[28px] min-w-[160px]">
                    <span className="font-black text-[10px] text-slate-400 uppercase tracking-widest mb-1">الخصم</span>
                    <div className="w-full flex items-center justify-end">
                      <Input 
                        type="number" 
                        className="h-8 text-right font-black text-white border-none bg-transparent focus:ring-0 p-0 w-24 text-2xl" 
                        placeholder="0" 
                        value={discount}
                        onChange={(e: any) => setDiscount(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Subtotal */}
                  <div className="flex flex-col items-end justify-center px-8 py-5 border border-white/10 rounded-[28px] min-w-[160px]">
                    <span className="font-black text-[10px] text-slate-400 uppercase tracking-widest mb-1">إجمالي الفاتورة</span>
                    <span className="font-black text-2xl text-slate-300 tracking-tighter">
                      {(subtotal || 0).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Info Section - Aligned Left */}
                <div className="flex items-center gap-6 order-2 lg:order-1 shrink-0">
                   <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30">
                      <ShoppingCart size={32} className="text-emerald-400" />
                   </div>
                   <div>
                      <p className="font-bold text-white text-lg">تجهيز المشتريات</p>
                      <p className="text-slate-400 text-xs">تأكد من مطابقة كمية الاستلام</p>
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
              <div className="relative">
                <Input 
                  type="number" 
                  value={editModalData.qty ?? 0}
                  onChange={(e: any) => {
                    const newQty = parseFloat(e.target.value) || 0;
                    setEditModalData({ ...editModalData, qty: newQty });
                  }}
                  className="pl-10 text-xl font-bold"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 font-bold">QTY</span>
              </div>
            </div>
            <div className="space-y-2">
              <label className="font-bold text-slate-600 text-sm">تكلفة الوحدة</label>
              <div className="relative">
                <Input 
                  type="number" 
                  value={editModalData.cost ?? 0}
                  onChange={(e: any) => {
                    const newCost = parseFloat(e.target.value) || 0;
                    setEditModalData({ ...editModalData, cost: newCost });
                  }}
                  className="pl-10 text-xl font-bold"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 font-bold">ج.م</span>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <label className="font-bold text-slate-600 text-sm">إجمالي الصنف (تعديل هذا يغير تكلفة الوحدة)</label>
            <div className="relative">
              <Input 
                type="number" 
                value={((editModalData.qty || 0) * (editModalData.cost || 0)).toFixed(2)}
                onChange={(e: any) => {
                  const newTotal = parseFloat(e.target.value) || 0;
                  const qty = editModalData.qty || 1;
                  setEditModalData({ ...editModalData, cost: Number((newTotal / qty).toFixed(2)) });
                }}
                className="bg-amber-50 font-black text-amber-700 text-3xl border-2 border-amber-200 focus:border-amber-500 pr-4 pl-12 h-16"
              />
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-amber-300">TOTAL</span>
            </div>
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
            <label className="font-bold text-slate-600 text-sm">اسم الصنف</label>
            <Input 
              placeholder="مثال: عصير جهينة 1 لتر" 
              value={newItem.name}
              onChange={(e: any) => setNewItem({...newItem, name: e.target.value})}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="font-bold text-slate-600 text-sm">سعر البيع</label>
              <Input 
                type="number" 
                placeholder="سعر البيع..." 
                value={newItem.price}
                onChange={(e: any) => setNewItem({...newItem, price: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="font-bold text-slate-600 text-sm">سعر الشراء</label>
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
              <label className="font-bold text-slate-600 text-sm">الكمية الابتدائية</label>
              <Input 
                type="number" 
                placeholder="0" 
                value={newItem.qty}
                onChange={(e: any) => setNewItem({...newItem, qty: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="font-bold text-slate-600 text-sm">الباركود (اختياري)</label>
              <Input 
                placeholder="الباركود..." 
                value={newItem.barcode}
                onChange={(e: any) => setNewItem({...newItem, barcode: e.target.value})}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="font-bold text-slate-600 text-sm">ملاحظات</label>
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

      {/* Add New Supplier Modal */}
      <Modal isOpen={isAddingSupplier} onClose={() => setIsAddingSupplier(false)} title="إضافة مورد جديد للدليل">
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="font-bold text-slate-600 text-sm">اسم المورد</label>
            <Input 
              placeholder="اسم الشركة أو المورد..." 
              value={newSupplier.name}
              onChange={(e: any) => setNewSupplier({...newSupplier, name: e.target.value})}
            />
          </div>
          <div className="space-y-2">
            <label className="font-bold text-slate-600 text-sm">رقم الهاتف</label>
            <Input 
              placeholder="رقم الهاتف..." 
              value={newSupplier.phone}
              onChange={(e: any) => setNewSupplier({...newSupplier, phone: e.target.value})}
            />
          </div>
          <div className="space-y-2">
            <label className="font-bold text-slate-600 text-sm">العنوان</label>
            <Input 
              placeholder="العنوان..." 
              value={newSupplier.address}
              onChange={(e: any) => setNewSupplier({...newSupplier, address: e.target.value})}
            />
          </div>
          <Button variant="success" className="w-full py-4 text-xl flex items-center justify-center gap-2" onClick={handleAddNewSupplier}>
            <Save size={24} />
          </Button>
        </div>
      </Modal>

      {/* Backdrop for dropdowns */}
      {(showItemDropdown || showSupplierDropdown) && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => {
            setShowItemDropdown(false);
            setShowSupplierDropdown(false);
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
