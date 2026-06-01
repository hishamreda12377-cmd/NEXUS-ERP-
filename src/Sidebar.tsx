import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface SidebarProps {
  isSidebarOpen: boolean;
  setIsSidebarOpen: (isOpen: boolean) => void;
  activeView: string;
  setActiveView: (view: string) => void;
  isEditingUI: boolean;
  menuItems: any[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  isSidebarOpen,
  setIsSidebarOpen,
  activeView,
  setActiveView,
  isEditingUI,
  menuItems
}) => {
  return (
    <aside 
      className={`bg-white border-l border-gray-80 flex flex-col z-[50] fixed lg:relative inset-y-0 right-0 overflow-hidden shadow-2xl lg:shadow-xl shadow-slate-200/50 transition-[width] duration-300 ${isSidebarOpen ? 'w-[280px]' : 'w-0'}`}
    >
      <div className="p-6 border-b border-gray-80 flex items-center justify-between overflow-hidden bg-gray-50/50">
        <div className="flex items-center gap-3 min-w-max">
          <div className="w-[50px] h-[50px] bg-indigo-600 rounded-xl flex items-center justify-center font-bold text-xl text-white shadow-lg shadow-indigo-100 rotate-[-3deg]">
            N
          </div>
          <span className="text-3xl font-black tracking-tighter italic text-slate-800 uppercase">NEXUS</span>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-4 overflow-y-auto overflow-x-hidden custom-scrollbar bg-white">
        {menuItems.map((item) => (
          <button
            key={item.id || `menu-item-${item.label}`}
            onClick={() => {
              if (!isEditingUI) {
                setActiveView(item.id);
                if (window.innerWidth < 1024) {
                  setIsSidebarOpen(false);
                }
              }
            }}
            disabled={isEditingUI}
            className={`w-full flex items-center justify-start gap-4 p-3 rounded-xl transition-all border-2 border-slate-900 relative group shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-1 hover:translate-y-1 ${
              activeView === item.id 
                ? `${item.color} text-slate-900` 
                : 'bg-white text-slate-600 hover:bg-gray-50'
            } ${isEditingUI ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <div className="flex items-center gap-4 w-full">
              <div className={`w-12 h-12 shrink-0 rounded-lg border-2 border-slate-900 ${activeView === item.id ? 'bg-white/40' : item.color} flex items-center justify-center group-hover:scale-105 transition-transform`}>
                <item.icon size={16} className="text-slate-900" />
              </div>
              <span className="font-black text-sm truncate uppercase">{item.label}</span>
            </div>
          </button>
        ))}
      </nav>
    </aside>
  );
};
