import React, { useState, useMemo } from 'react';
import { 
  HandCoins, UserPlus, UserMinus, Search, Printer, Trash2, 
  Plus, Calendar, ArrowDownLeft, ArrowUpRight, Filter, Users, Truck,
  FileText, Edit3, ChevronRight, X as CloseIcon, Share2
} from 'lucide-react';
import { Card, Button, Input, Modal, Badge, ConfirmModal } from './BrutalUI';
import { motion, AnimatePresence } from 'motion/react';
import { exportToPDF } from './lib/pdfExport';
import { useNotifications } from './NotificationProvider';

export const DebtsView = ({ debts = [], setDebts, customers = [], setCustomers, suppliers = [], setSuppliers, setRecycleBin }: any) => {
  const [activeTab, setActiveTab] = useState<'customers' | 'suppliers'>('customers');
  const [isPersonModalOpen, setIsPersonModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [itemToDelete, setItemToDelete] = useState<any>(null);
  const [personToDelete, setPersonToDelete] = useState<any>(null);
  const [editingDebt, setEditingDebt] = useState<any>(null);
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const { addNotification } = useNotifications();
  
  const [personSearch, setPersonSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  const handleShareDebtTransaction = async (debt: any) => {
    try {
      const element = document.createElement('div');
      element.style.padding = '40px';
      element.style.background = 'white';
      element.style.width = '500px';
      element.style.direction = 'rtl';
      element.style.fontFamily = 'Cairo, Arial, sans-serif';
      element.style.border = '8px solid black';
      
      const balance = personTotals[debt.personName] || 0;
      const statusText = balance > 0 ? (activeTab === 'customers' ? 'عليه' : 'علينا') : 'له/خالص';

      element.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 4px solid black; padding-bottom: 20px;">
          <h1 style="font-size: 32px; font-weight: 900; margin: 0;">إيصال حركة مالي</h1>
        </div>
        <div style="text-align: center; margin-bottom: 30px;">
          <h2 style="font-size: 36px; font-weight: 900; margin: 0; color: #1e293b;">${debt.personName}</h2>
        </div>
        <div style="space-y: 20px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 24px; border-bottom: 2px solid #eee; padding-bottom: 10px;">
            <span style="font-weight: 900;">التاريخ:</span>
            <span style="font-weight: bold;">${debt.date}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 24px; border-bottom: 2px solid #eee; padding-bottom: 10px;">
            <span style="font-weight: 900;">نوع الحركة:</span>
            <span style="font-weight: bold; color: ${debt.type === 'gave' ? '#e11d48' : '#059669'};">${debt.type === 'gave' ? 'أعطيت (سحب)' : 'أخذت (قبض)'}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 32px; border-bottom: 4px solid black; padding-bottom: 10px;">
            <span style="font-weight: 900;">المبلغ:</span>
            <span style="font-weight: 900;">${(debt.amount || 0).toLocaleString()} ج.م</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 24px; background: #f8fafc; padding: 15px; border-radius: 12px;">
            <span style="font-weight: 900;">الرصيد المتبقي:</span>
            <span style="font-weight: 900; color: ${balance > 0 ? '#e11d48' : '#059669'};">${Math.abs(balance).toLocaleString()} ج.م ${statusText}</span>
          </div>
          ${debt.notes ? `
          <div style="margin-top: 20px; font-size: 20px; font-style: italic; color: #64748b;">
            <span style="font-weight: 900; display: block; margin-bottom: 5px;">ملاحظات:</span>
            ${debt.notes}
          </div>
          ` : ''}
        </div>
        <div style="text-align: center; margin-top: 40px; font-weight: bold; color: #666; border-top: 2px dashed #ccc; padding-top: 20px;">
          NEXUS ERP - نظام إدارة المؤسسات
        </div>
      `;
      
      document.body.appendChild(element);
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(element, {
        scale: 3, // Ultra high quality
        backgroundColor: '#ffffff',
        useCORS: true
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      document.body.removeChild(element);

      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const file = new File([blob], `debt-${debt.personName}-${Date.now()}.jpg`, { type: 'image/jpeg' });

      if (navigator.share) {
        await navigator.share({
          files: [file],
          title: `إيصال ${debt.personName}`,
          text: `حركة مالية لـ ${debt.personName}`
        });
      } else {
        const link = document.createElement('a');
        link.download = `debt-${debt.personName}.jpg`;
        link.href = dataUrl;
        link.click();
      }
      addNotification("تمت المشاركة", "تم تصدير الإيصال بنجاح", "success");
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error(err);
      addNotification("خطأ", "تعذر مشاركة البيانات", "error");
    }
  };

  const handleSharePersonInfo = async (person: any) => {
    try {
      const element = document.createElement('div');
      element.style.padding = '50px';
      element.style.background = 'white';
      element.style.width = '600px';
      element.style.direction = 'rtl';
      element.style.fontFamily = 'Cairo, Arial, sans-serif';
      element.style.border = '12px solid black';
      element.style.textAlign = 'center';
      
      const balance = personTotals[person.name] || 0;
      const statusText = balance > 0 ? (activeTab === 'customers' ? 'عليه' : 'علينا') : 'له/خالس';

      element.innerHTML = `
        <div style="margin-bottom: 40px; border-bottom: 6px solid black; padding-bottom: 30px;">
          <h1 style="font-size: 40px; font-weight: 900; margin: 0; color: #1e293b;">بطاقة تعريف ${activeTab === 'customers' ? 'عميل' : 'مورد'}</h1>
        </div>
        <div style="margin-bottom: 30px;">
          <div style="width: 120px; height: 120px; background: #f1f5f9; border: 4px solid black; border-radius: 30px; display: inline-flex; items-center; justify-center; font-size: 60px; font-weight: 900; margin-bottom: 20px;">
            ${person.name.charAt(0)}
          </div>
          <h2 style="font-size: 48px; font-weight: 900; margin: 0; color: black;">${person.name}</h2>
        </div>
        <div style="text-align: right; space-y: 20px; background: #f8fafc; padding: 30px; border: 4px solid black; border-radius: 20px;">
          <div style="margin-bottom: 20px; border-bottom: 2px solid #cbd5e1; padding-bottom: 10px;">
            <p style="font-size: 18px; font-weight: bold; color: #64748b; margin: 0;">رقم الهاتف</p>
            <p style="font-size: 32px; font-weight: 900; margin: 5px 0;">${person.phone || '---'}</p>
          </div>
          <div style="margin-bottom: 20px; border-bottom: 2px solid #cbd5e1; padding-bottom: 10px;">
            <p style="font-size: 18px; font-weight: bold; color: #64748b; margin: 0;">العنوان</p>
            <p style="font-size: 28px; font-weight: 900; margin: 5px 0;">${person.address || '---'}</p>
          </div>
          <div style="margin-top: 30px; background: white; border: 4px solid black; padding: 20px; border-radius: 15px;">
            <p style="font-size: 18px; font-weight: bold; color: #64748b; margin: 0;">الرصيد المتبقي</p>
            <p style="font-size: 36px; font-weight: 900; margin: 5px 0; color: ${balance > 0 ? '#e11d48' : '#059669'};">
              ${Math.abs(balance).toLocaleString()} ج.م <span style="font-size: 24px;">${statusText}</span>
            </p>
          </div>
        </div>
        <div style="text-align: center; margin-top: 50px; font-weight: 900; font-size: 18px; color: #1e293b; border-top: 4px dashed black; padding-top: 30px;">
          NEXUS ERP - نظام إدارة المؤسسات الذكي
        </div>
      `;
      
      document.body.appendChild(element);
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(element, {
        scale: 4, // Very high quality
        backgroundColor: '#ffffff',
        useCORS: true
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.98);
      document.body.removeChild(element);

      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const file = new File([blob], `contact-${person.name}.jpg`, { type: 'image/jpeg' });

      if (navigator.share) {
        await navigator.share({
          files: [file],
          title: `بيانات ${person.name}`,
          text: `بطاقة تعريف ${person.name}`
        });
      } else {
        const link = document.createElement('a');
        link.download = `contact-${person.name}.jpg`;
        link.href = dataUrl;
        link.click();
      }
      addNotification("تمت المشاركة", "تم تصدير بطاقة البيانات بنجاح", "success");
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error(err);
      addNotification("خطأ", "تعذر مشاركة البيانات", "error");
    }
  };

  const [newDebt, setNewDebt] = useState({

    personId: '',
    personName: '',
    amount: '',
    type: 'took' as 'took' | 'gave', // took = أخذت, gave = أعطيت
    date: new Date().toISOString().split('T')[0],
    notes: ''
  });

  const currentPeople = activeTab === 'customers' ? customers : suppliers;
  
  const filteredPeople = useMemo(() => {
    if (!personSearch) return currentPeople;
    return currentPeople.filter((p: any) => p.name.includes(personSearch));
  }, [currentPeople, personSearch]);

  const filteredDebts = useMemo(() => {
    return debts.filter((d: any) => 
      d.personType === (activeTab === 'customers' ? 'customer' : 'supplier') &&
      (d.personName.includes(searchQuery) || d.notes.includes(searchQuery))
    );
  }, [debts, activeTab, searchQuery]);

  // Calculate totals per person
  const personTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    const currentDebts = debts.filter((d: any) => 
      d.personType === (activeTab === 'customers' ? 'customer' : 'supplier')
    );
    
    currentDebts.forEach((d: any) => {
      const amount = Number(d.amount);
      if (!totals[d.personName]) totals[d.personName] = 0;
      
      // User Logic:
      // "أخذت" (took) = Customer gave me (Payment) -> Subtract from debt
      // "أعطيت" (gave) = Customer took from me (Debt) -> Add to debt
      
      if (d.type === 'gave') {
        totals[d.personName] += amount;
      } else {
        totals[d.personName] -= amount;
      }
    });
    return totals;
  }, [debts, activeTab]);

  const peopleWithDebts = useMemo(() => {
    // Only show people who have a balance OR active debt records in the table
    const peopleWithRecords = new Set(debts.filter(d => d.personType === (activeTab === 'customers' ? 'customer' : 'supplier')).map(d => d.personName));

    const filtered = currentPeople.filter((p: any) => {
      const hasBalance = personTotals[p.name] && personTotals[p.name] !== 0;
      const hasRecords = peopleWithRecords.has(p.name);
      
      return (hasBalance || hasRecords) && (
        p.name?.toLowerCase().includes((searchQuery || '').toLowerCase()) ||
        p.phone?.includes(searchQuery)
      );
    });
    
    return filtered.map((p: any) => ({
      ...p,
      balance: personTotals[p.name] || 0
    })).sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
  }, [currentPeople, personTotals, searchQuery, debts, activeTab]);

  const handleAddPerson = (person: any) => {
    setSelectedPerson(person.name);
    setIsPersonModalOpen(false);
    setPersonSearch('');
  };

  const handleSave = (e: any) => {
    e.preventDefault();
    if (!newDebt.personName || !newDebt.amount) return;

    let personId = newDebt.personId;
    let personName = newDebt.personName;

    // If personId is empty, it means we must find or create the person
    if (!personId) {
      const existingInDirectory = currentPeople.find((p: any) => p.name.trim().toLowerCase() === personName.trim().toLowerCase());
      
      if (existingInDirectory) {
        personId = existingInDirectory.id;
        personName = existingInDirectory.name;
      } else {
        // Create new person logic
        const newPerson = {
          id: Date.now().toString(),
          name: personName,
          phone: '',
          address: '',
          type: activeTab === 'customers' ? 'customer' : 'supplier',
          createdAt: new Date().toISOString()
        };
        
        if (activeTab === 'customers') {
          setCustomers((prev: any) => {
            // Final safety check to prevent double addition
            if (prev.some((c: any) => c.name.trim().toLowerCase() === personName.trim().toLowerCase())) return prev;
            return [...prev, newPerson];
          });
        } else {
          setSuppliers((prev: any) => {
            if (prev.some((s: any) => s.name.trim().toLowerCase() === personName.trim().toLowerCase())) return prev;
            return [...prev, newPerson];
          });
        }
        personId = newPerson.id;
      }
    }

    if (editingDebt) {
      setDebts((prev: any) => prev.map((d: any) => d.id === editingDebt.id ? {
        ...d,
        ...newDebt,
        amount: Number(newDebt.amount),
        personId,
        personName
      } : d));
      addNotification('تم تعديل الحركة بنجاح', 'success');
      setEditingDebt(null);
    } else {
      const debtData = {
        id: Date.now().toString(),
        ...newDebt,
        personId,
        personName,
        amount: Number(newDebt.amount),
        personType: activeTab === 'customers' ? 'customer' : 'supplier',
        createdAt: new Date().toISOString()
      };

      setDebts((prev: any) => [debtData, ...prev]);
      addNotification('تم إضافة الحركة بنجاح', 'success');
    }

    setIsPersonModalOpen(false);
    setPersonSearch('');
    setNewDebt({
      personId: '',
      personName: '',
      amount: '',
      type: 'took',
      date: new Date().toISOString().split('T')[0],
      notes: ''
    });
  };

  const handleDelete = () => {
    if (!itemToDelete) return;
    
    const deletedItem = {
      id: Date.now().toString(),
      type: 'debt',
      data: itemToDelete,
      deletedAt: new Date().toISOString()
    };
    
    setRecycleBin((prev: any) => [deletedItem, ...prev]);
    setDebts(debts.filter((d: any) => d.id !== itemToDelete.id));
    setItemToDelete(null);
    addNotification('تم حذف الحركة بنجاح', 'success');
  };

  const handleDeletePerson = () => {
    if (!personToDelete) return;
    
    const deletedItem = {
      id: Date.now().toString(),
      type: activeTab === 'customers' ? 'customer_debt_profile' : 'supplier_debt_profile',
      data: personToDelete,
      deletedAt: new Date().toISOString()
    };
    
    setRecycleBin((prev: any) => [deletedItem, ...prev]);
    
    // Remove the person from the main list
    if (activeTab === 'customers') {
      setCustomers((prev: any) => prev.filter((c: any) => c.id !== personToDelete.id));
    } else {
      setSuppliers((prev: any) => prev.filter((s: any) => s.id !== personToDelete.id));
    }
    
    // Optional: also delete all their debt records
    setDebts((prev: any) => prev.filter((d: any) => d.personName !== personToDelete.name));
    
    setPersonToDelete(null);
    addNotification(`تم حذف ${activeTab === 'customers' ? 'العميل' : 'المورد'} بنجاح`, 'success');
  };

  const handleEdit = (debt: any) => {
    setEditingDebt(debt);
    setNewDebt({
      personId: debt.personId,
      personName: debt.personName,
      amount: debt.amount.toString(),
      type: debt.type,
      date: debt.date,
      notes: debt.notes || ''
    });
    setPersonSearch(debt.personName);
    // When editing a specific transaction, we use the transaction modal
    // But since we refactored, let's use a separate state or reuse
    setIsPersonModalOpen(true);
  };

  const exportPersonDebts = async (personName: string) => {
    const personDebts = debts
      .filter((d: any) => d.personName === personName)
      .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const total = personDebts.reduce((acc: number, d: any) => 
      acc + (d.type === 'gave' ? Number(d.amount) : -Number(d.amount)), 0
    );

    const headers = ['التاريخ', 'النوع', 'المبلغ', 'ملاحظات'];
    const data = personDebts.map((d: any) => [
      d.date,
      d.type === 'gave' ? 'أعطيت' : 'أخذت',
      `${(d.amount || 0).toLocaleString()} ج.م`,
      d.notes || '-'
    ]);

    await exportToPDF(
      `كشف حساب - ${personName}`,
      headers,
      data,
      `report-debts-${personName}`,
      `إجمالي الرصيد: ${Math.abs(total || 0).toLocaleString()} ج.م ${total > 0 ? (activeTab === 'customers' ? '(عليه)' : '(علينا)') : '(خالص/له)'}`
    );
    addNotification('تم تصدير كشف الحساب بنجاح', 'success');
  };

  const exportSingleDebt = async (debt: any) => {
    const headers = ['البيان', 'التفاصيل'];
    const data = [
      ['الاسم', debt.personName],
      ['التاريخ', debt.date],
      ['النوع', debt.type === 'gave' ? 'أعطيت' : 'أخذت'],
      ['المبلغ', `${(debt.amount || 0).toLocaleString()} ج.م`],
      ['ملاحظات', debt.notes || '-']
    ];

    await exportToPDF(
      `إيصال حركة دين - ${debt.personName}`,
      headers,
      data,
      `debt-receipt-${debt.id}`
    );
    addNotification('تم تصدير الإيصال بنجاح', 'success');
  };

  const totalBalance = (Object.values(personTotals) as number[]).reduce((acc, curr) => acc + curr, 0);

  return (
    <div className="space-y-10 font-['Cairo']" dir="rtl">
      {selectedPerson ? (
        <div className="space-y-6 md:space-y-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 md:gap-6">
             <div className="flex items-center gap-4 md:gap-6 w-full md:w-auto">
              <Button variant="secondary" onClick={() => setSelectedPerson(null)} className="p-2 md:p-4 shadow-sm border-gray-100 flex items-center justify-center">
                <ChevronRight size={20} className="md:w-6 md:h-6" />
              </Button>
              <div className="flex-1 min-w-0">
                <h2 className="text-2xl md:text-5xl font-black tracking-tighter text-slate-800 truncate">{selectedPerson}</h2>
                <p className="text-slate-500 font-bold text-sm md:text-base">كشف حساب تفصيلي</p>
              </div>
            </div>
            <div className="flex gap-2 md:gap-4 w-full md:w-auto">
              <Button 
                onClick={() => handleSharePersonInfo(peopleWithDebts.find((p: any) => p.name === selectedPerson))}
                className="bg-indigo-500 hover:bg-indigo-600 flex-1 md:flex-none py-2 md:py-4 px-4 md:px-8 text-sm md:text-lg shadow-lg flex items-center justify-center gap-2"
              >
                <Share2 size={18} className="md:w-5 md:h-5" /> مشاركة البيانات
              </Button>
              <Button onClick={() => exportPersonDebts(selectedPerson)} className="bg-amber-400 hover:bg-amber-500 flex-1 md:flex-none py-2 md:py-4 px-4 md:px-8 text-sm md:text-lg shadow-lg flex items-center justify-center gap-2">
                <Printer size={18} className="md:w-5 md:h-5" /> تصدير كشف الحساب
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
            <Card className="bg-slate-900 text-white shadow-2xl border-none p-4 md:p-8">
              <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">الرصيد الحالي</p>
              <p className={`text-2xl md:text-4xl font-black mt-1 ${personTotals[selectedPerson] > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {Math.abs(personTotals[selectedPerson] || 0).toLocaleString()} <span className="text-base md:text-xl opacity-50">ج.م</span> { (personTotals[selectedPerson] || 0) > 0 ? (activeTab === 'customers' ? '(عليه)' : '(علينا)') : '(خالص/له)'}
              </p>
            </Card>
          </div>

          <Card className="p-0 overflow-hidden border-gray-100 shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-right" dir="rtl">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] min-w-[100px]">التاريخ</th>
                    <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] min-w-[100px]">النوع</th>
                    <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] min-w-[120px]">المبلغ</th>
                    <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] min-w-[150px]">ملاحظات</th>
                    <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center min-w-[120px]">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 italic text-xs md:text-base">
                  {debts
                    .filter((d: any) => d.personName === selectedPerson)
                    .sort((a: any, b: any) => (b.createdAt || b.id) > (a.createdAt || a.id) ? 1 : -1)
                    .map((debt: any) => (
                    <tr key={debt.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-6 font-medium text-slate-500 text-sm italic">{debt.date}</td>
                      <td className="p-6 font-bold">
                        <Badge color={debt.type === 'gave' ? 'red' : 'green'} className="rounded-lg px-3 py-1 font-bold">
                          {debt.type === 'gave' ? 'أعطيت' : 'أخذت'}
                        </Badge>
                      </td>
                      <td className="p-6 font-black text-xl text-slate-800">{(debt.amount || 0).toLocaleString()} <span className="text-xs opacity-50 font-bold">ج.م</span></td>
                      <td className="p-6 font-medium text-slate-600 max-w-xs">{debt.notes || '-'}</td>
                      <td className="p-6">
                        <div className="flex justify-center gap-2">
                          <button 
                            className="p-2.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-all shadow-sm"
                            onClick={() => handleShareDebtTransaction(debt)}
                            title="مشاركة كصورة"
                          >
                            <Share2 size={18} />
                          </button>
                          <button 
                            className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 transition-all shadow-sm"
                            onClick={() => exportSingleDebt(debt)}
                            title="تصدير PDF"
                          >
                            <FileText size={18} />
                          </button>
                          <button 
                            className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 transition-all shadow-sm"
                            onClick={() => handleEdit(debt)}
                            title="تعديل"
                          >
                            <Edit3 size={18} />
                          </button>
                          <button 
                            className="p-2.5 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 transition-all shadow-sm"
                            onClick={() => setItemToDelete(debt)}
                            title="حذف"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="fixed bottom-6 md:bottom-10 left-1/2 -translate-x-1/2 flex gap-3 md:gap-4 z-50 w-[90%] md:w-auto">
            <Button 
              onClick={() => {
                setNewDebt({ ...newDebt, personName: selectedPerson, personId: debts.find(d => d.personName === selectedPerson)?.personId || '', type: 'took' });
                setIsPersonModalOpen(true);
              }}
              className="bg-emerald-500 hover:bg-emerald-600 py-3 md:py-6 px-6 md:px-12 text-lg md:text-2xl shadow-2xl flex-1 md:flex-none flex items-center justify-center gap-2 md:gap-3 transition-all transform hover:scale-105 active:scale-95"
            >
              <ArrowDownLeft size={20} className="md:w-7 md:h-7" /> أخذت
            </Button>
            <Button 
              onClick={() => {
                setNewDebt({ ...newDebt, personName: selectedPerson, personId: debts.find(d => d.personName === selectedPerson)?.personId || '', type: 'gave' });
                setIsPersonModalOpen(true);
              }}
              className="bg-rose-500 hover:bg-rose-600 py-3 md:py-6 px-6 md:px-12 text-lg md:text-2xl shadow-2xl flex-1 md:flex-none flex items-center justify-center gap-2 md:gap-3 transition-all transform hover:scale-105 active:scale-95"
            >
              <ArrowUpRight size={20} className="md:w-7 md:h-7" /> أعطيت
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6 md:space-y-10">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 md:gap-6">
            <div>
              <h2 className="text-3xl md:text-5xl font-black tracking-tighter flex items-center gap-3 md:gap-4 text-slate-800">
                <HandCoins size={32} className="text-emerald-500 md:w-12 md:h-12" /> سجل الديون
              </h2>
              <p className="text-slate-500 font-bold mt-1 md:mt-2 text-sm md:text-xl italic">إدارة الحسابات والمديونيات بنظام دقيق</p>
            </div>
            <div className="flex gap-4 w-full md:w-auto">
              <Button onClick={() => setIsPersonModalOpen(true)} className="flex-1 md:flex-none py-3 md:py-6 px-6 md:px-10 text-base md:text-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2">
                <UserPlus size={18} className="md:w-6 md:h-6" /> إضافة جديد
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
            <Card className="bg-slate-900 text-white shadow-2xl border-none p-6 md:p-8">
              <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">إجمالي الديون ({activeTab === 'customers' ? 'لنا' : 'علينا'})</p>
              <p className="text-2xl md:text-4xl font-black mt-1 text-emerald-400">{(totalBalance || 0).toLocaleString()} <span className="text-base md:text-xl opacity-50">ج.م</span></p>
            </Card>
          </div>

          <div className="flex gap-2 md:gap-4 p-1.5 bg-slate-100 rounded-2xl w-full sm:w-fit shadow-inner overflow-x-auto no-scrollbar">
            <button
              onClick={() => setActiveTab('customers')}
              className={`flex items-center gap-2 md:gap-3 px-4 md:px-8 py-2 md:py-3 rounded-xl font-bold transition-all whitespace-nowrap text-xs md:text-base ${
                activeTab === 'customers' ? 'bg-white text-indigo-600 shadow-sm outline-none' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Users size={16} className="md:w-5 md:h-5" /> ديون العملاء
            </button>
            <button
              onClick={() => setActiveTab('suppliers')}
              className={`flex items-center gap-2 md:gap-3 px-4 md:px-8 py-2 md:py-3 rounded-xl font-bold transition-all whitespace-nowrap text-xs md:text-base ${
                activeTab === 'suppliers' ? 'bg-white text-indigo-600 shadow-sm outline-none' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Truck size={16} className="md:w-5 md:h-5" /> ديون الموردين
            </button>
          </div>

          <div className="flex flex-wrap gap-4">
            <div className="w-full max-w-md">
              <Input 
                placeholder="بحث..." 
                className="py-4 text-lg"
                value={searchQuery}
                onChange={(e: any) => setSearchQuery(e.target.value)}
                showSearch={true}
              />
            </div>
          </div>

          <Card className="p-0 overflow-hidden border-gray-100 shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-right" dir="rtl">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] min-w-[200px]">الاسم</th>
                    <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] min-w-[150px]">الرصيد الحالي</th>
                    <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center min-w-[120px]">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 italic text-sm md:text-base">
                  {peopleWithDebts.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="p-24 text-center">
                        <div className="flex flex-col items-center gap-4 text-slate-200">
                          <Users size={80} strokeWidth={1} />
                          <p className="font-bold text-2xl text-slate-300">
                            {activeTab === 'customers' ? 'لا يوجد عملاء' : 'لا يوجد موردين'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    peopleWithDebts.map((person: any) => (
                      <tr key={person.name} className="hover:bg-slate-50 transition-colors group cursor-pointer" onClick={() => setSelectedPerson(person.name)}>
                        <td className="p-6 text-slate-800">
                           <div className="flex items-center gap-4">
                              <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xl transition-colors ${person.balance > 0 ? 'bg-rose-50 text-rose-600 group-hover:bg-rose-100' : 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100'}`}>
                                {person.name.charAt(0)}
                              </div>
                              <div>
                                <span className="font-bold text-xl block">{person.name}</span>
                                {person.phone && <span className="text-xs text-slate-400 font-bold">{person.phone}</span>}
                              </div>
                           </div>
                        </td>
                        <td className="p-6 font-black">
                          <div className={`text-2xl ${person.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {Math.abs(person.balance || 0).toLocaleString()} <span className="text-sm opacity-50 font-bold">ج.م</span>
                          </div>
                        </td>
                        <td className="p-6" onClick={(e) => e.stopPropagation()}>
                            <button 
                               className="p-3 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 transition-all shadow-sm"
                               onClick={() => handleSharePersonInfo(person)}
                               title="مشاركة البيانات"
                            >
                              <Share2 size={20} />
                            </button>
                            <button 
                              className="p-3 bg-amber-50 text-amber-600 rounded-xl hover:bg-amber-100 transition-all shadow-sm"
                              onClick={() => exportPersonDebts(person.name)}
                              title="طباعة كشف الحساب"
                            >
                              <Printer size={20} />
                            </button>
                            <button 
                              className="p-3 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-all shadow-sm"
                              onClick={() => setSelectedPerson(person.name)}
                            >
                              <ChevronRight size={20} />
                            </button>
                            <button 
                              className="p-3 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 transition-all shadow-sm"
                              onClick={() => setPersonToDelete(person)}
                              title="حذف"
                            >
                              <Trash2 size={20} />
                            </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      <Modal 
        isOpen={isPersonModalOpen && !selectedPerson && !editingDebt} 
        onClose={() => {
          setIsPersonModalOpen(false);
          setPersonSearch('');
          setShowDropdown(false);
        }} 
        title={`إضافة ${activeTab === 'customers' ? 'عميل' : 'مورد'} للدين`}
      >
        <div className="space-y-6">
          <div className="space-y-3 relative">
            <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">ابحث عن أو أضف {activeTab === 'customers' ? 'عميل' : 'مورد'}</label>
            <div className="relative">
              <Input 
                placeholder={activeTab === 'customers' ? "اسم العميل..." : "اسم المورد..."}
                value={personSearch}
                onChange={(e: any) => {
                  setPersonSearch(e.target.value);
                  setShowDropdown(true);
                }}
                onFocus={() => setShowDropdown(true)}
                showVoice={true}
                onVoiceResult={(text: string) => {
                  setPersonSearch(text);
                  setShowDropdown(true);
                }}
                className="py-4 text-xl font-bold"
              />
              {showDropdown && (
                <div className="absolute z-50 w-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-2xl max-h-60 overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200">
                  {filteredPeople.map((p: any) => (
                    <button
                      key={p.id}
                      type="button"
                      className="w-full text-right p-4 hover:bg-slate-50 font-bold text-lg border-b border-gray-100 last:border-0 transition-colors text-slate-700"
                      onClick={() => handleAddPerson(p)}
                    >
                      {p.name}
                    </button>
                  ))}
                  {personSearch && !currentPeople.some((p: any) => p.name === personSearch) && (
                    <button
                      type="button"
                      className="w-full text-right p-4 bg-emerald-50 hover:bg-emerald-100 font-bold text-lg text-emerald-700 flex items-center justify-between transition-colors"
                      onClick={() => {
                        const newPerson = {
                          id: Date.now().toString(),
                          name: personSearch,
                          phone: '',
                          address: '',
                          type: activeTab === 'customers' ? 'customer' : 'supplier'
                        };
                        if (activeTab === 'customers') {
                          setCustomers((prev: any) => [...prev, newPerson]);
                        } else {
                          setSuppliers((prev: any) => [...prev, newPerson]);
                        }
                        handleAddPerson(newPerson);
                      }}
                    >
                      <span className="font-bold whitespace-nowrap overflow-hidden text-ellipsis mr-2">إضافة "{personSearch || ''}" كجديد</span>
                      <Plus size={20} className="shrink-0" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
          <Button variant="secondary" className="w-full py-4 rounded-xl font-bold text-lg" onClick={() => setIsPersonModalOpen(false)}>إلغاء</Button>
        </div>
      </Modal>

      <Modal 
        isOpen={isPersonModalOpen && (!!selectedPerson || !!editingDebt)} 
        onClose={() => {
          setIsPersonModalOpen(false);
          setEditingDebt(null);
        }} 
        title={editingDebt ? "تعديل حركة دين" : `تسجيل حركة لـ ${selectedPerson}`}
      >
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">المبلغ</label>
              <Input 
                type="number" 
                placeholder="0.00" 
                value={newDebt.amount}
                onChange={(e: any) => setNewDebt({ ...newDebt, amount: e.target.value })}
                required
                className="text-2xl font-black py-5"
              />
            </div>
            <div className="space-y-3">
              <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">النوع</label>
              <select 
                className="w-full p-4 rounded-xl border border-gray-200 font-bold text-xl bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none transition-all shadow-sm"
                value={newDebt.type}
                onChange={(e: any) => setNewDebt({ ...newDebt, type: e.target.value as any })}
              >
                <option value="took">أخذت (أعطاني العميل)</option>
                <option value="gave">أعطيت (أخذ العميل)</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">التاريخ</label>
            <Input 
              type="date" 
              value={newDebt.date}
              onChange={(e: any) => setNewDebt({ ...newDebt, date: e.target.value })}
            />
          </div>

          <div className="space-y-3">
            <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">ملاحظات</label>
            <Input 
              placeholder="تفاصيل إضافية..." 
              value={newDebt.notes}
              onChange={(e: any) => setNewDebt({ ...newDebt, notes: e.target.value })}
            />
          </div>

          <div className="flex flex-col md:flex-row gap-4 pt-4">
            <Button type="submit" variant="success" className="flex-1 py-5 text-2xl shadow-lg hover:shadow-xl transition-all">حفظ الحركة</Button>
            <Button type="button" variant="secondary" className="px-10 py-5 font-bold text-xl" onClick={() => setIsPersonModalOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal 
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleDelete}
        title="تأكيد الحذف"
        message={`هل أنت متأكد من حذف هذه الحركة؟ سيتم نقلها إلى سلة المحذوفات.`}
      />

      <ConfirmModal 
        isOpen={!!personToDelete}
        onClose={() => setPersonToDelete(null)}
        onConfirm={handleDeletePerson}
        title={`حذف ${activeTab === 'customers' ? 'العميل' : 'المورد'}`}
        message={`هل أنت متأكد من حذف ${personToDelete?.name}؟ سيتم حذف جميع بياناته وحركات الديون الخاصة به.`}
      />
    </div>
  );
};
