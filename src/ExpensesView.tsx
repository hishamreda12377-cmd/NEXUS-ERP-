import React, { useState } from 'react';
import { Wallet, Plus, Trash2, Calendar, DollarSign, Receipt, ArrowDownRight, Filter, Edit2, FileText, ChevronUp, ChevronDown, Image as ImageIcon } from 'lucide-react';
import { Card, Button, Input, Modal, Badge, ConfirmModal, ThreeDotsMenu, DateFilter } from './BrutalUI';
import { useNotifications } from './NotificationProvider';
import { motion, AnimatePresence } from 'motion/react';
import { exportToPDF } from './lib/pdfExport';
import html2canvas from 'html2canvas';

export const ExpensesView = ({ 
  expenses = [], setExpenses, setRecycleBin,
  externalShowAdd = false, onExternalShowAddClose,
  onDeleteExpense
}: any) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  React.useEffect(() => {
    if (externalShowAdd) {
      setEditingExpense(null);
      setNewExpense({ title: '', amount: '', date: new Date().toISOString().split('T')[0], category: 'عام' });
      setIsModalOpen(true);
      if (onExternalShowAddClose) onExternalShowAddClose();
    }
  }, [externalShowAdd]);
  const [editingExpense, setEditingExpense] = useState<any>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<any>(null);
  const [newExpense, setNewExpense] = useState({ title: '', amount: '', date: new Date().toISOString().split('T')[0], category: 'عام' });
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

  const filteredExpenses = expenses.filter((exp: any) => {
    // Search Filter
    const searchMatch = (exp.title?.toLowerCase().includes((query || '').toLowerCase()) || 
                        exp.category?.toLowerCase().includes((query || '').toLowerCase()));
    if (!searchMatch) return false;

    // Date Filtering
    if (dateFilter !== 'all') {
      const expDate = parseDate(exp.date);
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      if (dateFilter === 'today') {
        if (expDate.getTime() !== now.getTime()) return false;
      } else if (dateFilter === 'yesterday') {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        if (expDate.getTime() !== yesterday.getTime()) return false;
      } else if (dateFilter === 'month') {
        if (expDate.getMonth() !== now.getMonth() || expDate.getFullYear() !== now.getFullYear()) return false;
      } else if (dateFilter === 'custom') {
        if (customDateRange.start) {
          const start = new Date(customDateRange.start);
          start.setHours(0, 0, 0, 0);
          if (expDate < start) return false;
        }
        if (customDateRange.end) {
          const end = new Date(customDateRange.end);
          end.setHours(23, 59, 59, 999);
          if (expDate > end) return false;
        }
      }
    }

    return true;
  }).sort((a: any, b: any) => {
    if (!sortConfig.key || !sortConfig.direction) {
      return (b.createdAt || b.id) > (a.createdAt || a.id) ? 1 : -1;
    }
    
    let aValue = a[sortConfig.key];
    let bValue = b[sortConfig.key];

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

  const handleExportPDF = async () => {
    const headers = ['الوصف', 'الفئة', 'التاريخ', 'المبلغ'];
    const data = expenses.map((exp: any) => [
      exp.title,
      exp.category || 'عام',
      exp.date,
      `${(exp.amount || 0).toLocaleString()} ج.م`
    ]);
    
    await exportToPDF('تقرير المصروفات', headers, data, 'expenses_report');
    addNotification("نجاح", "تم تصدير تقرير المصروفات بنجاح", "success");
  };

  const handleShareJPG = async (expense: any) => {
    const element = document.createElement('div');
    element.style.padding = '40px';
    element.style.background = 'white';
    element.style.width = '500px';
    element.style.direction = 'rtl';
    element.style.fontFamily = 'Arial, sans-serif';
    element.style.border = '2px solid black';
    
    element.innerHTML = `
      <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid black; padding-bottom: 20px;">
        <h1 style="font-size: 32px; font-weight: 900; margin: 0;">إيصال مصروف</h1>
      </div>
      <div style="space-y: 20px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 20px; border-bottom: 2px solid #eee; padding-bottom: 10px;">
          <span style="font-weight: 900;">البيان:</span>
          <span style="font-weight: bold;">${expense.title}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 20px; border-bottom: 2px solid #eee; padding-bottom: 10px;">
          <span style="font-weight: 900;">الفئة:</span>
          <span style="font-weight: bold;">${expense.category}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 20px; border-bottom: 2px solid #eee; padding-bottom: 10px;">
          <span style="font-weight: 900;">التاريخ:</span>
          <span style="font-weight: bold;">${expense.date}</span>
        </div>
        <div style="margin-top: 40px; padding: 20px; background: #f0f0f0; border: 2px solid black; text-align: center;">
          <div style="font-size: 18px; font-weight: 900; margin-bottom: 5px;">المبلغ الإجمالي</div>
          <div style="font-size: 36px; font-weight: 900;">${(expense.amount || 0).toLocaleString()} ج.م</div>
        </div>
      </div>
      <div style="text-align: center; margin-top: 40px; font-weight: bold; color: #666;">
        NEXUS ERP - نظام إدارة المؤسسات
      </div>
    `;
    
    document.body.appendChild(element);
    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: '#ffffff'
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      const link = document.createElement('a');
      link.download = `expense-${expense.id}.jpg`;
      link.href = dataUrl;
      link.click();
      addNotification("تم التصدير", "تم حفظ صورة المصروف بنجاح", "success");
    } catch (err) {
      console.error(err);
      addNotification("خطأ", "تعذر تصدير الصورة", "error");
    } finally {
      document.body.removeChild(element);
    }
  };

  const handleSave = () => {
    if (!newExpense.title || !newExpense.amount) {
      addNotification("خطأ", "يرجى إدخال الوصف والمبلغ", "error");
      return;
    }
    const expense = {
      id: editingExpense ? editingExpense.id : Date.now().toString(),
      title: newExpense.title,
      amount: Number(newExpense.amount),
      date: newExpense.date ? new Date(newExpense.date).toLocaleDateString('en-GB').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString()) : new Date().toLocaleDateString('en-GB').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString()),
      category: newExpense.category,
      createdAt: editingExpense ? editingExpense.createdAt : new Date().toISOString()
    };

    if (editingExpense) {
      setExpenses((prev: any) => prev.map((e: any) => e.id === editingExpense.id ? expense : e));
      addNotification("تم التعديل", "تم تعديل المصروف بنجاح", "success");
    } else {
      setExpenses((prev: any) => [expense, ...prev]);
      addNotification("تم الحفظ", "تم تسجيل المصروف بنجاح", "success");
    }

    setNewExpense({ title: '', amount: '', date: new Date().toISOString().split('T')[0], category: 'عام' });
    setIsModalOpen(false);
    setEditingExpense(null);
  };

  const handleDelete = () => {
    if (!expenseToDelete) return;
    
    if (onDeleteExpense) {
      onDeleteExpense(expenseToDelete);
    } else {
      const deletedItem = {
        id: Date.now().toString(),
        type: 'expense',
        data: expenseToDelete,
        deletedAt: new Date().toISOString()
      };
      
      setRecycleBin((prev: any) => [deletedItem, ...prev]);
      setExpenses((prev: any) => prev.filter((e: any) => e.id !== expenseToDelete.id));
      addNotification("تم الحذف", "تم نقل المصروف إلى سلة المحذوفات", "info");
    }
    setExpenseToDelete(null);
  };

  const openEditModal = (expense: any) => {
    setEditingExpense(expense);
    setNewExpense({
      title: expense.title,
      amount: expense.amount.toString(),
      date: expense.date,
      category: expense.category || 'عام'
    });
    setIsModalOpen(true);
  };

  const openAddModal = () => {
    setEditingExpense(null);
    setNewExpense({ title: '', amount: '', date: new Date().toISOString().split('T')[0], category: 'عام' });
    setIsModalOpen(true);
  };

  const totalExpenses = expenses.reduce((acc: number, exp: any) => acc + (exp.amount || 0), 0);

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 md:gap-6">
        <div>
          <h2 className="text-3xl md:text-5xl font-black tracking-tighter flex items-center gap-3 md:gap-4 text-slate-800">
            <Wallet size={32} className="text-rose-500 md:w-12 md:h-12" /> المصروفات
          </h2>
          <p className="text-slate-500 font-bold mt-1 md:mt-2 text-sm md:text-base">تتبع وإدارة جميع المصاريف التشغيلية</p>
        </div>
        <div className="flex flex-wrap gap-2 md:gap-4 w-full md:w-auto">
          <Button 
            variant="secondary" 
            className="flex-1 md:flex-none shadow-sm flex items-center justify-center gap-2 text-sm md:text-base px-4 py-2 md:py-3"
            onClick={handleExportPDF}
          >
            <FileText size={18} className="md:w-5 md:h-5" /> تصدير PDF
          </Button>
          <Button onClick={openAddModal} className="flex-1 md:flex-none py-2 md:py-4 text-base md:text-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center">
            <Plus size={20} className="md:w-6 md:h-6" /> تسجيل مصروف
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
        <Card className="bg-rose-50 border-rose-100 flex flex-col gap-2 shadow-sm p-4 md:p-6">
          <span className="text-slate-500 font-bold text-[10px] md:text-xs uppercase tracking-widest">إجمالي مصروفات الشهر</span>
          <div className="text-3xl md:text-4xl font-black text-rose-600 tracking-tighter">{(totalExpenses || 0).toLocaleString()} <span className="text-xs md:text-sm opacity-50">جنيه</span></div>
        </Card>
        <Card className="flex flex-col gap-2 border-gray-100 shadow-sm p-4 md:p-6">
          <span className="text-slate-500 font-bold text-[10px] md:text-xs uppercase tracking-widest">عدد العمليات</span>
          <div className="text-3xl md:text-4xl font-black tracking-tighter text-slate-800">{expenses.length} <span className="text-xs md:text-sm opacity-50">عملية</span></div>
        </Card>
        <Card className="flex flex-col gap-2 border-gray-100 shadow-sm p-4 md:p-6">
          <span className="text-slate-500 font-bold text-[10px] md:text-xs uppercase tracking-widest">إجمالي المصروفات</span>
          <div className="text-3xl md:text-4xl font-black tracking-tighter text-slate-800">{(totalExpenses || 0).toLocaleString()} <span className="text-xs md:text-sm opacity-50">جنيه</span></div>
        </Card>
      </div>

      <div className="flex flex-wrap gap-4">
        <div className="flex-1 min-w-[300px]">
          <Input 
            placeholder="ابحث في المصروفات..." 
            className="py-3" 
            showSearch={true}
            showVoice={true}
            value={query}
            onChange={(e: any) => setQuery(e.target.value)}
            onVoiceResult={(text: string) => setQuery(text)}
          />
        </div>
        <DateFilter 
          activeFilter={dateFilter}
          onFilterChange={setDateFilter}
          customRange={customDateRange}
          onCustomRangeChange={setCustomDateRange}
        />
      </div>

      <Card className="p-0 overflow-hidden border-gray-100 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right" dir="rtl">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] cursor-pointer hover:bg-white/10 transition-colors min-w-[200px]"
                  onClick={() => handleSort('title')}
                >
                  <div className="flex items-center gap-2">
                    البيان / الوصف
                    {sortConfig.key === 'title' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] cursor-pointer hover:bg-white/10 transition-colors min-w-[120px]"
                  onClick={() => handleSort('category')}
                >
                  <div className="flex items-center gap-2">
                    التصنيف
                    {sortConfig.key === 'category' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] cursor-pointer hover:bg-white/10 transition-colors min-w-[120px]"
                  onClick={() => handleSort('amount')}
                >
                  <div className="flex items-center gap-2">
                    المبلغ
                    {sortConfig.key === 'amount' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
                <th 
                  className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] cursor-pointer hover:bg-white/10 transition-colors min-w-[120px]"
                  onClick={() => handleSort('date')}
                >
                  <div className="flex items-center gap-2">
                    التاريخ
                    {sortConfig.key === 'date' && (
                      sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
                    )}
                  </div>
                </th>
                <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center min-w-[80px]">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 italic text-sm md:text-base">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-24 text-center">
                    <div className="flex flex-col items-center gap-4 text-slate-200">
                      <Receipt size={80} strokeWidth={1} />
                      <p className="font-bold text-2xl">لا توجد مصروفات مسجلة</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp: any) => (
                  <tr key={exp.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600 transition-colors group-hover:bg-rose-100">
                          <ArrowDownRight size={20} />
                        </div>
                        <span className="font-bold text-lg text-slate-800">{exp.title}</span>
                      </div>
                    </td>
                    <td className="p-6">
                      <Badge color="yellow" className="rounded-lg px-3 py-1 font-bold">{exp.category || 'عام'}</Badge>
                    </td>
                    <td className="p-6">
                      <span className="text-xl font-black text-slate-800">{(exp.amount || 0).toLocaleString()} <span className="text-xs font-bold text-slate-400">جنيه</span></span>
                    </td>
                    <td className="p-6 font-medium text-slate-500">{exp.date}</td>
                    <td className="p-6">
                      <div className="flex justify-center">
                        <ThreeDotsMenu 
                          align="right"
                          options={[
                            { label: 'تصدير صورة', icon: ImageIcon, onClick: () => handleShareJPG(exp) },
                            { label: 'تعديل', icon: Edit2, onClick: () => openEditModal(exp) },
                            { label: 'حذف', icon: Trash2, onClick: () => setExpenseToDelete(exp), variant: 'danger' },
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

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingExpense ? "تعديل مصروف" : "تسجيل مصروف جديد"}>
        <div className="space-y-8">
          <div className="space-y-3">
            <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">البيان / الوصف</label>
            <Input 
              placeholder="مثال: فاتورة كهرباء، إيجار، رواتب..." 
              value={newExpense.title}
              onChange={(e: any) => setNewExpense({ ...newExpense, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-3">
              <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">المبلغ</label>
              <div className="relative">
                <Input 
                  type="number" 
                  placeholder="0.00" 
                  className="py-4 pl-12 font-black text-xl"
                  value={newExpense.amount}
                  onChange={(e: any) => setNewExpense({ ...newExpense, amount: e.target.value })}
                />
                <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={24} />
              </div>
            </div>
            <div className="space-y-3">
              <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">التصنيف</label>
              <Input 
                placeholder="مثال: تشغيل، إيجار، رواتب..." 
                value={newExpense.category}
                onChange={(e: any) => setNewExpense({ ...newExpense, category: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-3">
            <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">التاريخ</label>
            <Input 
              type="date" 
              value={newExpense.date}
              onChange={(e: any) => setNewExpense({ ...newExpense, date: e.target.value })}
            />
          </div>
          <div className="flex flex-col md:flex-row gap-4 pt-4">
            <Button variant="success" className="flex-1 py-5 text-2xl shadow-lg hover:shadow-xl transition-all" onClick={handleSave}>حفظ المصروف</Button>
            <Button variant="secondary" className="px-12 py-5 font-bold text-xl" onClick={() => setIsModalOpen(false)}>إلغاء</Button>
          </div>
        </div>
      </Modal>

      <ConfirmModal 
        isOpen={!!expenseToDelete}
        onClose={() => setExpenseToDelete(null)}
        onConfirm={handleDelete}
        title="تأكيد الحذف"
        message={`هل أنت متأكد من حذف مصروف "${expenseToDelete?.title}"؟ سيتم نقله إلى سلة المحذوفات.`}
      />
    </div>
  );
};

