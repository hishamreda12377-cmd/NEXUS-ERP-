import React, { useState, useEffect } from 'react';
import { ShoppingCart, Plus, Minus, Filter, Trash2, Printer, ChevronRight, Search, UserPlus, Package, Calculator, FileText, X, AlertTriangle, Download, ChevronUp, ChevronDown, Eye, MoreVertical, Share2, CheckCircle2 } from 'lucide-react';
import { Card, Button, Input, Badge, Modal, ThreeDotsMenu } from './BrutalUI';
import { motion, AnimatePresence } from 'motion/react';
import { useNotifications } from './NotificationProvider';

export const CustomerOrdersView = ({ 
  customerOrders = [], setCustomerOrders, 
  invoices, setInvoices,
  items, setItems,
  customers, setCustomers,
  companyInfo,
  onDeleteOrder
}: any) => {
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [editingOrder, setEditingOrder] = useState<any>(null);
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
  const getNextOrderId = () => {
    if (customerOrders.length === 0) return 1;
    const ids = customerOrders.map((o: any) => Number(o.id)).filter(id => !isNaN(id));
    return ids.length > 0 ? Math.max(...ids) + 1 : 1;
  };

  const handleTransferToInvoice = (order: any) => {
    if (order.status === 'transferred') {
      addNotification("تنبيه", "هذا الطلب تم تحويله لفاتورة", "warning");
      return;
    }

    const nextInvoiceId = invoices.length > 0 
      ? Math.max(...invoices.map((i: any) => Number(i.id)).filter(id => !isNaN(id))) + 1 
      : 1;

    // Deduct from items (inventory)
    setItems((prevItems: any) => {
      let updatedItems = [...prevItems];
      order.items.forEach((orderItem: any) => {
        updatedItems = updatedItems.map((item: any) => {
          if (item.id === orderItem.id) {
            const newQty = Math.max(0, (item.qty || 0) - orderItem.qty);
            return { ...item, qty: newQty };
          }
          return item;
        });
      });
      return updatedItems;
    });

    const newInvoice = {
      ...order,
      id: nextInvoiceId,
      status: 'paid', // Default to paid
      transferredFrom: order.id,
      createdAt: new Date().toISOString()
    };

    // Add to invoices
    setInvoices((prev: any) => [newInvoice, ...prev]);

    // Mark order as transferred
    setCustomerOrders((prev: any) => prev.map((o: any) => 
      o.id === order.id ? { ...o, status: 'transferred' } : o
    ));

    addNotification("نجاح", "تم تحويل الطلب إلى فاتورة مبيعات بنجاح", "success");
  };

  const filteredOrders = customerOrders.filter((o: any) => 
    o.customer?.toLowerCase().includes(query.toLowerCase()) ||
    o.id?.toString().includes(query)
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

  if (showNewOrder) {
    return (
      <CustomerOrderForm 
        onBack={() => setShowNewOrder(false)}
        initialOrder={editingOrder}
        onSave={(order: any) => {
          if (editingOrder) {
            setCustomerOrders((prev: any) => prev.map((o: any) => o.id === order.id ? order : o));
          } else {
            setCustomerOrders((prev: any) => [order, ...prev]);
          }
          setShowNewOrder(false);
          setEditingOrder(null);
        }}
        items={items}
        customers={customers}
        setCustomers={setCustomers}
        nextId={getNextOrderId()}
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-5xl font-black tracking-tighter text-slate-800 uppercase italic">طلبات العملاء</h2>
          <p className="text-slate-500 font-bold">قم بتسجيل طلبات البيع القادمة لعملاء</p>
        </div>
        <Button onClick={() => { setEditingOrder(null); setShowNewOrder(true); }} className="px-8 py-4 text-xl shadow-xl hover:shadow-2xl transition-all">
          <Plus className="ml-2" /> طلب خارجي جديد
        </Button>
      </div>

      <Card className="p-0 border-gray-100 shadow-xl overflow-hidden">
        <div className="p-6 border-b border-gray-50 flex items-center gap-4 bg-gray-50/30">
          <div className="relative flex-1">
            <Input 
              placeholder="البحث في الطلبات..." 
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
                <th className="p-4 font-bold border-l border-slate-800 cursor-pointer hover:bg-white/10" onClick={() => handleSort('customer')}>
                  <div className="flex items-center gap-2">
                    العميل
                    {sortConfig.key === 'customer' && (sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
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
                    الإجمالي
                    {sortConfig.key === 'total' && (sortConfig.direction === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </div>
                </th>
                <th className="p-4 font-bold border-l border-slate-800 text-center">الحالة</th>
                <th className="p-4 w-48 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredOrders.map((order: any) => (
                <tr key={order.id} className="hover:bg-slate-50 transition-colors group">
                  <td className="p-4 font-mono font-bold text-lg text-slate-800">#{order.id}</td>
                  <td className="p-4 font-bold">
                    <div className="flex flex-col">
                      <span className="text-slate-800">{order.customer || 'عميل نقدي'}</span>
                      {order.items && <span className="text-xs text-slate-400">{order.items.length} أصناف</span>}
                    </div>
                  </td>
                  <td className="p-4 font-bold text-slate-500">{order.date}</td>
                  <td className="p-4 font-bold text-indigo-600 text-center">{order.total?.toLocaleString()} ج.م</td>
                  <td className="p-4 text-center">
                    <Badge color={order.status === 'transferred' ? 'success' : 'warning'}>
                      {order.status === 'transferred' ? 'تم التحويل' : 'قيد الانتظار'}
                    </Badge>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <button 
                        onClick={() => handleTransferToInvoice(order)}
                        className={`p-2.5 rounded-xl transition-all ${order.status === 'transferred' ? 'text-slate-200 cursor-not-allowed' : 'text-emerald-500 hover:bg-emerald-50 bg-white shadow-sm border border-emerald-50'}`}
                        title="تحويل لفاتورة"
                      >
                        <CheckCircle2 size={20} />
                      </button>
                      <button 
                        onClick={() => { setEditingOrder(order); setShowNewOrder(true); }}
                        className="p-2.5 bg-white text-indigo-500 hover:bg-indigo-50 rounded-xl transition-all shadow-sm border border-indigo-50"
                      >
                        <Eye size={20} />
                      </button>
                      <button 
                        onClick={() => onDeleteOrder(order)}
                        className="p-2.5 bg-white text-rose-500 hover:bg-rose-50 rounded-xl transition-all shadow-sm border border-rose-50"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-16 text-center text-slate-300 font-bold italic text-xl">لا توجد طلبات عملاء متاحة</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

const CustomerOrderForm = ({ onBack, onSave, initialOrder, items, customers, setCustomers, nextId }: any) => {
  const [customer, setCustomer] = useState(initialOrder?.customer || '');
  const [orderItems, setOrderItems] = useState<any[]>(initialOrder?.items || []);
  const [discount, setDiscount] = useState(initialOrder?.discount || 0);
  const [notes, setNotes] = useState(initialOrder?.notes || '');
  const [searchTerm, setSearchTerm] = useState('');
  const [showItemDropdown, setShowItemDropdown] = useState(false);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const { addNotification } = useNotifications();

  const addItem = (item: any) => {
    const existing = orderItems.find(i => i.id === item.id);
    if (existing) {
      setOrderItems((prev: any) => prev.map((i: any) => i.id === item.id ? { ...i, qty: i.qty + 1 } : i));
    } else {
      setOrderItems((prev: any) => [...prev, { ...item, qty: 1 }]);
    }
    setSearchTerm('');
    setShowItemDropdown(false);
  };

  const subtotal = orderItems.reduce((acc, item) => acc + (item.price * item.qty), 0);
  const total = subtotal - (Number(discount) || 0);

  const handleSave = () => {
    if (orderItems.length === 0) return;
    onSave({
      id: initialOrder?.id || nextId,
      customer,
      date: initialOrder?.date || new Date().toLocaleDateString('en-GB'),
      items: orderItems,
      subtotal,
      discount: Number(discount) || 0,
      total,
      notes,
      status: initialOrder?.status || 'pending',
      createdAt: initialOrder?.createdAt || new Date().toISOString()
    });
  };

  return (
    <div className="space-y-8 pb-32">
       <div className="flex items-center gap-6">
          <Button variant="secondary" onClick={onBack} className="p-4 shadow-sm border-gray-100">
            <ChevronRight size={30} />
          </Button>
          <div>
            <h2 className="text-5xl font-black tracking-tighter text-slate-800">{initialOrder ? 'تعديل طلب' : 'طلب عميل جديد'}</h2>
            <p className="text-slate-500 font-bold"> </p>
          </div>
       </div>

       <Card className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-3 relative">
              <label className="font-bold text-slate-700 text-lg">العميل</label>
              <Input 
                placeholder="اسم العميل..." 
                value={customer}
                onChange={(e: any) => { setCustomer(e.target.value); setShowCustomerDropdown(true); }}
                onFocus={() => setShowCustomerDropdown(true)}
              />
              {showCustomerDropdown && (
                <div className="absolute z-50 w-full mt-2 bg-white border rounded-2xl shadow-2xl max-h-60 overflow-y-auto">
                    {customers.filter((c: any) => c.name.includes(customer)).map((c: any) => (
                      <button key={c.id} className="w-full text-right p-4 hover:bg-slate-50 font-bold" onClick={() => { setCustomer(c.name); setShowCustomerDropdown(false); }}>
                        {c.name}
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
                      <button key={i.id} className="w-full text-right p-4 hover:bg-slate-50 font-bold flex justify-between" onClick={() => addItem(i)}>
                        <span>{i.name}</span>
                        <span className="text-emerald-600">{i.price} ج.م</span>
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
                <th className="p-4 font-bold">الحصنف</th>
                <th className="p-4 font-bold text-center">الكمية</th>
                <th className="p-4 font-bold text-center">السعر</th>
                <th className="p-4 font-bold text-center">إجمالي</th>
                <th className="p-4 w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orderItems.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50 italic">
                  <td className="p-4 font-bold">{item.name}</td>
                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center gap-3">
                      <button onClick={() => setOrderItems((prev: any) => prev.map((i: any) => i.id === item.id ? { ...i, qty: Math.max(1, i.qty - 1)} : i))} className="p-1 rounded bg-slate-100"><Minus size={16}/></button>
                      <span className="font-bold w-8">{item.qty}</span>
                      <button onClick={() => setOrderItems((prev: any) => prev.map((i: any) => i.id === item.id ? { ...i, qty: i.qty + 1} : i))} className="p-1 rounded bg-slate-100"><Plus size={16}/></button>
                    </div>
                  </td>
                  <td className="p-4 text-center font-bold">{item.price}</td>
                  <td className="p-4 text-center font-bold text-emerald-600">{item.price * item.qty}</td>
                  <td className="p-4">
                    <button onClick={() => setOrderItems((prev: any) => prev.filter((i: any) => i.id !== item.id))} className="text-rose-500"><Trash2 size={20}/></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
       </Card>

       <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-6 z-40 shadow-2xl flex justify-between items-center px-12">
          <Button variant="success" className="px-12 py-4 text-xl font-black" onClick={handleSave}>حفظ الطلب</Button>
          <div className="flex items-center gap-12">
             <div className="text-right">
                <div className="text-xs font-bold text-slate-400 uppercase">خصم</div>
                <Input type="number" value={discount} onChange={(e: any) => setDiscount(e.target.value)} className="w-24 text-center font-bold text-rose-500 h-10" />
             </div>
             <div className="text-right">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">إجمالي الطلب</div>
                <div className="text-4xl font-black text-indigo-600">{total.toLocaleString()} <span className="text-sm">ج.م</span></div>
             </div>
          </div>
       </div>
    </div>
  );
};
