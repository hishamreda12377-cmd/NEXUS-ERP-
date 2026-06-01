import React, { useState, useEffect } from 'react';
import { 
  Settings, User, Building2, Bot, LogOut, ShieldCheck, Database, 
  Trash2, Trophy, Info, Github, Mail, Phone, ChevronLeft, 
  Cloud, HardDrive, RefreshCw, Sparkles, Bell, Lock, Globe,
  Upload, Download, Image as ImageIcon, Keyboard, Wallet, Printer, LogIn,
  AlertTriangle
} from 'lucide-react';
import { Card, Button, Input, Badge, Modal, ConfirmModal } from './BrutalUI';
import { signOut, updateProfile, updateEmail, handleFirestoreError, OperationType } from './firebase';
import { useNotifications } from './NotificationProvider';
import { motion, AnimatePresence } from 'motion/react';
import * as printerService from './services/printerService';

export const SettingsView = ({ user, data, setters, isFocusMode, setIsFocusMode, settings, setSettings, onRestoreTransaction, onLogin }: any) => {
  const [activeSubView, setActiveSubView] = useState<'main' | 'backup' | 'recycle' | 'about' | 'security'>('main');

  const [printerStatus, setPrinterStatus] = useState({ connected: false, name: '' });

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

  const renderSubView = () => {
    switch (activeSubView) {
      case 'main': return (
        <MainSettings 
          user={user} 
          companyInfo={data.companyInfo} 
          setCompanyInfo={setters.setCompanyInfo} 
          onNavigate={setActiveSubView} 
          isFocusMode={isFocusMode}
          setIsFocusMode={setIsFocusMode}
          settings={settings}
          setSettings={setSettings}
          onLogin={onLogin}
          printerStatus={printerStatus}
        />
      );
      case 'backup': return <BackupView user={user} data={data} setters={setters} onBack={() => setActiveSubView('main')} onLogin={onLogin} />;
      case 'recycle': return <RecycleBinView recycleBin={data.recycleBin} setters={setters} onBack={() => setActiveSubView('main')} onRestoreTransaction={onRestoreTransaction} />;
      case 'about': return <AboutDevView onBack={() => setActiveSubView('main')} />;
      case 'security': return <SecuritySettingsView user={user} data={data} setters={setters} onBack={() => setActiveSubView('main')} settings={settings} setSettings={setSettings} />;
      default: return <MainSettings user={user} companyInfo={data.companyInfo} setCompanyInfo={setters.setCompanyInfo} onNavigate={setActiveSubView} />;
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSubView}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          {renderSubView()}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

const MainSettings = ({ user, companyInfo, setCompanyInfo, onNavigate, isFocusMode, setIsFocusMode, settings, setSettings, onLogin, printerStatus }: any) => {
  const { addNotification } = useNotifications();
  const [localInfo, setLocalInfo] = useState(companyInfo || { name: '', phone: '', address: '', footer: '', logo: '' });
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    displayName: user?.displayName || '',
    email: user?.email || ''
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const logoInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (companyInfo) {
      setLocalInfo(companyInfo);
    }
  }, [companyInfo]);

  React.useEffect(() => {
    if (user) {
      setProfileForm({
        displayName: user.displayName || '',
        email: user.email || ''
      });
    }
  }, [user]);

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setLocalInfo((prev: any) => ({ ...prev, logo: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    setCompanyInfo(localInfo);
    addNotification("تم الحفظ", "تم حفظ بيانات مؤسستك بنجاح", "success");
  };

  const handleLogout = () => {
    setIsLogoutModalOpen(true);
  };

  const confirmLogout = () => {
    signOut();
    setIsLogoutModalOpen(false);
  };

  const handleUpdateProfile = async () => {
    if (!user) return;
    setIsSavingProfile(true);
    try {
      if (profileForm.displayName !== user.displayName) {
        await updateProfile(user, { displayName: profileForm.displayName });
      }
      if (profileForm.email !== user.email) {
        await updateEmail(user, profileForm.email);
      }
      addNotification("نجاح", "تم تحديث الملف الشخصي بنجاح", "success");
      setIsEditingProfile(false);
    } catch (error: any) {
      console.error("Profile update error:", error);
      if (error.code === 'auth/requires-recent-login') {
        addNotification("تنبيه", "هذا الإجراء يتطلب تسجيل الدخول مرة أخرى للأمان", "warning");
      } else {
        addNotification("خطأ", "فشل تحديث الملف الشخصي: " + error.message, "error");
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="space-y-10">
      <ConfirmModal 
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={confirmLogout}
        title="تأكيد تسجيل الخروج"
        message="هل أنت متأكد من تسجيل الخروج؟ سيتم إيقاف المزامنة السحابية المؤقتة وقد تفقد البيانات غير المحفوظة في وضع عدم الاتصال."
      />

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-5xl font-black tracking-tighter flex items-center gap-4">
            <Settings size={48} className="text-gray-400" /> الإعدادات
          </h2>
          <p className="text-gray-500 font-bold mt-2"> </p>
        </div>
        {user ? (
          <Button variant="danger" onClick={handleLogout} className="w-full md:w-auto py-4 text-xl">
            <LogOut size={24} /> تسجيل الخروج
          </Button>
        ) : (
          <Button variant="primary" onClick={onLogin} className="w-full md:w-auto py-4 text-xl">
            <LogIn size={24} /> تسجيل الدخول
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 space-y-10">
          {/* User Profile Card */}
          <Card className="space-y-8 border border-gray-100 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-6">
              <h3 className="text-3xl font-black flex items-center gap-3"><User size={32} /> الملف الشخصي</h3>
              <div className="flex items-center gap-3">
                <Button 
                  variant="secondary" 
                  className="p-3 shadow-sm border-gray-100"
                  onClick={() => setIsEditingProfile(true)}
                >
                  تعديل البيانات
                </Button>
                <Badge color="green" className="text-lg px-4 py-2">مدير النظام</Badge>
              </div>
            </div>
            
            <div className="bg-slate-900 text-white p-8 rounded-2xl flex flex-col md:flex-row items-center gap-8 shadow-lg">
              <div className="relative group">
                <img 
                  src={user?.photoURL || 'https://api.dicebear.com/7.x/notionists/svg?seed=Guest'} 
                  className="w-24 h-24 rounded-2xl border-2 border-white/20 shadow-sm group-hover:scale-105 transition-transform" 
                  referrerPolicy="no-referrer" 
                />
                <div className="absolute -bottom-2 -right-2 bg-amber-400 text-black p-2 rounded-xl border-2 border-white shadow-md">
                  <ShieldCheck size={20} />
                </div>
              </div>
              <div className="text-center md:text-right space-y-2">
                <p className="text-4xl font-black tracking-tight">{user?.displayName || 'مستخدم'}</p>
                <p className="text-gray-400 font-bold text-lg">{user?.email || 'وضع عدم الاتصال'}</p>
                <div className="flex flex-wrap gap-2 justify-center md:justify-start mt-4">
                  <Badge color={user ? "blue" : "gray"}>{user ? "Google Auth" : "Guest Mode"}</Badge>
                  <Badge color="purple">Premium Account</Badge>
                </div>
              </div>
            </div>
          </Card>

          {/* Edit Profile Modal */}
          <Modal
            isOpen={isEditingProfile}
            onClose={() => setIsEditingProfile(false)}
            title="تعديل الملف الشخصي"
            maxWidth="max-w-md"
          >
            <div className="space-y-6 p-4">
              <div className="space-y-3">
                <label className="font-black text-lg">اسم المستخدم</label>
                <Input 
                  value={profileForm.displayName}
                  onChange={(e: any) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                  placeholder="أدخل اسمك"
                  className="py-4"
                />
              </div>
              <div className="space-y-3">
                <label className="font-black text-lg">البريد الإلكتروني</label>
                <Input 
                  value={profileForm.email}
                  onChange={(e: any) => setProfileForm({ ...profileForm, email: e.target.value })}
                  placeholder="example@mail.com"
                  className="py-4"
                  type="email"
                />
              </div>
              <div className="pt-4 flex gap-4">
                <Button 
                  variant="success" 
                  className="flex-1 py-4 text-xl"
                  onClick={handleUpdateProfile}
                  disabled={isSavingProfile}
                >
                  {isSavingProfile ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </Button>
                <Button 
                  variant="secondary" 
                  className="flex-1 py-4 text-xl"
                  onClick={() => setIsEditingProfile(false)}
                >
                  إلغاء
                </Button>
              </div>
            </div>
          </Modal>

          {/* Company Info Card */}
          <Card className="space-y-8 border border-gray-100 shadow-xl">
            <h3 className="text-3xl font-black flex items-center gap-3 border-b border-gray-100 pb-6"><Building2 size={32} /> هوية المؤسسة</h3>
            <div className="space-y-8">
              <div className="flex justify-center">
                <input 
                  type="file" 
                  ref={logoInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  onChange={handleLogoUpload} 
                />
                <div 
                  className="w-40 h-40 border-2 border-gray-100 border-dashed rounded-3xl flex flex-col items-center justify-center gap-3 hover:bg-gray-50 cursor-pointer transition-all hover:border-indigo-400 group relative overflow-hidden"
                >
                  {localInfo.logo ? (
                    <>
                      <img src={localInfo.logo} className="w-full h-full object-contain p-4" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            logoInputRef.current?.click();
                          }}
                          className="p-3 bg-blue-500 rounded-xl border-2 border-white shadow-lg"
                        >
                          <Upload size={20} className="text-white" />
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setLocalInfo({ ...localInfo, logo: '' });
                          }}
                          className="p-3 bg-red-500 rounded-xl border-2 border-white shadow-lg"
                        >
                          <Trash2 size={20} className="text-white" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div onClick={() => logoInputRef.current?.click()} className="flex flex-col items-center justify-center gap-3">
                      <Building2 size={48} className="text-gray-200 group-hover:text-indigo-400 transition-colors" />
                      <span className="text-xs font-black text-gray-400 uppercase tracking-widest">رفع شعار المنشأة</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-indigo-400/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-3">
                  <label className="font-black text-lg">اسم المنشأة</label>
                  <Input 
                    placeholder=" " 
                    className="py-4" 
                    value={localInfo.name}
                    onChange={(e: any) => setLocalInfo({ ...localInfo, name: e.target.value })}
                  />
                </div>
                <div className="space-y-3">
                  <label className="font-black text-lg">رقم الهاتف التجاري</label>
                  <Input 
                    placeholder=" " 
                    className="py-4" 
                    value={localInfo.phone}
                    onChange={(e: any) => setLocalInfo({ ...localInfo, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-3 md:col-span-2">
                  <label className="font-black text-lg">العنوان</label>
                  <Input 
                    placeholder=" " 
                    className="py-4" 
                    value={localInfo.address}
                    onChange={(e: any) => setLocalInfo({ ...localInfo, address: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-3">
                <label className="font-black text-lg">مذيلة الفاتورة (Footer)</label>
                <textarea 
                  className="w-full p-6 rounded-2xl bg-white border border-gray-100 font-bold text-slate-800 shadow-sm outline-none min-h-[150px] focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all" 
                  placeholder="شكراً لتعاملك معنا! نتمنى رؤيتك مرة أخرى." 
                  value={localInfo.footer}
                  onChange={(e: any) => setLocalInfo({ ...localInfo, footer: e.target.value })}
                />
              </div>
              <Button onClick={handleSave} variant="success" className="w-full py-5 text-2xl">حفظ التغييرات</Button>
            </div>
          </Card>
        </div>

        {/* Sidebar Settings */}
        <div className="space-y-8">
          {/* Quick Links */}
          <Card className="p-2 border border-gray-100 shadow-lg">
            <div className="space-y-2">
              <SettingsLink icon={<Database size={20} />} label="النسخ الاحتياطي" onClick={() => onNavigate('backup')} />
              <SettingsLink icon={<Trash2 size={20} />} label="سلة المحذوفات" onClick={() => onNavigate('recycle')} />
              
              <div className="p-4 border-t border-gray-100 mt-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded-xl border border-gray-100 bg-white ${isFocusMode ? 'bg-amber-400' : ''}`}>
                      <Sparkles size={20} />
                    </div>
                    <span className="font-black text-lg">وضع التركيز (Focus Mode)</span>
                  </div>
                  <button 
                    onClick={() => {
                      const newValue = !isFocusMode;
                      setIsFocusMode(newValue);
                      localStorage.setItem('nexus_focus_mode', newValue.toString());
                      addNotification(newValue ? "تم تفعيل وضع التركيز" : "تم إيقاف وضع التركيز", "info");
                    }}
                    className={`w-14 h-8 rounded-full border border-gray-200 transition-all relative ${isFocusMode ? 'bg-emerald-500' : 'bg-gray-200'}`}
                  >
                    <div className={`absolute top-1 w-5 h-5 bg-white border border-gray-200 rounded-full transition-all ${isFocusMode ? 'right-1' : 'right-7'}`} />
                  </button>
                </div>
              </div>

              <SettingsLink icon={<Bell size={20} />} label="التنبيهات" onClick={() => {}} />
              <SettingsLink icon={<Lock size={20} />} label="الأمان والخصوصية" onClick={() => onNavigate('security')} />
              
              <div className="p-4 border-t border-gray-100 mt-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded-xl border border-gray-100 bg-white ${printerStatus.connected ? 'text-indigo-600 bg-indigo-50 border-indigo-200' : 'text-slate-400'}`}>
                      <Printer size={20} />
                    </div>
                    <div>
                      <span className="font-black text-lg block">ضبط الطابعة (Bluetooth)</span>
                      <span className="text-xs text-slate-400 font-bold">
                        {printerStatus.connected ? `متصل: ${printerStatus.name || 'طابعة حرارية'}` : 'ربط طابعة Bluetooth للطباعة الحرارية'}
                      </span>
                    </div>
                  </div>
                  <Button 
                    variant={printerStatus.connected ? "success" : "secondary"}
                    className="px-6 py-2 rounded-xl text-sm"
                    onClick={async () => {
                      if (printerStatus.connected) {
                        try {
                          await printerService.disconnectPrinter();
                          addNotification("تم الفصل", "تم قطع الاتصال بالطابعة ", "info");
                        } catch (e) {
                          console.error(e);
                        }
                      } else {
                        try {
                          const deviceName = await printerService.connectPrinter();
                          if (deviceName) {
                            addNotification("متصل", `تم الربط بنجاح مع: ${deviceName}`, "success");
                          }
                        } catch (error: any) {
                          addNotification("خطأ", error.message || "فشل الربط مع الطابعة", "error");
                        }
                      }
                    }}
                  >
                    {printerStatus.connected ? 'فصل' : 'ربط الآن'}
                  </Button>
                </div>
              </div>

              <SettingsLink icon={<Info size={20} />} label="عن المطور" onClick={() => onNavigate('about')} color="text-indigo-500" />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

const SettingsLink = ({ icon, label, onClick, color = 'text-slate-900' }: any) => (
  <button 
    onClick={onClick}
    className="w-full flex items-center justify-between p-4 rounded-xl hover:bg-indigo-50/50 transition-all group"
  >
    <div className="flex items-center gap-4">
      <div className={`p-2 rounded-xl border border-gray-100 bg-white group-hover:bg-amber-400 group-hover:border-amber-400 transition-colors shadow-sm ${color}`}>
        {icon}
      </div>
      <span className="font-bold text-lg text-slate-700">{label}</span>
    </div>
    <ChevronLeft size={20} className="text-gray-300 group-hover:text-indigo-600 group-hover:-translate-x-1 transition-all" />
  </button>
);

const BackupView = ({ user, data, setters, onBack, onLogin }: any) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const { addNotification } = useNotifications();

  const handleFirebaseBackup = async () => {
    if (!user) {
      addNotification("تنبيه", "يجب تسجيل الدخول باستخدام حساب جوجل لتفعيل النسخ الاحتياطي السحابي", "warning");
      return;
    }

    try {
      addNotification("جاري النسخ", "يتم الآن حفظ نسخة احتياطية سحابية...", "info");
      const { doc, setDoc } = await import('firebase/firestore');
      const { db } = await import('./firebase');
      
      const userRef = doc(db, "backups", user.uid);
      await setDoc(userRef, {
        ...data,
        lastSync: new Date().toISOString(),
        status: 'online',
        manualBackup: true
      }, { merge: true });

      addNotification("نجاح", "تم حفظ النسخة الاحتياطية سحابياً بنجاح", "success");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `backups/${user.uid}`);
      addNotification("خطأ", "فشل في حفظ النسخة الاحتياطية السحابية", "error");
    }
  };

  const handleFirebaseRestore = async () => {
    if (!user) {
      addNotification("تنبيه", "يجب تسجيل الدخول لاستعادة البيانات من السحابة", "warning");
      return;
    }

    try {
      addNotification("جاري الاستعادة", "يتم الآن جلب بياناتك من السحابة...", "info");
      const { doc, getDoc } = await import('firebase/firestore');
      const { db } = await import('./firebase');
      
      const userRef = doc(db, "backups", user.uid);
      const docSnap = await getDoc(userRef);

      if (docSnap.exists()) {
        const cloudData = docSnap.data();
        if (cloudData.items) setters.setItems(cloudData.items);
        if (cloudData.invoices) setters.setInvoices(cloudData.invoices);
        if (cloudData.purchases) setters.setPurchases(cloudData.purchases);
        if (cloudData.expenses) setters.setExpenses(cloudData.expenses);
        if (cloudData.customers) setters.setCustomers(cloudData.customers);
        if (cloudData.suppliers) setters.setSuppliers(cloudData.suppliers);
        if (cloudData.debts) setters.setDebts(cloudData.debts);
        if (cloudData.recycleBin) setters.setRecycleBin(cloudData.recycleBin);
        if (cloudData.companyInfo) setters.setCompanyInfo(cloudData.companyInfo);
        if (cloudData.customerOrders) setters.setCustomerOrders(cloudData.customerOrders);
        if (cloudData.purchaseRequests) setters.setPurchaseRequests(cloudData.purchaseRequests);
        if (cloudData.settings) setters.setSettings(cloudData.settings);
        if (cloudData.uiCustomizations) setters.setUiCustomizations(cloudData.uiCustomizations);
        
        addNotification("نجاح", "تم استعادة جميع البيانات من السحابة بنجاح", "success");
      } else {
        addNotification("تنبيه", "لا توجد نسخة احتياطية سحابية لهذا الحساب", "warning");
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `backups/${user.uid}`);
      addNotification("خطأ", "فشل في استعادة البيانات السحابية", "error");
    }
  };

  const handleExport = () => {
    try {
      const backupData = JSON.stringify(data, null, 2);
      const blob = new Blob([backupData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `manual_NEXUS_Backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      addNotification("نجاح", "تم تصدير البيانات بنجاح", "success");
    } catch (error) {
      console.error("Export error:", error);
      addNotification("خطأ", "فشل تصدير البيانات", "error");
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const importedData = JSON.parse(event.target?.result as string);
        if (importedData.items) setters.setItems(importedData.items);
        if (importedData.invoices) setters.setInvoices(importedData.invoices);
        if (importedData.purchases) setters.setPurchases(importedData.purchases);
        if (importedData.expenses) setters.setExpenses(importedData.expenses);
        if (importedData.customers) setters.setCustomers(importedData.customers);
        if (importedData.suppliers) setters.setSuppliers(importedData.suppliers);
        if (importedData.debts) setters.setDebts(importedData.debts);
        if (importedData.recycleBin) setters.setRecycleBin(importedData.recycleBin);
        if (importedData.companyInfo) setters.setCompanyInfo(importedData.companyInfo);
        if (importedData.customerOrders) setters.setCustomerOrders(importedData.customerOrders);
        if (importedData.purchaseRequests) setters.setPurchaseRequests(importedData.purchaseRequests);
        if (importedData.settings) setters.setSettings(importedData.settings);
        if (importedData.uiCustomizations) setters.setUiCustomizations(importedData.uiCustomizations);
        
        addNotification("نجاح", "تم استيراد البيانات بنجاح", "success");
      } catch (err) {
        addNotification("خطأ", "فشل استيراد الملف. تأكد من صحة الصيغة", "error");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-10">
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleImport} 
        accept=".json" 
        className="hidden" 
      />
      <div className="flex items-center gap-6">
        <Button variant="secondary" onClick={onBack} className="p-4 shadow-sm border-gray-100">
          <ChevronLeft size={24} />
        </Button>
        <div>
          <h2 className="text-5xl font-black tracking-tighter">النسخ الاحتياطي</h2>
          <p className="text-gray-500 font-bold">تأمين بياناتك عبر السحابة أو محلياً</p>
        </div>
      </div>

      <Card className="space-y-8 border border-gray-100 shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-6">
          <h3 className="text-3xl font-black flex items-center gap-3"><Cloud size={32} className="text-indigo-500" /> المزامنة السحابية</h3>
          <Badge color={user ? "green" : "yellow"} className="text-lg px-4 py-2">
            {user ? "نشط الآن" : "غير مفعل (وضع المستخدم)"}
          </Badge>
        </div>
        
        <div className="flex flex-col md:flex-row items-center justify-between p-8 bg-indigo-50 border border-indigo-100 rounded-2xl gap-6">
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 bg-white rounded-2xl border border-gray-100 flex items-center justify-center shadow-sm">
              <ShieldCheck size={40} className={user ? "text-emerald-500" : "text-gray-300"} />
            </div>
            <div className="space-y-1">
              <p className="text-2xl font-black">Firebase Cloud Storage</p>
              <p className="text-gray-500 font-bold">{user?.email || 'سجل دخولك لتفعيل المزامنة'}</p>
              {user && <p className="text-xs font-black text-indigo-600 uppercase tracking-widest">آخر مزامنة: الآن</p>}
            </div>
          </div>
          {user ? (
            <Button variant="black" className="w-full md:w-auto py-4 px-8 shadow-sm" onClick={handleFirebaseBackup}>
              <RefreshCw size={20} /> مزامنة يدوية
            </Button>
          ) : (
            <Button onClick={onLogin} variant="primary" className="w-full md:w-auto py-4 px-8 shadow-sm">
              تسجيل الدخول الآن
            </Button>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <Card className="text-center space-y-6 border border-gray-100 shadow-xl p-10">
          <div className="w-24 h-24 bg-amber-400 text-slate-900 rounded-3xl mx-auto flex items-center justify-center shadow-lg">
            <HardDrive size={48} />
          </div>
          <h3 className="text-3xl font-black tracking-tight">نسخة محلية</h3>
          <p className="text-gray-500 font-bold leading-relaxed">قم بحفظ نسخة احتياطية من بياناتك</p>
          <div className="grid grid-cols-1 gap-4 pt-4">
            <Button variant="secondary" className="w-full py-4 text-lg border-gray-100 shadow-sm" onClick={handleExport}>تصدير البيانات</Button>
            <Button variant="black" className="w-full py-4 text-lg shadow-sm" onClick={() => fileInputRef.current?.click()}>استيراد من ملف</Button>
          </div>
        </Card>

        <Card className="text-center space-y-6 border border-white/10 shadow-xl p-10 bg-slate-900 text-white">
          <div className="w-24 h-24 bg-white/10 rounded-3xl border border-white/20 mx-auto flex items-center justify-center shadow-inner">
            <Cloud size={48} className="text-amber-400" />
          </div>
          <h3 className="text-3xl font-black">Firebase (سحابي)</h3>
          <p className="text-gray-400 font-bold leading-relaxed">المزامنة مع السحابة تتم تلقائياً بعد كل تعديل لضمان عدم فقدان أي بيانات، بينما النسخة الاحتياطية المحلية (Auto) يتم حفظها يومياً في تمام الساعة 12 صباحاً.</p>
          <div className="space-y-6">
            <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-right">
              <p className="text-xs font-black text-amber-400 uppercase mb-1">حالة المزامنة</p>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${user ? 'bg-emerald-500 animate-pulse' : 'bg-gray-500'}`}></div>
                <span className="font-bold">{user ? 'متصل  ' : 'غير متصل'}</span>
              </div>
            </div>

            <Button 
              className="w-full py-5 text-xl bg-amber-500 text-white flex items-center justify-center gap-3 shadow-lg" 
              onClick={handleFirebaseBackup}
            >
              <Cloud size={24} /> نسخ احتياطي يدوي الآن
            </Button>
            
            <Button 
              variant="secondary"
              className="w-full py-4 text-xl border border-amber-500/20 bg-amber-500/10 hover:bg-amber-500/20 shadow-lg flex items-center justify-center gap-3 transition-all text-amber-400 rounded-2xl"
              onClick={handleFirebaseRestore}
            >
              <RefreshCw size={24} /> استعادة من السحابة
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

const RecycleBinView = ({ recycleBin = [], setters, onBack, onRestoreTransaction }: any) => {
  const { addNotification } = useNotifications();
  const [itemToDelete, setItemToDelete] = useState<any>(null);
  const [isEmptying, setIsEmptying] = useState(false);

  const handleRestore = (item: any) => {
    if (item.originalType) {
      // It's a transaction (sale, purchase, expense)
      onRestoreTransaction(item);
      return;
    }

    const { type, data } = item;
    
    switch (type) {
      case 'customer':
        setters.setCustomers((prev: any) => [...prev, data]);
        break;
      case 'supplier':
        setters.setSuppliers((prev: any) => [...prev, data]);
        break;
      case 'expense':
        setters.setExpenses((prev: any) => [data, ...prev]);
        break;
      case 'item':
        setters.setItems((prev: any) => [...prev, data]);
        break;
      case 'debt':
        setters.setDebts((prev: any) => [data, ...prev]);
        break;
      default:
        addNotification("خطأ", "نوع العنصر غير معروف", "error");
        return;
    }

    setters.setRecycleBin((prev: any) => prev.filter((i: any) => i.id !== item.id));
    addNotification("نجاح", "تم استعادة العنصر بنجاح", "success");
  };

  const handlePermanentDelete = () => {
    if (!itemToDelete) return;
    setters.setRecycleBin((prev: any) => prev.filter((i: any) => i.id !== itemToDelete.id));
    addNotification("تم الحذف", "تم حذف العنصر نهائياً", "info");
    setItemToDelete(null);
  };

  const handleEmptyBin = () => {
    setters.setRecycleBin([]);
    addNotification("تم التفريغ", "تم تفريغ سلة المحذوفات بنجاح", "success");
    setIsEmptying(false);
  };

  const getBadgeColor = (type: string) => {
    switch (type) {
      case 'customer': return 'yellow';
      case 'supplier': return 'blue';
      case 'expense': return 'red';
      case 'item': return 'green';
      case 'debt': return 'emerald';
      default: return 'gray';
    }
  };

  const getTypeName = (type: string) => {
    switch (type) {
      case 'customer': return 'عميل';
      case 'supplier': return 'مورد';
      case 'expense': return 'مصروف';
      case 'item': return 'صنف مخزون';
      case 'debt': return 'حركة دين';
      case 'sale': return 'فاتورة بيع';
      case 'purchase': return 'فاتورة شراء';
      default: return type;
    }
  };

  const getItemName = (item: any) => {
    if (item.originalType === 'sale' || item.originalType === 'purchase') {
      return `فاتورة رقم ${item.id.slice(-6)}`;
    }
    return item.data?.name || item.data?.title || item.title || item.name || 'عنصر غير معروف';
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-center gap-6">
          <Button variant="secondary" onClick={onBack} className="p-4 shadow-sm border-gray-100">
            <ChevronLeft size={24} />
          </Button>
          <div>
            <h2 className="text-5xl font-black tracking-tighter flex items-center gap-4">
              <Trash2 size={48} className="text-rose-500" /> سلة المحذوفات
            </h2>
            <p className="text-gray-500 font-bold mt-2">العناصر المحذوفة مؤقتاً قبل الحذف النهائي</p>
          </div>
        </div>
        <Button 
          variant="danger" 
          className="w-full md:w-auto py-4 px-8 text-xl shadow-lg"
          onClick={() => setIsEmptying(true)}
          disabled={recycleBin.length === 0}
        >
          <Trash2 size={24} /> تفريغ السلة نهائياً
        </Button>
      </div>

      <Card className="border border-rose-200 bg-rose-50 p-8 shadow-sm">
        <div className="flex items-center gap-6 text-rose-600">
          <div className="w-12 h-12 bg-rose-600 text-white rounded-xl flex items-center justify-center shadow-lg border-2 border-white">
            <Info size={28} />
          </div>
          <p className="font-black text-lg leading-relaxed">تنبيه: العناصر المحذوفة هنا سيتم حذفها نهائياً بعد 30 يوماً تلقائياً. لا يمكن استعادة البيانات بعد الحذف النهائي.</p>
        </div>
      </Card>

      <Card className="p-0 overflow-hidden border border-gray-100 shadow-xl rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right" dir="rtl">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="p-6 font-black uppercase tracking-widest text-sm">النوع</th>
                <th className="p-6 font-black uppercase tracking-widest text-sm">البيان / التفاصيل</th>
                <th className="p-6 font-black uppercase tracking-widest text-sm">تاريخ الحذف</th>
                <th className="p-6 font-black uppercase tracking-widest text-sm text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {recycleBin.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-24 text-center">
                    <div className="flex flex-col items-center gap-4 opacity-10">
                      <Trash2 size={80} />
                      <p className="font-black text-2xl">سلة المحذوفات فارغة</p>
                    </div>
                  </td>
                </tr>
              ) : (
                recycleBin.map((item: any) => (
                  <tr key={item.id} className="hover:bg-rose-50/30 transition-colors group">
                    <td className="p-6">
                      <Badge color={getBadgeColor(item.originalType || item.type)} className="text-sm px-4 py-1 rounded-lg">
                        {getTypeName(item.originalType || item.type)}
                      </Badge>
                    </td>
                    <td className="p-6">
                      <div className="flex flex-col">
                        <span className="font-black text-xl text-slate-800">{getItemName(item)}</span>
                        {(item.data?.phone || item.phone) && <span className="text-xs font-bold text-gray-400">هاتف: {item.data?.phone || item.phone}</span>}
                        {(item.total || item.amount || item.data?.amount) && <span className="text-xs font-bold text-gray-400">مبلغ: {item.total || item.amount || item.data?.amount}</span>}
                      </div>
                    </td>
                    <td className="p-6 font-bold text-gray-400">
                      {new Date(item.deletedAt).toLocaleDateString('ar-EG')}
                    </td>
                    <td className="p-6">
                      <div className="flex justify-center gap-3">
                        <Button 
                          variant="black" 
                          className="p-3 shadow-md h-10 w-28 text-xs"
                          onClick={() => handleRestore(item)}
                        >
                          <RefreshCw size={16} /> استعادة
                        </Button>
                        <Button 
                          variant="danger" 
                          className="p-3 shadow-md h-10 w-28 text-xs"
                          onClick={() => setItemToDelete(item)}
                        >
                          <Trash2 size={16} /> حذف نهائي
                        </Button>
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
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={handlePermanentDelete}
        title="تأكيد الحذف النهائي"
        message={`هل أنت متأكد من حذف "${itemToDelete?.data?.name || itemToDelete?.data?.title}" نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`}
      />

      <ConfirmModal 
        isOpen={isEmptying}
        onClose={() => setIsEmptying(false)}
        onConfirm={handleEmptyBin}
        title="تفريغ سلة المحذوفات"
        message="هل أنت متأكد من تفريغ سلة المحذوفات بالكامل؟ سيتم حذف جميع العناصر نهائياً."
      />
    </div>
  );
};

const SecuritySettingsView = ({ user, data, setters, onBack, settings, setSettings }: any) => {
  const { addNotification } = useNotifications();
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [mode, setMode] = useState<'view' | 'add' | 'verify_remove'>('view');
  const [verifyPasscode, setVerifyPasscode] = useState('');

  const hashPasscode = async (text: string) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(text + "NEXUS_SALT_2024");
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const handleSavePasscode = async () => {
    if (passcode.length < 4) {
      addNotification("تنبيه", "كلمة المرور قصيرة جداً (حد أدنى 4 رموز)", "warning");
      return;
    }
    if (passcode !== confirmPasscode) {
      addNotification("تنبيه", "كلمتا المرور غير متطابقتين", "error");
      return;
    }

    const hashed = await hashPasscode(passcode);
    setSettings({ ...settings, hashedPasscode: hashed });
    addNotification("نجاح", "تم تفعيل قفل النظام بنجاح", "success");
    setMode('view');
    setPasscode('');
    setConfirmPasscode('');
  };

  const handleRemovePasscode = async () => {
    const hashed = await hashPasscode(verifyPasscode);
    if (hashed === settings.hashedPasscode) {
      setSettings({ ...settings, hashedPasscode: null });
      addNotification("تم الإلغاء", "تم إزالة قفل النظام بنجاح", "info");
      setMode('view');
      setVerifyPasscode('');
    } else {
      addNotification("خطأ", "كلمة المرور غير صحيحة", "error");
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex items-center gap-6">
        <Button variant="secondary" onClick={onBack} className="p-4 shadow-sm border-gray-100">
          <ChevronLeft size={24} />
        </Button>
        <div>
          <h2 className="text-5xl font-black tracking-tighter">الأمان والخصوصية</h2>
          <p className="text-gray-500 font-bold">حماية بياناتك والتحكم في الوصول</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8">
        <Card className="border border-gray-100 shadow-xl p-10 rounded-[2.5rem] bg-white overflow-hidden relative">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 rounded-full blur-3xl -mr-32 -mt-32 opacity-50"></div>
          
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="space-y-4">
              <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-[6px_6px_0px_0px_rgba(0,0,0,0.1)]">
                <Lock className="text-white" size={32} />
              </div>
              <div>
                <h3 className="text-3xl font-black text-slate-900">قفل تطبيق V-POS</h3>
                <p className="text-gray-500 font-bold max-w-md">عند التفعيل، سيطلب النظام كلمة مرور في كل مرة يتم فيها فتح التطبيق لحماية سجلاتك المالية.</p>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {settings.hashedPasscode ? (
                <div className="space-y-4">
                  <div className="px-6 py-3 bg-emerald-50 text-emerald-700 rounded-2xl border-2 border-emerald-100 flex items-center gap-3 font-black">
                    <span className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse"></span>
                    نظام القفل نشط الآن
                  </div>
                  {mode === 'view' ? (
                    <Button 
                      onClick={() => setMode('verify_remove')}
                      className="w-full py-4 bg-rose-50 text-rose-600 hover:bg-rose-100 border-2 border-rose-100 rounded-2xl font-black"
                    >
                      إيقاف القفل
                    </Button>
                  ) : (
                    <div className="space-y-3 bg-slate-50 p-6 rounded-3xl border border-slate-200 shadow-inner">
                      <label className="text-xs font-black uppercase text-slate-500 block">أدخل كلمة المرور للإيقاف</label>
                      <Input 
                        type="password"
                        placeholder="****"
                        value={verifyPasscode}
                        onChange={(e: any) => setVerifyPasscode(e.target.value)}
                        className="text-center font-black text-2xl tracking-[0.5em]"
                      />
                      <div className="flex gap-2">
                        <Button onClick={handleRemovePasscode} className="flex-1 bg-rose-600 text-white font-black rounded-xl">تأكيد الإيقاف</Button>
                        <Button variant="secondary" onClick={() => setMode('view')} className="font-black rounded-xl">إلغاء</Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                mode === 'view' ? (
                  <Button 
                    onClick={() => setMode('add')}
                    className="px-10 py-5 bg-indigo-600 text-white hover:bg-indigo-700 border-4 border-slate-900 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] rounded-2xl font-black text-xl transition-all active:translate-x-1 active:translate-y-1 active:shadow-none"
                  >
                    تفعيل قفل النظام
                  </Button>
                ) : (
                  <div className="space-y-4 bg-white p-6 rounded-3xl border-4 border-slate-900 shadow-[10px_10px_0px_0px_rgba(0,0,0,0.05)] w-full md:w-80">
                    <div className="space-y-2 text-center">
                      <h4 className="font-black text-slate-900">إعداد كلمة المرور</h4>
                      <div className="space-y-4">
                        <Input 
                          type="password" 
                          placeholder="كلمة المرور (4 أرقام)" 
                          value={passcode} 
                          onChange={(e: any) => setPasscode(e.target.value)}
                          className="text-center font-black tracking-widest text-xl"
                        />
                        <Input 
                          type="password" 
                          placeholder="تأكيد كلمة المرور" 
                          value={confirmPasscode} 
                          onChange={(e: any) => setConfirmPasscode(e.target.value)}
                          className="text-center font-black tracking-widest text-xl"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button onClick={handleSavePasscode} className="flex-1 bg-indigo-600 text-white font-black rounded-xl py-3 underline-offset-4">حفظ</Button>
                      <Button variant="secondary" onClick={() => setMode('view')} className="font-black rounded-xl py-3 border-gray-200">إلغاء</Button>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </Card>

        <Card className="border border-gray-100 shadow-xl p-10 rounded-[2.5rem] bg-slate-50 opacity-60">
           <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-white rounded-xl border-2 border-gray-200 flex items-center justify-center">
                <ShieldCheck className="text-gray-400" size={24} />
              </div>
              <div className="space-y-1">
                <h4 className="font-black text-slate-900 text-xl">تشفير البيانات (TLS 1.3)</h4>
                <p className="text-gray-500 font-bold text-sm">يتم تشفير جميع بياناتك محلياً وعند المزامنة باستخدام أحدث بروتوكولات الأمان العالمية.</p>
              </div>
           </div>
        </Card>
      </div>
    </div>
  );
};

const AboutDevView = ({ onBack }: any) => (
  <div className="space-y-10">
    <div className="flex items-center gap-6">
      <Button variant="secondary" onClick={onBack} className="p-4 shadow-sm border-gray-100">
        <ChevronLeft size={24} />
      </Button>
      <div>
        <h2 className="text-5xl font-black tracking-tighter">عن المطور</h2>
      </div>
    </div>

    <Card className="text-center space-y-10 py-16 border border-gray-100 shadow-2xl relative overflow-hidden rounded-3xl">
      <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-amber-400 via-indigo-400 to-blue-400"></div>
      
      <div className="relative inline-block">
        <div className="w-40 h-40 bg-amber-400 rounded-3xl flex items-center justify-center shadow-xl transform hover:scale-105 transition-transform duration-500">
          <User size={80} className="text-slate-900" />
        </div>
        <div className="absolute -bottom-4 -right-4 bg-slate-900 text-white p-4 rounded-2xl border-2 border-white shadow-xl">
          <Trophy size={32} className="text-amber-400" />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-5xl font-black uppercase text-slate-800">HISHAM REDA</h3>
        <p className="text-indigo-600 font-bold text-xl uppercase">Full Stack Developer • AI Specialist</p>
        <div className="flex justify-center gap-2">
          <Badge color="yellow" className="text-[15px] px-6">Top Rated</Badge>
          <Badge color="green" className="text-[15px] px-6">Verified Expert</Badge>
          <Badge color="blue" className="text-[15px] px-6">AI Innovator</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto px-6">
        <a href="mailto:hishamreda12377@gmail.com" className="p-6 bg-white border border-gray-100 rounded-2xl flex items-center gap-6 hover:bg-amber-400 transition-all shadow-lg hover:translate-y-[-4px]">
          <div className="p-4 bg-slate-900 text-white rounded-xl shadow-md"><Mail size={28} /></div>
          <div className="text-right">
            <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Email Support</p>
            <p className="text-lg font-black break-all text-slate-800">hishamreda12377@gmail.com</p>
          </div>
        </a>
        <a href="tel:01281525050" className="p-6 bg-white border border-gray-100 rounded-2xl flex items-center gap-6 hover:bg-emerald-400 transition-all shadow-lg hover:translate-y-[-4px]">
          <div className="p-4 bg-slate-900 text-white rounded-xl shadow-md"><Phone size={28} /></div>
          <div className="text-right">
            <p className="text-xs font-black text-gray-400 uppercase tracking-widest">WhatsApp & Calls</p>
            <p className="text-2xl font-black text-slate-800">01281525050</p>
          </div>
        </a>
      </div>

      <Card className="bg-slate-900 text-white border-2 border-amber-400 mx-10 p-10 shadow-2xl rounded-3xl">
        <p className="italic font-bold text-2xl leading-relaxed text-amber-50">"نحن لا نبني مجرد برمجيات، نحن نبني أدوات تساعدك على قهر التحديات وتحويل البيانات إلى أرباح حقيقية."</p>
        <div className="flex justify-center gap-2 mt-8">
          {[1, 2, 3, 4, 5].map(i => <Sparkles key={i} size={24} className="text-amber-400" fill="currentColor" />)}
        </div>
      </Card>

      <p className="text-gray-500 font-bold text-lg max-w-2xl mx-auto leading-relaxed px-6">
        تم تطوير Nexus ERP ليكون الحل الرقمي المتكامل للتجار في الشرق الأوسط.
      </p>
    </Card>
  </div>
);

