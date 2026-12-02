import React from 'react';
import { Receipt } from 'lucide-react';
import { StatusPill, StatusPillTone } from '../ui/StatusPill';

export interface DashboardTransactionRow {
  id: string;
  customerName: string;
  customerEmail: string;
  planOrDoc: string;
  dateLabel: string;
  statusLabel: string;
  statusTone: StatusPillTone;
  amount: number;
}

interface RecentTransactionsCardProps {
  rows: DashboardTransactionRow[];
  onViewAll: () => void;
  title?: string;
  subtitle?: string;
}

const AVATAR_TONES = [
  'bg-[#1E3A8A]/12 text-[#0F2D6B] dark:bg-[#3B82F6]/22 dark:text-[#93C5FD]',
  'bg-[#0E7490]/14 text-[#0E486C] dark:bg-[#38BDF8]/20 dark:text-[#7DD3FC]',
  'bg-emerald-500/14 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-300',
  'bg-slate-600/12 text-slate-800 dark:bg-white/15 dark:text-slate-200',
];

export const RecentTransactionsCard: React.FC<RecentTransactionsCardProps> = ({
  rows,
  onViewAll,
  title = 'Últimas facturas y cobros',
  subtitle = 'Operaciones reales consultadas desde facturación',
}) => {
  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base sm:text-lg font-bold text-[#0A1730] dark:text-[#F8FAFC] tracking-tight truncate">
            {title}
          </h3>
          <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-0.5 truncate">
            {subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-semibold text-[#1E3A8A] dark:text-[#60A5FA] hover:underline whitespace-nowrap cursor-pointer shrink-0"
        >
          Ver todas →
        </button>
      </div>

      {/* Real DB Rows or Clean Empty State */}
      {rows.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 text-center glass-soft rounded-xl px-4">
          <Receipt className="w-8 h-8 text-[#64748B] dark:text-[#94A3B8] mb-2 opacity-70" />
          <p className="text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC]">
            No hay facturas registradas en este periodo
          </p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 mb-3">
            Cambia el filtro temporal o registra una nueva factura en el módulo de Facturación.
          </p>
          <button
            type="button"
            onClick={onViewAll}
            className="px-3 py-1.5 rounded-xl brand-solid-gradient text-white text-xs font-semibold cursor-pointer"
          >
            Ir a Facturación
          </button>
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label={title}
          className="overflow-x-auto -mx-2 px-2 flex-1"
        >
          <table className="w-full min-w-[600px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--glass-divider)]">
                <th scope="col" className="pb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] bg-transparent">
                  Cliente
                </th>
                <th scope="col" className="pb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] bg-transparent">
                  Nº Documento
                </th>
                <th scope="col" className="pb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] bg-transparent">
                  Fecha
                </th>
                <th scope="col" className="pb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] bg-transparent">
                  Estado
                </th>
                <th scope="col" className="pb-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] bg-transparent">
                  Importe
                </th>
              </tr>
            </thead>

            <tbody>
              {rows.map((row, idx) => {
                const initials =
                  row.customerName
                    .split(' ')
                    .slice(0, 2)
                    .map((p) => p.charAt(0).toUpperCase())
                    .join('') || 'D';
                const toneCls = AVATAR_TONES[idx % AVATAR_TONES.length];

                return (
                  <tr
                    key={row.id}
                    onClick={onViewAll}
                    className="border-b border-[var(--glass-divider)] last:border-b-0 hover:bg-[#1E3A8A]/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${toneCls}`}
                        >
                          {initials}
                        </div>
                        <div className="min-w-0 max-w-[200px]">
                          <div className="text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC] truncate">
                            {row.customerName}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {row.customerEmail}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5 pr-3 font-mono tabular-nums text-xs font-medium text-[#334155] dark:text-[#CBD5E1] whitespace-nowrap">
                      {row.planOrDoc}
                    </td>

                    <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                      {row.dateLabel}
                    </td>

                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <StatusPill label={row.statusLabel} tone={row.statusTone} />
                    </td>

                    <td className="py-2.5 text-right font-mono tabular-nums text-xs sm:text-sm font-bold text-[#0A1730] dark:text-[#F8FAFC] whitespace-nowrap">
                      {row.amount.toLocaleString('es-ES', {
                        style: 'currency',
                        currency: 'EUR',
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
