import React, { useMemo } from 'react';
import { LayoutDashboard, TrendingUp, TrendingDown, Package, Wallet, Sparkles, RefreshCw, ArrowUpRight, ArrowDownRight, Activity, Zap, Target, PieChart, LineChart as LineChartIcon } from 'lucide-react';
import { Card, Badge, Button } from './BrutalUI';
import { motion } from 'motion/react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export const DashboardView = ({ items = [], invoices = [], expenses = [], debts = [], purchases = [], settings }: any) => {
  const [isUpdating, setIsUpdating] = React.useState(false);

  // =========================================================================
  // 1. قسم منطق العمل والحسابات البرمجية (DATA LOGIC & CALCULATIONS)
  // -------------------------------------------------------------------------
  // هذا القسم مخصص لجميع العمليات الحسابية، تصفية البيانات ومعالجتها قبل عرضها.
  // تعديلك هنا يغير من كيفية حساب الأرقام والنسب وليس مظهرها.
  // =========================================================================

  const handleRefresh = () => {
    setIsUpdating(true);
    setTimeout(() => {
      setIsUpdating(false);
      window.location.reload();
    }, 1000);
  };

  // معالجة صيغ وتنسيقات التواريخ المختلفة بأمان ودعم الأرقام العربية
  const parseDate = (dateStr: string) => {
    if (!dateStr) return new Date(0);
    const westernDigits = dateStr.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
    
    const parts = westernDigits.split(/[/.-]/);
    if (parts.length === 3) {
      const d = parseInt(parts[0]);
      const m = parseInt(parts[1]);
      const y = parseInt(parts[2]);
      
      if (y > 1000 && d <= 31) {
        return new Date(y, m - 1, d);
      }
      if (d > 1000) {
        return new Date(d, m - 1, y);
      }
    }
    
    const d = new Date(westernDigits);
    return isNaN(d.getTime()) ? new Date(0) : d;
  };

  const isSameDay = (d1: Date, d2: Date) => {
    return d1.getDate() === d2.getDate() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getFullYear() === d2.getFullYear();
  };

  // حساب صافي ربح الفاتورة الواحدة (سعر البيع - سعر الشراء) مضروباً في الكمية
  const calculateInvoiceProfit = (inv: any) => {
    if (!inv || !inv.items) return 0;
    const itemsProfit = (inv.items || []).reduce((acc: number, item: any) => {
      const purchasePrice = Number(item.purchasePrice) || 0;
      const salePrice = Number(item.price) || 0;
      const qty = Number(item.qty) || 0;
      return acc + ((salePrice - purchasePrice) * qty);
    }, 0);
    return itemsProfit - (Number(inv.discount) || 0);
  };

  // العمليات الحسابية الإجمالية المعروضة في الكروت العلوية
  const totalSales = invoices.reduce((acc: number, inv: any) => acc + (Number(inv.total) || 0), 0);
  const totalExpenses = expenses.reduce((acc: number, exp: any) => acc + (Number(exp.amount) || 0), 0);
  const stockValue = items.reduce((acc: number, item: any) => acc + ((Number(item.qty) || 0) * (Number(item.purchasePrice) || 0)), 0);
  
  const totalGrossProfit = invoices.reduce((acc: number, inv: any) => acc + calculateInvoiceProfit(inv), 0);
  const netProfit = totalGrossProfit - (settings?.deductExpensesFromProfits ? totalExpenses : 0);

  // تحضير وتجهيز بيانات الرسم البياني لآخر 7 أيام
  const chartData = useMemo(() => {
    const data = [];
    const today = new Date();
    const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(today.getDate() - i);
      const formattedDate = d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'numeric' });
      const dayName = days[d.getDay()];
      
      const daySales = invoices
        .filter((inv: any) => isSameDay(parseDate(inv.date), d))
        .reduce((acc: number, inv: any) => acc + (Number(inv.total) || 0), 0);

      const dayProfit = invoices
        .filter((inv: any) => isSameDay(parseDate(inv.date), d))
        .reduce((acc: number, inv: any) => acc + calculateInvoiceProfit(inv), 0);
        
      const dayExpenses = expenses
        .filter((exp: any) => isSameDay(parseDate(exp.date), d))
        .reduce((acc: number, exp: any) => acc + (Number(exp.amount) || 0), 0);

      const dayPurchases = purchases
        .filter((p: any) => isSameDay(parseDate(p.date), d))
        .reduce((acc: number, p: any) => acc + (Number(p.total) || 0), 0);
        
      data.push({
        name: `${dayName} ${formattedDate}`,
        sales: daySales,
        profit: dayProfit,
        expenses: dayExpenses,
        purchases: dayPurchases,
        fullDate: d.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })
      });
    }
    return data;
  }, [invoices, expenses, purchases]);

  const currentMonthYear = chartData[chartData.length - 1].fullDate;

  // =========================================================================
  // 2. قسم الهيكل البصري والتنسيق (HTML / JSX Structure & Tailwind CSS inline)
  // -------------------------------------------------------------------------
  // هذا هو كود الواجهة (المعادل للـ HTML كبنية وبداخله كلاسات Tailwind كـ CSS).
  // يمكنك تغيير الكلاسات المكتوبة داخل className للتحكم التام في الألوان، الهوامش والتجاوب.
  // =========================================================================
  return (
    <div className="space-y-8"> {/* تنسيق خارجي لقائمة متباعدة عمودياً بمقدار 2rem */}
      
      {/* سطر الترحيب والعنوان الرئيسي (Welcome & Title) */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div className="space-y-2">
          <Badge color="accent">نظرة عامة علي آدائك</Badge>
          <h1 className="text-6xl font-bold tracking-tighter uppercase leading-[0.85]">
            Dash<br />board
          </h1>
          <p className="text-ink/60 font-medium max-w-md">
           تحليلات سريعة لآدائك.
          </p>
        </div>
        <div className="flex gap-4">
          <Button 
            variant="secondary" 
            className="flex items-center gap-2"
            onClick={handleRefresh}
            disabled={isUpdating}
          >
            <RefreshCw size={18} className={isUpdating ? 'animate-spin' : ''} /> تحديث البيانات
          </Button>
        </div>
      </div>

      {/* شريحة كروت الإحصائيات الأربعة (Grid of Stat Cards) */}
      {/* الكلاس 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' يتحكم في تقسيم الشاشة تلقائياً حسب حجم شاشة المستخدم */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="إجمالي المبيعات" 
          value={totalSales} 
          icon={<TrendingUp size={24} />}
          color="bg-neon"
          titleStyle={{ fontSize: '15px' }}
        />
        <StatCard 
          title="قيمة المخزون" 
          value={stockValue} 
          icon={<Package size={24} />}
          color="bg-blue-400"
          titleStyle={{ fontSize: '15px' }}
        />
        <StatCard 
          title="المصروفات" 
          value={totalExpenses} 
          icon={<Wallet size={24} />}
          color="bg-red-400"
          titleStyle={{ fontSize: '15px' }}
        />
        <StatCard 
          title="الربح الصافي" 
          value={netProfit} 
          icon={<Target size={24} />}
          color="bg-accent"
          titleStyle={{ fontSize: '15px', color: '#000000' }}
          iconStyle={{ backgroundColor: '#ffffff', color: '#ff0000' }}
          valueStyle={{ color: '#000000' }}
        />
      </div>

      {/* الرسوم البيانية (Charts Sections) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* الرسم البياني للأول: المبيعات ضد المشتريات */}
        <Card className="p-8 space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-2xl font-bold tracking-tight uppercase">المبيعات مقابل المشتريات (7 أيام)</h3>
            <div className="flex gap-4 text-xs font-bold">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded-sm"></div>
                <span>المبيعات</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-orange-500 rounded-sm"></div>
                <span>المشتريات</span>
              </div>
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 'bold' }} />
                <YAxis tick={{ fontSize: 10, fontWeight: 'bold' }} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#fff', 
                    border: '1px solid #f1f5f9', 
                    borderRadius: '12px',
                    fontWeight: 'bold',
                    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'
                  }}
                />
                <Line name="المبيعات" type="monotone" dataKey="sales" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
                <Line name="المشتريات" type="monotone" dataKey="purchases" stroke="#f97316" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* الرسم البياني الثاني: الأرباح ضد المصاريف */}
        <Card className="p-8 space-y-6 rounded-2xl border-none shadow-xl">
          <div className="flex justify-between items-center">
            <h3 className="text-2xl font-bold tracking-tight uppercase">الأرباح مقابل المصروفات (7 أيام)</h3>
            <div className="flex gap-4 text-xs font-bold">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-sm"></div>
                <span>الأرباح</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-red-400 rounded-sm"></div>
                <span>المصروفات</span>
              </div>
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 'bold' }} />
                <YAxis tick={{ fontSize: 10, fontWeight: 'bold' }} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#fff', 
                    border: '1px solid #f1f5f9', 
                    borderRadius: '12px',
                    fontWeight: 'bold',
                    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'
                  }}
                />
                <Line name="الأرباح" type="monotone" dataKey="profit" stroke="#22c55e" strokeWidth={3} dot={{ r: 4 }} />
                <Line name="المصروفات" type="monotone" dataKey="expenses" stroke="#f87171" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
};

// =========================================================================
// 3. مكونات واجهة فرعية لتوليد المظهر البصري المتكرر (Subcomponents)
// -------------------------------------------------------------------------
// هنا يتم إنشاء قوالب مخصصة للكروت (مثل كارت الإحصائيات StatCard) لإعادة استخدامها بكلاسات CSS موحدة.
// =========================================================================

// كارت الإحصائيات الفرعي مع تأثير حلقة النيون ثلاثية الأبعاد
const StatCard = ({ title, value, icon, color, titleStyle, iconStyle, valueStyle }: any) => (
  <div className="neon-ring-container">
    <div className="neon-ring"></div>
    <div className="relative p-6 space-y-4 neon-ring-content">
      <div className="flex justify-between items-start relative z-10">
        <div className={`p-4 rounded-xl ${color} text-white shadow-lg`} style={iconStyle}>
          {icon}
        </div>
      </div>
      <div className="space-y-1 relative z-10">
        <p className="text-sm font-bold uppercase text-slate-400" style={titleStyle}>{title}</p>
        <p className="text-3xl font-bold text-slate-800" style={valueStyle}>
          {(value || 0).toLocaleString()} <span className="text-xs font-medium opacity-50">ج.م</span>
        </p>
      </div>
    </div>
  </div>
);

// عنصر إظهار الحالة الفرعي بنقاط ملونة وتنسيق مرن
const StatusItem = ({ label, status, color }: any) => (
  <div className="flex items-center justify-between">
    <span className="text-xs font-medium opacity-60 uppercase">{label}</span>
    <div className="flex items-center gap-2">
      <span className="text-[10px] font-bold uppercase">{status}</span>
      <div className={`w-2 h-2 rounded-full ${color}`}></div>
    </div>
  </div>
);



