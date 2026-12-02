import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  CheckSquare,
  Users,
  Building2,
  Receipt,
  Package,
  Cpu,
  MessageSquare,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  BarChart3,
  Zap,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Blocks,
  HelpCircle,
  Ticket,
  WalletCards,
  UserCheck,
  Clock,
  Calendar,
  Settings,
  CalendarCheck,
  Truck,
  ExternalLink,
  Activity,
  Kanban,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useModules, CompanyModulesConfig } from '../../context/ModulesContext';
import { DynamicIcon, IconAnimationVariant } from '../ui/DynamicIcon';
import { soundService } from '../../services/sound';

interface SidebarProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export interface NavItemDefinition {
  id: string;
  label: string;
  icon: any;
  route: string;
  category: 'main' | 'commercial' | 'operations' | 'communication' | 'system';
  resource?: string;
  moduleKey?: keyof CompanyModulesConfig;
  animation?: IconAnimationVariant;
  color?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentRoute,
  onNavigate,
  isOpen,
  onClose,
}) => {
  const { t } = useLanguage();
  const { user, hasPermission, updatePreferences } = useAuth();
  const { isModuleEnabled } = useModules();

  const isCollapsed = Boolean(user?.preferences?.sidebarCollapsed);
  const userHiddenItems = user?.preferences?.sidebarHiddenItems || [];
  const userOrder = user?.preferences?.sidebarOrder || [];
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({
    main: false,
    commercial: true,
    operations: true,
    communication: true,
    system: true,
  });

  const rawNavItems: NavItemDefinition[] = [
    // Category 1: Principal & Agenda
    { id: 'dashboard', label: t('dashboard', 'Panel Principal'), icon: LayoutDashboard, route: '/', category: 'main' },
    { id: 'calendar', label: t('sidebar.calendar', 'Calendario & Agenda'), icon: Calendar, route: '/calendar', category: 'main', resource: 'calendar' },
    { id: 'appointments', label: t('sidebar.appointments', 'Citas & Servicios'), icon: CalendarCheck, route: '/appointments', category: 'main', resource: 'appointments', moduleKey: 'appointments' },
    { id: 'my-time', label: t('sidebar.myTime', 'Mi Tiempo'), icon: Clock, route: '/my-time', category: 'main' },
    { id: 'logistics', label: t('sidebar.logistics', 'Logística & Envíos'), icon: Truck, route: '/logistics', category: 'main', resource: 'logistics', moduleKey: 'logistics' },

    // Category 2: Gestión Comercial
    { id: 'pipeline', label: t('pipeline', 'Oportunidades & Pipeline'), icon: TrendingUp, route: '/pipeline', category: 'commercial', resource: 'deals', moduleKey: 'pipeline' },
    { id: 'contacts', label: t('contacts', 'Contactos & Leads'), icon: Users, route: '/contacts', category: 'commercial', resource: 'contacts', moduleKey: 'contacts' },
    { id: 'companies', label: t('companies', 'Empresas & Cuentas'), icon: Building2, route: '/companies', category: 'commercial', resource: 'companies', moduleKey: 'companies' },
    { id: 'lead-capture', label: t('leadCapture', 'Captura de Leads'), icon: Zap, route: '/lead-capture', category: 'commercial', resource: 'contacts', moduleKey: 'leadCapture' },

    // Category 3: Operaciones & Finanzas
    { id: 'invoicing', label: t('invoicing', 'Facturación & Cobros'), icon: Receipt, route: '/invoicing', category: 'operations', resource: 'invoices', moduleKey: 'invoicing' },
    { id: 'expenses', label: t('sidebar.expenses', 'Gastos & Compras'), icon: WalletCards, route: '/expenses', category: 'operations', resource: 'expenses', moduleKey: 'expenses' },
    { id: 'inventory', label: t('inventory', 'Inventario & Stock'), icon: Package, route: '/inventory', category: 'operations', resource: 'inventory', moduleKey: 'inventory' },
    { id: 'agile', label: t('agile', 'Proyectos & Tareas'), icon: CheckSquare, route: '/agile', category: 'operations', resource: 'projects', moduleKey: 'agile' },
    { id: 'planner', label: 'Planificador & Sprints', icon: Kanban, route: '/planner', category: 'operations', resource: 'projects', moduleKey: 'agile' },
    { id: 'portal-empleado', label: t('sidebar.employeePortal', 'Portal del Empleado'), icon: UserCheck, route: '/portal-empleado', category: 'operations', resource: 'employees', moduleKey: 'portalEmpleado' },

    // Category 4: Comunicación & Servicios
    { id: 'tickets', label: t('sidebar.tickets', 'Mesa de Ayuda / Tickets'), icon: Ticket, route: '/tickets', category: 'communication', resource: 'tickets', moduleKey: 'tickets' },
    { id: 'omnichannel', label: t('omnichannel', 'Omnicanal / WhatsApp'), icon: MessageSquare, route: '/omnichannel', category: 'communication', resource: 'omnichannel', moduleKey: 'omnichannel' },
    { id: 'workflows', label: t('workflows', 'Flujos de Trabajo'), icon: Cpu, route: '/workflows', category: 'communication', resource: 'workflows', moduleKey: 'workflows' },
    { id: 'integrations', label: t('integrations', 'Conectores & Integraciones'), icon: Blocks, route: '/integrations', category: 'communication', resource: 'integrations', moduleKey: 'integrations' },

    // Category 5: Sistema & Recursos (ordered logically)
    { id: 'reports', label: t('reportsBI', 'Informes BI & Analytics'), icon: BarChart3, route: '/reports', category: 'system', resource: 'reports', moduleKey: 'reports' },
    ...(user?.role === 'ADMIN' || user?.role === 'god'
      ? [{ id: 'admin-bi', label: 'BI & Analítica (Admin)', icon: Activity, route: '/admin-bi', category: 'system' as const, resource: 'reports' }]
      : []),
    { id: 'portal', label: t('clientPortal', 'Portal Cliente'), icon: ExternalLink, route: '/portal', category: 'system', resource: 'invoices', moduleKey: 'clientPortal' },
    { id: 'privacy', label: t('privacyPolicy', 'Privacidad & RGPD'), icon: Lock, route: '/privacy', category: 'system' },
    { id: 'faq', label: t('faq', 'Preguntas Frecuentes'), icon: HelpCircle, route: '/faq', category: 'system' },
    { id: 'settings', label: t('settings', 'Configuración'), icon: Settings, route: '/settings', category: 'system' },
  ];

  const categories: Array<{ id: NavItemDefinition['category']; label: string }> = [
    { id: 'main', label: 'Principal & Agenda' },
    { id: 'commercial', label: 'Gestión Comercial' },
    { id: 'operations', label: 'Operaciones & Finanzas' },
    { id: 'communication', label: 'Comunicación & Servicios' },
    { id: 'system', label: 'Sistema & Recursos' },
  ];

  let orderedItems = [...rawNavItems];
  if (userOrder && Array.isArray(userOrder) && userOrder.length > 0) {
    orderedItems.sort((a, b) => {
      const idxA = userOrder.indexOf(a.id);
      const idxB = userOrder.indexOf(b.id);
      if (idxA === -1 && idxB === -1) return 0;
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });
  }

  // Keep active category open when route changes
  useEffect(() => {
    const activeItem = rawNavItems.find((item) => item.route === currentRoute);
    if (activeItem && collapsedCategories[activeItem.category]) {
      setCollapsedCategories((prev) => ({ ...prev, [activeItem.category]: false }));
    }
  }, [currentRoute]);

  const isGod =
    user?.tenantId === 'god' ||
    user?.role === 'GOD' ||
    user?.role === 'ADMIN' ||
    user?.email === 'ignaciobrenas@gmail.com' ||
    user?.email === 'admin@dama-crm.local';

  const toggleCategory = (catId: string) => {
    soundService.play('toggle');
    setCollapsedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          data-testid="sidebar-mobile-backdrop"
          className="fixed inset-0 z-40 bg-[#0A1730]/45 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Full Collapsible Glass Sidebar */}
      <aside
        data-testid="app-sidebar"
        aria-label="Navegación Principal"
        className={`fixed top-0 bottom-0 left-0 z-40 glass-card rounded-none border-t-0 border-b-0 border-l-0 flex flex-col transition-all duration-200 ease-out md:translate-x-0 select-none ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isCollapsed ? 'w-[72px]' : 'w-64'}`}
      >
        {/* Brand Header: DAMA Logo ALWAYS visible & NEVER inside any box */}
        <div
          className={`flex items-center ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          } h-16 border-b border-[var(--glass-divider)] shrink-0`}
        >
          <button
            type="button"
            onClick={() => {
              soundService.play('navigation');
              onNavigate('/');
              onClose();
            }}
            title="Ir al Panel Principal"
            className="flex items-center text-left focus:outline-none cursor-pointer transition-opacity hover:opacity-85"
          >
            {isCollapsed ? (
              <>
                <img
                  src="/assets/logos/dama-symbol-color.png"
                  alt="DAMA"
                  className="h-8 w-8 object-contain shrink-0 dark:hidden"
                />
                <img
                  src="/assets/logos/dama-symbol-white.png"
                  alt="DAMA"
                  className="h-8 w-8 object-contain shrink-0 hidden dark:block"
                />
              </>
            ) : (
              <>
                <img
                  src="/assets/logos/dama-logo-color.png"
                  alt="DAMA"
                  className="h-8 w-auto max-w-[148px] object-contain shrink-0 dark:hidden"
                />
                <img
                  src="/assets/logos/dama-logo-white.png"
                  alt="DAMA"
                  className="h-8 w-auto max-w-[148px] object-contain shrink-0 hidden dark:block"
                />
              </>
            )}
          </button>

          {!isCollapsed && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg md:hidden text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={t('close')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Items Organized by Expandable / Collapsible Categories */}
        <nav className="flex-1 px-2.5 py-3 space-y-3 overflow-y-auto">
          {categories.map((cat) => {
            const categoryItems = orderedItems.filter((item) => item.category === cat.id);

            const visibleCategoryItems = categoryItems.filter((item) => {
              if (item.id === 'dashboard' || item.id === 'settings') return true;
              if (userHiddenItems.includes(item.id)) return false;
              if (item.moduleKey && !isModuleEnabled(item.moduleKey)) return false;
              if (!isGod && item.resource && !hasPermission(item.resource, 'read')) return false;
              return true;
            });

            if (visibleCategoryItems.length === 0) return null;

            const isCatCollapsed = Boolean(collapsedCategories[cat.id]);

            return (
              <div key={cat.id} className="space-y-0.5">
                {!isCollapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    aria-expanded={!isCatCollapsed}
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="truncate">{cat.label}</span>
                    {isCatCollapsed ? (
                      <ChevronRight className="w-3 h-3 shrink-0 opacity-70" />
                    ) : (
                      <ChevronDown className="w-3 h-3 shrink-0 opacity-70" />
                    )}
                  </button>
                ) : (
                  <>
                    <span className="sr-only">{cat.label}</span>
                    <div className="border-t border-[var(--glass-divider)] my-1.5 mx-2" />
                  </>
                )}

                {(!isCatCollapsed || isCollapsed) &&
                  visibleCategoryItems.map((item) => {
                    const isActive = currentRoute === item.route;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`sidebar-nav-${item.id}`}
                        onClick={() => {
                          soundService.play('navigation');
                          onNavigate(item.route);
                          onClose();
                        }}
                        title={item.label}
                        className={`group relative w-full flex items-center transition-all duration-150 cursor-pointer ${
                          isCollapsed
                            ? 'w-10 h-10 mx-auto justify-center rounded-xl'
                            : 'gap-2.5 px-2.5 py-2 rounded-xl text-[12.5px]'
                        } ${
                          isActive
                            ? 'brand-solid-gradient text-white font-semibold shadow-brand'
                            : 'text-[#334155] dark:text-[#CBD5E1] hover:text-[#0A1730] dark:hover:text-white hover:bg-white/65 dark:hover:bg-white/10 font-medium'
                        }`}
                      >
                        <span className="w-5 h-5 flex items-center justify-center shrink-0">
                          <DynamicIcon
                            icon={item.icon}
                            variant="bounce"
                            size={16}
                            active={isActive}
                            className={
                              isActive
                                ? 'text-white'
                                : 'text-[#475569] dark:text-[#94A3B8] group-hover:text-[#0A1730] dark:group-hover:text-white'
                            }
                          />
                        </span>
                        {!isCollapsed && (
                          <>
                            <span className="truncate flex-1 text-left">{item.label}</span>
                            {isActive && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#93C5FD] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
              </div>
            );
          })}
        </nav>

        {/* System Footer & Sidebar Collapse/Expand ("Desplegable") Toggle */}
        <div className="px-3 py-2.5 border-t border-[var(--glass-divider)] flex items-center justify-between text-[11px] text-[#475569] dark:text-[#94A3B8] shrink-0">
          {!isCollapsed && (
            <div className="flex items-center gap-2 truncate">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="font-mono text-[10px] font-medium truncate">
                v1.6.0 · {t('systemStatusActive')}
              </span>
            </div>
          )}

          <button
            type="button"
            data-testid="sidebar-collapse-toggle"
            onClick={() => {
              soundService.play('toggle');
              updatePreferences({ sidebarCollapsed: !isCollapsed });
            }}
            className={`w-8 h-8 rounded-xl text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 transition-colors hidden md:flex items-center justify-center cursor-pointer ${
              isCollapsed ? 'mx-auto' : ''
            }`}
            title={isCollapsed ? t('expandSidebar', 'Desplegar menú') : t('collapseSidebar', 'Plegar menú')}
            aria-label={isCollapsed ? t('expandSidebar', 'Desplegar menú') : t('collapseSidebar', 'Plegar menú')}
          >
            {isCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>
      </aside>
    </>
  );
};
