import React, { useState, useRef } from 'react';
import { Users, UserPlus, Search, Printer, Trash2, Edit2, Phone, MapPin, Filter, UserCheck, Truck, Camera, Upload, X, Share2, MoreVertical, FileText } from 'lucide-react';
import { Card, Button, Input, Modal, Badge, ConfirmModal, ThreeDotsMenu } from './BrutalUI';
import { motion, AnimatePresence } from 'motion/react';
import { useNotifications } from './NotificationProvider';
import { exportToPDF } from './lib/pdfExport';

export const DirectoryView = ({ customers = [], setCustomers, suppliers = [], setSuppliers, setRecycleBin, invoices = [], purchases = [] }: any) => {
  const [activeTab, setActiveTab] = useState<'customers' | 'suppliers'>('customers');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingItem, setEditingItem] = useState<any>(null);
  const [itemToDelete, setItemToDelete] = useState<any>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [fullImage, setFullImage] = useState<string | null>(null);
  const { addNotification } = useNotifications();
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const currentData = activeTab === 'customers' ? customers : suppliers;
  const filteredData = currentData.filter((item: any) => 
    (item.name || '').includes(searchQuery) || (item.phone || '').includes(searchQuery)
  );

  const handleExportStatement = async (item: any) => {
    const isCustomer = activeTab === 'customers';
    const relatedTransactions = isCustomer 
      ? invoices.filter((inv: any) => inv.customer === item.name)
      : purchases.filter((pur: any) => pur.supplier === item.name);

    const headers = ['التاريخ', 'البيان', 'الإجمالي', 'المدفوع', 'المتبقي'];
    const data = relatedTransactions.map((t: any) => [
      t.date,
      t.isReturn ? `مرتجع #${t.id}` : `فاتورة #${t.id}`,
      `${(t.total || 0).toLocaleString()}`,
      `${(t.paidAmount || 0).toLocaleString()}`,
      `${(t.remainingAmount || 0).toLocaleString()}`
    ]);

    const totalBalance = relatedTransactions.reduce((acc: number, t: any) => acc + (t.remainingAmount || 0), 0);
    const footer = `إجمالي المديونية المتبقية: ${totalBalance.toLocaleString()} ج.م`;

    await exportToPDF(`كشف حساب: ${item.name}`, headers, data, `statement_${item.name}`, footer);
    addNotification("نجاح", "تم تصدير كشف الحساب بنجاح", "success");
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
        setCapturedImage(dataUrl);
        stopCamera();
      }
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setCapturedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: any) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const itemData = {
      id: editingItem ? editingItem.id : Math.floor(Math.random() * 10000).toString(),
      name: formData.get('name') as string,
      phone: formData.get('phone') as string,
      address: formData.get('address') as string,
      image: capturedImage,
      type: activeTab === 'customers' ? 'customer' : 'supplier'
    };

    if (activeTab === 'customers') {
      if (editingItem) {
        setCustomers((prev: any) => prev.map((c: any) => c.id === editingItem.id ? itemData : c));
      } else {
        setCustomers((prev: any) => [...prev, itemData]);
      }
    } else {
      if (editingItem) {
        setSuppliers((prev: any) => prev.map((s: any) => s.id === editingItem.id ? itemData : s));
      } else {
        setSuppliers((prev: any) => [...prev, itemData]);
      }
    }
    setIsModalOpen(false);
    setEditingItem(null);
    setCapturedImage(null);
  };

  const handleDelete = () => {
    if (!itemToDelete) return;
    
    const deletedItem = {
      id: Date.now().toString(),
      type: activeTab === 'customers' ? 'customer' : 'supplier',
      data: itemToDelete,
      deletedAt: new Date().toISOString()
    };
    
    setRecycleBin((prev: any) => [deletedItem, ...prev]);
    
    if (activeTab === 'customers') {
      setCustomers(customers.filter((c: any) => c.id !== itemToDelete.id));
    } else {
      setSuppliers(suppliers.filter((s: any) => s.id !== itemToDelete.id));
    }
    setItemToDelete(null);
  };

  const openAddModal = () => {
    setEditingItem(null);
    setCapturedImage(null);
    setIsModalOpen(true);
  };

  const handleShareCustomer = async (item: any) => {
    try {
      const element = document.createElement('div');
      element.style.padding = '40px';
      element.style.background = 'white';
      element.style.width = '500px';
      element.style.direction = 'rtl';
      element.style.fontFamily = 'Cairo, Arial, sans-serif';
      element.style.border = '8px solid black';
      
      element.innerHTML = `
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap');
        </style>
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 4px solid black; padding-bottom: 20px;">
          <h1 style="font-size: 32px; font-weight: 900; margin: 0; font-family: Cairo;">بيانات ${item.type === 'customer' ? 'عميل' : 'مورد'}</h1>
        </div>
        <div style="display: flex; flex-direction: column; align-items: center; margin-bottom: 30px;">
          ${item.image ? `<img src="${item.image}" style="width: 260px; height: 260px; border-radius: 20px; border: 4px solid black; object-fit: cover; margin-bottom: 20px;" />` : ''}
          <h2 style="font-size: 42px; font-weight: 900; margin: 0; font-family: Cairo; color: #1e293b;">${item.name}</h2>
        </div>
        <div style="border: 2px solid #eee; padding: 20px; border-radius: 20px; background: #fafafa;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 24px; border-bottom: 2px solid #ddd; padding-bottom: 10px;">
            <span style="font-weight: 900;">رقم الهاتف:</span>
            <span style="font-weight: bold; color: #475569;">${item.phone || 'غير مسجل'}</span>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 24px; padding-bottom: 10px;">
            <span style="font-weight: 900;">العنوان:</span>
            <span style="font-weight: bold; color: #475569;">${item.address || 'غير مسجل'}</span>
          </div>
        </div>
        <div style="text-align: center; margin-top: 40px; font-weight: bold; color: #666; border-top: 2px dashed #ccc; padding-top: 20px;">
          NEXUS ERP - نظام إدارة المؤسسات
        </div>
      `;
      
      document.body.appendChild(element);
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(element, {
        scale: 3, // High quality
        backgroundColor: '#ffffff',
        useCORS: true
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      document.body.removeChild(element);

      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const file = new File([blob], `${item.name}.jpg`, { type: 'image/jpeg' });

      if (navigator.share) {
        await navigator.share({
          files: [file],
          title: `بيانات ${item.name}`,
          text: `بيانات ${item.type === 'customer' ? 'العميل' : 'المورد'} ${item.name}`
        });
      } else {
        const link = document.createElement('a');
        link.download = `${item.name}.jpg`;
        link.href = dataUrl;
        link.click();
      }
      addNotification("تمت المشاركة", "تمت معالجة البيانات بنجاح", "success");
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error(err);
      addNotification("خطأ", "تعذر مشاركة البيانات", "error");
    }
  };
  const openEditModal = (item: any) => {
    setEditingItem(item);
    setCapturedImage(item.image || null);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-10 font-['Cairo']" dir="rtl">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 md:gap-6">
        <div>
          <h2 className="text-3xl md:text-5xl font-black tracking-tighter flex items-center gap-3 md:gap-4 text-slate-800">
            <Users size={32} className="text-purple-500 md:w-12 md:h-12" /> دليل العناوين
          </h2>
          <p className="text-slate-500 font-bold mt-1 md:mt-2 text-sm md:text-base italic">إدارة بيانات العملاء والموردين في مكان واحد</p>
        </div>
        <div className="flex flex-wrap gap-2 md:gap-4 w-full md:w-auto">
          <Button variant="secondary" className="flex-1 md:flex-none px-4 md:px-8 py-2 md:py-4 text-sm md:text-lg shadow-md border-slate-100 flex items-center justify-center gap-2" onClick={() => addNotification("PDF Export", "سيتم تصدير البيانات في الإصدار القادم", "info")}>
            <FileText size={18} className="md:w-5 md:h-5" /> تصدير PDF
          </Button>
          <Button onClick={openAddModal} className="flex-1 md:flex-none bg-purple-500 py-2 md:py-6 px-4 md:px-10 text-base md:text-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2">
            <UserPlus size={20} className="md:w-6 md:h-6" /> إضافة جديد
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 md:gap-4 p-1.5 bg-slate-100 rounded-2xl w-full sm:w-fit shadow-inner overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('customers')}
          className={`flex items-center gap-2 md:gap-3 px-4 md:px-8 py-2 md:py-3 rounded-xl font-bold transition-all whitespace-nowrap text-xs md:text-base ${
            activeTab === 'customers' ? 'bg-white text-indigo-600 shadow-sm outline-none' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <UserCheck size={18} className="md:w-5 md:h-5" /> العملاء
        </button>
        <button
          onClick={() => setActiveTab('suppliers')}
          className={`flex items-center gap-2 md:gap-3 px-4 md:px-8 py-2 md:py-3 rounded-xl font-bold transition-all whitespace-nowrap text-xs md:text-base ${
            activeTab === 'suppliers' ? 'bg-white text-indigo-600 shadow-sm outline-none' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Truck size={18} className="md:w-5 md:h-5" /> الموردين
        </button>
      </div>

      <div className="flex flex-wrap gap-4">
        <div className="w-full max-w-md">
          <Input 
            placeholder="بحث بالاسم أو رقم الهاتف..." 
            showSearch={true}
            showVoice={true}
            onVoiceResult={(text: string) => setSearchQuery(text)}
            onVoiceError={(err: string) => addNotification("خطأ في البحث الصوتي", err, "error")}
            className="py-4 text-lg"
            value={searchQuery}
            onChange={(e: any) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <Card className="p-0 overflow-hidden border-gray-100 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right" dir="rtl">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] min-w-[200px]">الاسم</th>
                <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] min-w-[150px]">بيانات الاتصال</th>
                <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] min-w-[150px]">العنوان</th>
                <th className="p-4 md:p-6 font-bold uppercase tracking-widest text-[10px] text-center min-w-[80px]">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 italic text-sm md:text-base">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-24 text-center">
                    <div className="flex flex-col items-center gap-4 text-slate-200">
                      <Users size={80} strokeWidth={1} />
                      <p className="font-bold text-2xl text-slate-300">
                        {activeTab === 'customers' ? 'لا يوجد عملاء' : 'لا يوجد موردين'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredData.map((item: any) => (
                  <tr key={item.id} className={`hover:bg-slate-50 transition-colors group`}>
                    <td className="p-6">
                      <div className="flex items-center gap-4">
                        {item.image ? (
                          <img 
                            src={item.image} 
                            alt={item.name} 
                            className="w-12 h-12 rounded-xl object-cover cursor-pointer hover:scale-110 transition-all shadow-md border-2 border-white"
                            referrerPolicy="no-referrer"
                            onClick={(e) => { e.stopPropagation(); setFullImage(item.image); }}
                          />
                        ) : (
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xl transition-colors ${activeTab === 'customers' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'}`}>
                            {item.name[0]}
                          </div>
                        )}
                        <span className="font-bold text-xl text-slate-800">{item.name}</span>
                      </div>
                    </td>
                    <td className="p-6">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 font-bold text-slate-600">
                          <Phone size={16} className="text-slate-400" /> {item.phone || 'غير مسجل'}
                        </div>
                      </div>
                    </td>
                    <td className="p-6 font-medium text-slate-500">
                      <div className="flex items-center gap-2">
                        <MapPin size={16} className="text-slate-400" /> {item.address || 'غير مسجل'}
                      </div>
                    </td>
                    <td className="p-6">
                      <div className="flex justify-center">
                        <ThreeDotsMenu 
                          align="left"
                          options={[
                            { label: 'كشف حساب PDF', icon: FileText, onClick: () => handleExportStatement(item) },
                            { label: 'مشاركة البيانات', icon: Share2, onClick: () => handleShareCustomer(item) },
                            { label: 'تعديل البيانات', icon: Edit2, onClick: () => openEditModal(item) },
                            { label: 'حذف الحساب', icon: Trash2, onClick: () => setItemToDelete(item), variant: 'danger' },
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

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingItem ? `تعديل بيانات ${activeTab === 'customers' ? 'العميل' : 'المورد'}` : `إضافة ${activeTab === 'customers' ? 'عميل' : 'مورد'} جديد`}
      >
        <form onSubmit={handleSave} className="space-y-8">
          <div className="flex flex-col items-center gap-6">
            <div className="relative group">
              {capturedImage ? (
                <div className="relative">
                  <img 
                    src={capturedImage} 
                    alt="Preview" 
                    className="w-32 h-32 rounded-2xl object-cover shadow-xl cursor-pointer hover:scale-105 transition-all border-4 border-white"
                    referrerPolicy="no-referrer"
                    onClick={() => setFullImage(capturedImage)}
                  />
                  <button 
                    type="button"
                    onClick={() => setCapturedImage(null)}
                    className="absolute -top-2 -right-2 bg-rose-500 text-white p-1.5 rounded-xl border-2 border-white shadow-lg transform hover:scale-110 transition-all"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="w-32 h-32 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 flex items-center justify-center shadow-inner">
                  <Users size={48} className="text-slate-200" />
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 shadow-sm border-gray-100">
                <Upload size={18} /> رفع صورة
              </Button>
              <Button type="button" variant="secondary" onClick={startCamera} className="flex items-center gap-2 shadow-sm border-gray-100">
                <Camera size={18} /> التقاط صورة
              </Button>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleImageUpload}
              />
            </div>
          </div>

          <AnimatePresence>
            {isCapturing && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/80 p-6 backdrop-blur-sm"
              >
                <div className="max-w-md w-full p-6 space-y-6 bg-white rounded-3xl shadow-2xl overflow-hidden">
                  <div className="relative aspect-square bg-slate-900 rounded-2xl overflow-hidden shadow-inner">
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                    <canvas ref={canvasRef} className="hidden" />
                  </div>
                  <div className="flex gap-4">
                    <Button onClick={captureImage} variant="success" className="flex-1 py-4 text-xl shadow-lg">التقاط</Button>
                    <Button onClick={stopCamera} variant="danger" className="px-8 font-bold">إلغاء</Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-6">
            <div className="space-y-3">
              <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">الاسم الكامل</label>
              <Input name="name" defaultValue={editingItem?.name} placeholder="ادخل الاسم هنا..." required className="text-xl font-bold py-5" />
            </div>
            <div className="space-y-3">
              <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">رقم الهاتف <span className="text-[10px] text-slate-400 font-normal">(اختياري)</span></label>
              <Input name="phone" defaultValue={editingItem?.phone} placeholder="01xxxxxxxxx" className="text-xl font-bold py-5" />
            </div>
            <div className="space-y-3">
              <label className="font-bold text-slate-700 text-sm uppercase tracking-wider">العنوان <span className="text-[10px] text-slate-400 font-normal">(اختياري)</span></label>
              <Input name="address" defaultValue={editingItem?.address} placeholder="العنوان بالتفصيل..." className="text-xl font-bold py-5" />
            </div>
          </div>
          <div className="flex flex-col md:flex-row gap-4 pt-4">
            <Button type="submit" variant="success" className="flex-1 py-5 text-2xl shadow-lg hover:shadow-xl transition-all">حفظ البيانات</Button>
            <Button type="button" variant="secondary" className="px-10 py-5 font-bold text-xl" onClick={() => setIsModalOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal 
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleDelete}
        title="تأكيد الحذف"
        message={`هل أنت متأكد من حذف ${activeTab === 'customers' ? 'العميل' : 'المورد'} "${itemToDelete?.name}"؟ سيتم نقله إلى سلة المحذوفات.`}
      />

      {/* Full Image Modal */}
      <Modal isOpen={!!fullImage} onClose={() => setFullImage(null)} title="عرض الصورة">
        <div className="flex justify-center p-2">
          <img 
            src={fullImage || ''} 
            alt="Full view" 
            className="max-w-full max-h-[70vh] rounded-2xl shadow-2xl border-4 border-white"
            referrerPolicy="no-referrer"
          />
        </div>
      </Modal>
    </div>
  );
};

