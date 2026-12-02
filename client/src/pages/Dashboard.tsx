import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  TrendingUp,
  Briefcase,
  ExternalLink,
  GripVertical,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  Plus,
  Building2,
  Receipt,
  MessageSquare,
  BarChart3,
  Clock,
  DollarSign,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BarChart } from '../components/ui/Charts';
import { StatusPill } from '../components/ui/StatusPill';
import { KpiStatCard } from '../components/dashboard/KpiStatCard';
import {
  RevenueAreaChartCard,
  MonthlyRevenuePoint,
} from '../components/dashboard/RevenueAreaChartCard';
import {
  TrafficSourceDonutCard,
  TrafficSourceItem,
} from '../components/dashboard/TrafficSourceDonutCard';
import {
  RecentTransactionsCard,
  DashboardTransactionRow,
} from '../components/dashboard/RecentTransactionsCard';
import { MonthlyGoalCard } from '../components/dashboard/MonthlyGoalCard';

const DEFAULT_WIDGETS = [
  'kpis',
  'pipeline_chart',
  'cashflow_forecast',
  'recent_tasks',
  'top_deals',
  'quick_actions',
];

type TimeframeOption = 'today' | 'thisWeek' | 'thisMonth' | 'last30' | 'thisQuarter' | 'thisYear' | 'all';

function isDateInTimeframe(dateValue: string | Date | undefined | null, timeframe: TimeframeOption): boolean {
  if (timeframe === 'all' || !dateValue) return true;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();

  if (timeframe === 'today') {
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }
  if (timeframe === 'thisWeek') {
    const startOfWeek = new Date(now);
    const day = now.getDay() || 7; // Mon=1 .. Sun=7
    startOfWeek.setDate(now.getDate() - (day - 1));
    startOfWeek.setHours(0, 0, 0, 0);
    return d >= startOfWeek && d <= now;
  }
  if (timeframe === 'last30') {
    const d30 = new Date(now.getTime() - 30 * 86400000);
    return d >= d30;
  }
  if (timeframe === 'thisMonth') {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  if (timeframe === 'thisQuarter') {
    const qStartMonth = Math.floor(now.getMonth() / 3) * 3;
    const qStart = new Date(now.getFullYear(), qStartMonth, 1);
    return d >= qStart;
  }
  if (timeframe === 'thisYear') {
    return d.getFullYear() === now.getFullYear();
  }
  return true;
}

const DARK_BLUE_SERIES_PALETTE = ['#0F2D6B', '#1D4ED8', '#0E7490', '#3B82F6', '#475569'];

export const Dashboard: React.FC<{ onNavigate: (route: string) => void }> = ({ onNavigate }) => {
  const { t } = useLanguage();
  const { user, updatePreferences } = useAuth();
  const toast = useToast();

  const [pipelineData, setPipelineData] = useState<any>(null);
  const [salesReport, setSalesReport] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [contactsCount, setContactsCount] = useState(0);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [chartView, setChartView] = useState<'bars' | 'list'>('bars');
  const [areaComparisonMode, setAreaComparisonMode] = useState<'expenses' | 'lastYear'>('expenses');
  const [donutMode, setDonutMode] = useState<'invoices' | 'pipeline'>('invoices');

  const [timeframe, setTimeframe] = useState<TimeframeOption>(() => {
    const saved = localStorage.getItem('dama_active_timeframe') as TimeframeOption | null;
    if (saved && ['today', 'thisWeek', 'thisMonth', 'last30', 'thisQuarter', 'thisYear', 'all'].includes(saved)) {
      return saved;
    }
    return 'thisYear';
  });

  // Drag and drop state
  const [widgets, setWidgets] = useState<string[]>(DEFAULT_WIDGETS);
  const [draggedWidget, setDraggedWidget] = useState<string | null>(null);
  const [dragOverWidget, setDragOverWidget] = useState<string | null>(null);

  useEffect(() => {
    if (user?.preferences?.dashboardWidgets && Array.isArray(user.preferences.dashboardWidgets)) {
      const saved = user.preferences.dashboardWidgets.filter((w) => DEFAULT_WIDGETS.includes(w));
      const missing = DEFAULT_WIDGETS.filter((w) => !saved.includes(w));
      setWidgets([...saved, ...missing]);
    } else {
      setWidgets(DEFAULT_WIDGETS);
    }
  }, [user?.preferences?.dashboardWidgets]);

  useEffect(() => {
    const onTopbarTimeframe = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail?.range) return;
      if (['today', 'thisWeek', 'thisMonth', 'last30', 'thisQuarter', 'thisYear', 'all'].includes(detail.range)) {
        setTimeframe(detail.range);
      }
    };
    window.addEventListener('dama:timeframe-change', onTopbarTimeframe);
    return () => window.removeEventListener('dama:timeframe-change', onTopbarTimeframe);
  }, []);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const [resPipeline, resTasks, resContacts, resInvoices, resSales] = await Promise.all([
        apiRequest('/deals/pipeline'),
        apiRequest('/projects/tasks/all'),
        apiRequest('/contacts?limit=1'),
        apiRequest('/invoices?limit=100'),
        apiRequest('/reports/sales').catch(() => ({ success: false, data: null as any })),
      ]);

      if (resPipeline.success) setPipelineData(resPipeline.data);
      if (resTasks.success) setTasks(resTasks.data || []);
      if (resContacts.success) setContactsCount(resContacts.pagination?.total || 0);
      if (resInvoices.success && resInvoices.data) setInvoices(resInvoices.data);
      if (resSales.success && resSales.data) setSalesReport(resSales.data);

      setIsLoading(false);
    }
    loadData();
  }, []);

  // Real DB timeframe filtering (no synthetic multipliers)
  const filteredInvoices = useMemo(
    () => invoices.filter((inv) => isDateInTimeframe(inv.issueDate || inv.createdAt, timeframe)),
    [invoices, timeframe]
  );

  const allDeals = useMemo(() => {
    return (pipelineData?.stages || [])
      .flatMap((stage: any) =>
        (stage.deals || []).map((deal: any) => ({
          ...deal,
          stageName: stage.name,
          stageColor: stage.color,
        }))
      )
      .sort((a: any, b: any) => (b.value || 0) - (a.value || 0));
  }, [pipelineData]);

  const filteredDeals = useMemo(
    () => allDeals.filter((d: any) => isDateInTimeframe(d.createdAt, timeframe)),
    [allDeals, timeframe]
  );

  const totalValue = useMemo(
    () => filteredDeals.reduce((sum: number, d: any) => sum + Number(d.value || 0), 0),
    [filteredDeals]
  );
  const wonDealsList = useMemo(
    () => filteredDeals.filter((d: any) => d.status === 'WON'),
    [filteredDeals]
  );
  const lostDealsList = useMemo(
    () => filteredDeals.filter((d: any) => d.status === 'LOST'),
    [filteredDeals]
  );
  const wonValue = useMemo(
    () => wonDealsList.reduce((sum: number, d: any) => sum + Number(d.value || 0), 0),
    [wonDealsList]
  );
  const activeDealsCount = filteredDeals.length;

  const paidInvoices = useMemo(
    () => filteredInvoices.filter((inv) => inv.status === 'PAID'),
    [filteredInvoices]
  );
  const paidInvoicesTotal = useMemo(
    () => paidInvoices.reduce((sum, inv) => sum + Number(inv.total || 0), 0),
    [paidInvoices]
  );
  const totalInvoicedAmount = useMemo(
    () => filteredInvoices.reduce((sum, inv) => sum + Number(inv.total || 0), 0),
    [filteredInvoices]
  );

  const conversionRate = useMemo(() => {
    const closedTotal = wonDealsList.length + lostDealsList.length;
    if (closedTotal > 0) return Number(((wonDealsList.length / closedTotal) * 100).toFixed(1));
    if (activeDealsCount > 0) return Number(((wonDealsList.length / activeDealsCount) * 100).toFixed(1));
    return 0;
  }, [wonDealsList.length, lostDealsList.length, activeDealsCount]);

  const avgInvoiceTicket = useMemo(
    () => (filteredInvoices.length > 0 ? totalInvoicedAmount / filteredInvoices.length : 0),
    [filteredInvoices.length, totalInvoicedAmount]
  );

  const dbContactsTotal = salesReport?.contactStats?.total ?? contactsCount;
  const dbLeadsCount = salesReport?.contactStats?.leads ?? 0;
  const dbCompaniesCount = salesReport?.contactStats?.companies ?? 0;

  // Real DB monthly series (zero mocked arrays)
  const monthlySeries = useMemo(() => salesReport?.monthlyComparison || [], [salesReport]);

  const revenueSparkline = useMemo(
    () => monthlySeries.map((m: any) => Number(m.billed || m.thisYear || 0)),
    [monthlySeries]
  );
  const dealsSparkline = useMemo(
    () => monthlySeries.map((m: any) => Number(m.dealsValue || 0)),
    [monthlySeries]
  );
  const stageSparkline = useMemo(
    () => (pipelineData?.stages || []).map((s: any) => Number(s.metrics?.count || 0)),
    [pipelineData]
  );
  const avgTicketSparkline = useMemo(
    () =>
      monthlySeries.map((m: any) =>
        m.invoiceCount > 0 ? Number(m.billed || 0) / m.invoiceCount : 0
      ),
    [monthlySeries]
  );

  const areaChartData: MonthlyRevenuePoint[] = useMemo(() => {
    return monthlySeries.map((m: any) => ({
      month: m.month,
      primary: Number(m.thisYear || 0),
      secondary: Number(areaComparisonMode === 'expenses' ? m.expenses || 0 : m.lastYear || 0),
    }));
  }, [monthlySeries, areaComparisonMode]);

  // Real DB Donut breakdown
  const donutSources: TrafficSourceItem[] = useMemo(() => {
    if (donutMode === 'invoices') {
      const counts = {
        PAID: filteredInvoices.filter((i) => i.status === 'PAID').length,
        SENT: filteredInvoices.filter((i) => i.status === 'SENT').length,
        OVERDUE: filteredInvoices.filter((i) => i.status === 'OVERDUE').length,
        DRAFT: filteredInvoices.filter((i) => i.status === 'DRAFT').length,
      };
      const total = counts.PAID + counts.SENT + counts.OVERDUE + counts.DRAFT;
      if (total === 0) return [];
      return [
        { label: 'Cobradas', value: counts.PAID, percent: Math.round((counts.PAID / total) * 100), color: '#10B981' },
        { label: 'Enviadas', value: counts.SENT, percent: Math.round((counts.SENT / total) * 100), color: '#1D4ED8' },
        { label: 'Vencidas', value: counts.OVERDUE, percent: Math.round((counts.OVERDUE / total) * 100), color: '#F43F5E' },
        { label: 'Borradores', value: counts.DRAFT, percent: Math.round((counts.DRAFT / total) * 100), color: '#64748B' },
      ].filter((item) => item.value > 0);
    }

    const stages = pipelineData?.stages || [];
    const totalDeals = stages.reduce((sum: number, s: any) => sum + Number(s.metrics?.count || 0), 0);
    if (totalDeals === 0) return [];
    return stages
      .map((s: any, idx: number) => {
        const count = Number(s.metrics?.count || 0);
        return {
          label: s.name,
          value: count,
          percent: Math.round((count / totalDeals) * 100),
          color: DARK_BLUE_SERIES_PALETTE[idx % DARK_BLUE_SERIES_PALETTE.length],
        };
      })
      .filter((s: TrafficSourceItem) => s.value > 0);
  }, [donutMode, filteredInvoices, pipelineData]);

  const donutTotalLabel = useMemo(() => {
    if (donutMode === 'invoices') return String(filteredInvoices.length);
    const totalDeals = (pipelineData?.stages || []).reduce(
      (sum: number, s: any) => sum + Number(s.metrics?.count || 0),
      0
    );
    return String(totalDeals);
  }, [donutMode, filteredInvoices.length, pipelineData]);

  // Real DB Recent Invoices / Transactions Table
  const transactionRows: DashboardTransactionRow[] = useMemo(() => {
    return [...filteredInvoices]
      .sort(
        (a, b) =>
          new Date(b.issueDate || b.createdAt || 0).getTime() -
          new Date(a.issueDate || a.createdAt || 0).getTime()
      )
      .slice(0, 6)
      .map((inv) => {
        const statusUpper = String(inv.status || 'DRAFT').toUpperCase();
        const statusTone =
          statusUpper === 'PAID'
            ? 'emerald'
            : statusUpper === 'SENT'
            ? 'amber'
            : statusUpper === 'OVERDUE'
            ? 'rose'
            : 'neutral';
        const statusLabel =
          statusUpper === 'PAID'
            ? 'Cobrada'
            : statusUpper === 'SENT'
            ? 'Enviada'
            : statusUpper === 'OVERDUE'
            ? 'Vencida'
            : statusUpper === 'CANCELLED'
            ? 'Anulada'
            : 'Borrador';

        const customerName =
          inv.company?.name ||
          (inv.contact ? `${inv.contact.firstName || ''} ${inv.contact.lastName || ''}`.trim() : '') ||
          'Cliente sin asignar';
        const customerEmail = inv.company?.email || inv.contact?.email || '—';
        const dt = new Date(inv.issueDate || inv.createdAt || Date.now());
        const dateLabel = dt.toLocaleDateString('es-ES', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });

        return {
          id: inv.id,
          customerName,
          customerEmail,
          planOrDoc: inv.invoiceNumber || inv.title || 'Factura',
          dateLabel,
          statusLabel,
          statusTone,
          amount: Number(inv.total || 0),
        };
      });
  }, [filteredInvoices]);

  // Real DB Ratios (Collection + Win Rate + Task Completion)
  const formatCompactEur = (val: number) =>
    val >= 1000 ? `€${(val / 1000).toFixed(1)}k` : `€${Math.round(val)}`;

  const collectionRatePercent =
    totalInvoicedAmount > 0 ? Math.round((paidInvoicesTotal / totalInvoicedAmount) * 100) : 0;
  const paidInvoicesCountPct =
    filteredInvoices.length > 0
      ? Math.round((paidInvoices.length / filteredInvoices.length) * 100)
      : 0;
  const doneTasksCount = tasks.filter((t) => t.status === 'DONE').length;
  const taskCompletionPct =
    tasks.length > 0 ? Math.round((doneTasksCount / tasks.length) * 100) : 0;

  // Cashflow forecast (30 / 60 / 90 days) from pending invoices & weighted pipeline
  const pendingInvoicesList = invoices.filter(
    (inv) => inv.status === 'SENT' || inv.status === 'OVERDUE'
  );
  const nowTs = Date.now();
  const d30 = nowTs + 30 * 86400000;
  const d60 = nowTs + 60 * 86400000;
  const d90 = nowTs + 90 * 86400000;

  const weightedOpenPipeline = Number(pipelineData?.summary?.weightedValue || 0);
  const forecastNext30 =
    pendingInvoicesList
      .filter((inv) => new Date(inv.dueDate || inv.createdAt).getTime() <= d30)
      .reduce((sum, inv) => sum + Number(inv.total || 0), 0) +
    weightedOpenPipeline * 0.4;

  const forecast30to60 =
    pendingInvoicesList
      .filter((inv) => {
        const ts = new Date(inv.dueDate || inv.createdAt).getTime();
        return ts > d30 && ts <= d60;
      })
      .reduce((sum, inv) => sum + Number(inv.total || 0), 0) +
    weightedOpenPipeline * 0.35;

  const forecast60to90 =
    pendingInvoicesList
      .filter((inv) => {
        const ts = new Date(inv.dueDate || inv.createdAt).getTime();
        return ts > d60 && ts <= d90;
      })
      .reduce((sum, inv) => sum + Number(inv.total || 0), 0) +
    weightedOpenPipeline * 0.25;

  const totalForecast90 = Math.max(forecastNext30 + forecast30to60 + forecast60to90, 1);

  const stageChartData =
    pipelineData?.stages?.map((stage: any, idx: number) => ({
      label: stage.name,
      value: stage.metrics.totalValue,
      color: DARK_BLUE_SERIES_PALETTE[idx % DARK_BLUE_SERIES_PALETTE.length],
    })) || [];

  const topDeals = filteredDeals.slice(0, 5);

  const handleReorder = async (newOrder: string[]) => {
    setWidgets(newOrder);
    const success = await updatePreferences({ dashboardWidgets: newOrder });
    if (success) {
      toast.success('Diseño guardado', 'La distribución del dashboard se ha guardado en tu perfil.');
    }
  };

  const handleDragStart = (e: React.DragEvent, widgetId: string) => {
    setDraggedWidget(widgetId);
    e.dataTransfer.setData('text/plain', widgetId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, widgetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverWidget !== widgetId) setDragOverWidget(widgetId);
  };

  const handleDrop = async (e: React.DragEvent, targetWidgetId: string) => {
    e.preventDefault();
    setDragOverWidget(null);
    if (!draggedWidget || draggedWidget === targetWidgetId) {
      setDraggedWidget(null);
      return;
    }
    const currentOrder = [...widgets];
    const fromIndex = currentOrder.indexOf(draggedWidget);
    const toIndex = currentOrder.indexOf(targetWidgetId);
    if (fromIndex !== -1 && toIndex !== -1) {
      currentOrder.splice(fromIndex, 1);
      currentOrder.splice(toIndex, 0, draggedWidget);
      await handleReorder(currentOrder);
    }
    setDraggedWidget(null);
  };

  const moveWidget = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= widgets.length) return;
    const newOrder = [...widgets];
    const [moved] = newOrder.splice(index, 1);
    newOrder.splice(targetIndex, 0, moved);
    await handleReorder(newOrder);
  };

  const resetWidgets = async () => {
    await handleReorder(DEFAULT_WIDGETS);
    toast.info('Diseño restablecido', 'Se ha recuperado el orden predeterminado de las tarjetas.');
  };

  const renderWidgetHeaderBar = (id: string, title: string, index: number) => (
    <div className="flex items-center justify-between px-1 mb-2.5 select-none">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
        <GripVertical className="w-3.5 h-3.5 cursor-grab active:cursor-grabbing opacity-70" />
        <span>{title}</span>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`Subir widget ${title}`}
          data-testid={`dashboard-widget-up-${id}`}
          disabled={index === 0}
          onClick={() => moveWidget(index, 'up')}
          className="p-1.5 rounded-lg glass-soft text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white disabled:opacity-30 cursor-pointer"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label={`Bajar widget ${title}`}
          data-testid={`dashboard-widget-down-${id}`}
          disabled={index === widgets.length - 1}
          onClick={() => moveWidget(index, 'down')}
          className="p-1.5 rounded-lg glass-soft text-[#475569] dark:text-[#94A3B8] hover:text-[#0A1730] dark:hover:text-white disabled:opacity-30 cursor-pointer"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  const renderWidgetBlock = (widgetId: string, index: number) => {
    switch (widgetId) {
      case 'kpis':
        return (
          <div>
            {renderWidgetHeaderBar('kpis', t('dashboard.kpisTitle', 'Indicadores Clave (BD)'), index)}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
              <KpiStatCard
                label="Facturación cobrada"
                value={paidInvoicesTotal}
                formatter={(val) =>
                  val.toLocaleString('es-ES', {
                    style: 'currency',
                    currency: 'EUR',
                    maximumFractionDigits: 0,
                  })
                }
                badgeText={`${paidInvoices.length}/${filteredInvoices.length} cobradas`}
                badgeTone={paidInvoices.length > 0 ? 'emerald' : 'navy'}
                subLabel={`Total emitido: ${formatCompactEur(totalInvoicedAmount)}`}
                accentColor="#1D4ED8"
                iconBgClass="bg-[#1E3A8A]/12 text-[#0F2D6B] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD]"
                sparklinePoints={revenueSparkline}
                onClick={() => onNavigate('/invoicing')}
                icon={
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
                    <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                  </svg>
                }
              />

              <KpiStatCard
                label="Pipeline comercial"
                value={totalValue}
                formatter={(val) =>
                  val.toLocaleString('es-ES', {
                    style: 'currency',
                    currency: 'EUR',
                    maximumFractionDigits: 0,
                  })
                }
                badgeText={`${activeDealsCount} deals · ${wonDealsList.length} WON`}
                badgeTone="navy"
                subLabel={`Ganado: ${formatCompactEur(wonValue)}`}
                accentColor="#0F2D6B"
                iconBgClass="bg-[#0E7490]/14 text-[#0E486C] dark:bg-[#38BDF8]/20 dark:text-[#7DD3FC]"
                sparklinePoints={dealsSparkline}
                onClick={() => onNavigate('/pipeline')}
                icon={
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
                    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                    <polyline points="16 7 22 7 22 13" />
                  </svg>
                }
              />

              <KpiStatCard
                label="Contactos en BD"
                value={dbContactsTotal}
                formatter={(val) => Math.round(val).toLocaleString('es-ES')}
                badgeText={`${dbLeadsCount} leads · ${dbCompaniesCount} emp.`}
                badgeTone="navy"
                subLabel="Clientes y prospectos reales"
                accentColor="#0E7490"
                iconBgClass="bg-[#1D4ED8]/12 text-[#1E3A8A] dark:bg-[#60A5FA]/20 dark:text-[#93C5FD]"
                sparklinePoints={stageSparkline}
                onClick={() => onNavigate('/contacts')}
                icon={
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="3.5" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a3.5 3.5 0 0 1 0 6.74" />
                  </svg>
                }
              />

              <KpiStatCard
                label="Ratio de cierre"
                value={conversionRate}
                formatter={(val) => `${val.toFixed(1)}%`}
                badgeText={`Ticket: ${formatCompactEur(avgInvoiceTicket)}`}
                badgeTone={conversionRate >= 50 ? 'emerald' : 'navy'}
                subLabel={`${wonDealsList.length} ganadas · ${lostDealsList.length} perdidas`}
                accentColor="#10B981"
                iconBgClass="bg-emerald-500/14 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-300"
                sparklinePoints={avgTicketSparkline}
                onClick={() => onNavigate('/reports')}
                icon={
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
                    <path d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5 5 3z" />
                    <path d="M8.5 9h7M8.5 13h5" />
                  </svg>
                }
              />
            </div>
          </div>
        );

      case 'pipeline_chart':
        return (
          <div>
            {renderWidgetHeaderBar('pipeline_chart', t('dashboard.pipelineChartTitle', 'Analítica Financiera & Cartera'), index)}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-stretch">
              <div className="xl:col-span-2">
                <RevenueAreaChartCard
                  data={areaChartData}
                  comparisonMode={areaComparisonMode}
                  onComparisonModeChange={setAreaComparisonMode}
                />
              </div>
              <div className="xl:col-span-1">
                <TrafficSourceDonutCard
                  sources={donutSources}
                  totalLabel={donutTotalLabel}
                  captionLabel={donutMode === 'invoices' ? 'facturas' : 'deals'}
                  title={donutMode === 'invoices' ? 'Estado de facturación' : 'Embudo por etapa'}
                  subtitle="Desglose en tiempo real desde PostgreSQL"
                  mode={donutMode}
                  onModeChange={setDonutMode}
                />
              </div>
            </div>
          </div>
        );

      case 'cashflow_forecast':
        return (
          <div>
            {renderWidgetHeaderBar('cashflow_forecast', 'Facturación Reciente & Rendimiento', index)}
            <div className="space-y-4">
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-stretch">
                <div className="xl:col-span-2">
                  <RecentTransactionsCard
                    rows={transactionRows}
                    onViewAll={() => onNavigate('/invoicing')}
                  />
                </div>
                <div className="xl:col-span-1">
                  <MonthlyGoalCard
                    achievedAmountLabel={formatCompactEur(paidInvoicesTotal)}
                    targetAmountLabel={formatCompactEur(totalInvoicedAmount)}
                    goalPercent={collectionRatePercent}
                    bars={[
                      {
                        label: 'Facturas cobradas',
                        percent: paidInvoicesCountPct,
                        detailLabel: `${paidInvoices.length}/${filteredInvoices.length}`,
                      },
                      {
                        label: 'Cierre de ventas (WON)',
                        percent: salesReport?.kpis?.winRate ?? Math.round(conversionRate),
                        detailLabel: `${wonDealsList.length}/${wonDealsList.length + lostDealsList.length}`,
                      },
                      {
                        label: 'Tareas Scrum completadas',
                        percent: taskCompletionPct,
                        detailLabel: `${doneTasksCount}/${tasks.length}`,
                      },
                    ]}
                  />
                </div>
              </div>

              {/* Cashflow Forecast 30/60/90 Strip */}
              <div className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-display text-sm sm:text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                    {t('dashboard.cashflowForecast', 'Previsión de Tesorería (Facturas + Pipeline Ponderado)')}
                  </h4>
                  <span className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                    30 · 60 · 90 días
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="glass-soft rounded-xl p-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        {t('dashboard.forecast30', 'Próximos 30 días')}
                      </span>
                      <Clock className="w-4 h-4 text-[#1E3A8A] dark:text-[#60A5FA]" />
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#0A1730] dark:text-[#F8FAFC]">
                      {forecastNext30.toLocaleString('es-ES', {
                        style: 'currency',
                        currency: 'EUR',
                        maximumFractionDigits: 0,
                      })}
                    </div>
                    <div className="w-full bg-[#0F2D6B]/10 dark:bg-white/10 rounded-full h-1.5 mt-3 overflow-hidden">
                      <div
                        className="brand-gradient h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.round((forecastNext30 / totalForecast90) * 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="glass-soft rounded-xl p-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        {t('dashboard.forecast60', '30 a 60 días')}
                      </span>
                      <TrendingUp className="w-4 h-4 text-[#0E7490] dark:text-[#38BDF8]" />
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#0A1730] dark:text-[#F8FAFC]">
                      {forecast30to60.toLocaleString('es-ES', {
                        style: 'currency',
                        currency: 'EUR',
                        maximumFractionDigits: 0,
                      })}
                    </div>
                    <div className="w-full bg-[#0F2D6B]/10 dark:bg-white/10 rounded-full h-1.5 mt-3 overflow-hidden">
                      <div
                        className="bg-[#0E7490] dark:bg-[#38BDF8] h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.round((forecast30to60 / totalForecast90) * 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="glass-soft rounded-xl p-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        {t('dashboard.forecast90', '60 a 90 días')}
                      </span>
                      <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#0A1730] dark:text-[#F8FAFC]">
                      {forecast60to90.toLocaleString('es-ES', {
                        style: 'currency',
                        currency: 'EUR',
                        maximumFractionDigits: 0,
                      })}
                    </div>
                    <div className="w-full bg-[#0F2D6B]/10 dark:bg-white/10 rounded-full h-1.5 mt-3 overflow-hidden">
                      <div
                        className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.round((forecast60to90 / totalForecast90) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'recent_tasks':
        return (
          <div>
            {renderWidgetHeaderBar('recent_tasks', t('myTasks', 'Tareas Recientes'), index)}
            <div className="glass-card rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                    {t('myTasks')}
                  </h4>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {t('dashboard.activeSprintTasks')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/agile')}
                  className="text-xs text-[#1E3A8A] dark:text-[#60A5FA] font-semibold hover:underline cursor-pointer"
                >
                  Ver Todas →
                </button>
              </div>

              {tasks.length === 0 ? (
                <div className="text-center py-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {t('dashboard.noPendingTasks')}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch">
                  {tasks.slice(0, 6).map((task) => (
                    <div
                      key={task.id}
                      onClick={() => onNavigate('/agile')}
                      className="p-3.5 rounded-xl glass-soft flex items-start justify-between gap-2.5 cursor-pointer hover:bg-white/80 dark:hover:bg-white/10 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC] truncate">
                          {task.title}
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1 truncate">
                          {task.project?.name || t('dashboard.generalProject')} · {task.priority}
                        </div>
                      </div>
                      <StatusPill
                        label={task.status}
                        tone={
                          task.status === 'DONE'
                            ? 'emerald'
                            : task.status === 'IN_PROGRESS'
                            ? 'amber'
                            : 'navy'
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );

      case 'top_deals':
        return (
          <div>
            {renderWidgetHeaderBar('top_deals', t('dashboard.topDealsTitle', 'Embudo & Oportunidades'), index)}
            <div className="glass-card rounded-2xl p-5 sm:p-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {/* Pipeline Stage Bar Chart */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                        {t('dashboard.pipelineDistributionTitle')}
                      </h4>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {t('dashboard.pipelineTotalVolume')}
                      </p>
                    </div>
                    <div className="flex p-0.5 glass-soft rounded-xl text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setChartView('bars')}
                        className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                          chartView === 'bars'
                            ? 'brand-solid-gradient text-white shadow-xs'
                            : 'text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        Gráfico
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartView('list')}
                        className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                          chartView === 'list'
                            ? 'brand-solid-gradient text-white shadow-xs'
                            : 'text-[#475569] dark:text-[#94A3B8]'
                        }`}
                      >
                        Desglose
                      </button>
                    </div>
                  </div>

                  {chartView === 'bars' ? (
                    <BarChart
                      data={stageChartData}
                      height={180}
                      valueFormatter={(v) =>
                        v.toLocaleString('es-ES', {
                          style: 'currency',
                          currency: 'EUR',
                          maximumFractionDigits: 0,
                        })
                      }
                    />
                  ) : (
                    <div className="space-y-3">
                      {pipelineData?.stages?.map((stage: any, idx: number) => {
                        const maxVal = Math.max(
                          ...(pipelineData?.stages?.map((s: any) => s.metrics.totalValue) || [1])
                        );
                        const percent = maxVal > 0 ? (stage.metrics.totalValue / maxVal) * 100 : 0;
                        const barColor = DARK_BLUE_SERIES_PALETTE[idx % DARK_BLUE_SERIES_PALETTE.length];
                        return (
                          <div key={stage.id} className="space-y-1">
                            <div className="flex justify-between text-xs font-medium">
                              <span className="text-[#0A1730] dark:text-[#F8FAFC] flex items-center">
                                <span
                                  className="w-2.5 h-2.5 rounded-full mr-2"
                                  style={{ backgroundColor: barColor }}
                                />
                                {stage.name} ({stage.metrics.count})
                              </span>
                              <span className="font-mono tabular-nums font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                                {stage.metrics.totalValue.toLocaleString('es-ES', {
                                  style: 'currency',
                                  currency: 'EUR',
                                })}
                              </span>
                            </div>
                            <div className="w-full bg-[#0F2D6B]/10 dark:bg-white/10 rounded-full h-2 overflow-hidden">
                              <div
                                className="h-2 rounded-full brand-gradient"
                                style={{ width: `${percent > 0 ? Math.max(percent, 3) : 0}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Top Deals List */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                        {t('dashboard.topDealsTitle')}
                      </h4>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {t('dashboard.topDealsSubtitle')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('/pipeline')}
                      className="text-xs text-[#1E3A8A] dark:text-[#60A5FA] font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Abrir Pipeline</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>

                  {topDeals.length === 0 ? (
                    <div className="text-center py-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {t('dashboard.noDealsRegistered')}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {topDeals.map((deal: any) => (
                        <div
                          key={deal.id}
                          onClick={() => onNavigate('/pipeline')}
                          className="p-3 rounded-xl glass-soft hover:bg-white/80 dark:hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC] flex items-center gap-1.5 truncate">
                              <span
                                className="w-2 h-2 rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] shrink-0"
                              />
                              <span className="truncate">{deal.title}</span>
                            </div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-2 mt-0.5 truncate">
                              {deal.company?.name && (
                                <span className="flex items-center gap-1 truncate">
                                  <Building2 className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{deal.company.name}</span>
                                </span>
                              )}
                              <span>· {deal.stageName}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums text-xs font-bold text-emerald-700 dark:text-emerald-300">
                              {(deal.value || 0).toLocaleString('es-ES', {
                                style: 'currency',
                                currency: 'EUR',
                                maximumFractionDigits: 0,
                              })}
                            </div>
                            <div className="font-mono tabular-nums text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                              {deal.stage?.probability ?? deal.probability ?? 50}% prob.
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );

      case 'quick_actions':
        return (
          <div>
            {renderWidgetHeaderBar('quick_actions', t('dashboard.quickOperationsTitle', 'Operaciones Rápidas'), index)}
            <div className="glass-card rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                    {t('dashboard.quickOperationsTitle')}
                  </h4>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {t('dashboard.quickOperationsSubtitle')}
                  </p>
                </div>
                <StatusPill label="Base de datos sincronizada" tone="navy" dot />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-stretch">
                {[
                  {
                    route: '/pipeline',
                    title: t('dashboard.pipelineCrmLink'),
                    sub: `${pipelineData?.summary?.totalDeals || 0} ${t('ongoing')}`,
                    icon: TrendingUp,
                    iconCls: 'bg-[#1E3A8A]/12 text-[#0F2D6B] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD]',
                  },
                  {
                    route: '/invoicing',
                    title: t('dashboard.invoicingLink'),
                    sub: `${invoices.length} registradas`,
                    icon: Receipt,
                    iconCls: 'bg-emerald-500/14 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300',
                  },
                  {
                    route: '/omnichannel',
                    title: t('dashboard.omnichannelLink'),
                    sub: t('dashboard.omnichannelChat'),
                    icon: MessageSquare,
                    iconCls: 'bg-[#0E7490]/14 text-[#0E486C] dark:bg-[#38BDF8]/20 dark:text-[#7DD3FC]',
                  },
                  {
                    route: '/reports',
                    title: t('dashboard.reportsBiLink'),
                    sub: t('dashboard.reportsBiMetrics'),
                    icon: BarChart3,
                    iconCls: 'bg-[#1D4ED8]/12 text-[#1E40AF] dark:bg-[#60A5FA]/20 dark:text-[#93C5FD]',
                  },
                ].map((action) => (
                  <button
                    key={action.route}
                    type="button"
                    onClick={() => onNavigate(action.route)}
                    className="p-4 rounded-xl glass-soft hover:bg-white/80 dark:hover:bg-white/10 transition-all text-left group cursor-pointer flex flex-col justify-between"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 group-hover:scale-105 transition-transform ${action.iconCls}`}
                    >
                      <action.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                        {action.title}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                        {action.sub}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Real DB Timeframe Bar */}
      <div className="glass-card rounded-2xl px-4 py-3 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'today', label: 'Hoy' },
            { id: 'thisWeek', label: 'Semana' },
            { id: 'thisMonth', label: 'Mes' },
            { id: 'thisQuarter', label: 'Trimestre' },
            { id: 'thisYear', label: 'Año' },
            { id: 'all', label: 'Todo' },
          ].map((period) => (
            <button
              key={period.id}
              type="button"
              data-testid={`dashboard-timeframe-${period.id}`}
              onClick={() => {
                setTimeframe(period.id as TimeframeOption);
                localStorage.setItem('dama_active_timeframe', period.id);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                timeframe === period.id
                  ? 'brand-solid-gradient text-white shadow-brand'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:bg-white/70 dark:hover:bg-white/10 hover:text-[#0A1730] dark:hover:text-white'
              }`}
            >
              {period.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="dashboard-reset-widgets"
            aria-label={t('dashboard.resetLayoutDefault')}
            onClick={resetWidgets}
            title={t('dashboard.resetLayoutDefault')}
            className="inline-flex items-center gap-1.5 px-3 py-2 glass-soft hover:bg-white/90 dark:hover:bg-white/10 text-[#0A1730] dark:text-[#F8FAFC] rounded-xl text-xs font-semibold transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#475569] dark:text-[#94A3B8]" />
            <span className="hidden sm:inline">{t('dashboard.resetLayout')}</span>
          </button>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => onNavigate('/pipeline')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 brand-solid-gradient hover:opacity-95 text-white rounded-xl text-xs font-semibold shadow-brand transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('newDeal')}</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => onNavigate('/invoicing')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-soft hover:bg-white/90 dark:hover:bg-white/10 text-[#0A1730] dark:text-[#F8FAFC] rounded-xl text-xs font-semibold transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#60A5FA]" />
            <span>{t('newInvoice')}</span>
          </motion.button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading && invoices.length === 0 && !pipelineData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="glass-card rounded-2xl p-5 h-36 animate-pulse" />
          ))}
        </div>
      )}

      {/* Draggable Modular DB Dashboard Sections */}
      <div className="space-y-6">
        {widgets.map((widgetId, index) => {
          const isDragging = draggedWidget === widgetId;
          const isOver = dragOverWidget === widgetId && draggedWidget !== widgetId;

          return (
            <div
              key={widgetId}
              data-testid={`dashboard-widget-${widgetId}`}
              draggable
              onDragStart={(e) => handleDragStart(e, widgetId)}
              onDragOver={(e) => handleDragOver(e, widgetId)}
              onDragLeave={() => setDragOverWidget(null)}
              onDrop={(e) => handleDrop(e, widgetId)}
              className={`transition-all duration-200 rounded-2xl ${
                isDragging
                  ? 'opacity-40 scale-[0.99]'
                  : isOver
                  ? 'ring-2 ring-[#1D4ED8]'
                  : ''
              }`}
            >
              {renderWidgetBlock(widgetId, index)}
            </div>
          );
        })}
      </div>
    </div>
  );
};
