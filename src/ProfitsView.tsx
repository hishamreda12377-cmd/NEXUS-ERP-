import React, { useState, useMemo } from 'react';
import { TrendingUp, Users, Calendar, DollarSign, ArrowUpRight, ArrowDownRight, PieChart as PieChartIcon, Filter, X, FileText, ChevronDown, ChevronUp, Receipt, ArrowLeft } from 'lucide-react';
import { Card, Badge, Button, Modal } from './BrutalUI';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, LineChart, Line, PieChart, Pie } from 'recharts';
import { exportToPDF, exportCurrentViewToPDF } from './lib/pdfExport';
import { useNotifications } from './NotificationProvider';

export const ProfitsView = ({ invoices = [], purchases = [], expenses = [], settings }: any) => {
  const { addNotification } = useNotifications();
  const [activeSubView, setActiveSubView] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState({
    start: '',
    end: ''
  });

  const deductExpenses = settings?.deductExpensesFromProfits || false;

  // Helper to parse various date formats robustly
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

  const formatDate = (date: Date) => {
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  };

  // Calculate Profits
  const calculateProfit = (invoice: any) => {
    if (!invoice || !invoice.items || invoice.isReturn) return 0;
    const itemsProfit = (invoice.items || []).reduce((acc: number, item: any) => {
      const purchasePrice = Number(item.purchasePrice) || 0;
      const salePrice = Number(item.price) || 0;
      const qty = Number(item.qty) || 0;
      return acc + ((salePrice - purchasePrice) * qty);
    }, 0);
    return itemsProfit - (Number(invoice.discount) || 0);
  };

  // Filtered Data
  const filteredInvoices = useMemo(() => {
    return (invoices || []).filter((inv: any) => {
      const invDate = parseDate(inv.date);
      const start = dateRange.start ? new Date(dateRange.start) : null;
      const end = dateRange.end ? new Date(dateRange.end) : null;
      if (start) {
        start.setHours(0,0,0,0);
        if (invDate < start) return false;
      }
      if (end) {
        const endAdjusted = new Date(end);
        endAdjusted.setHours(23, 59, 59, 999);
        if (invDate > endAdjusted) return false;
      }
      return true;
    });
  }, [invoices, dateRange]);

  const filteredPurchases = useMemo(() => {
    return (purchases || []).filter((pur: any) => {
      const purDate = parseDate(pur.date);
      const start = dateRange.start ? new Date(dateRange.start) : null;
      const end = dateRange.end ? new Date(dateRange.end) : null;
      if (start) {
        start.setHours(0,0,0,0);
        if (purDate < start) return false;
      }
      if (end) {
        const endAdjusted = new Date(end);
        endAdjusted.setHours(23, 59, 59, 999);
        if (purDate > endAdjusted) return false;
      }
      return true;
    });
  }, [purchases, dateRange]);

  const filteredExpenses = useMemo(() => {
    return (expenses || []).filter((exp: any) => {
      const expDate = parseDate(exp.date);
      const start = dateRange.start ? new Date(dateRange.start) : null;
      const end = dateRange.end ? new Date(dateRange.end) : null;
      if (start) {
        start.setHours(0,0,0,0);
        if (expDate < start) return false;
      }
      if (end) {
        const endAdjusted = new Date(end);
        endAdjusted.setHours(23, 59, 59, 999);
        if (expDate > endAdjusted) return false;
      }
      return true;
    });
  }, [expenses, dateRange]);

  // Totals
  const totalSalesRevenue = filteredInvoices.reduce((acc, inv) => acc + (inv.isReturn ? 0 : (inv.total || 0)), 0);
  const totalReturnRevenue = filteredInvoices.reduce((acc, inv) => acc + (inv.isReturn ? (inv.total || 0) : 0), 0);
  const totalPurchasesCost = filteredPurchases.reduce((acc, pur) => acc + (pur.isReturn ? 0 : (pur.total || 0)), 0);
  const totalProfit = filteredInvoices.reduce((acc, inv) => acc + calculateProfit(inv), 0);
  const totalExpensesAmount = filteredExpenses.reduce((acc, exp) => acc + (Number(exp.amount) || 0), 0);
  const netProfit = totalProfit - (deductExpenses ? totalExpensesAmount : 0);

  return (
    <div className="space-y-8 pb-32">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-5xl font-black tracking-tighter flex items-center gap-4">
            <TrendingUp size={48} className="text-emerald-500" /> تقرير الأرباح المتقدم
          </h2>
          <p className="text-slate-500 font-bold mt-2">تحليل المبيعات، المشتريات، وصافي الأرباح</p>
        </div>
        <div className="flex gap-4 w-full md:w-auto">
          <Button 
            variant="black" 
            className="flex-1 md:flex-none shadow-xl flex items-center gap-2"
            onClick={() => exportCurrentViewToPDF('profits-content', 'business_profit_report')}
          >
            <FileText size={20} /> تصدير التقرير
          </Button>
        </div>
      </div>

      <Card className="flex flex-wrap gap-4 items-end bg-slate-50 border-gray-100 p-6 shadow-md border-b-4 border-slate-900">
        <div className="flex-1 min-w-[200px] space-y-2">
          <label className="text-xs font-black uppercase text-slate-400 tracking-widest">من تاريخ</label>
          <input 
            type="date" 
            className="w-full p-3 rounded-xl border-2 border-slate-900 outline-none focus:bg-white font-bold"
            value={dateRange.start}
            onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
          />
        </div>
        <div className="flex-1 min-w-[200px] space-y-2">
          <label className="text-xs font-black uppercase text-slate-400 tracking-widest">إلى تاريخ</label>
          <input 
            type="date" 
            className="w-full p-3 rounded-xl border-2 border-slate-900 outline-none focus:bg-white font-bold"
            value={dateRange.end}
            onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
          />
        </div>
        <Button 
          variant="secondary" 
          onClick={() => setDateRange({ start: '', end: '' })}
          className="p-3 border-2 border-slate-900 shadow-sm"
        >
          <X size={24} />
        </Button>
      </Card>

      <div id="profits-content" className="space-y-12">
        {/* Top Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <Card className="p-8 bg-white border-2 border-slate-900 shadow-[8px_8px_0px_0px_rgba(34,197,94,0.3)] relative overflow-hidden group hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all">
            <div className="flex justify-between items-start relative z-10">
              <div>
                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">إجمالي الربح</p>
                <h3 className="text-4xl font-black text-emerald-600 tracking-tighter">{(totalProfit).toLocaleString()}</h3>
                <p className="text-[10px] font-bold text-emerald-500/50 mt-1 tracking-tight italic">EGP هامش ربح السلع</p>
              </div>
              <div className="p-3 bg-emerald-100 text-emerald-700 rounded-2xl border-2 border-emerald-200">
                <ArrowUpRight size={24} />
              </div>
            </div>
          </Card>

          <Card className="p-8 bg-white border-2 border-slate-900 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden group hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all">
            <div className="flex justify-between items-start relative z-10">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي المصروفات</p>
                <h3 className="text-3xl font-black text-slate-900 tracking-tighter">{(totalExpensesAmount).toLocaleString()}</h3>
                <p className="text-[10px] font-bold text-rose-500 mt-1 italic tracking-tight underline cursor-pointer" onClick={() => addNotification('تنبيه', 'يمكنك مراجعة المصروفات من قسم المصروفات المخصص', 'info')}>عرض التفاصيل</p>
              </div>
              <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl border-2 border-rose-100 group-hover:-rotate-12 transition-transform">
                <DollarSign size={24} />
              </div>
            </div>
          </Card>

          <Card className="p-8 bg-slate-900 border-2 border-slate-900 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden group">
            <div className="flex justify-between items-start relative z-10">
              <div>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">الصافي النهائي</p>
                <h3 className="text-4xl font-black text-white tracking-tighter">{(netProfit).toLocaleString()}</h3>
                <p className="text-[10px] font-bold text-indigo-400 mt-1 italic tracking-tight">EGP صافي التحصيل</p>
              </div>
              <div className="p-3 bg-white/10 text-white rounded-2xl border-2 border-white/20">
                <PieChartIcon size={24} />
              </div>
            </div>
          </Card>
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <Card className="p-8 border-2 border-slate-900 shadow-[10px_10px_0px_0px_rgba(241,245,249,1)]">
            <h3 className="text-2xl font-black mb-8 flex items-center gap-3 text-slate-800 tracking-tighter italic uppercase underline underline-offset-8 decoration-emerald-500">
              <Calendar size={24} className="text-emerald-500" /> تحليل المبيعات والربح
            </h3>
            <div className="h-[350px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={filteredInvoices.slice(-7)}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: '900' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: '900' }} />
                  <Tooltip 
                    cursor={{fill: 'rgba(0,0,0,0.02)'}}
                    contentStyle={{ 
                      backgroundColor: '#fff', 
                      borderRadius: '24px',
                      border: '4px solid #000',
                      fontWeight: '900',
                      boxShadow: '10px 10px 0px rgba(0,0,0,0.1)'
                    }} 
                  />
                  <Bar dataKey="total" name="المبيعات" fill="#10b981" radius={[8, 8, 0, 0]} />
                  <Bar dataKey={(v: any) => calculateProfit(v)} name="الربح" fill="#1e293b" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-8 border-2 border-slate-900 shadow-[10px_10px_0px_0px_rgba(241,245,249,1)]">
            <h3 className="text-2xl font-black mb-8 flex items-center gap-3 text-slate-800 tracking-tighter italic uppercase underline underline-offset-8 decoration-indigo-500">
               <PieChartIcon size={24} className="text-indigo-500" /> توزيع الربح حسب الصنف
            </h3>
            <div className="h-[350px] flex items-center justify-center">
              {(() => {
                const itemProfitMap: Record<string, number> = {};
                filteredInvoices.forEach(inv => {
                  inv.items?.forEach((item: any) => {
                    itemProfitMap[item.name] = (itemProfitMap[item.name] || 0) + (item.qty * (item.price - (item.purchasePrice || 0)));
                  });
                });
                const donutData = Object.entries(itemProfitMap)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 5)
                  .map(([name, val]) => ({ name, value: val }));
                  
                const COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#1e293b'];

                return (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        cx="50%"
                        cy="50%"
                        innerRadius={80}
                        outerRadius={120}
                        paddingAngle={10}
                        dataKey="value"
                      >
                        {donutData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                );
              })()}
            </div>
          </Card>
        </div>

        {/* Breakdown Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
           <Card className="p-0 border-2 border-slate-900 overflow-hidden shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
              <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                 <h3 className="text-xl font-black tracking-tight">الأصناف الأكثر ربحية</h3>
                 <Badge color="accent">الربح الصافي</Badge>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right" dir="rtl">
                   <thead className="bg-slate-50 border-b-2 border-slate-900">
                      <tr>
                         <th className="p-4 text-[10px] font-black uppercase tracking-widest">الصنف</th>
                         <th className="p-4 text-[10px] font-black uppercase tracking-widest text-center">الكمية</th>
                         <th className="p-4 text-[10px] font-black uppercase tracking-widest text-center">صافي الربح</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100 italic">
                      {(() => {
                        const itemSummary: Record<string, { qty: number, profit: number }> = {};
                        filteredInvoices.forEach(inv => {
                          inv.items?.forEach((item: any) => {
                            if (!itemSummary[item.name]) itemSummary[item.name] = { qty: 0, profit: 0 };
                            itemSummary[item.name].qty += item.qty;
                            itemSummary[item.name].profit += (item.qty * (item.price - (item.purchasePrice || 0)));
                          });
                        });
                        return Object.entries(itemSummary)
                          .sort((a: any, b: any) => b[1].profit - a[1].profit)
                          .slice(0, 15)
                          .map(([name, data]) => (
                            <tr key={name} className="hover:bg-slate-50 transition-colors">
                               <td className="p-4 font-black text-slate-700">{name}</td>
                               <td className="p-4 text-center font-bold text-slate-400">{data.qty}</td>
                               <td className="p-4 text-center font-black text-emerald-600">{(data.profit).toLocaleString()} ج.م</td>
                            </tr>
                          ));
                      })()}
                   </tbody>
                </table>
              </div>
           </Card>

           <Card className="p-0 border-2 border-slate-900 overflow-hidden shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
              <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                 <h3 className="text-xl font-black tracking-tight">مساهمة العملاء في الأرباح</h3>
                 <Badge color="warning">تحليل الربحية</Badge>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right" dir="rtl">
                   <thead className="bg-slate-50 border-b-2 border-slate-900">
                      <tr>
                         <th className="p-4 text-[10px] font-black uppercase tracking-widest">العميل</th>
                         <th className="p-4 text-[10px] font-black uppercase tracking-widest text-center">الفواتير</th>
                         <th className="p-4 text-[10px] font-black uppercase tracking-widest text-center">الربح</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100 italic">
                      {(() => {
                        const customerStats: Record<string, { count: number, profit: number }> = {};
                        filteredInvoices.forEach(inv => {
                          const name = inv.customer || 'عميل نقدي';
                          if (!customerStats[name]) customerStats[name] = { count: 0, profit: 0 };
                          customerStats[name].count += 1;
                          customerStats[name].profit += calculateProfit(inv);
                        });
                        return Object.entries(customerStats)
                          .sort((a: any, b: any) => b[1].profit - a[1].profit)
                          .slice(0, 15)
                          .map(([name, data]) => (
                            <tr key={name} className="hover:bg-slate-50 transition-colors">
                               <td className="p-4 font-black text-slate-700">{name}</td>
                               <td className="p-4 text-center font-bold text-slate-400">{data.count}</td>
                               <td className="p-4 text-center font-black text-indigo-600">{(data.profit).toLocaleString()} ج.م</td>
                            </tr>
                          ));
                      })()}
                   </tbody>
                </table>
              </div>
           </Card>
        </div>
      </div>
    </div>
  );
};
