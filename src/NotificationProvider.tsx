import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, CheckCircle, Info, X, Bell } from 'lucide-react';

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  timestamp: Date;
}

interface NotificationContextType {
  notifications: Notification[];
  addNotification: (title: string, message: string, type: NotificationType) => void;
  removeNotification: (id: string) => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const addNotification = useCallback((title: string, message: string, type: NotificationType) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newNotification: Notification = {
      id,
      title,
      message,
      type,
      timestamp: new Date(),
    };

    setNotifications((prev) => [newNotification, ...prev].slice(0, 5)); // Keep last 5

    // Auto remove after 5 seconds
    setTimeout(() => {
      removeNotification(id);
    }, 5000);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  return (
    <NotificationContext.Provider value={{ notifications, addNotification, removeNotification, clearAll }}>
      {children}
      
      {/* Toast Overlay */}
      <div className="fixed top-24 right-6 z-[100] flex flex-col gap-4 pointer-events-none">
        <AnimatePresence>
          {notifications.map((n) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.9 }}
              className="pointer-events-auto"
            >
              <div className={`
                w-80 p-4 rounded-2xl border border-gray-100 bg-white shadow-2xl
                flex gap-4 items-start relative overflow-hidden
              `}>
                <div className={`
                  p-2 rounded-xl text-white shadow-sm
                  ${n.type === 'error' ? 'bg-rose-500' : ''}
                  ${n.type === 'warning' ? 'bg-amber-500' : ''}
                  ${n.type === 'success' ? 'bg-emerald-500' : ''}
                  ${n.type === 'info' ? 'bg-indigo-500' : ''}
                `}>
                  {n.type === 'error' && <AlertCircle size={20} />}
                  {n.type === 'warning' && <AlertCircle size={20} />}
                  {n.type === 'success' && <CheckCircle size={20} />}
                  {n.type === 'info' && <Info size={20} />}
                </div>
                
                <div className="flex-1">
                  <h4 className="font-black text-slate-900 text-sm">{n.title}</h4>
                  <p className="text-xs font-bold text-gray-400 mt-1">{n.message}</p>
                </div>

                <button 
                  onClick={() => removeNotification(n.id)}
                  className="p-1 hover:bg-gray-100 rounded-lg transition-colors text-gray-400"
                >
                  <X size={16} />
                </button>
                
                <motion.div 
                  initial={{ width: '100%' }}
                  animate={{ width: 0 }}
                  transition={{ duration: 5, ease: 'linear' }}
                  className={`absolute bottom-0 left-0 h-1 ${
                    n.type === 'error' ? 'bg-rose-500/30' : 
                    n.type === 'warning' ? 'bg-amber-500/30' : 
                    n.type === 'success' ? 'bg-emerald-500/30' : 
                    'bg-indigo-500/30'
                  }`}
                />
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within NotificationProvider');
  return context;
};
