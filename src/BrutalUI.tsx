import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Mic, Loader2, X, AlertCircle, MicOff, Scan, Sparkles, ChevronDown, MoreVertical, Share2, Calendar as CalendarIcon, Filter } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const Input = ({ className = '', showVoice = false, showScanner = false, showSearch = false, onVoiceResult, onVoiceError, onScanClick, ...props }: any) => {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        if (recognitionRef.current.timeoutId) {
          clearTimeout(recognitionRef.current.timeoutId);
        }
      }
    };
  }, []);

  const handleVoiceSearch = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      if (onVoiceError) onVoiceError("المتصفح لا يدعم التعرف على الصوت");
      return;
    }

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    
    // Support Arabic broadly
    recognition.lang = 'ar'; 
    
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      // Timeout if nothing is said
      const timeoutId = setTimeout(() => {
        if (recognitionRef.current && isListening) {
          try { recognitionRef.current.stop(); } catch(e) {}
          setIsListening(false);
        }
      }, 8000); 
      recognitionRef.current.timeoutId = timeoutId;
    };

    recognition.onspeechstart = () => {
      // Clear timeout when user starts speaking
      if (recognitionRef.current?.timeoutId) {
        clearTimeout(recognitionRef.current.timeoutId);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (recognitionRef.current?.timeoutId) {
        clearTimeout(recognitionRef.current.timeoutId);
      }
    };

    recognition.onerror = (event: any) => {
      setIsListening(false);
      if (recognitionRef.current?.timeoutId) {
        clearTimeout(recognitionRef.current.timeoutId);
      }
      
      const errorMessages: any = {
        'network': 'خطأ في الشبكة',
        'not-allowed': 'برجاء السماح بالوصول للميكروفون',
        'no-speech': 'لم يتم اكتشاف صوت',
        'aborted': 'تم إلغاء العملية',
      };
      
      const msg = errorMessages[event.error] || event.error;
      if (onVoiceError) onVoiceError("خطأ: " + msg);
    };

    recognition.onresult = (event: any) => {
      if (recognitionRef.current?.timeoutId) {
        clearTimeout(recognitionRef.current.timeoutId);
      }
      const transcript = event.results[0][0].transcript;
      if (onVoiceResult) {
        // For search inputs, we usually want to replace the text or provide the direct result
        // if newValue logic is needed, the parent should handle it
        onVoiceResult(transcript);
      }
    };

    try {
      recognition.start();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="relative w-full group">
      <input
        className={`w-full ${showVoice || showScanner || showSearch ? 'pl-24' : 'px-5'} py-4 rounded-xl bg-gray-50 border border-gray-200 font-medium text-ink transition-all outline-none focus:ring-4 focus:ring-accent/10 focus:border-accent focus:bg-white shadow-sm ${className}`}
        {...props}
      />
      <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-2 z-10">
        {showSearch && <Search size={20} className="text-ink/40 ml-1" />}
        {showScanner && (
          <button
            type="button"
            onClick={onScanClick}
            className="p-2 rounded-lg bg-blue-500 text-white hover:bg-blue-600 transition-all active:scale-95 shadow-sm"
            title="مسح الباركود"
          >
            <Scan size={18} />
          </button>
        )}
        {showVoice && (
          <button
            type="button"
            onClick={handleVoiceSearch}
            className={`p-2 rounded-lg transition-all active:scale-95 shadow-sm ${
              isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-indigo-500 text-white hover:bg-indigo-600'
            }`}
            title={isListening ? "إيقاف الاستماع" : "بحث بالصوت"}
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}
      </div>
    </div>
  );
};

export const Select = ({ className = '', children, ...props }: any) => (
  <div className="relative inline-block">
    <select
      className={`px-4 py-2 rounded-lg bg-white border border-gray-200 font-bold text-ink transition-all outline-none appearance-none cursor-pointer hover:border-accent focus:ring-4 focus:ring-accent/10 shadow-sm pr-10 ${className}`}
      {...props}
    >
      {children}
    </select>
    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
      <ChevronDown size={18} className="text-gray-400" />
    </div>
  </div>
);

export const Card = ({ children, className = '', onClick }: any) => (
  <div 
    onClick={onClick}
    className={`bg-white border border-gray-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all ${className}`}
  >
    {children}
  </div>
);

export const Button = ({ children, variant = 'primary', className = '', ...props }: any) => {
  const variants = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-200',
    secondary: 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 shadow-gray-100',
    danger: 'bg-red-500 text-white hover:bg-red-600 shadow-red-100',
    black: 'bg-slate-900 text-white hover:bg-slate-800 shadow-slate-200',
    success: 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-emerald-100',
    accent: 'bg-indigo-500 text-white hover:bg-indigo-600 shadow-indigo-100'
  };
  
  return (
    <button 
      className={`px-6 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none active:scale-95 shadow-lg shadow-opacity-30 ${variants[variant as keyof typeof variants]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export const Badge = ({ children, color = 'yellow' }: any) => {
  const colors: any = {
    yellow: 'bg-amber-100 text-amber-700',
    green: 'bg-emerald-100 text-emerald-700',
    red: 'bg-rose-100 text-rose-700',
    blue: 'bg-blue-100 text-blue-700',
    purple: 'bg-indigo-100 text-indigo-700',
    accent: 'bg-indigo-500 text-white',
    neon: 'bg-emerald-500 text-white',
    ink: 'bg-slate-900 text-white',
    paper: 'bg-slate-100 text-slate-700'
  };
  return (
    <span className={`px-3 py-1 rounded-full font-bold text-[10px] uppercase inline-flex items-center justify-center ${colors[color] || colors.yellow}`}>
      {children}
    </span>
  );
};

export const Modal = ({ isOpen, onClose, title, children, maxWidth = 'max-w-lg', fullScreen = false }: any) => (
  <AnimatePresence>
    {isOpen && (
      <div className={`fixed inset-0 z-[100] flex justify-center items-center ${fullScreen ? 'p-0' : 'p-4'} overflow-y-auto`}>
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-md"
        />
        <motion.div 
          initial={fullScreen ? { opacity: 0, scale: 1, y: 0 } : { scale: 0.95, y: 20, opacity: 0 }}
          animate={fullScreen ? { opacity: 1, scale: 1, y: 0 } : { scale: 1, y: 0, opacity: 1 }}
          exit={fullScreen ? { opacity: 0, scale: 1, y: 0 } : { scale: 0.95, y: 20, opacity: 0 }}
          className={`relative w-full ${fullScreen ? 'h-full max-w-none rounded-none' : `${maxWidth} rounded-2xl max-h-[95vh] md:max-h-[90vh]`} bg-white overflow-hidden shadow-2xl flex flex-col my-auto`}
        >
          <div className="bg-white p-4 md:p-6 flex justify-between items-center shrink-0 border-b border-gray-100">
            <h3 className="text-lg md:text-xl font-bold text-slate-900">{title}</h3>
            <button onClick={onClose} className="hover:bg-gray-100 p-2 rounded-full transition-colors text-gray-400">
              <X size={20} />
            </button>
          </div>
          <div className="p-4 md:p-6 overflow-y-auto flex-1">
            {children}
          </div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

export const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message, confirmText = "حذف", cancelText = "إلغاء", variant = "danger" }: any) => (
  <Modal isOpen={isOpen} onClose={onClose} title={title}>
    <div className="space-y-6 text-center">
      <div className="flex justify-center">
        <div className={`p-6 rounded-2xl ${variant === 'danger' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>
          <AlertCircle size={48} />
        </div>
      </div>
      <p className="text-xl font-bold text-slate-900 leading-relaxed">{message}</p>
      <div className="flex gap-4 pt-4">
        <Button variant="secondary" onClick={onClose} className="flex-1">
          {cancelText}
        </Button>
        <Button variant={variant} onClick={onConfirm} className="flex-1">
          {confirmText}
        </Button>
      </div>
    </div>
  </Modal>
);

export const ThreeDotsMenu = ({ options, icon: Icon = MoreVertical, align = 'left' }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div className="relative inline-block" ref={menuRef}>
      <button 
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
        className="p-2.5 bg-white border-2 border-slate-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-[1px] hover:translate-y-[1px] transition-all text-slate-600 hover:text-indigo-600 active:scale-95"
      >
        <Icon size={20} strokeWidth={2.5} />
      </button>
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-[70] bg-slate-900/10 backdrop-blur-[2px]"
            />
            <div className="fixed inset-0 z-[101] flex justify-center items-start p-4 pointer-events-none overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="pointer-events-auto w-[95%] max-w-sm bg-white shadow-2xl overflow-hidden rounded-2xl my-auto"
              >
              <div className="p-6 border-b border-gray-100 bg-indigo-50 flex justify-between items-center">
                <span className="font-bold text-xl text-indigo-900">الإجراءات</span>
                <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-indigo-100 rounded-full transition-colors text-indigo-400">
                  <X size={20} />
                </button>
              </div>
              <div className="p-4 space-y-2 max-h-[70vh] overflow-y-auto">
                {options.map((opt: any, idx: number) => (
                  <button
                    key={idx}
                    className={`w-full flex items-center gap-4 p-4 rounded-xl transition-all group ${
                      opt.variant === 'danger' ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                    }`}
                    onClick={() => {
                      opt.onClick();
                      setIsOpen(false);
                    }}
                  >
                    <div className={`p-3 rounded-lg transition-all ${
                      opt.variant === 'danger' ? 'bg-red-100' : 'bg-gray-100 group-hover:bg-white group-hover:shadow-sm'
                    }`}>
                      {opt.icon && <opt.icon size={20} />}
                    </div>
                    <span className="font-bold text-lg">{opt.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
    </div>
  );
};

export const DateFilter = ({ onFilterChange, activeFilter, customRange, onCustomRangeChange }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  const filters = [
    { id: 'all', label: 'الكل' },
    { id: 'today', label: 'اليوم' },
    { id: 'yesterday', label: 'أمس' },
    { id: 'month', label: 'هذا الشهر' },
    { id: 'custom', label: 'تاريخ مخصص' },
  ];

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div className="relative inline-block" ref={filterRef}>
      <Button 
        variant="secondary" 
        className={`px-6 flex items-center gap-2 ${activeFilter !== 'all' ? 'bg-yellow-400' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Filter size={20} /> 
        <span>{filters.find(f => f.id === activeFilter)?.label || 'تصفية'}</span>
      </Button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-[70] bg-black/20 backdrop-blur-[2px]"
            />
            <div className="fixed inset-0 z-[80] flex justify-center items-start p-4 pointer-events-none overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -10 }}
                className="pointer-events-auto w-[95%] md:w-72 bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-100 my-auto"
              >
              <div className="bg-indigo-600 text-white p-4 flex justify-between items-center">
                <span className="font-bold text-sm uppercase">تصفية التاريخ</span>
                <X size={18} className="cursor-pointer hover:rotate-90 transition-transform" onClick={() => setIsOpen(false)} />
              </div>
              <div className="p-4 space-y-2">
                {filters.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      onFilterChange(f.id);
                      if (f.id !== 'custom') setIsOpen(false);
                    }}
                    className={`w-full text-right px-4 py-3 rounded-xl font-bold transition-all ${
                      activeFilter === f.id ? 'bg-indigo-50 text-indigo-700 shadow-sm' : 'text-slate-600 hover:bg-gray-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

                {activeFilter === 'custom' && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    className="pt-4 space-y-4 border-t border-gray-100 mt-2"
                  >
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider pr-1">من تاريخ</label>
                      <Input 
                        type="date" 
                        value={customRange.start}
                        onChange={(e: any) => onCustomRangeChange({ ...customRange, start: e.target.value })}
                        className="py-2 px-3 text-sm h-10"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider pr-1">إلى تاريخ</label>
                      <Input 
                        type="date" 
                        value={customRange.end}
                        onChange={(e: any) => onCustomRangeChange({ ...customRange, end: e.target.value })}
                        className="py-2 px-3 text-sm h-10"
                      />
                    </div>
                    <Button 
                      variant="primary" 
                      className="w-full py-2 h-10 text-sm"
                      onClick={() => setIsOpen(false)}
                    >
                      تطبيق التصفية
                    </Button>
                  </motion.div>
                )}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
    </div>
  );
};
