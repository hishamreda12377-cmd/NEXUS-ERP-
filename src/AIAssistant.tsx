import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bot, X, Send, Mic, MicOff, Speaker, User, Sparkles, Volume2, Loader2 } from 'lucide-react';
import { generateAIResponse, generateSpeech } from './geminiService';
import { useNotifications } from './NotificationProvider';

interface AIAssistantProps {
  items: any[];
  setItems: (items: any[]) => void;
  invoices: any[];
  setInvoices: (invoices: any[]) => void;
  expenses: any[];
  setExpenses: (expenses: any[]) => void;
  customers: any[];
  setCustomers: (customers: any[]) => void;
  suppliers: any[];
  setSuppliers: (suppliers: any[]) => void;
  activeView: string;
  setActiveView: (view: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const AIAssistant: React.FC<AIAssistantProps> = ({
  items, setItems, invoices, setInvoices, expenses, setExpenses,
  customers, setCustomers, suppliers, setSuppliers,
  activeView, setActiveView, isOpen, onClose
}) => {
  const [messages, setMessages] = useState<any[]>([
    { role: 'assistant', text: 'مرحباً بك في نكسس إي آر بي! أنا مساعدك الذكي، كيف يمكنني مساعدتك اليوم؟', type: 'text' }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const { addNotification } = useNotifications();

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  const handleSend = async (text?: string) => {
    const messageText = text || input;
    if (!messageText.trim()) return;

    const userMessage = { role: 'user', text: messageText };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    try {
      const context = {
        items: items.slice(0, 10), // Limit context for token efficiency
        invoices: invoices.slice(0, 5),
        expenses: expenses.slice(0, 5),
        customers: customers.slice(0, 5),
        suppliers: suppliers.slice(0, 5),
        activeView
      };

      const result = await generateAIResponse(messageText, context);
      const responseText = result.text || '';
      const calls = result.functionCalls;

      const aiMessage = { role: 'assistant', text: responseText };
      setMessages(prev => [...prev, aiMessage]);

      // Handle function calls if any
      if (calls && calls.length > 0) {
        for (const call of calls) {
          if (call.name === 'open_screen') {
            setActiveView(call.args.screen_id);
          } else if (call.name === 'add_item') {
            const newItem = {
              id: Date.now().toString(),
              name: call.args.name,
              qty: call.args.qty || 0,
              price: call.args.price || 0,
              purchasePrice: call.args.purchasePrice || 0,
              category: call.args.category || 'عام',
              createdAt: new Date().toISOString()
            };
            setItems((prev: any) => [...prev, newItem]);
            addNotification("إضافة ذكية", `تم إضافة ${newItem.name} للمخزن`, "success");
          } else if (call.name === 'add_expense') {
              const newExpense = {
                  id: Date.now().toString(),
                  title: call.args.title,
                  amount: call.args.amount,
                  category: call.args.category,
                  date: call.args.date || new Date().toISOString().split('T')[0],
                  createdAt: new Date().toISOString()
              };
              setExpenses((prev: any) => [...prev, newExpense]);
              addNotification("إضافة ذكية", `تم تسجيل مصروف: ${newExpense.title}`, "success");
          } else if (call.name === 'add_customer') {
            const newCustomer = {
              id: Date.now().toString(),
              name: call.args.name,
              phone: call.args.phone || '',
              address: call.args.address || '',
              balance: 0,
              createdAt: new Date().toISOString()
            };
            setCustomers((prev: any) => [...prev, newCustomer]);
            addNotification("إضافة ذكية", `تم إضافة العميل: ${newCustomer.name}`, "success");
          } else if (call.name === 'add_supplier') {
            const newSupplier = {
              id: Date.now().toString(),
              name: call.args.name,
              phone: call.args.phone || '',
              address: call.args.address || '',
              balance: 0,
              createdAt: new Date().toISOString()
            };
            setSuppliers((prev: any) => [...prev, newSupplier]);
            addNotification("إضافة ذكية", `تم إضافة المورد: ${newSupplier.name}`, "success");
          }
          // Add other tool handlers as needed
        }
      }

      // Auto-TTS if possible
      handleSpeak(responseText);

    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'assistant', text: 'عذراً، حدث خطأ أثناء معالجة طلبك.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSpeak = async (text: string) => {
    setIsPlaying(true);
    try {
      const audioBase64 = await generateSpeech(text);
      if (audioBase64) {
        const audio = new Audio(`data:audio/mp3;base64,${audioBase64}`);
        audio.onended = () => setIsPlaying(false);
        audio.play();
      } else {
        setIsPlaying(false);
      }
    } catch (e) {
      setIsPlaying(false);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      addNotification("خطأ", "المتصفح لا يدعم التعرف على الصوت", "error");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'ar';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      handleSend(transcript);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-end justify-end p-4 md:p-8 pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className="w-full max-w-lg bg-white border-4 border-slate-900 rounded-[2.5rem] shadow-[20px_20px_0px_0px_rgba(0,0,0,1)] flex flex-col overflow-hidden pointer-events-auto h-[80vh] max-h-[800px]"
          >
            {/* Header */}
            <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-indigo-500 rounded-2xl flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(255,255,255,0.2)]">
                  <Bot size={28} />
                </div>
                <div>
                  <h3 className="font-black text-xl leading-none">مساعد نكسس</h3>
                  <span className="text-[10px] uppercase font-bold opacity-60">AI Assistant Online</span>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-3 hover:bg-white/10 rounded-xl transition-all"
              >
                <X size={24} />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50 custom-scrollbar">
              {messages.map((m, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: m.role === 'user' ? 20 : -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[85%] p-4 rounded-3xl font-bold text-sm shadow-sm ${
                    m.role === 'user' 
                      ? 'bg-indigo-600 text-white rounded-br-none shadow-[4px_4px_0px_0px_rgba(79,70,229,0.3)]' 
                      : 'bg-white text-slate-800 border-2 border-slate-900 rounded-bl-none shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)]'
                  }`}>
                    <div className="flex items-center gap-2 mb-1 opacity-50 text-[10px] uppercase">
                      {m.role === 'user' ? <User size={10} /> : <Bot size={10} />}
                      {m.role === 'user' ? 'أنت' : 'نكسس'}
                    </div>
                    <div className="leading-relaxed whitespace-pre-wrap">{m.text}</div>
                  </div>
                </motion.div>
              ))}
              {isTyping && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex justify-start"
                >
                  <div className="bg-white border-2 border-slate-900 p-4 rounded-3xl rounded-bl-none flex gap-2">
                    <span className="w-2 h-2 bg-slate-900 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-2 h-2 bg-slate-900 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-2 h-2 bg-slate-900 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </motion.div>
              )}
              <div ref={chatEndRef}></div>
            </div>

            {/* Input Area */}
            <div className="p-6 bg-white border-t-4 border-slate-900">
              <div className="flex gap-4">
                <div className="relative flex-1">
                  <input
                    placeholder="اسأل أي شيء..."
                    className="w-full py-4 px-6 bg-slate-50 border-2 border-slate-900 rounded-2xl font-bold outline-none focus:ring-4 focus:ring-indigo-100 transition-all text-right"
                    dir="rtl"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                    <button 
                      onClick={toggleListening}
                      className={`p-2 rounded-xl transition-all ${isListening ? 'bg-rose-500 text-white animate-pulse' : 'bg-slate-100 text-slate-400 hover:text-indigo-600'}`}
                    >
                      {isListening ? <MicOff size={20} /> : <Mic size={20} />}
                    </button>
                  </div>
                </div>
                <button 
                  onClick={() => handleSend()}
                  disabled={!input.trim() || isTyping}
                  className="w-14 h-14 bg-indigo-600 text-white rounded-2xl flex items-center justify-center border-4 border-slate-900 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
                >
                  <Send size={24} className="rotate-[-45deg]" />
                </button>
              </div>
              <div className="mt-4 flex items-center justify-between text-[10px] font-black uppercase text-slate-400">
                <div className="flex items-center gap-2">
                  <Sparkles size={12} className="text-indigo-500" />
                  <span>NEXUS Core AI Active</span>
                </div>
                <div className="flex items-center gap-2">
                  {isPlaying && <Volume2 size={12} className="text-indigo-500 animate-pulse" />}
                  <span>Voice Output Ready</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
