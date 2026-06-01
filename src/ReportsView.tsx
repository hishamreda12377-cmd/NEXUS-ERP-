import React, { useState, useMemo } from 'react';
import { 
  BarChart3, TrendingUp, TrendingDown, Calendar, Download, Filter, 
  DollarSign, ShoppingBag, Package, Users, ChevronRight, Search, 
  ArrowLeft, FileText, PieChart as PieChartIcon 
} from 'lucide-react';
import { Card, Button, Badge } from './BrutalUI';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  Cell, AreaChart, Area 
} from 'recharts';
import { exportCurrentViewToPDF } from './lib/pdfExport';
import { useNotifications } from './NotificationProvider';

export const ReportsView = ({ invoices = [], expenses = [], items = [], purchases = [] }: any) => {
  const { addNotification } = useNotifications();
  const [activeDrillDown, setActiveDrillDown] = useState<string | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'date', direction: 'desc' });

  const parseDate = (dateStr: string) => {
    if (!dateStr) return new Date(0);
    // Handle Arabic digits
    const westernDigits = dateStr.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
    
    // Check for ISO format
    if (westernDigits.includes('T')) {
      const d = new Date(westernDigits);
      if (!isNaN(d.getTime())) return d;
    }

    // Attempt to match common formats
    const parts = westernDigits.split(/[/.-]/);
    if (parts.length === 3) {
      const p1 = parseInt(parts[0]);
      const p2 = parseInt(parts[1]);
      const p3 = parseInt(parts[2]);
      
      // YYYY-MM-DD
      if (p1 > 1000) return new Date(p1, p2 - 1, p3);
      // DD/MM/YYYY or MM/DD/YYYY
      if (p3 > 1000) {
        // Assume DD/MM/YYYY first
        if (p1 <= 31 && p2 <= 12) return new Date(p3, p2 - 1, p1);
        // Fallback to MM/DD/YYYY
        if (p1 <= 12 && p2 <= 31) return new Date(p3, p1 - 1, p2);
      }
    }
    
    // Final fallback
    const d = new Date(westernDigits);
    return isNaN(d.getTime()) ? new Date(0) : d;
  };

  const arabicDays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const getArabicDay = (date: Date) => arabicDays[date.getDay()];

  const calculateInvoiceProfit = (inv: any) => {
    if (!inv || !inv.items) return 0;
    const itemsProfit = inv.items.reduce((acc: number, item: any) => {
      return acc + (((Number(item.price) || 0) - (Number(item.purchasePrice) || 0)) * (Number(item.qty) || 0));
    }, 0);
    return itemsProfit - (Number(inv.discount) || 0);
  };

  // --- DETAIL VIEWS ---

  // 1. Sales by Item Detail
  const renderSalesByItem = () => {
    const itemSales: Record<string, { qty: number, revenue: number, profit: number, invoices: any[] }> = {};
    invoices.forEach((inv: any) => {
      inv.items.forEach((item: any) => {
        if (!itemSales[item.name]) itemSales[item.name] = { qty: 0, revenue: 0, profit: 0, invoices: [] };
        itemSales[item.name].qty += item.qty;
        itemSales[item.name].revenue += (item.price * item.qty);
        itemSales[item.name].profit += ((item.price - (item.purchasePrice || 0)) * item.qty);
        itemSales[item.name].invoices.push({ ...inv, itemQty: item.qty });
      });
    });

    const filteredItems = Object.entries(itemSales)
      .map(([name, data]) => ({ name, ...data }))
      .filter(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => b.qty - a.qty);

    if (selectedEntityId) {
      const itemData = filteredItems.find(i => i.name === selectedEntityId);
      const customerMvt: Record<string, number> = {};
      itemData?.invoices.forEach(inv => {
        const c = inv.customer || 'عميل نقدي';
        customerMvt[c] = (customerMvt[c] || 0) + inv.itemQty;
      });
      const sortedCustomers = Object.entries(customerMvt).sort((a, b) => b[1] - a[1]);

      return (
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="space-y-10">
           <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-slate-900 p-8 rounded-[40px] shadow-2xl border-4 border-slate-800 relative overflow-hidden group">
             <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl group-hover:scale-150 transition-transform duration-1000"></div>
             <div className="flex items-center gap-6 relative z-10">
               <Button variant="white" onClick={() => setSelectedEntityId(null)} className="w-16 h-16 rounded-full border-4 border-slate-900 shadow-xl flex items-center justify-center hover:rotate-[-10deg] transition-transform">
                 <ArrowLeft size={28} className="text-slate-900"/>
               </Button>
               <div>
                  <h2 className="text-5xl font-black text-white italic tracking-tighter">تحليل الصنف: {selectedEntityId}</h2>
                  <p className="text-slate-400 font-bold mt-1">تتبع حركة المبيعات وتوزيعها الجغرافي والسكني</p>
               </div>
             </div>
             <div className="relative z-10">
                <Badge color="neon" className="px-6 py-2 rounded-full font-black text-xs uppercase tracking-widest">Live Inventory Sync</Badge>
             </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              <Card className="p-8 bg-white border-4 border-slate-900 shadow-[10px_10px_0px_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all">
                 <div className="flex justify-between items-start mb-6">
                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center border-2 border-blue-100">
                       <ShoppingBag size={24} />
                    </div>
                    <Badge color="blue">الكمية</Badge>
                 </div>
                 <p className="text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">إجمالي القطع المباعة</p>
                 <p className="text-4xl font-black text-slate-900">{itemData?.qty}</p>
              </Card>

              <Card className="p-8 bg-white border-4 border-slate-900 shadow-[10px_10px_0px_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all">
                 <div className="flex justify-between items-start mb-6">
                    <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center border-2 border-indigo-100">
                       <DollarSign size={24} />
                    </div>
                    <Badge color="purple">الإيرادات</Badge>
                 </div>
                 <p className="text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">إجمالي المبيعات</p>
                 <p className="text-4xl font-black text-slate-900">{itemData?.revenue.toLocaleString()} <span className="text-xs">ج.م</span></p>
              </Card>

              <Card className="p-8 bg-white border-4 border-slate-900 shadow-[10px_10px_0px_rgba(16,185,129,0.3)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all">
                 <div className="flex justify-between items-start mb-6">
                    <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center border-2 border-emerald-100">
                       <TrendingUp size={24} />
                    </div>
                    <Badge color="neon">الربحية</Badge>
                 </div>
                 <p className="text-[10px] font-black uppercase text-emerald-600 mb-1 tracking-widest">صافي الربح التقديري</p>
                 <p className="text-4xl font-black text-emerald-600">{itemData?.profit.toLocaleString()} <span className="text-xs">ج.م</span></p>
              </Card>

              <Card className="p-8 bg-slate-900 border-4 border-slate-900 shadow-[10px_10px_0px_rgba(0,0,0,1)] text-white">
                 <div className="flex justify-between items-start mb-6">
                    <div className="w-12 h-12 bg-slate-800 text-slate-400 rounded-2xl flex items-center justify-center border-2 border-slate-700">
                       <Users size={24} />
                    </div>
                 </div>
                 <p className="text-[10px] font-black uppercase text-slate-500 mb-1 tracking-widest">عدد العملاء الفريدين</p>
                 <p className="text-4xl font-black">{sortedCustomers.length}</p>
              </Card>
           </div>

           <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
              <div className="lg:col-span-2">
                <Card className="p-0 border-4 border-slate-900 shadow-[15px_15px_0_0_rgba(0,0,0,1)] overflow-hidden bg-white">
                    <div className="p-8 bg-slate-900 text-white flex justify-between items-center border-b-4 border-slate-900">
                      <div className="flex items-center gap-4">
                        <Users className="text-indigo-400" size={32} />
                        <h3 className="text-2xl font-black italic tracking-tight">سجل مسحوبات العملاء</h3>
                      </div>
                      <Badge color="accent" className="px-6 py-2 rounded-xl">Top Ranking</Badge>
                    </div>
                    <table className="w-full text-right" dir="rtl">
                      <thead className="bg-slate-50 border-b-4 border-slate-900">
                        <tr>
                          <th className="p-6 text-xs font-black uppercase tracking-widest text-slate-400">العميل المستفيد</th>
                          <th className="p-6 text-xs font-black uppercase tracking-widest text-slate-400 text-center">الكمية الإجمالية</th>
                          <th className="p-6 text-xs font-black uppercase tracking-widest text-slate-400 text-center">نسبة الاستحواذ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y-2 divide-slate-100">
                        {sortedCustomers.map(([c, q], idx) => {
                          const percentage = ((q / (itemData?.qty || 1)) * 100).toFixed(1);
                          return (
                            <tr key={idx} className="hover:bg-indigo-50/30 transition-colors group">
                              <td className="p-6">
                                <div className="flex items-center gap-4">
                                  <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center font-black text-slate-400 group-hover:bg-indigo-500 group-hover:text-white transition-colors">{idx + 1}</div>
                                  <span className="font-black text-xl text-slate-800">{c}</span>
                                </div>
                              </td>
                              <td className="p-6 text-center">
                                <span className="px-6 py-2 bg-slate-900 text-white rounded-2xl font-black text-xl shadow-lg">{q}</span>
                              </td>
                              <td className="p-6 text-center">
                                <div className="flex flex-col items-center gap-1">
                                  <span className="font-black text-lg text-indigo-600">{percentage}%</span>
                                  <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                     <div className="h-full bg-indigo-500" style={{ width: `${percentage}%` }}></div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                </Card>
              </div>

              <div className="lg:col-span-1 space-y-8">
                 <Card className="p-8 border-4 border-slate-900 bg-indigo-600 text-white shadow-[10px_10px_0px_rgba(0,0,0,1)] relative overflow-hidden">
                    <div className="relative z-10">
                       <h4 className="text-2xl font-black mb-4">نصيحة ذكية</h4>
                       <p className="text-indigo-100 font-bold leading-relaxed italic">
                          "هذا الصنف يمثل <span className="text-white underline">{((itemData?.revenue || 0) / (totalSales || 1) * 100).toFixed(1)}%</span> من إجمالي مبيعاتك. ننصح بضمان توفره الدائم وتوسيع قاعدة عملائه."
                       </p>
                    </div>
                    <TrendingUp className="absolute -bottom-6 -right-6 text-indigo-500 opacity-20" size={160} />
                 </Card>

                 <Card className="p-8 border-4 border-slate-900 bg-white shadow-[10px_10px_0px_rgba(0,0,0,1)]">
                    <h4 className="text-xl font-black mb-6 flex items-center gap-3">
                       <FileText className="text-slate-400" /> ملخص العمليات
                    </h4>
                    <div className="space-y-4">
                       <div className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl font-bold">
                          <span className="text-slate-500">أول عملية مبيع</span>
                          <span className="text-slate-900">{itemData?.invoices[0]?.date || '---'}</span>
                       </div>
                       <div className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl font-bold">
                          <span className="text-slate-500">آخر عملية مبيع</span>
                          <span className="text-slate-900">{itemData?.invoices[itemData.invoices.length - 1]?.date || '---'}</span>
                       </div>
                    </div>
                 </Card>
              </div>
           </div>
        </motion.div>
      );
    }

    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <Button variant="secondary" onClick={() => setActiveDrillDown(null)} className="p-4 rounded-3xl border-2 border-slate-900"><ArrowLeft size={24}/></Button>
            <h2 className="text-4xl font-black text-slate-900 italic">المبيعات حسب الصنف</h2>
          </div>
          <div className="relative w-full md:w-80 group">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={20} />
            <input 
              type="text"
              placeholder="ابحث عن صنف معين..."
              className="w-full p-4 pr-12 rounded-2xl border-2 border-slate-900 outline-none focus:bg-slate-50 transition-all font-bold"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <Card className="p-0 border-4 border-slate-900 shadow-[15px_15px_0_0_rgba(0,0,0,1)] overflow-hidden">
           <table className="w-full text-right" dir="rtl">
              <thead className="bg-slate-900 text-white">
                 <tr>
                    <th className="p-6 font-black uppercase tracking-widest">الصنف</th>
                    <th className="p-6 font-black uppercase tracking-widest text-center">الكمية المباعة</th>
                    <th className="p-6 font-black uppercase tracking-widest text-center">إجمالي الإيراد</th>
                    <th className="p-6 text-center">الإجراء</th>
                 </tr>
              </thead>
              <tbody className="divide-y-2 divide-slate-900 italic">
                 {filteredItems.map((item, idx) => (
                   <tr key={idx} className="hover:bg-slate-50 transition-colors group">
                      <td className="p-6 font-black text-2xl text-slate-800">{item.name}</td>
                      <td className="p-6 text-center">
                         <span className="px-5 py-2 bg-emerald-100 text-emerald-700 rounded-full font-black text-xl">{item.qty}</span>
                      </td>
                      <td className="p-6 text-center font-black text-2xl text-slate-500">{item.revenue.toLocaleString()} <span className="text-xs">ج.م</span></td>
                      <td className="p-6 text-center">
                         <Button variant="black" size="sm" onClick={() => setSelectedEntityId(item.name)} className="rounded-xl group-hover:scale-110 transition-transform">
                            التفاصيل
                         </Button>
                      </td>
                   </tr>
                 ))}
                 {filteredItems.length === 0 && (
                   <tr>
                     <td colSpan={4} className="p-12 text-center text-slate-400 font-bold italic">لا توجد نتائج مطابقة لبحثك...</td>
                   </tr>
                 )}
              </tbody>
           </table>
        </Card>
      </motion.div>
    );
  };

  // 2. Purchases by Item Detail
  const renderPurchasesByItem = () => {
    const itemPurchases: Record<string, { qty: number, cost: number }> = {};
    purchases.forEach((p: any) => {
      p.items.forEach((item: any) => {
        if (!itemPurchases[item.name]) itemPurchases[item.name] = { qty: 0, cost: 0 };
        itemPurchases[item.name].qty += item.qty;
        itemPurchases[item.name].cost += ((item.cost || item.purchasePrice || 0) * item.qty);
      });
    });

    const filteredItems = Object.entries(itemPurchases)
      .map(([name, data]) => ({ name, ...data }))
      .filter(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => b.qty - a.qty);

    const totalPurCost = filteredItems.reduce((acc, i) => acc + i.cost, 0);

    if (selectedEntityId) {
      const pData = filteredItems.find(i => i.name === selectedEntityId);
      return (
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="space-y-10">
           <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-slate-900 p-8 rounded-[40px] shadow-2xl border-4 border-slate-800 relative overflow-hidden group">
             <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl group-hover:scale-150 transition-transform duration-1000"></div>
             <div className="flex items-center gap-6 relative z-10">
               <Button variant="white" onClick={() => setSelectedEntityId(null)} className="w-16 h-16 rounded-full border-4 border-slate-900 shadow-xl flex items-center justify-center hover:rotate-[-10deg] transition-transform">
                 <ArrowLeft size={28} className="text-slate-900"/>
               </Button>
               <div>
                  <h2 className="text-5xl font-black text-white italic tracking-tighter">سجل المشتريات: {selectedEntityId}</h2>
                  <p className="text-slate-400 font-bold mt-1">تتبع التكلفة والكميات الواردة من الموردين</p>
               </div>
             </div>
             <div className="relative z-10">
                <Badge color="amber" className="px-6 py-2 rounded-full font-black text-xs uppercase tracking-widest">Supply Chain Monitor</Badge>
             </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <Card className="p-8 bg-white border-4 border-slate-900 shadow-[10px_10px_0px_rgba(0,0,0,1)]">
                 <p className="text-[10px] font-black uppercase text-slate-400 mb-2 tracking-widest">إجمالي المشتريات</p>
                 <div className="flex items-center gap-6">
                    <p className="text-6xl font-black text-slate-900">{pData?.qty}</p>
                    <Package className="text-amber-200" size={64} />
                 </div>
              </Card>

              <Card className="p-8 bg-white border-4 border-slate-900 shadow-[10px_10px_0px_rgba(0,0,0,1)]">
                 <p className="text-[10px] font-black uppercase text-slate-400 mb-2 tracking-widest">إجمالي التكلفة</p>
                 <div className="flex items-center gap-6">
                    <p className="text-5xl font-black text-indigo-600">{pData?.cost.toLocaleString()} <span className="text-sm">ج.م</span></p>
                    <TrendingDown className="text-rose-200" size={64} />
                 </div>
              </Card>
           </div>

           <Card className="p-0 border-4 border-slate-900 shadow-[15px_15px_0_0_rgba(0,0,0,1)] overflow-hidden bg-white">
              <div className="p-8 bg-slate-900 text-white flex justify-between items-center border-b-4 border-slate-900">
                <div className="flex items-center gap-4">
                  <Package className="text-amber-400" size={32} />
                  <h3 className="text-2xl font-black italic tracking-tight">سجل التوريدات التاريخي</h3>
                </div>
              </div>
              <table className="w-full text-right" dir="rtl">
                <thead className="bg-slate-50 border-b-4 border-slate-900">
                  <tr>
                    <th className="p-6 text-xs font-black uppercase tracking-widest text-slate-400">التاريخ</th>
                    <th className="p-6 text-xs font-black uppercase tracking-widest text-slate-400 text-center">الكمية</th>
                    <th className="p-6 text-xs font-black uppercase tracking-widest text-slate-400 text-center">التكلفة الإجمالية</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-slate-100">
                  {purchases.filter((p: any) => p.items.some((it: any) => it.name === selectedEntityId)).map((purchase, idx) => {
                    const item = purchase.items.find((it: any) => it.name === selectedEntityId);
                    return (
                      <tr key={idx} className="hover:bg-amber-50 transition-colors group">
                        <td className="p-6 font-black text-xl text-slate-800">{purchase.date}</td>
                        <td className="p-6 text-center">
                          <span className="px-6 py-2 bg-slate-900 text-white rounded-2xl font-black text-xl">{item.qty}</span>
                        </td>
                        <td className="p-6 text-center font-black text-2xl text-indigo-600">
                          {(item.qty * (item.cost || 0)).toLocaleString()} <span className="text-xs">ج.م</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
           </Card>
        </motion.div>
      );
    }

    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <Button variant="secondary" onClick={() => setActiveDrillDown(null)} className="p-4 rounded-3xl border-2 border-slate-900"><ArrowLeft size={24}/></Button>
            <div>
              <h2 className="text-4xl font-black text-slate-900">المشتريات حسب الصنف</h2>
              <p className="text-slate-500 font-bold">إجمالي تكلفة المشتريات المعروضة: {totalPurCost.toLocaleString()} ج.م</p>
            </div>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input 
              type="text"
              placeholder="بحث في المشتريات..."
              className="w-full p-4 pr-12 rounded-2xl border-2 border-slate-900 outline-none focus:bg-slate-50 font-bold"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <Card className="p-0 border-4 border-slate-900 shadow-[15px_15px_0_0_rgba(0,0,0,1)] overflow-hidden">
           <table className="w-full text-right" dir="rtl">
              <thead className="bg-slate-900 text-white">
                 <tr>
                    <th className="p-6 font-black uppercase">الصنف</th>
                    <th className="p-6 font-black uppercase text-center">الكمية المشتراة</th>
                    <th className="p-6 font-black uppercase text-center">إجمالي التكلفة</th>
                 </tr>
              </thead>
              <tbody className="divide-y-2 divide-slate-900 italic">
                 {filteredItems.map((item, idx) => (
                   <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-6 font-black text-2xl text-slate-800">{item.name}</td>
                      <td className="p-6 text-center">
                         <span className="px-5 py-2 bg-amber-100 text-amber-700 rounded-full font-black text-xl">{item.qty}</span>
                      </td>
                      <td className="p-6 text-center font-black text-2xl text-indigo-600">{item.cost.toLocaleString()} <span className="text-xs">ج.م</span></td>
                   </tr>
                 ))}
              </tbody>
           </table>
        </Card>
      </motion.div>
    );
  };

  // 3. Sales by Customer Detail
  const renderSalesByCustomer = () => {
    const custSummary: Record<string, { total: number, count: number, lastDate: string, invoices: any[] }> = {};
    invoices.forEach((inv: any) => {
      const c = inv.customer || 'عميل نقدي';
      if (!custSummary[c]) custSummary[c] = { total: 0, count: 0, lastDate: '', invoices: [] };
      custSummary[c].total += (inv.total || 0);
      custSummary[c].count += 1;
      custSummary[c].invoices.push(inv);
      if (!custSummary[c].lastDate || parseDate(inv.date) > parseDate(custSummary[c].lastDate)) {
        custSummary[c].lastDate = inv.date;
      }
    });

    const filteredCusts = Object.entries(custSummary)
      .map(([name, data]) => ({ name, ...data }))
      .filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => b.total - a.total);

    if (selectedEntityId) {
      const cData = filteredCusts.find(c => c.name === selectedEntityId);
      const sortedInvoices = [...(cData?.invoices || [])].sort((a, b) => {
        if (sortConfig.key === 'date') {
          return sortConfig.direction === 'asc' 
            ? parseDate(a.date).getTime() - parseDate(b.date).getTime()
            : parseDate(b.date).getTime() - parseDate(a.date).getTime();
        }
        return sortConfig.direction === 'asc' ? a.total - b.total : b.total - a.total;
      });

      return (
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="space-y-10">
           <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-slate-900 p-8 rounded-[40px] shadow-2xl border-4 border-slate-800">
             <div className="flex items-center gap-6 relative z-10">
               <Button variant="white" onClick={() => setSelectedEntityId(null)} className="w-16 h-16 rounded-full border-4 border-slate-900 shadow-xl flex items-center justify-center hover:rotate-[-10deg] transition-transform">
                 <ArrowLeft size={28} className="text-slate-900"/>
               </Button>
               <div>
                  <h2 className="text-5xl font-black text-white italic tracking-tighter">ملف العميل: {selectedEntityId}</h2>
                  <p className="text-slate-400 font-bold mt-1">عرض السجل التاريخي لكافة المعاملات المالية والمشتريات</p>
               </div>
             </div>
             <div className="relative z-10 bg-white/10 px-6 py-4 rounded-3xl border border-white/5 backdrop-blur-sm">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">المركز المالي</p>
                <p className="text-3xl font-black text-emerald-400">{cData?.total.toLocaleString()} <span className="text-sm">ج.م</span></p>
             </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <Card className="p-8 bg-white border-4 border-slate-900 shadow-[10px_10px_0px_rgba(0,0,0,1)]">
                 <p className="text-[10px] font-black uppercase text-slate-400 mb-2 tracking-widest">إجمالي عدد الفواتير</p>
                 <div className="flex items-center gap-4">
                    <p className="text-5xl font-black text-slate-900">{cData?.count}</p>
                    <FileText className="text-indigo-200" size={48} />
                 </div>
              </Card>

              <Card className="p-8 bg-white border-4 border-slate-900 shadow-[10px_10px_0px_rgba(0,0,0,1)]">
                 <p className="text-[10px] font-black uppercase text-slate-400 mb-2 tracking-widest">تاريخ آخر فاتورة</p>
                 <div className="flex items-center gap-4">
                    <p className="text-3xl font-black text-slate-800">{cData?.lastDate}</p>
                    <Calendar className="text-emerald-200" size={48} />
                 </div>
              </Card>

              <Card className="p-8 bg-slate-900 text-white border-4 border-slate-900 shadow-[10px_10px_0px_rgba(0,0,0,1)]">
                 <p className="text-[10px] font-black uppercase text-slate-500 mb-2 tracking-widest">متوسط قيمة الفاتورة</p>
                 <p className="text-4xl font-black text-white">{(Number(cData?.total || 0) / Number(cData?.count || 1)).toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="text-sm opacity-50">ج.م</span></p>
              </Card>
           </div>

           <Card className="p-0 border-4 border-slate-900 shadow-[20px_20px_0_0_rgba(0,0,0,1)] overflow-hidden bg-white">
              <div className="p-6 bg-slate-50 border-b-4 border-slate-900 flex flex-col md:flex-row justify-between items-center gap-4">
                 <h3 className="text-2xl font-black italic">كشف الفواتير التفصيلي</h3>
                 <div className="flex items-center gap-3 bg-white p-2 border-2 border-slate-900 rounded-2xl">
                    <span className="text-[10px] font-black uppercase text-slate-400 px-3 border-l-2 border-slate-100">فرز حسب:</span>
                    <button 
                      className={`px-4 py-1 rounded-xl text-xs font-black transition-colors ${sortConfig.key === 'date' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}
                      onClick={() => setSortConfig({ key: 'date', direction: sortConfig.direction === 'asc' ? 'desc' : 'asc' })}
                    >التاريخ</button>
                    <button 
                      className={`px-4 py-1 rounded-xl text-xs font-black transition-colors ${sortConfig.key === 'total' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:bg-slate-50'}`}
                      onClick={() => setSortConfig({ key: 'total', direction: sortConfig.direction === 'asc' ? 'desc' : 'asc' })}
                    >القيمة</button>
                 </div>
              </div>
              <table className="w-full text-right" dir="rtl">
                 <thead className="bg-slate-900 text-white">
                    <tr>
                       <th className="p-6 font-black text-xs uppercase tracking-widest">تاريخ الإصدار</th>
                       <th className="p-6 font-black text-xs uppercase tracking-widest text-center">الرقم المرجعي</th>
                       <th className="p-6 font-black text-xs uppercase tracking-widest text-center">القيمة الإجمالية</th>
                       <th className="p-6"></th>
                    </tr>
                 </thead>
                 <tbody className="divide-y-2 divide-slate-100">
                    {sortedInvoices.map((inv, idx) => (
                      <tr key={idx} className="hover:bg-indigo-50/20 transition-colors group italic">
                        <td className="p-6 font-bold text-slate-600 text-xl">{inv.date}</td>
                        <td className="p-6 text-center">
                           <span className="px-5 py-2 bg-slate-100 text-slate-500 rounded-xl font-mono font-black group-hover:bg-slate-200 transition-colors">#{inv.id}</span>
                        </td>
                        <td className="p-6 text-center">
                           <span className="text-4xl font-black text-emerald-600">{inv.total.toLocaleString()}</span>
                           <span className="text-xs font-bold text-slate-400 mr-2 uppercase">ج.م</span>
                        </td>
                        <td className="p-6 text-center">
                           <Button variant="black" size="sm" className="rounded-xl opacity-0 group-hover:opacity-100 transition-opacity">التفاصيل</Button>
                        </td>
                      </tr>
                    ))}
                 </tbody>
              </table>
           </Card>

           <div className="flex justify-center pt-8">
              <Button 
                variant="secondary" 
                className="px-12 py-5 text-xl font-black rounded-3xl border-4 border-slate-900 shadow-2xl hover:scale-105 transition-transform flex items-center gap-4"
                onClick={() => {
                  addNotification("جاري الطباعة", "يتم إنشاء كشف حساب العميل الآن...", "info");
                  exportCurrentViewToPDF('main-view-container', `customer_report_${selectedEntityId}`);
                }}
              >
                <Download size={24} /> تصدير كشف الحساب (PDF)
              </Button>
           </div>
        </motion.div>
      );
    }

    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <Button variant="secondary" onClick={() => setActiveDrillDown(null)} className="p-4 rounded-3xl border-2 border-slate-900"><ArrowLeft size={24}/></Button>
            <h2 className="text-4xl font-black text-slate-900 italic">المبيعات حسب العميل</h2>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input 
              type="text"
              placeholder="ابحث عن عميل..."
              className="w-full p-4 pr-12 rounded-2xl border-2 border-slate-900 outline-none focus:bg-slate-50 font-bold"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <Card className="p-0 border-4 border-slate-900 shadow-[20px_20px_0_0_rgba(0,0,0,1)] overflow-hidden">
           <table className="w-full text-right" dir="rtl">
              <thead className="bg-slate-900 text-white">
                 <tr>
                    <th className="p-6 font-black uppercase">العميل</th>
                    <th className="p-6 font-black uppercase text-center">الفواتير</th>
                    <th className="p-6 font-black uppercase text-center">إجمالي القيمة</th>
                    <th className="p-6 font-black uppercase text-center">آخر تعامل</th>
                    <th className="p-6"></th>
                 </tr>
              </thead>
              <tbody className="divide-y-2 divide-slate-100 font-bold italic">
                 {filteredCusts.map((c, idx) => (
                   <tr key={idx} className="hover:bg-slate-50 group transition-colors">
                      <td className="p-6 font-black text-2xl text-slate-800">{c.name}</td>
                      <td className="p-6 text-center text-slate-400">{c.count}</td>
                      <td className="p-6 text-center font-black text-3xl text-indigo-600">{c.total.toLocaleString()} <span className="text-sm">ج.م</span></td>
                      <td className="p-6 text-center text-xs text-slate-400 opacity-50">{c.lastDate}</td>
                      <td className="p-6 text-center">
                         <Button variant="secondary" size="sm" onClick={() => setSelectedEntityId(c.name)} className="rounded-xl group-hover:scale-110 transition-transform">عرض السجل</Button>
                      </td>
                   </tr>
                 ))}
                 {filteredCusts.length === 0 && (
                   <tr>
                     <td colSpan={5} className="p-20 text-center text-slate-400 text-xl font-black italic uppercase">لم يتم العثور على نتائج</td>
                   </tr>
                 )}
              </tbody>
           </table>
        </Card>
      </motion.div>
    );
  };

  // --- MAIN DASHBOARD CALCULATIONS ---

  const totalSales = useMemo(() => invoices.reduce((acc: number, inv: any) => acc + (Number(inv.total) || 0), 0), [invoices]);
  const actualProfit = useMemo(() => invoices.reduce((acc: number, inv: any) => acc + calculateInvoiceProfit(inv), 0), [invoices]);
  const stockValue = useMemo(() => items.reduce((acc: number, item: any) => acc + ((Number(item.purchasePrice) || 0) * (Number(item.qty) || 0)), 0), [items]);

  // Chart: Monthly Trend (Last 12 Months)
  const monthlyData = useMemo(() => {
    const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const now = new Date();
    const result = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mIdx = d.getMonth();
      const year = d.getFullYear();
      let mTotal = 0;
      invoices.forEach((inv: any) => {
        const iDate = parseDate(inv.date);
        if (iDate.getMonth() === mIdx && iDate.getFullYear() === year && !inv.isReturn) {
          mTotal += (Number(inv.total) || 0);
        }
      });
      result.push({ name: months[mIdx], sales: mTotal });
    }
    return result;
  }, [invoices]);

  // Top Items
  const topProducts = useMemo(() => {
    const sales: Record<string, number> = {};
    invoices.forEach((inv: any) => inv.items.forEach((it: any) => sales[it.name] = (sales[it.name] || 0) + it.qty));
    return Object.entries(sales)
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 7);
  }, [invoices]);

  if (activeDrillDown === 'sales_by_item') return renderSalesByItem();
  if (activeDrillDown === 'purchases_by_item') return renderPurchasesByItem();
  if (activeDrillDown === 'sales_by_customer') return renderSalesByCustomer();

  return (
    <div className="space-y-16 w-full mx-auto pb-40">
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-10">
        <div className="space-y-4">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
             <Badge color="accent" className="px-5 py-2 text-xs font-black uppercase tracking-[0.3em] shadow-xl">Nexus BI Dashboard</Badge>
          </motion.div>
          <h2 className="text-7xl md:text-8xl font-black tracking-tighter text-slate-900 leading-[0.8]">
             التقارير <br/> <span className="text-indigo-600 italic">الذكية</span>
          </h2>
          <p className="text-slate-500 font-bold max-w-sm text-lg leading-relaxed border-r-4 border-slate-900 pr-4">تحليل متطور لبيانات المبيعات، المشتريات، والمخزون في الوقت الحقيقي.</p>
        </div>
        
        <div className="flex flex-col gap-2 p-6 bg-slate-900 rounded-[40px] shadow-2xl border-4 border-slate-800">
           <div className="flex gap-10">
              <div className="space-y-1">
                 <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest text-left">إجمالي المبيعات</p>
                 <p className="text-3xl font-black text-white">{(totalSales).toLocaleString()} <span className="text-xs opacity-40">ج.م</span></p>
              </div>
              <div className="space-y-1">
                 <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest text-left">صافي الأرباح</p>
                 <p className="text-3xl font-black text-emerald-400">{(actualProfit).toLocaleString()} <span className="text-xs opacity-40">ج.م</span></p>
              </div>
           </div>
           <div className="h-2 w-full bg-slate-800 rounded-full mt-4 overflow-hidden">
              <motion.div 
                className="h-full bg-indigo-500" 
                initial={{ width: 0 }} 
                animate={{ width: '100%' }} 
                transition={{ duration: 1.5, ease: 'easeOut' }}
              />
           </div>
        </div>
      </div>

      {/* Bento Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {/* Card: Sales by Item */}
        <motion.div whileHover={{ y: -10, rotate: 1 }} className="lg:col-span-1">
          <Card 
            className="h-full group relative cursor-pointer overflow-hidden border-4 border-slate-900 bg-white p-10 shadow-[15px_15px_0px_rgba(16,185,129,1)] transition-all"
            onClick={() => { setActiveDrillDown('sales_by_item'); setSearchTerm(''); }}
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-50 rounded-bl-[150px] -mr-12 -mt-12 group-hover:scale-150 transition-transform duration-700"></div>
            <div className="relative z-10 space-y-10">
              <div className="w-20 h-20 bg-emerald-500 text-white rounded-[28px] flex items-center justify-center shadow-2xl transform group-hover:rotate-12 transition-transform">
                <ShoppingBag size={40} />
              </div>
              <div className="space-y-4">
                <h3 className="text-4xl font-black text-slate-900 tracking-tighter">المبيعات حسب الصنف</h3>
                <p className="text-slate-500 font-bold text-lg leading-snug italic">اكتشف الأصناف الأكثر سحباً وحلل معدلات البيع لكل منتج في مخزنك.</p>
              </div>
              <div className="flex justify-between items-center pt-8 border-t-2 border-slate-100">
                <Badge color="secondary" className="px-4 py-2 font-black">منتجات المبيعات</Badge>
                <ChevronRight className="text-emerald-500 group-hover:translate-x-2 transition-transform" size={28} />
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Card: Purchases */}
        <motion.div whileHover={{ y: -10, rotate: -1 }}>
          <Card 
            className="h-full group relative cursor-pointer overflow-hidden border-4 border-slate-900 bg-white p-10 shadow-[15px_15px_0px_rgba(245,158,11,1)] transition-all"
            onClick={() => { setActiveDrillDown('purchases_by_item'); setSearchTerm(''); }}
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-amber-50 rounded-bl-[150px] -mr-12 -mt-12 group-hover:bg-amber-100 transition-colors"></div>
            <div className="relative z-10 space-y-10">
              <div className="w-20 h-20 bg-amber-500 text-white rounded-[28px] flex items-center justify-center shadow-2xl group-hover:-rotate-12 transition-transform">
                <Package size={40} />
              </div>
              <div className="space-y-4">
                <h3 className="text-4xl font-black text-slate-900 tracking-tighter">حركة المشتريات</h3>
                <p className="text-slate-500 font-bold text-lg leading-snug italic">رصد عمليات التوريد وتكلفة المخزون لكل مورد وبكل دقة.</p>
              </div>
              <div className="flex justify-between items-center pt-8 border-t-2 border-slate-100">
                <span className="font-black text-amber-600 text-sm tracking-widest uppercase">Stock Value: {stockValue.toLocaleString()}</span>
                <ChevronRight className="text-amber-500 group-hover:translate-x-2 transition-transform" size={28} />
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Card: Customer Analysis */}
        <motion.div whileHover={{ y: -10 }} className="lg:col-span-1">
          <Card 
            className="h-full group relative cursor-pointer overflow-hidden border-4 border-slate-900 bg-white p-10 shadow-[15px_15px_0px_rgba(99,102,241,1)] transition-all"
            onClick={() => { setActiveDrillDown('sales_by_customer'); setSearchTerm(''); }}
          >
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-50 rounded-tr-[80px] -ml-8 -mb-8 group-hover:scale-150 transition-transform"></div>
            <div className="relative z-10 space-y-10">
              <div className="w-20 h-20 bg-indigo-500 text-white rounded-[28px] flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform">
                <Users size={40} />
              </div>
              <div className="space-y-4">
                <h3 className="text-4xl font-black text-slate-900 tracking-tighter">تحليل العملاء</h3>
                <p className="text-slate-500 font-bold text-lg leading-snug italic">دراسة سلوك المشترين وتحديد العملاء الـ VIP لنشاطك.</p>
              </div>
              <div className="flex justify-between items-center pt-8 border-t-2 border-slate-100">
                <Badge color="accent" className="font-black italic">Sales Insight</Badge>
                <ChevronRight className="text-indigo-500 group-hover:translate-x-2 transition-transform" size={28} />
              </div>
            </div>
          </Card>
        </motion.div>
      </div>

      {/* Visual Analytics Hub */}
      <div className="space-y-10">
        <h3 className="text-4xl font-black text-slate-900 flex items-center gap-6 italic">
           <PieChartIcon className="text-rose-500" size={36} /> Analytics Hub <span className="h-1 flex-1 bg-slate-900 rounded-full opacity-5"></span>
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <Card className="p-12 border-4 border-slate-900 shadow-[20px_20px_0px_rgba(241,245,249,1)] hover:shadow-none hover:translate-x-2 transition-all bg-white relative">
            <div className="absolute top-6 left-6">
               <Badge color="blue" className="px-6 py-2 rounded-full font-black text-xs">TREND LINE</Badge>
            </div>
            <div className="flex flex-col mb-12">
              <h4 className="text-3xl font-black text-slate-900 underline underline-offset-[12px] decoration-blue-500">اتجاه المبيعات السنوي</h4>
              <p className="text-slate-400 font-bold mt-4">إجمالي المبيعات المحققة في آخر 12 شهر</p>
            </div>
            <div className="h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: '900', fill: '#94a3b8' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: '900', fill: '#94a3b8' }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#000', 
                      borderRadius: '24px',
                      border: 'none',
                      color: '#fff',
                      fontWeight: '900',
                      boxShadow: '15px 15px 0px rgba(0,0,0,0.1)'
                    }} 
                  />
                  <Area type="monotone" dataKey="sales" stroke="#3b82f6" strokeWidth={8} fillOpacity={1} fill="url(#colorSales)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-12 border-4 border-slate-900 shadow-[20px_20px_0px_rgba(241,245,249,1)] hover:shadow-none bg-white relative">
             <div className="absolute top-6 left-6">
                <Badge color="purple" className="px-6 py-2 rounded-full font-black text-xs">TOP PICK</Badge>
             </div>
             <div className="flex flex-col mb-12">
              <h4 className="text-3xl font-black text-slate-900 underline underline-offset-[12px] decoration-purple-500">الأصناف الرائجة</h4>
              <p className="text-slate-400 font-bold mt-4">المنتجات الأكثر مبيعاً حسب الكمية</p>
            </div>
            <div className="h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: '900', fill: '#94a3b8' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: '900', fill: '#94a3b8' }} />
                  <Tooltip 
                    cursor={{fill: 'rgba(0,0,0,0.02)'}}
                    contentStyle={{ 
                      backgroundColor: '#fff', 
                      borderRadius: '24px',
                      border: '6px solid #000',
                      fontWeight: '900',
                    }} 
                  />
                  <Bar dataKey="qty" fill="#1e293b" radius={[15, 15, 0, 0]}>
                    {topProducts.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? '#6366f1' : '#1e293b'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

    </div>
  );
};
