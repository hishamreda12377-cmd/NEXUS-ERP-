import { 
  LayoutDashboard, Package, Receipt, Wallet, Users, BarChart3, TrendingUp, Settings, 
  ShoppingCart, HandCoins
} from 'lucide-react';

export const menuItems = [
  { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard, color: 'bg-blue-400' },
  { id: 'inventory', label: 'المخزن', icon: Package, color: 'bg-yellow-400' },
  { id: 'sales', label: 'المبيعات', icon: Receipt, color: 'bg-green-400' },
  { id: 'customer_orders', label: 'طلبات العملاء', icon: ShoppingCart, color: 'bg-indigo-400' },
  { id: 'purchases', label: 'المشتريات', icon: Wallet, color: 'bg-accent' },
  { id: 'purchase_requests', label: 'طلبات الشراء', icon: Package, color: 'bg-amber-400' },
  { id: 'expenses', label: 'المصروفات', icon: TrendingUp, color: 'bg-red-400' },
  { id: 'debts', label: 'الديون', icon: HandCoins, color: 'bg-emerald-400' },
  { id: 'directory', label: 'الدليل', icon: Users, color: 'bg-purple-400' },
  { id: 'reports', label: 'التقارير', icon: BarChart3, color: 'bg-purple-500' },
  { id: 'profits', label: 'الأرباح', icon: TrendingUp, color: 'bg-neon' },
  { id: 'settings', label: 'الإعدادات', icon: Settings, color: 'bg-slate-400' },
];
