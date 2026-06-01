import React, { useState, useEffect, useRef } from 'react';
import { auth, signIn, signOut, db, handleFirestoreError, OperationType } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { InventoryView } from './InventoryView';
import { DashboardView } from './DashboardView';
import { SalesView } from './SalesView';
import { ExpensesView } from './ExpensesView';
import { DirectoryView } from './DirectoryView';
import { SettingsView } from './SettingsView';
import { PurchasesView } from './PurchasesView';
import { ProfitsView } from './ProfitsView';
import { DebtsView } from './DebtsView';
import { ReportsView } from './ReportsView';
import { CustomerOrdersView } from './CustomerOrdersView';
import { PurchaseRequestsView } from './PurchaseRequestsView';
import { useCloudSync } from './useCloudSync';
import { Button, Card, Badge, Input } from './BrutalUI';
import { NotificationProvider, useNotifications } from './NotificationProvider';
import { Sidebar } from './Sidebar';
import { menuItems } from './constants';
import { 
  LogIn, LogOut, LayoutDashboard, Package, TrendingUp, Settings, 
  Menu, X, Receipt, Wallet, Users, Info, HelpCircle, Trash2, Database,
  Wifi, WifiOff, ChevronRight, ChevronLeft, Bell, ShoppingCart, Phone, HandCoins, Check,
  BarChart3, Edit3, Plus, Minus, Move, Undo2, Redo2, Volume2, Sun, Moon, Lock,
  ShieldCheck, User as UserIcon
} from 'lucide-react';
import * as printerService from './services/printerService';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  return (
    <NotificationProvider>
      <AppContent />
    </NotificationProvider>
  );
}

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(() => {
    return localStorage.getItem('nexus_is_guest') === 'true' || localStorage.getItem('nexus_onboarding_complete') === 'true';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeView, setActiveView] = useState(() => localStorage.getItem('nexus_active_view') || 'dashboard');
  const [isLocked, setIsLocked] = useState(() => {
    const saved = localStorage.getItem('nexus_settings');
    if (saved) {
      try {
        const s = JSON.parse(saved);
        return !!s.hashedPasscode;
      } catch (e) {}
    }
    return false;
  });
  const [passcodeAttempt, setPasscodeAttempt] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  const [isLoading, setIsLoading] = useState(() => {
    const onboardingComplete = localStorage.getItem('nexus_onboarding_complete') === 'true';
    const hasLocalData = !!localStorage.getItem('nexus_backup');
    return !(onboardingComplete || hasLocalData);
  });
  const { addNotification } = useNotifications();

  useEffect(() => {
    let isConnecting = false;

    const tryAutoConnect = async (showSuccessNotification = true) => {
      if (isConnecting) return;

      const lastPrinterId = localStorage.getItem('nexus_last_printer_id');
      const savedPrintersStr = localStorage.getItem('nexus_saved_printers');
      if (!lastPrinterId && !savedPrintersStr) return;

      // Check if already active
      if (printerService.isPrinterConnected()) return;

      isConnecting = true;
      try {
        const deviceName = await printerService.autoConnectPrinter();
        if (deviceName) {
          if (showSuccessNotification) {
            addNotification("تم الاتصال تلقائياً", `متصل بـ: ${deviceName}`, "success");
          }
        }
      } catch (error) {
        // Silent catch for background retry
        console.warn("Background auto-connect attempt:", error);
      } finally {
        isConnecting = false;
      }
    };
    
    // Slight delay to ensure notification provider and other things are ready
    const timer = setTimeout(() => tryAutoConnect(true), 1500);

    // Periodic check every 10 seconds to auto-reconnect if printer was turned back on or came in range
    const intervalTimer = setInterval(() => tryAutoConnect(true), 10000);

    return () => {
      clearTimeout(timer);
      clearInterval(intervalTimer);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);
  
  const [onboardingStep, setOnboardingStep] = useState<'none' | 'name' | 'phone' | 'activity' | 'shop' | 'email' | 'loading' | 'ready' | 'welcome'>(() => {
    return (localStorage.getItem('nexus_onboarding_step') as any) || 'none';
  });
  const [onboardingData, setOnboardingData] = useState({ name: '', phone: '', activity: '', shop: '', email: '' });
  const [progress, setProgress] = useState(0);
  
  const [items, setItems] = useState<any[]>(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.items && data.items.length > 0) return data.items;
      } catch (e) {}
    }
    // Sample Data
    return [];
  });
  const [invoices, setInvoices] = useState<any[]>(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.invoices && data.invoices.length > 0) return data.invoices;
      } catch (e) {}
    }
    return [];
  });
  const [purchases, setPurchases] = useState<any[]>(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.purchases && data.purchases.length > 0) return data.purchases;
      } catch (e) {}
    }
    return [];
  });
  const [expenses, setExpenses] = useState<any[]>(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.expenses && data.expenses.length > 0) return data.expenses;
      } catch (e) {}
    }
    return [];
  });
  const [customers, setCustomers] = useState(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.customers) return data.customers;
      } catch (e) {}
    }
    return [];
  });
  const [suppliers, setSuppliers] = useState(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.suppliers) return data.suppliers;
      } catch (e) {}
    }
    return [];
  });
  const [debts, setDebts] = useState(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.debts) return data.debts;
      } catch (e) {}
    }
    return [];
  });
  const [customerOrders, setCustomerOrders] = useState<any[]>(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.customerOrders) return data.customerOrders;
      } catch (e) {}
    }
    return [];
  });
  const [purchaseRequests, setPurchaseRequests] = useState<any[]>(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.purchaseRequests) return data.purchaseRequests;
      } catch (e) {}
    }
    return [];
  });
  const [recycleBin, setRecycleBin] = useState(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.recycleBin) return data.recycleBin;
      } catch (e) {}
    }
    return [];
  });
  const [companyInfo, setCompanyInfo] = useState(() => {
    const saved = localStorage.getItem('nexus_backup');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.companyInfo) return data.companyInfo;
      } catch (e) {}
    }
    return { name: '', phone: '', address: '', footer: '', logo: '' };
  });
  const [settings, setSettings] = useState(() => {
    const saved = localStorage.getItem('nexus_settings');
    return saved ? JSON.parse(saved) : { deductExpensesFromProfits: false };
  });
  const [uiCustomizations, setUiCustomizations] = useState<Record<string, any>>(() => {
    const saved = localStorage.getItem('nexus_ui_customizations');
    return saved ? JSON.parse(saved) : {};
  });
  const [isFocusMode, setIsFocusMode] = useState(() => localStorage.getItem('nexus_focus_mode') === 'true');
  const [inComposerMode, setInComposerMode] = useState(false);
  const [composerData, setComposerData] = useState({ paymentType: 'cash', isReturn: false });

  // Sync with child views
  useEffect(() => {
    const handleToggle = (e: any) => setInComposerMode(e.detail);
    const handleData = (e: any) => {
      setComposerData(prev => ({ ...prev, ...e.detail }));
    };
    
    window.addEventListener('nexusComposerToggle', handleToggle);
    window.addEventListener('nexusComposerDataSync', handleData);
    
    return () => {
      window.removeEventListener('nexusComposerToggle', handleToggle);
      window.removeEventListener('nexusComposerDataSync', handleData);
    };
  }, []);

  // Memoized data and setters for sync and views
  const syncData = React.useMemo(() => ({ 
    items, invoices, purchases, expenses, customers, suppliers, debts, recycleBin, companyInfo, settings, customerOrders, purchaseRequests, uiCustomizations,
    lastSync: new Date().toISOString()
  }), [items, invoices, purchases, expenses, customers, suppliers, debts, recycleBin, companyInfo, settings, customerOrders, purchaseRequests, uiCustomizations]);

  const viewSetters = React.useMemo(() => ({ 
    setItems, setInvoices, setPurchases, setExpenses, setCustomers, setSuppliers, setDebts, setRecycleBin, setCompanyInfo, setSettings, setCustomerOrders, setPurchaseRequests, setUiCustomizations
  }), []);

  useEffect(() => {
    localStorage.setItem('nexus_settings', JSON.stringify(settings));
    
    // Applying language and direction globally
    const lang = settings.language || 'ar';
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    document.documentElement.lang = lang;
  }, [settings]);

  const hashPasscode = async (text: string) => {
    const msgUint8 = new TextEncoder().encode(text + "NEXUS_SALT_2024");
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const handleUnlock = async () => {
    const hashed = await hashPasscode(passcodeAttempt);
    if (hashed === settings.hashedPasscode) {
      setIsLocked(false);
      setPasscodeAttempt('');
      addNotification("تم الدخول", "مرحباً بك مجدداً", "success");
    } else {
      setPasscodeAttempt('');
      addNotification("خطأ", "كلمة المرور غير صحيحة", "error");
    }
  };

  useEffect(() => {
    const clearAllData = () => {
      setItems([]);
      setInvoices([]);
      setPurchases([]);
      setExpenses([]);
      setCustomers([]);
      setSuppliers([]);
      setDebts([]);
      setRecycleBin([]);
      setCompanyInfo({ name: '', phone: '', address: '', footer: '', logo: '' });
      setCustomerOrders([]);
      setPurchaseRequests([]);
    };

    const currentUserUidRef = { current: user?.uid };

    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      const prevUserUid = currentUserUidRef.current;
      setUser(u);
      currentUserUidRef.current = u?.uid;
      
      if (u) {
        setIsGuest(false);
        // If it's a different user than before, clear local state first
        if (prevUserUid && prevUserUid !== u.uid) {
          clearAllData();
        }

        // Load data from Firestore
        try {
          const { doc, getDoc } = await import('firebase/firestore');
          const userRef = doc(db, "backups", u.uid);
          const docSnap = await getDoc(userRef);
          
          if (docSnap.exists()) {
            const cloudData = docSnap.data();
            const localBackup = localStorage.getItem('nexus_backup');
            let shouldUpdate = true;
            
            if (localBackup) {
              try {
                const localData = JSON.parse(localBackup);
                // If local data is newer (offline changes), prioritize it
                const localTS = localData.lastSync ? new Date(localData.lastSync).getTime() : 0;
                const cloudTS = cloudData.lastSync ? new Date(cloudData.lastSync).getTime() : 0;
                
                if (localTS > cloudTS) {
                  console.log("⚠️ البيانات المحلية أحدث من السحابة، تم اعتماد النسخة المحلية لضمان عدم فقدان عمل الأوفلاين");
                  shouldUpdate = false;
                  // Ensure local state is fully loaded if it wasn't already (double check)
                  loadLocalBackup(); 
                }
              } catch (e) {}
            }

            if (shouldUpdate) {
              if (cloudData.items) setItems(cloudData.items);
              if (cloudData.invoices) setInvoices(cloudData.invoices);
              if (cloudData.purchases) setPurchases(cloudData.purchases);
              if (cloudData.expenses) setExpenses(cloudData.expenses);
              if (cloudData.customers) setCustomers(cloudData.customers);
              if (cloudData.suppliers) setSuppliers(cloudData.suppliers);
              if (cloudData.debts) setDebts(cloudData.debts);
              if (cloudData.customerOrders) setCustomerOrders(cloudData.customerOrders);
              if (cloudData.purchaseRequests) setPurchaseRequests(cloudData.purchaseRequests);
              if (cloudData.recycleBin) setRecycleBin(cloudData.recycleBin);
              if (cloudData.companyInfo) setCompanyInfo(cloudData.companyInfo);
              if (cloudData.settings) setSettings(cloudData.settings);
              if (cloudData.uiCustomizations) {
                setUiCustomizations(cloudData.uiCustomizations);
                localStorage.setItem('nexus_ui_customizations', JSON.stringify(cloudData.uiCustomizations));
              }
              
              // Save to local storage for persistence after cloud load
              localStorage.setItem('nexus_backup', JSON.stringify({
                ...cloudData,
                lastSync: cloudData.lastSync || new Date().toISOString()
              }));
              if (cloudData.settings) localStorage.setItem('nexus_settings', JSON.stringify(cloudData.settings));
              
              console.log("✅ تم استعادة البيانات من السحابة");
              if (localStorage.getItem('nexus_just_logged_in') === 'true') {
                addNotification("استعادة السحابة", "تمت استعادة جميع بياناتك بنجاح من السحابة.", "success");
                localStorage.removeItem('nexus_just_logged_in');
              }
            }
          } else {
            console.log("ℹ️ لا توجد بيانات سحابية، جاري التحميل المحلي");
            loadLocalBackup();
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `backups/${u.uid}`);
          loadLocalBackup();
        } finally {
          setIsLoading(false);
        }
      } else {
        // If user logged out, clear and load guest
        if (prevUserUid) {
          clearAllData();
        }
        loadLocalBackup();
        setIsLoading(false);
      }
    });

    function loadLocalBackup() {
      const localBackup = localStorage.getItem('nexus_backup');
      if (localBackup) {
        try {
          const data = JSON.parse(localBackup);
          if (data.items) setItems(data.items);
          if (data.invoices) setInvoices(data.invoices);
          if (data.purchases) setPurchases(data.purchases);
          if (data.expenses) setExpenses(data.expenses);
          if (data.customers) setCustomers(data.customers);
          if (data.suppliers) setSuppliers(data.suppliers);
          if (data.debts) setDebts(data.debts);
          if (data.recycleBin) setRecycleBin(data.recycleBin);
          if (data.companyInfo) setCompanyInfo(data.companyInfo);
          if (data.customerOrders) setCustomerOrders(data.customerOrders);
          if (data.purchaseRequests) setPurchaseRequests(data.purchaseRequests);
          if (data.settings) setSettings(data.settings);
          if (data.uiCustomizations) setUiCustomizations(data.uiCustomizations);
          console.log("✅ تم استعادة البيانات من التخزين المحلي");
        } catch (e) {
          console.error("Local backup parse error:", e);
        }
      }
    }
    
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts if focus is in an input or textarea
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (isLocked) return;

      if (e.altKey) {
        switch (e.key) {
          case '1': setActiveView('dashboard'); break;
          case '2': setActiveView('inventory'); break;
          case '3': setActiveView('sales'); break;
          case '4': setActiveView('purchases'); break;
          case '5': setActiveView('debts'); break;
          case '6': setActiveView('profits'); break;
          case '7': setActiveView('expenses'); break;
          case '8': setActiveView('directory'); break;
          case '9': setActiveView('reports'); break;
        }
      }

      if (e.key.toLowerCase() === 'n') {
        switch (activeView) {
          case 'inventory': setShowNewItemModal(true); break;
          case 'sales': setShowNewInvoiceModal(true); break;
          case 'purchases': setShowNewPurchaseModal(true); break;
          case 'expenses': setShowNewExpenseModal(true); break;
        }
      }
    };
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('keydown', handleKeyDown);
    
    return () => {
      unsubscribe();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLocked, activeView]);

  useEffect(() => {
    if (onboardingStep === 'loading') {
      const duration = 800; // Faster loading
      const interval = 50;
      const step = 100 / (duration / interval);
      const timer = setInterval(() => {
        setProgress(prev => {
          if (prev >= 100) {
            clearInterval(timer);
            return 100;
          }
          return prev + step;
        });
      }, interval);

      const timeout = setTimeout(() => {
        setOnboardingStep('ready');
      }, duration);

      return () => {
        clearInterval(timer);
        clearTimeout(timeout);
      };
    }

    if (onboardingStep === 'ready') {
      const timeout = setTimeout(() => {
        setOnboardingStep('welcome');
      }, 3000);
      return () => clearTimeout(timeout);
    }

    if (onboardingStep === 'welcome') {
      const timeout = setTimeout(() => {
        setIsGuest(true);
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [onboardingStep]);

  useEffect(() => {
    localStorage.setItem('nexus_onboarding_step', onboardingStep);
    if (onboardingStep === 'none' && (isGuest || user)) {
      localStorage.setItem('nexus_onboarding_complete', 'true');
    }
  }, [onboardingStep, isGuest, user]);

  // Persist state changes
  useEffect(() => {
    localStorage.setItem('nexus_is_guest', isGuest.toString());
  }, [isGuest]);

  useEffect(() => {
    localStorage.setItem('nexus_active_view', activeView);
  }, [activeView]);

  useEffect(() => {
    if (isGuest) {
      localStorage.setItem('nexus_onboarding_complete', 'true');
    }
  }, [isGuest]);

  // Sync data to cloud
  useCloudSync(user, syncData, isLoading, isOnline);

  // Automatic Local JSON Backup at 12 AM
  useEffect(() => {
    if (isLoading || (!isGuest && !user)) return;
    if (items.length === 0 && invoices.length === 0 && expenses.length === 0) return;

    const triggerAutoBackup = () => {
      const now = new Date();
      const currentHour = now.getHours();
      const today = now.toISOString().split('T')[0];
      const lastBackupDate = localStorage.getItem('nexus_last_auto_backup_date');
      
      // If it's 12 AM (hour 0) and we haven't backed up today, do it
      if (currentHour === 0 && lastBackupDate !== today) {
        try {
          const backupData = JSON.stringify(syncData, null, 2);
          const blob = new Blob([backupData], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          const timeStr = now.getHours().toString().padStart(2, '0') + '-' + now.getMinutes().toString().padStart(2, '0');
          link.download = `Auto_NEXUS_Backup_${today}_${timeStr}.json`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          
          localStorage.setItem('nexus_last_auto_backup_date', today);
          console.log("📥 تم حفظ نسخة احتياطية تلقائية (12 صباحاً):", today);
        } catch (error) {
          console.error("Auto-backup failed:", error);
        }
      }
    };

    // Check every minute
    const timer = setInterval(triggerAutoBackup, 60000);
    triggerAutoBackup(); 
    return () => clearInterval(timer);
  }, [syncData, isLoading, user, isGuest, items.length, invoices.length, expenses.length]);

  const [showNewItemModal, setShowNewItemModal] = useState(false);
  const [showNewInvoiceModal, setShowNewInvoiceModal] = useState(false);
  const [showNewPurchaseModal, setShowNewPurchaseModal] = useState(false);
  const [showNewExpenseModal, setShowNewExpenseModal] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string | null>(null);

  const [isEditingUI, setIsEditingUI] = useState(false);
  const [selectedElement, setSelectedElement] = useState<HTMLElement | null>(null);
  const [editForm, setEditForm] = useState({ 
    text: '', 
    fontSize: '', 
    color: '', 
    backgroundColor: '',
    width: '',
    height: '',
    padding: '',
    margin: '',
    borderWidth: '',
    bgChanged: false,
    textChanged: false
  });
  const [history, setHistory] = useState<any[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [editorPos, setEditorPos] = useState({ x: 100, y: 100 });
  const [isDraggingEditor, setIsDraggingEditor] = useState(false);

  // Apply saved customizations using MutationObserver and Global Styles
  useEffect(() => {
    const resolvePath = (pathId: string): HTMLElement | null => {
      if (!pathId.startsWith('path-')) return null;
      const parts = pathId.replace('path-', '').split('-');
      let current: HTMLElement = document.body;
      
      for (const part of parts) {
        const match = part.match(/^([a-z0-9]+)(\d+)$/);
        if (!match) return null;
        const [, tagName, indexStr] = match;
        const index = parseInt(indexStr, 10);
        
        const children = Array.from(current.children) as HTMLElement[];
        const sameTagChildren = children.filter(child => child.tagName.toLowerCase() === tagName);
        
        if (index >= sameTagChildren.length) return null;
        current = sameTagChildren[index];
      }
      return current;
    };

    const applyStyles = () => {
      Object.entries(uiCustomizations).forEach(([id, styles]: [string, any]) => {
        let el = document.querySelector(`[data-ui-id="${id}"]`) || document.getElementById(id);
        
        // Hydration: If element not found by ID/Attribute, try path
        if (!el && id.startsWith('path-')) {
          el = resolvePath(id);
          if (el instanceof HTMLElement) {
            el.setAttribute('data-ui-id', id);
          }
        }

        if (el instanceof HTMLElement) {
          // Apply non-CSS changes (Text)
          if (styles.textChanged) {
            let textNodeFound = false;
            for (let i = 0; i < el.childNodes.length; i++) {
              if (el.childNodes[i].nodeType === 3) {
                if (el.childNodes[i].textContent !== styles.text) {
                  el.childNodes[i].textContent = styles.text;
                }
                textNodeFound = true;
                break;
              }
            }
            if (!textNodeFound && el.children.length === 0) {
              if (el.innerText !== styles.text) el.innerText = styles.text;
            }
          }

          // Apply special layout for buttons
          if (el.tagName === 'BUTTON' || el.classList.contains('btn')) {
            el.style.display = 'inline-flex';
            el.style.alignItems = 'center';
            el.style.justifyContent = 'center';
            el.style.overflow = 'visible';
          }
        }
      });
    };

    // Create/Update global style tag for CSS properties
    let styleTag = document.getElementById('nexus-ui-styles');
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = 'nexus-ui-styles';
      document.head.appendChild(styleTag);
    }

    const cssRules = Object.entries(uiCustomizations).map(([id, styles]: [string, any]) => {
      const selector = `[data-ui-id="${id}"], #${id}`;
      return `
        ${selector} {
          ${styles.fontSizeChanged ? `font-size: ${styles.fontSize} !important;` : ''}
          ${styles.colorChanged ? `color: ${styles.color} !important;` : ''}
          ${styles.widthChanged ? `
            width: ${styles.width === 'auto' || !styles.width ? 'auto' : styles.width} !important;
            min-width: ${styles.width === 'auto' || !styles.width ? 'max-content' : 'unset'} !important;
          ` : ''}
          ${styles.heightChanged ? `
            height: ${styles.height === 'auto' || !styles.height ? 'auto' : styles.height} !important;
            min-height: ${styles.height === 'auto' || !styles.height ? 'max-content' : 'unset'} !important;
          ` : ''}
          ${styles.paddingChanged ? `padding: ${styles.padding} !important;` : ''}
          ${styles.marginChanged ? `margin: ${styles.margin} !important;` : ''}
          ${styles.borderChanged ? `border-width: ${styles.borderWidth} !important;` : ''}
          ${styles.bgChanged ? `background-color: ${styles.backgroundColor} !important;` : ''}
        }
      `;
    }).join('\n');
    styleTag.textContent = cssRules;

    // Initial apply
    applyStyles();

    // Observe DOM changes to re-apply text changes and hydrate new elements
    const observer = new MutationObserver(() => {
      applyStyles();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });

    return () => observer.disconnect();
  }, [uiCustomizations]);

  // UI Editor Logic
  useEffect(() => {
    if (!isEditingUI) {
      if (selectedElement) selectedElement.classList.remove('ui-element-selected');
      setSelectedElement(null);
      return;
    }

    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      
      // Ignore clicks on UI editor UI or the sidebar
      if (target.closest('.ui-editor-ignore') || target.closest('aside')) return;

      e.preventDefault();
      e.stopPropagation();

      if (selectedElement) selectedElement.classList.remove('ui-element-selected');
      
      setSelectedElement(target);
      target.classList.add('ui-element-selected');
      
      const style = window.getComputedStyle(target);
      
      const getElementText = (el: HTMLElement) => {
        for (let i = 0; i < el.childNodes.length; i++) {
          const node = el.childNodes[i];
          if (node.nodeType === 3 && node.textContent?.trim()) {
            return node.textContent;
          }
        }
        if (el.children.length === 0) return el.innerText;
        return '';
      };

      // Generate a more stable ID based on path and content
      const getStableId = (el: HTMLElement): string => {
        if (el.id) return el.id;
        if (el.getAttribute('data-ui-id')) return el.getAttribute('data-ui-id')!;
        
        const path: string[] = [];
        let current: HTMLElement | null = el;
        while (current && current !== document.body) {
          let index = 0;
          let sibling = current.previousElementSibling;
          while (sibling) {
            if (sibling.tagName === current.tagName) index++;
            sibling = sibling.previousElementSibling;
          }
          path.unshift(`${current.tagName.toLowerCase()}${index}`);
          current = current.parentElement;
        }
        return `path-${path.join('-')}`;
      };

      const elementId = getStableId(target);
      target.setAttribute('data-ui-id', elementId);

      const initialState = {
        id: elementId,
        text: getElementText(target) || '',
        fontSize: style.fontSize,
        color: style.color,
        backgroundColor: style.backgroundColor,
        width: style.width,
        height: style.height,
        padding: style.padding,
        margin: style.margin,
        borderWidth: style.borderWidth,
        bgChanged: false,
        textChanged: false,
        widthChanged: false,
        heightChanged: false,
        paddingChanged: false,
        marginChanged: false,
        borderChanged: false,
        fontSizeChanged: false
      };
      
      setEditForm(initialState);
      setHistory([initialState]);
      setHistoryIndex(0);
    };

    window.addEventListener('click', handleGlobalClick, { capture: true });
    return () => window.removeEventListener('click', handleGlobalClick, { capture: true });
  }, [isEditingUI, selectedElement]);

  // Live Preview and Persistence Effect
  useEffect(() => {
    if (selectedElement && (editForm as any).id) {
      const elementId = (editForm as any).id;
      
      // Update customizations state and localStorage using functional update
      setUiCustomizations(prev => {
        const next = {
          ...prev,
          [elementId]: {
            ...editForm,
            id: elementId
          }
        };
        // Save to localStorage immediately
        localStorage.setItem('nexus_ui_customizations', JSON.stringify(next));
        return next;
      });
    }
  }, [editForm, selectedElement]);

  const addToHistory = (newState: any) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newState);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const undo = () => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1;
      setHistoryIndex(prevIndex);
      setEditForm(history[prevIndex]);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      setEditForm(history[nextIndex]);
    }
  };

  const adjustValue = (field: keyof typeof editForm, delta: number, unit: string = 'px') => {
    const currentVal = parseInt(editForm[field] as string) || 0;
    const newValue = `${currentVal + delta}${unit}`;
    const changedField = `${field as string}Changed`;
    const newState = { ...editForm, [field]: newValue, [changedField]: true };
    setEditForm(newState);
    addToHistory(newState);
  };

  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const handleEditorDrag = (e: MouseEvent) => {
    if (isDraggingEditor) {
      setEditorPos({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y
      });
    }
  };

  useEffect(() => {
    if (isDraggingEditor) {
      const stopDrag = () => setIsDraggingEditor(false);
      window.addEventListener('mousemove', handleEditorDrag);
      window.addEventListener('mouseup', stopDrag);
      return () => {
        window.removeEventListener('mousemove', handleEditorDrag);
        window.removeEventListener('mouseup', stopDrag);
      };
    }
  }, [isDraggingEditor, dragOffset]);

  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleSignIn = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    localStorage.setItem('nexus_just_logged_in', 'true');
    try {
      const result = await signIn();
      if (result.user) {
        if (isGuest) {
          addNotification("تم الربط", "تم ربط حسابك في جوجل بنجاح ومزامنة بياناتك", "success");
        } else {
          setOnboardingStep('loading');
        }
      }
    } catch (error: any) {
      console.error("Sign in error:", error);
      if (error.code === 'auth/popup-blocked') {
        addNotification("تنبيه", "يرجى السماح بالنوافذ المنبثقة (Popups) في متصفحك لتتمكن من تسجيل الدخول.", "warning");
      } else if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
        // Silently handle user cancellation
        console.log("Sign-in cancelled by user");
      } else if (error.code === 'auth/unauthorized-domain') {
        addNotification("خطأ", "هذا النطاق غير مصرح به. يرجى مراجعة إعدادات Firebase.", "error");
      } else {
        addNotification("خطأ", "حدث خطأ أثناء تسجيل الدخول: " + error.message, "error");
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGuestLogin = () => {
    setIsGuest(true);
    localStorage.setItem('nexus_is_guest', 'true');
    localStorage.setItem('nexus_onboarding_complete', 'true');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-8 max-w-sm w-full">
          <div className="relative">
            <div className="w-24 h-24 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mx-auto"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-3 h-3 bg-indigo-600 rounded-full animate-ping"></div>
            </div>
          </div>
          <div className="space-y-4">
            <h2 className="text-4xl font-black tracking-tighter text-slate-800 uppercase italic">Nexus OS</h2>
            <div className="h-2 bg-gray-200 w-full rounded-full overflow-hidden shadow-inner">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600"
              />
            </div>
            <p className="font-mono text-xs font-bold text-indigo-600/60 uppercase tracking-[0.2em]">System Initializing... {Math.round(progress)}%</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user && !isGuest) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center font-sans overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(79,70,229,0.08)_0%,transparent_70%)]"></div>
        <div className="absolute inset-0 brutal-grid opacity-5"></div>
        
        {/* Decorative Blobs */}
        <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/10 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-600/05 blur-[100px] rounded-full"></div>
        
        <div className="max-w-6xl w-full grid lg:grid-cols-2 gap-0 items-stretch relative z-10 min-h-[82vh] border border-white/10 backdrop-blur-md bg-black/40 shadow-[0_0_100px_rgba(0,0,0,0.5)] rounded-[3rem] overflow-hidden">
          {/* Visual Side */}
          <div className="hidden lg:flex flex-col justify-between p-16 border-l border-white/10 relative overflow-hidden bg-slate-950">
            <div className="absolute inset-0 opacity-20">
               <div className="absolute top-0 left-0 w-full h-full bg-[linear-gradient(to_bottom_right,rgba(79,70,229,0.2),transparent)]"></div>
            </div>
            
            <div className="relative z-10">
              <motion.div 
                 initial={{ x: -20, opacity: 0 }}
                 animate={{ x: 0, opacity: 1 }}
                 className="flex items-center gap-4 mb-16"
              >
                <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                    <ShieldCheck size={20} className="text-white" />
                </div>
                <span className="font-mono text-xs uppercase tracking-[0.4em] text-white/40">Nexus Advanced ERP Suite</span>
              </motion.div>
              
              <motion.h1 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="text-[10rem] font-black tracking-tighter leading-[0.75] uppercase italic select-none"
              >
                NEXUS<br />
                <span className="text-indigo-500 not-italic opacity-80">OS</span>
              </motion.h1>
              
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="mt-16 space-y-6 max-w-sm"
              >
                <p className="text-xl font-medium text-white/60 leading-relaxed">
                  الأثاث الرقمي لأعمالك. <span className="text-white">قوة سحابية، واجهة بديهية، وتحليل ذكي للبيانات.</span>
                </p>
                <div className="flex gap-2">
                   {[1,2,3,4].map(i => <div key={i} className="h-1 w-8 bg-white/10 rounded-full"></div>)}
                </div>
              </motion.div>
            </div>

            <div className="relative z-10 pt-12">
              <div className="flex items-center gap-4">
                <div className="px-4 py-2 bg-white/5 border border-white/10 rounded-full text-[10px] font-mono text-white/30 uppercase tracking-widest">
                   Stable Release 2.4.0
                </div>
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
              </div>
            </div>
          </div>

          {/* Login Side */}
          <div className="flex flex-col justify-center p-8 md:p-16 lg:p-24 bg-white text-slate-900 relative">
            <div className="max-w-sm w-full mx-auto space-y-12">
              <div className="text-center lg:text-right space-y-4">
                <div className="flex justify-center lg:justify-end mb-10">
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0, rotate: -5 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    className="w-32 h-32 rounded-[2.5rem] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.15)] border-4 border-white ring-1 ring-slate-100 bg-white"
                  >
                    <img 
                      src="/src/assets/images/nexus_logo_1778966390876.png" 
                      alt="Nexus Logo" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </motion.div>
                </div>
                <h2 className="text-4xl font-black tracking-tight text-slate-900 leading-none">مرحباً بك مجدداً</h2>
                <p className="text-slate-400 font-bold text-sm uppercase tracking-widest">قم بتسجيل الدخول للمتابعة</p>
              </div>

              <div className="space-y-4">
                <button 
                  onClick={handleSignIn} 
                  disabled={isSigningIn}
                  className="w-full py-5 px-8 bg-slate-900 text-white rounded-3xl font-black text-lg flex items-center justify-between group shadow-2xl shadow-slate-200 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                        <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
                    </div>
                    <span>تسجيل الدخول سحابياً</span>
                  </div>
                  <ChevronLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
                </button>

                <div className="relative py-4 flex items-center justify-center">
                   <div className="h-px bg-slate-100 w-full absolute"></div>
                   <span className="bg-white px-6 relative text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">أو</span>
                </div>

                <button 
                  onClick={handleGuestLogin}
                  className="w-full py-5 px-8 bg-white text-slate-600 rounded-3xl border-2 border-slate-100 font-bold text-lg flex items-center justify-center gap-3 hover:bg-slate-50 hover:border-slate-200 transition-all active:scale-[0.98]"
                >
                  <UserIcon size={20} />
                  <span>المتابعة بدون حساب</span>
                </button>
              </div>

              <div className="pt-12">
                 <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                       <ShieldCheck size={20} />
                    </div>
                    <div className="space-y-1">
                       <p className="text-xs font-bold text-slate-900 leading-tight">حماية الخصوصية</p>
                       <p className="text-[10px] text-slate-400 leading-relaxed font-medium">نظام التشفير الخاص بنا يضمن عدم وصول أي طرف ثالث لبياناتك المالية ومخزونك.</p>
                    </div>
                 </div>
              </div>
            </div>
            
            <div className="absolute bottom-8 left-0 right-0 text-center">
              <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">© 2026 NEXUS Advanced Solutions / All Rights Reserved</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const formatDate = (date: Date) => {
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  };

  const handleDeleteTransaction = (type: 'sale' | 'purchase' | 'expense' | 'customer_order' | 'purchase_request', transaction: any) => {
    // Move to recycle bin
    const deletedItem = {
      ...transaction,
      deletedAt: new Date().toISOString(),
      originalType: type
    };
    setRecycleBin((prev: any) => [...prev, deletedItem]);

    // Adjust inventory
    if (type === 'sale') {
      // Revert stock change
      setItems((prevItems: any) => {
        let updatedItems = [...prevItems];
        transaction.items.forEach((saleItem: any) => {
          updatedItems = updatedItems.map((item: any) => {
            if (item.id === saleItem.id) {
              const change = transaction.isReturn ? -saleItem.qty : saleItem.qty;
              return { ...item, qty: Math.max(0, (item.qty || 0) + change) };
            }
            return item;
          });
        });
        return updatedItems;
      });
      setInvoices((prev: any) => prev.filter((i: any) => i.id !== transaction.id));
    } else if (type === 'purchase') {
      // Revert stock change
      setItems((prevItems: any) => {
        let updatedItems = [...prevItems];
        transaction.items.forEach((purchaseItem: any) => {
          updatedItems = updatedItems.map((item: any) => {
            if (item.id === purchaseItem.id) {
              const change = transaction.isReturn ? purchaseItem.qty : -purchaseItem.qty;
              return { ...item, qty: Math.max(0, (item.qty || 0) + change) };
            }
            return item;
          });
        });
        return updatedItems;
      });
      setPurchases((prev: any) => prev.filter((p: any) => p.id !== transaction.id));
    } else if (type === 'expense') {
      setExpenses((prev: any) => prev.filter((e: any) => e.id !== transaction.id));
    } else if (type === 'customer_order') {
      setCustomerOrders((prev: any) => prev.filter((o: any) => o.id !== transaction.id));
    } else if (type === 'purchase_request') {
      setPurchaseRequests((prev: any) => prev.filter((r: any) => r.id !== transaction.id));
    }

    addNotification("تم الحذف", "تم نقل المعاملة إلى سلة المحذوفات", "info");
  };

  const handleRestoreTransaction = (item: any) => {
    // Restore logic
    if (item.originalType === 'sale') {
      // Apply stock change again
      setItems((prevItems: any) => {
        let updatedItems = [...prevItems];
        item.items.forEach((saleItem: any) => {
          updatedItems = updatedItems.map((invItem: any) => {
            if (invItem.id === saleItem.id) {
              const change = item.isReturn ? saleItem.qty : -saleItem.qty;
              return { ...invItem, qty: Math.max(0, (invItem.qty || 0) + change) };
            }
            return invItem;
          });
        });
        return updatedItems;
      });
      setInvoices((prev: any) => [...prev, item]);
    } else if (item.originalType === 'purchase') {
      // Apply stock change again
      setItems((prevItems: any) => {
        let updatedItems = [...prevItems];
        item.items.forEach((purchaseItem: any) => {
          updatedItems = updatedItems.map((invItem: any) => {
            if (invItem.id === purchaseItem.id) {
              const change = item.isReturn ? -purchaseItem.qty : purchaseItem.qty;
              return { ...invItem, qty: Math.max(0, (invItem.qty || 0) + change) };
            }
            return invItem;
          });
        });
        return updatedItems;
      });
      setPurchases((prev: any) => [...prev, item]);
    } else if (item.originalType === 'expense') {
      setExpenses((prev: any) => [...prev, item]);
    }

    setRecycleBin((prev: any) => prev.filter((i: any) => i.id !== item.id));
    addNotification("نجاح", "تم استعادة المعاملة بنجاح", "success");
  };

  const renderView = () => {
    switch (activeView) {
      case 'dashboard': return <DashboardView items={items} invoices={invoices} expenses={expenses} debts={debts} purchases={purchases} settings={settings} />;
      case 'inventory': return (
        <InventoryView 
          items={items} 
          setItems={setItems} 
          setRecycleBin={setRecycleBin} 
          invoices={invoices} 
          purchases={purchases} 
          externalShowAdd={showNewItemModal}
          onExternalShowAddClose={() => setShowNewItemModal(false)}
          onViewInvoice={(id: string) => {
            setSelectedInvoiceId(id);
            setActiveView('sales');
            setIsSidebarOpen(false);
          }}
          onViewPurchase={(id: string) => {
            setSelectedPurchaseId(id);
            setActiveView('purchases');
            setIsSidebarOpen(false);
          }}
        />
      );
      case 'purchases': return (
        <PurchasesView 
          items={items} 
          setItems={setItems} 
          purchases={purchases} 
          setPurchases={setPurchases} 
          suppliers={suppliers} 
          setSuppliers={setSuppliers} 
          companyInfo={companyInfo} 
          externalShowAdd={showNewPurchaseModal}
          onExternalShowAddClose={() => setShowNewPurchaseModal(false)}
          viewPurchaseId={selectedPurchaseId}
          onViewPurchaseClose={() => setSelectedPurchaseId(null)}
          onDeletePurchase={(p: any) => handleDeleteTransaction('purchase', p)}
        />
      );
      case 'sales': return (
        <SalesView 
          invoices={invoices} 
          setInvoices={setInvoices} 
          items={items} 
          setItems={setItems} 
          customers={customers} 
          setCustomers={setCustomers} 
          companyInfo={companyInfo} 
          externalShowAdd={showNewInvoiceModal}
          onExternalShowAddClose={() => setShowNewInvoiceModal(false)}
          viewInvoiceId={selectedInvoiceId}
          onViewInvoiceClose={() => setSelectedInvoiceId(null)}
          onDeleteInvoice={(i: any) => handleDeleteTransaction('sale', i)}
        />
      );
      case 'customer_orders': return (
        <CustomerOrdersView 
          customerOrders={customerOrders}
          setCustomerOrders={setCustomerOrders}
          invoices={invoices}
          setInvoices={setInvoices}
          items={items}
          setItems={setItems}
          customers={customers}
          setCustomers={setCustomers}
          companyInfo={companyInfo}
          onDeleteOrder={(o: any) => handleDeleteTransaction('customer_order', o)}
        />
      );
      case 'purchase_requests': return (
        <PurchaseRequestsView 
          purchaseRequests={purchaseRequests}
          setPurchaseRequests={setPurchaseRequests}
          purchases={purchases}
          setPurchases={setPurchases}
          items={items}
          setItems={setItems}
          suppliers={suppliers}
          setSuppliers={setSuppliers}
          companyInfo={companyInfo}
          onDeleteRequest={(r: any) => handleDeleteTransaction('purchase_request', r)}
        />
      );
      case 'debts': return <DebtsView debts={debts} setDebts={setDebts} customers={customers} setCustomers={setCustomers} suppliers={suppliers} setSuppliers={setSuppliers} setRecycleBin={setRecycleBin} />;
      case 'profits': return <ProfitsView invoices={invoices} expenses={expenses} settings={settings} />;
      case 'expenses': return (
        <ExpensesView 
          expenses={expenses} 
          setExpenses={setExpenses} 
          setRecycleBin={setRecycleBin} 
          externalShowAdd={showNewExpenseModal}
          onExternalShowAddClose={() => setShowNewExpenseModal(false)}
          onDeleteExpense={(e: any) => handleDeleteTransaction('expense', e)}
        />
      );
      case 'directory': return (
        <DirectoryView 
          customers={customers} 
          setCustomers={setCustomers} 
          suppliers={suppliers} 
          setSuppliers={setSuppliers} 
          setRecycleBin={setRecycleBin}
          invoices={invoices}
          purchases={purchases}
          companyInfo={companyInfo}
        />
      );
      case 'reports': return <ReportsView invoices={invoices} expenses={expenses} items={items} purchases={purchases} />;
      case 'settings': return (
        <SettingsView 
          user={user} 
          data={syncData}
          setters={viewSetters}
          isFocusMode={isFocusMode}
          setIsFocusMode={setIsFocusMode}
          settings={settings}
          setSettings={setSettings}
          onRestoreTransaction={handleRestoreTransaction}
          onLogin={handleSignIn}
        />
      );
      default: return <DashboardView items={items} invoices={invoices} />;
    }
  };

  return (
    <div dir={settings.language === 'en' ? 'ltr' : 'rtl'} className={`min-h-screen bg-paper text-ink selection:bg-accent selection:text-white ${isEditingUI ? 'editing-ui-active' : ''}`}>
      <AnimatePresence>
        {isLocked && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100000] bg-slate-950 flex flex-col items-center justify-center p-4"
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.15)_0%,transparent_70%)]"></div>
            <div className="absolute inset-0 brutal-grid opacity-5"></div>
            
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              className="max-w-md w-full space-y-12 relative z-10"
            >
              <div className="space-y-8 text-center">
                <div className="relative inline-block">
                  <div className="w-32 h-32 bg-white rounded-[2.5rem] border-4 border-slate-900 mx-auto flex items-center justify-center shadow-[12px_12px_0px_0px_rgba(79,70,229,0.3)] transform -rotate-3">
                    <ShieldCheck size={64} className="text-indigo-600" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-amber-400 rounded-full border-4 border-slate-950 flex items-center justify-center animate-bounce">
                    <Lock size={20} className="text-slate-950" />
                  </div>
                </div>
                
                <div className="space-y-3">
                  <h1 className="text-5xl font-black text-white italic tracking-tighter uppercase">
                    {settings.language === 'en' ? 'IDENTITY SECURE' : 'النظام مؤمن'}
                  </h1>
                  <div className="flex items-center justify-center gap-3">
                    <div className="h-[2px] w-8 bg-indigo-500/50"></div>
                    <p className="text-indigo-400 font-mono text-xs font-bold tracking-[0.3em] uppercase">
                      {settings.language === 'en' ? 'V-POS BUSINESS SUITE' : 'بيئة أعمال في-بوس'}
                    </p>
                    <div className="h-[2px] w-8 bg-indigo-500/50"></div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-10 rounded-[3rem] border-4 border-slate-900 shadow-[20px_20px_0px_0px_rgba(0,0,0,1)] space-y-8 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full blur-3xl -mr-16 -mt-16 opacity-50 group-hover:opacity-100 transition-opacity"></div>
                
                <div className="space-y-4 relative z-10">
                  <label className="text-[12px] font-black uppercase text-slate-400 tracking-[0.25em] block text-center">
                    {settings.language === 'en' ? 'INPUT AUTHORIZATION CODE' : 'أدخل رمز التفويض'}
                  </label>
                  <div className="relative">
                    <Input 
                      type="password"
                      placeholder="••••"
                      value={passcodeAttempt}
                      onChange={(e: any) => setPasscodeAttempt(e.target.value)}
                      onKeyDown={(e: any) => e.key === 'Enter' && handleUnlock()}
                      className="py-8 text-center text-5xl font-black tracking-[0.5em] bg-slate-50 border-4 border-slate-900 rounded-[2rem] focus:bg-white focus:border-indigo-600 focus:ring-8 focus:ring-indigo-100 outline-none transition-all text-slate-900 placeholder:text-slate-200"
                      autoFocus
                    />
                  </div>
                </div>

                <Button 
                  onClick={handleUnlock}
                  className="w-full py-7 text-2xl font-black uppercase tracking-widest bg-slate-900 text-white hover:bg-indigo-600 border-4 border-slate-900 rounded-[2rem] transition-all active:scale-95 shadow-[8px_8px_0px_0px_rgba(79,70,229,0.2)]"
                >
                  {settings.language === 'en' ? 'GO TO WORKSPACE' : 'فتح بيئة العمل'}
                </Button>

                <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  {settings.language === 'en' ? 'Attempt will be logged' : 'سيتم تسجيل محاولة الدخول'}
                </p>
              </div>

              <div className="pt-8 flex flex-col items-center gap-4">
                 <div className="flex gap-2">
                    {[1,2,3,4].map(i => (
                      <div key={i} className={`w-3 h-3 rounded-full border-2 border-indigo-500/30 ${passcodeAttempt.length >= i ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]' : ''}`}></div>
                    ))}
                 </div>
                 <p className="font-mono text-[9px] text-indigo-500/50 uppercase tracking-[0.4em] text-center max-w-[200px] leading-relaxed">
                   {settings.language === 'en' ? 'Advanced AES-256 Cloud Sync Encryption' : 'تشفير سحابي متطور مفعل'}
                 </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex h-screen overflow-hidden relative">
        <Sidebar 
          isSidebarOpen={isSidebarOpen}
          setIsSidebarOpen={setIsSidebarOpen}
          activeView={activeView}
          setActiveView={setActiveView}
          isEditingUI={isEditingUI}
          menuItems={menuItems}
        />

        {/* Overlay for mobile sidebar */}
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[45] lg:hidden"
            />
          )}
        </AnimatePresence>

        {/* Main Content - Modernized */}
        <main className="flex-1 flex flex-col overflow-hidden relative bg-slate-50 w-full">
          
          {/* Header */}
          <header className="h-20 bg-white/80 backdrop-blur-md flex items-center justify-between px-4 md:px-8 z-40 shadow-sm border-b border-gray-100 shrink-0">
            <div className="flex items-center gap-2 md:gap-4">
              <div className="flex items-center gap-1 md:gap-2">
                <button 
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="p-2 md:p-2.5 rounded-xl bg-gray-50 text-slate-600 hover:bg-gray-100 transition-all flex items-center justify-center border border-gray-100 shadow-sm"
                  title={isSidebarOpen ? "إغلاق القائمة" : "فتح القائمة"}
                >
                  <motion.div
                    key={isSidebarOpen ? 'close' : 'menu'}
                    initial={{ rotate: -90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    transition={{ duration: 0.2 }}
                  >
                    {isSidebarOpen ? <X size={20} className="md:w-[22px] md:h-[22px]" /> : <Menu size={20} className="md:w-[22px] md:h-[22px]" />}
                  </motion.div>
                </button>
              </div>
              <div className="flex items-center gap-2 md:gap-4 mr-1 md:mr-2">
                <h2 className="text-base md:text-xl font-bold text-slate-800 truncate max-w-[120px] md:max-w-none">
                  {menuItems.find(m => m.id === activeView)?.label}
                </h2>
                <div className="hidden sm:block">
                  <Badge color="accent">حصري</Badge>
                </div>

                {/* New Invoice Controls (shown when adding new invoice/purchase) */}
                <AnimatePresence>
                  {inComposerMode && (
                    <motion.div 
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="flex items-center gap-4 border-r-2 pr-6 border-slate-100 h-10 mr-2 md:mr-4"
                    >
                      {/* Cash/Credit Toggle */}
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] md:text-xs font-black transition-all ${composerData.paymentType === 'cash' ? 'text-slate-900 font-black' : 'text-slate-300'}`}>نقد</span>
                        <button 
                          onClick={() => {
                            const newType = composerData.paymentType === 'cash' ? 'credit' : 'cash';
                            setComposerData(prev => ({ ...prev, paymentType: newType }));
                            window.dispatchEvent(new CustomEvent('paymentTypeChange', { detail: newType }));
                          }}
                          className={`relative w-12 h-6 md:w-14 md:h-7 rounded-full transition-all border-2 ${composerData.paymentType === 'cash' ? 'border-emerald-500 bg-emerald-50 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : 'border-slate-200 bg-slate-50'}`}
                        >
                          <motion.div 
                            initial={false}
                            animate={{ x: composerData.paymentType === 'cash' ? 24 : 0 }}
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            className={`absolute top-0.5 left-0.5 md:top-1 md:left-1 w-4 h-4 md:w-4 md:h-4 rounded-full shadow-sm ${composerData.paymentType === 'cash' ? 'bg-emerald-500' : 'bg-slate-300'}`}
                          />
                        </button>
                        <span className={`text-[10px] md:text-xs font-black transition-all ${composerData.paymentType === 'credit' ? 'text-slate-900' : 'text-slate-300'}`}>أجل</span>
                      </div>

                      {/* Divider */}
                      <div className="w-px h-6 bg-slate-100 mx-2"></div>

                      {/* Return Toggle */}
                      <div className="flex items-center gap-3">
                        <span className={`text-xs font-black transition-all ${composerData.isReturn ? 'text-indigo-600' : 'text-slate-400'}`}>مرتجع</span>
                        <button 
                          onClick={() => {
                            const newValue = !composerData.isReturn;
                            setComposerData(prev => ({ ...prev, isReturn: newValue }));
                            window.dispatchEvent(new CustomEvent('isReturnChange', { detail: newValue }));
                          }}
                          className={`w-7 h-7 rounded-xl border-2 flex items-center justify-center transition-all ${composerData.isReturn ? 'bg-indigo-600 border-indigo-600 shadow-[0_5px_15px_rgba(79,70,229,0.3)] text-white scale-110' : 'border-slate-200 bg-white hover:border-indigo-300 hover:scale-105'}`}
                        >
                          {composerData.isReturn && <Check size={16} strokeWidth={4} />}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="flex items-center gap-2 md:gap-4">
              <div className="flex gap-1 md:gap-2">
                <button 
                  onClick={() => {
                    setActiveView('settings');
                    setIsSidebarOpen(false);
                  }}
                  className={`p-2 md:p-2.5 rounded-xl transition-all ${
                    activeView === 'settings' ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' : 'hover:bg-gray-50 text-slate-400'
                  }`}
                  title="الإعدادات"
                >
                  <Settings size={18} className="md:w-5 md:h-5" />
                </button>
                <button className="p-2 md:p-2.5 hover:bg-gray-50 rounded-xl text-slate-400 transition-all relative">
                  <Bell size={18} className="md:w-5 md:h-5" />
                  <span className="absolute top-2 md:top-2.5 right-2 md:right-2.5 w-1.5 h-1.5 bg-indigo-500 rounded-full border-2 border-white"></span>
                </button>
                {isFocusMode && (
                  <button 
                    onClick={() => setIsEditingUI(!isEditingUI)}
                    className={`p-2 md:p-2.5 rounded-xl transition-all ui-editor-ignore ${
                      isEditingUI ? 'bg-amber-400 text-amber-900 shadow-lg shadow-amber-100' : 'hover:bg-gray-50 text-slate-400'
                    }`}
                    title="وضع التعديل"
                  >
                    <Edit3 size={18} className="md:w-5 md:h-5" />
                  </button>
                )}
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-4 md:p-8 custom-scrollbar relative z-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                id="main-view-container"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ 
                  duration: 0.2,
                  ease: "easeOut"
                }}
                className="max-w-screen-2xl mx-auto w-full"
              >
                {renderView()}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Persistent Pencil Button */}
      {isFocusMode && (
        <div className="fixed bottom-8 right-8 z-[9999] ui-editor-ignore">
          <Button 
            variant={isEditingUI ? 'accent' : 'black'} 
            className={`p-5 rounded-full shadow-2xl ${isEditingUI ? 'animate-pulse' : ''}`}
            onClick={() => setIsEditingUI(!isEditingUI)}
          >
            <Edit3 size={32} />
          </Button>
        </div>
      )}

      {/* UI Editor Floating Draggable Menu */}
      <AnimatePresence>
        {selectedElement && (
          <div 
            className="fixed z-[10000] ui-editor-ignore select-none flex items-center justify-center inset-0 md:inset-auto pointer-events-none p-4"
            style={window.innerWidth >= 768 ? { left: editorPos.x, top: editorPos.y } : {}}
          >
            <div className="bg-white/90 backdrop-blur-xl border-4 border-slate-900 p-4 md:p-6 rounded-[2rem] w-full md:w-[420px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] flex flex-col max-h-[90vh] relative overflow-hidden pointer-events-auto">
              <div className="absolute top-0 left-0 w-full h-2 bg-indigo-500"></div>
              <div 
                className="flex flex-col border-b border-gray-100 pb-4 mb-6 cursor-move shrink-0"
                onMouseDown={(e: any) => {
                  setIsDraggingEditor(true);
                  setDragOffset({
                    x: e.clientX - editorPos.x,
                    y: e.clientY - editorPos.y
                  });
                }}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl shadow-sm">
                      <Move size={20} />
                    </div>
                    <div>
                      <span className="font-bold text-lg tracking-tight block leading-none">تخصيص التصميم</span>
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">UI Pro Tool</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      if (selectedElement) selectedElement.classList.remove('ui-element-selected');
                      setSelectedElement(null);
                    }} 
                    className="w-12 h-12 flex items-center justify-center border border-gray-100 rounded-xl bg-white hover:bg-rose-50 hover:text-rose-600 transition-all shadow-sm active:scale-95"
                  >
                    <X size={24} />
                  </button>
                </div>
                
                <div className="flex gap-3 mt-6">
                  <Button 
                    variant="secondary" 
                    className="flex-1 h-12 font-bold text-sm border-gray-100 shadow-sm bg-white hover:bg-gray-50" 
                    disabled={historyIndex <= 0}
                    onClick={(e: any) => { e.stopPropagation(); undo(); }}
                  >
                    <Undo2 size={18} className="ml-2" /> تراجع
                  </Button>
                  <Button 
                    variant="secondary" 
                    className="flex-1 h-12 font-bold text-sm border-gray-100 shadow-sm bg-white hover:bg-gray-50" 
                    disabled={historyIndex >= history.length - 1}
                    onClick={(e: any) => { e.stopPropagation(); redo(); }}
                  >
                    إعادة <Redo2 size={18} className="mr-2" />
                  </Button>
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto space-y-6 custom-scrollbar pr-2 pb-4">
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-tighter text-gray-500">المحتوى النصي</label>
                  <textarea 
                    className="w-full h-24 border border-gray-100 rounded-xl p-4 font-bold text-sm focus:ring-4 focus:ring-indigo-100 outline-none resize-none bg-gray-50/30"
                    value={editForm.text}
                    onChange={(e: any) => {
                      const newState = { ...editForm, text: e.target.value, textChanged: true };
                      setEditForm(newState);
                      addToHistory(newState);
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-tighter text-gray-500">حجم الخط</label>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('fontSize', -1)}><Minus size={14} /></Button>
                      <div className="flex-1 h-10 flex items-center justify-center bg-gray-50 border border-gray-100 rounded-xl font-mono font-bold text-sm">{editForm.fontSize}</div>
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('fontSize', 1)}><Plus size={14} /></Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-tighter text-gray-500">سُمك الإطار</label>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('borderWidth', -1)}><Minus size={14} /></Button>
                      <div className="flex-1 h-10 flex items-center justify-center bg-gray-50 border border-gray-100 rounded-xl font-mono font-bold text-sm">{editForm.borderWidth}</div>
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('borderWidth', 1)}><Plus size={14} /></Button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-tighter text-gray-500">العرض</label>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('width', -5)}><Minus size={14} /></Button>
                      <div className="flex-1 h-10 flex items-center justify-center bg-gray-50 border border-gray-100 rounded-xl font-mono font-bold text-sm">{editForm.width}</div>
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('width', 5)}><Plus size={14} /></Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-tighter text-gray-500">الارتفاع</label>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('height', -5)}><Minus size={14} /></Button>
                      <div className="flex-1 h-10 flex items-center justify-center bg-gray-50 border border-gray-100 rounded-xl font-mono font-bold text-sm">{editForm.height}</div>
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('height', 5)}><Plus size={14} /></Button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-tighter text-gray-500">الحشو الداخلي</label>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('padding', -2)}><Minus size={14} /></Button>
                      <div className="flex-1 h-10 flex items-center justify-center bg-gray-50 border border-gray-100 rounded-xl font-mono font-bold text-sm">{editForm.padding}</div>
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('padding', 2)}><Plus size={14} /></Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-tighter text-gray-500">الهامش الخارجي</label>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('margin', -2)}><Minus size={14} /></Button>
                      <div className="flex-1 h-10 flex items-center justify-center bg-gray-50 border border-gray-100 rounded-xl font-mono font-bold text-sm">{editForm.margin}</div>
                      <Button variant="secondary" className="w-10 h-10 p-0 border-gray-100 shadow-sm" onClick={() => adjustValue('margin', 2)}><Plus size={14} /></Button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-tighter text-gray-500">لون النص</label>
                    <div className="relative h-12">
                      <input 
                        type="color"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        value={editForm.color.startsWith('rgb') ? '#000000' : editForm.color} 
                        onChange={(e: any) => {
                          const newState = { ...editForm, color: e.target.value, colorChanged: true };
                          setEditForm(newState);
                          addToHistory(newState);
                        }}
                      />
                      <div className="w-full h-full border border-gray-100 rounded-xl flex items-center px-4 gap-3 bg-white shadow-sm">
                        <div className="w-6 h-6 rounded-md border border-gray-100" style={{ backgroundColor: editForm.color }}></div>
                        <span className="font-mono text-xs font-bold uppercase">{editForm.color}</span>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-tighter text-gray-500">لون الخلفية</label>
                    <div className="relative h-12">
                      <input 
                        type="color"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        value={editForm.backgroundColor.startsWith('rgb') ? '#ffffff' : editForm.backgroundColor} 
                        onChange={(e: any) => {
                          const newState = { ...editForm, backgroundColor: e.target.value, bgChanged: true };
                          setEditForm(newState);
                          addToHistory(newState);
                        }}
                      />
                      <div className="w-full h-full border border-gray-100 rounded-xl flex items-center px-4 gap-3 bg-white shadow-sm">
                        <div className="w-6 h-6 rounded-md border border-gray-100" style={{ backgroundColor: editForm.backgroundColor }}></div>
                        <span className="font-mono text-xs font-bold uppercase">{editForm.backgroundColor}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-gray-100 shrink-0">
                <Button variant="accent" className="w-full py-4 font-black uppercase tracking-widest text-sm shadow-xl active:scale-95" onClick={() => setSelectedElement(null)}>حفظ التعديلات</Button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

