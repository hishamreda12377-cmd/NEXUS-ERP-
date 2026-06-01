import React, { useState, useEffect } from 'react';
import { ShoppingCart, Plus, Minus, Filter, Trash2, Printer, ChevronRight, Search, UserPlus, Package, Calculator, FileText, X, AlertTriangle, Download, ChevronUp, ChevronDown, Eye, MoreVertical, Share2, CheckCircle2 } from 'lucide-react';
import { Card, Button, Input, Badge, Modal, ThreeDotsMenu } from './BrutalUI';
import { motion, AnimatePresence } from 'motion/react';
import { useNotifications } from './NotificationProvider';

export const PurchaseRequestsView = ({ 
  purchaseRequests = [], setPurchaseRequests, 
  purchases, setPurchases,
  items, setItems,
  suppliers, setSuppliers,
  companyInfo,
  onDeleteRequest
}: any) => {
  const [showNewRequest, setShowNewRequest] = useState(false);
  const [editingRequest, setEditingRequest] = useState<any>(null);
  const [query, setQuery] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' | null }>({ key: '', direction: null });
  const { addNotification } = useNotifications();

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  // Sequential ID Generator
  const getNextRequestId = () => {
    if (purchaseRequests.length === 0) return 1;
    const ids = purchaseRequests.map((r: any) => Number(r.id)).filter(id => !isNaN(id));
    return ids.length > 0 ? Math.max(...ids) + 1 : 1;
  };

  const handleTransferToPurchase = (request: any) => {
    if (request.status === 'transferred') {
      addNotification("تنبيه", "هذا الطلب تم تحويله بالفعل لمشتريات", "warning");
      return;
    }

    const nextPurchaseId = purchases.length > 0 
      ? Math.max(...purchases.map((p: any) => Number(p.id)).filter(id => !isNaN(id))) + 1 
      : 1;

    // Price Averaging Logic during transfer
    let updatedItems = [...items];
    const purchaseItems = request.items.map((reqItem: any) => {
      const originalItem = items.find((i: any) => i.id === reqItem.id);
      if (originalItem) {
        const oldQty = Math.max(0, originalItem.qty || 0);
        const oldCost = originalItem.purchasePrice || 0;
        const newQty = reqItem.qty;
        const newCost = reqItem.cost || reqItem.price; // assuming cost in request
        
        const totalQty = oldQty + newQty;
        const updatedCost = totalQty > 0 
          ? (oldQty * oldCost + newQty * newCost) / totalQty 
          : newCost;

        updatedItems = updatedItems.map((ui: any) => 
          ui.id === reqItem.id ? { ...ui, qty: totalQty, purchasePrice: updatedCost, lastPurchasePrice: newCost } : ui
        );
        
        return { ...reqItem, cost: newCost };
      }
      return reqItem;
    });

    const newPurchase = {
      ...request,
      id: nextPurchaseId,
      items: purchaseItems,
      status: 'completed',
      transferredFrom: request.id,
      createdAt: new Date().toISOString()
    };

    // Update state
    setPurchases((prev: any) => [newPurchase, ...prev]);
    setItems((prevItems: any) => {
      let updatedItems = [...prevItems];
      purchaseItems.forEach((reqItem: any) => {
        updatedItems = updatedItems.map((ui: any) => 
          ui.id === reqItem.id ? { ...ui, qty: ui.qty + reqItem.qty, purchasePrice: (ui.qty * ui.purchasePrice + reqItem.qty * reqItem.cost) / (ui.qty + reqItem.qty), lastPurchasePrice: reqItem.cost } : ui
        );
      });
      return updatedItems;
    });

    // Mark request as transferred
    setPurchaseRequests((prev: any) => prev.map((r: any) => 
      r.id === request.id ? { ...r, status: 'transferred' } : r
    ));

    addNotification("نجاح", "تم تحويل طلب الشراء إلى فاتورة مشتريات وتحديث المخزون بنجاح", "success");
  };

  const filteredRequests = purchaseRequests.filter((r: any) => 
    r.supplier?.toLowerCase().includes(query.toLowerCase()) ||
    r.id?.toString().includes(query)
  ).sort((a: any, b: any) => {
    if (!sortConfig.key || !sortConfig.direction) {
      return (b.createdAt || b.id) > (a.createdAt || a.id) ? 1 : -1;
    }
    
    let aValue = a[sortConfig.key];
    let bValue = b[sortConfig.key];

    if (sortConfig.key === 'id' || sortConfig.key === 'total') {
      aValue = parseFloat(aValue) || 0;
      bValue = parseFloat(bValue) || 0;
    }

    if (sortConfig.key === 'date') {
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

  if (showNewRequest) {
    return (
      <PurchaseRequestForm 
        onBack={() => setShowNewRequest(false)}
        initialRequest={editingRequest}
        onSave={(request: any) => {
          if (editingRequest) {
            setPurchaseRequests((prev: any) => prev.map((r: any) => r.id === request.id ? request : r));
          } else {
            setPurchaseRequests((prev: any) => [request, ...prev]);
          }
          setShowNewRequest(false);
          setEditingRequest(null);
        }}
        items={items}
        suppliers={suppliers}
        nextId={getNextRequestId()}
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-5xl font-black tracking-tighter text-slate-800 uppercase italic">طلبات الشراء</h2>
          <p className="text-slate-500 font-bold">إدارة طلبات المشتريات المتوقعة وتخطيط المخزون</p>
        </div>
        <Button onClick={() => { setEditingRequest(null); setShowNewRequest(true); }} className="px-8 py-4 text-xl shadow-xl hover:shadow-2xl transition-all">
          <Plus className="ml-2" /> طلب شراء جديد
        </Button>
      </div>

      <Card className="p-0 border-gray-100 shadow-xl overflow-hidden">
        <div className="p-6 border-b border-gray-50 flex items-center gap-4 bg-gray-50/30">
          <div className="relative flex-1">
            <Input 
              placeholder="البحث في طلبات الشراء..." 
              value={query}
              onChange={(e: any) => setQuery(e.target.value)}
              showSearch={true}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right" dir="rtl">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="p-4 font-bold border-l border-slate-800 cursor-pointer hover:bg-white/10" onClick={() => handleSort('id')}>
                  <div className="flex items-center gap-2">
                    رقم الطلب
                    {sortConfig.key === 'id' && (sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </div>
                </th>
                <th className="p-4 font-bold border-l border-slate-800 cursor-pointer hover:bg-white/10" onClick={() => handleSort('supplier')}>
                  <div className="flex items-center gap-2">
                    المورد
                    {sortConfig.key === 'supplier' && (sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </div>
                </th>
                <th className="p-4 font-bold border-l border-slate-800 cursor-pointer hover:bg-white/10" onClick={() => handleSort('date')}>
                  <div className="flex items-center gap-2">
                    التاريخ
                    {sortConfig.key === 'date' && (sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </div>
                </th>
                <th className="p-4 font-bold border-l border-slate-800 text-center cursor-pointer hover:bg-white/10" onClick={() => handleSort('total')}>
                  <div className="flex items-center gap-2 justify-center">
                    الإجمالي المتوقع
                    {sortConfig.key === 'total' && (sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </div>
                </th>
                <th className="p-4 font-bold border-l border-slate-800 text-center">الحالة</th>
                <th className="p-4 w-48 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredRequests.map((request: any) => (
                <tr key={request.id} className="hover:bg-slate-50 group transition-colors">
                  <td className="p-4 font-mono font-bold text-lg text-slate-800">#{request.id}</td>
                  <td className="p-4 font-bold">
                    <div className="flex flex-col">
                      <span className="text-slate-800">{request.supplier || 'مورد عام'}</span>
                      {request.items && <span className="text-xs text-slate-400">{request.items.length} أصناف</span>}
                    </div>
                  </td>
                  <td className="p-4 font-bold text-slate-500">{request.date}</td>
                  <td className="p-4 font-bold text-indigo-600 text-center">{request.total?.toLocaleString()} ج.م</td>
                  <td className="p-4 text-center">
                    <Badge color={request.status === 'transferred' ? 'success' : 'warning'}>
                      {request.status === 'transferred' ? 'تم الاستلام' : 'قيد الانتظار'}
                    </Badge>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <button 
                        onClick={() => handleTransferToPurchase(request)}
                        className={`p-2.5 rounded-xl transition-all ${request.status === 'transferred' ? 'text-slate-200 cursor-not-allowed' : 'text-emerald-500 hover:bg-emerald-50 bg-white shadow-sm border border-emerald-50'}`}
                        title="تحويل لمشتريات"
                      >
                        <CheckCircle2 size={20} />
                      </button>
                      <button 
                        onClick={() => { setEditingRequest(request); setShowNewRequest(true); }}
                        className="p-2.5 bg-white text-indigo-500 hover:bg-indigo-50 rounded-xl transition-all shadow-sm border border-indigo-50"
                      >
                        <Eye size={20} />
                      </button>
                      <button 
                        onClick={() => onDeleteRequest(request)}
                        className="p-2.5 bg-white text-rose-500 hover:bg-rose-50 rounded-xl transition-all shadow-sm border border-rose-50"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRequests.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-16 text-center text-slate-300 font-bold italic text-xl">لا توجد طلبات شراء متاحة</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

const PurchaseRequestForm = ({ onBack, onSave, initialRequest, items, suppliers, nextId }: any) => {
  const [supplier, setSupplier] = useState(initialRequest?.supplier || '');
  const [reqItems, setReqItems] = useState<any[]>(initialRequest?.items || []);
  const [discount, setDiscount] = useState(initialRequest?.discount || 0);
  const [notes, setNotes] = useState(initialRequest?.notes || '');
  const [searchTerm, setSearchTerm] = useState('');
  const [showItemDropdown, setShowItemDropdown] = useState(false);
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  const { addNotification } = useNotifications();

  const addItemCount = (item: any) => {
    const existing = reqItems.find(i => i.id === item.id);
    if (existing) {
      setReqItems((prev: any) => prev.map((i: any) => i.id === item.id ? { ...i, qty: i.qty + 1 } : i));
    } else {
      setReqItems((prev: any) => [...prev, { ...item, qty: 1, cost: item.purchasePrice || 0 }]);
    }
    setSearchTerm('');
    setShowItemDropdown(false);
  };

  const subtotal = reqItems.reduce((acc, item) => acc + ((item.cost || item.purchasePrice || 0) * item.qty), 0);
  const total = subtotal - (Number(discount) || 0);

  const handleSave = () => {
    if (reqItems.length === 0) return;
    onSave({
      id: initialRequest?.id || nextId,
      supplier,
      date: initialRequest?.date || new Date().toLocaleDateString('en-GB'),
      items: reqItems,
      subtotal,
      discount: Number(discount) || 0,
      total,
      notes,
      status: initialRequest?.status || 'pending',
      createdAt: initialRequest?.createdAt || new Date().toISOString()
    });
  };

  return (
    <div className="space-y-8 pb-32">
       <div className="flex items-center gap-6">
          <Button variant="secondary" onClick={onBack} className="p-4 shadow-sm border-gray-100">
            <ChevronRight size={30} />
          </Button>
          <div>
            <h2 className="text-5xl font-black tracking-tighter text-slate-800">{initialRequest ? 'تعديل طلب شراء' : 'طلب شراء جديد'}</h2>
            <p className="text-slate-500 font-bold">تسجيل طلبية شراء متوقعة للتخطيط المالي</p>
          </div>
       </div>

       <Card className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-3 relative">
              <label className="font-bold text-slate-700 text-lg">المورد</label>
              <Input 
                placeholder="اسم المورد..." 
                value={supplier}
                onChange={(e: any) => { setSupplier(e.target.value); setShowSupplierDropdown(true); }}
                onFocus={() => setShowSupplierDropdown(true)}
              />
              {showSupplierDropdown && (
                <div className="absolute z-50 w-full mt-2 bg-white border rounded-2xl shadow-2xl max-h-60 overflow-y-auto">
                    {suppliers.filter((s: any) => s.name.includes(supplier)).map((s: any) => (
                      <button key={s.id} className="w-full text-right p-4 hover:bg-slate-50 font-bold" onClick={() => { setSupplier(s.name); setShowSupplierDropdown(false); }}>
                        {s.name}
                      </button>
                    ))}
                </div>
              )}
            </div>
            <div className="space-y-3 relative">
              <label className="font-bold text-slate-700 text-lg">إضافة أصناف</label>
              <Input 
                placeholder="ابحث عن صنف..." 
                value={searchTerm}
                onChange={(e: any) => { setSearchTerm(e.target.value); setShowItemDropdown(true); }}
                onFocus={() => setShowItemDropdown(true)}
              />
              {showItemDropdown && (
                <div className="absolute z-50 w-full mt-2 bg-white border rounded-2xl shadow-2xl max-h-60 overflow-y-auto">
                    {items.filter((i: any) => i.name.includes(searchTerm)).map((i: any) => (
                      <button key={i.id} className="w-full text-right p-4 hover:bg-slate-50 font-bold flex justify-between" onClick={() => addItemCount(i)}>
                        <span>{i.name}</span>
                        <span className="text-indigo-600">التكلفة: {i.purchasePrice} ج.م</span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
       </Card>

       <Card className="p-0 overflow-hidden">
          <table className="w-full text-right" dir="rtl">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="p-4 font-bold">الصنف</th>
                <th className="p-4 font-bold text-center">الكمية</th>
                <th className="p-4 font-bold text-center">سعر التكلفة</th>
                <th className="p-4 font-bold text-center">إجمالي</th>
                <th className="p-4 w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 italic">
              {reqItems.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="p-4 font-bold text-slate-800">{item.name}</td>
                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center gap-3">
                      <button onClick={() => setReqItems((prev: any) => prev.map((i: any) => i.id === item.id ? { ...i, qty: Math.max(1, i.qty - 1)} : i))} className="p-1 rounded bg-slate-100"><Minus size={16}/></button>
                      <span className="font-bold w-10 text-lg">{item.qty}</span>
                      <button onClick={() => setReqItems((prev: any) => prev.map((i: any) => i.id === item.id ? { ...i, qty: i.qty + 1} : i))} className="p-1 rounded bg-slate-100"><Plus size={16}/></button>
                    </div>
                  </td>
                  <td className="p-4 text-center">
                    <Input 
                      type="number" 
                      value={item.cost} 
                      onChange={(e: any) => {
                        const val = parseFloat(e.target.value) || 0;
                        setReqItems((prev: any) => prev.map((i: any) => i.id === item.id ? { ...i, cost: val} : i));
                      }} 
                      className="w-24 text-center font-bold"
                    />
                  </td>
                  <td className="p-4 text-center font-bold text-indigo-600 text-lg">{(item.cost * item.qty).toLocaleString()}</td>
                  <td className="p-4">
                    <button onClick={() => setReqItems((prev: any) => prev.filter((i: any) => i.id !== item.id))} className="text-rose-500 hover:bg-rose-50 p-2 rounded-xl transition-all"><Trash2 size={20}/></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
       </Card>

       <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-6 z-40 shadow-2xl flex justify-between items-center px-12">
          <Button variant="success" className="px-12 py-4 text-xl font-black rounded-2xl shadow-xl" onClick={handleSave}>حفظ طلب الشراء</Button>
          <div className="flex items-center gap-12">
             <div className="text-right">
                <div className="text-xs font-bold text-slate-400 mb-1 uppercase tracking-widest">إجمالي المشتريات المتوقعة</div>
                <div className="text-4xl font-black text-indigo-600 tracking-tighter">{total.toLocaleString()} <span className="text-sm">ج.م</span></div>
             </div>
          </div>
       </div>
    </div>
  );
};
