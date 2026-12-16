import React, { useState, useEffect } from 'react';
import {
  Download,
  FileText,
  ExternalLink,
  ShieldCheck,
  LifeBuoy,
  Send,
  Clock,
  Lock,
  Receipt,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useBranding } from '../context/BrandingContext';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SkeletonTable, LoadingSpinner } from '../components/common/Loading';
import { StatusPill } from '../components/ui/StatusPill';

interface ClientPortalProps {
  onNavigatePrivacy?: () => void;
}

export const ClientPortal: React.FC<ClientPortalProps> = ({ onNavigatePrivacy }) => {
  const { t } = useLanguage();
  const { branding } = useBranding();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [companies, setCompanies] = useState<any[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [portalData, setPortalData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'invoices' | 'tickets' | 'privacy'>('invoices');
  const [isLoading, setIsLoading] = useState(true);
  const [isExportingGdpr, setIsExportingGdpr] = useState(false);

  // Tickets state
  const [tickets, setTickets] = useState<any[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketPriority, setTicketPriority] = useState('MEDIUM');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketSuccess, setTicketSuccess] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      setIsLoading(false);
      return;
    }
    apiRequest('/companies?limit=25').then((res) => {
      if (res.success && res.data) {
        setCompanies(res.data);
        if (res.data.length > 0) {
          setSelectedCompanyId(res.data[0].id);
        }
      }
      setIsLoading(false);
    });
  }, [isAuthenticated]);

  useEffect(() => {
    if (selectedCompanyId) {
      apiRequest(`/omnichannel/portal/${selectedCompanyId}`).then((res) => {
        if (res.success) {
          setPortalData(res.data);
          const contactEmail = res.data.company?.email || user?.email || '';
          if (contactEmail) loadTickets(contactEmail);
        }
      });
    }
  }, [selectedCompanyId, user?.email]);

  const loadTickets = async (email: string) => {
    const res = await apiRequest(`/lead-capture/tickets?email=${encodeURIComponent(email)}`);
    if (res.success && res.data) {
      setTickets(res.data);
    }
  };

  const handleDownloadPdf = async (invoiceId: string, number: string) => {
    const res = await apiRequest(`/invoices/portal/${invoiceId}/pdf`);
    if (res.success && res.data) {
      const url = window.URL.createObjectURL(res.data as any);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Factura-${number}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const contactEmail = portalData?.company?.email || user?.email;
    const contactName = portalData?.company?.name || user?.name || 'Cliente DAMA';

    if (!contactEmail) {
      toast.error('Falta correo de contacto', 'Esta empresa no tiene un email configurado en base de datos.');
      return;
    }

    const res = await apiRequest('/lead-capture/tickets', {
      method: 'POST',
      body: JSON.stringify({
        email: contactEmail,
        name: contactName,
        subject: ticketSubject,
        priority: ticketPriority,
        message: ticketMessage,
      }),
    });

    if (res.success) {
      setTicketSuccess(`Ticket creado con éxito: ${res.ticketNumber}. Asignado al equipo de soporte.`);
      setTicketSubject('');
      setTicketMessage('');
      loadTickets(contactEmail);
      setTimeout(() => setTicketSuccess(''), 5000);
    }
  };

  const handleExportGdprJson = async () => {
    const targetEmail = portalData?.company?.email || user?.email;
    if (!targetEmail) {
      toast.error('Sin correo asociado', 'Asocia un correo electrónico al cliente o cuenta para exportar datos RGPD.');
      return;
    }
    setIsExportingGdpr(true);
    try {
      const res = await apiRequest(`/lead-capture/privacy-export?email=${encodeURIComponent(targetEmail)}`);
      const payload = res.data || (res.exportTimestamp ? res : null);
      if (res.success !== false && payload) {
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `datos-rgpd-${targetEmail}.json`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Exportación RGPD completada', `Datos de ${targetEmail} descargados desde PostgreSQL.`);
      } else {
        toast.error('Sin registros para exportar', res.message || 'No existen datos vinculados a ese correo.');
      }
    } catch {
      toast.error('Error al exportar', 'No se pudo conectar con el servicio RGPD.');
    } finally {
      setIsExportingGdpr(false);
    }
  };

  const portalInvoices = portalData?.invoices || [];
  const totalInvoicesAmount = portalInvoices.reduce((s: number, i: any) => s + Number(i.total || 0), 0);
  const paidInvoicesCount = portalInvoices.filter((i: any) => i.status === 'PAID').length;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="glass-card rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#1E3A8A]/10 dark:bg-[#3B82F6]/18 text-[#0F2D6B] dark:text-[#93C5FD] text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>{t('portal.serviceHeader', 'Portal de Clientes & Autoservicio')}</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A1730] dark:text-[#F8FAFC]">
              Área Privada de Clientes
            </h1>
            <p className="text-xs text-[#475569] dark:text-[#CBD5E1] max-w-xl leading-relaxed">
              Consulta facturas reales desde PostgreSQL, descarga PDFs Veri*Factu, gestiona tickets técnicos y ejerce tus derechos RGPD.
            </p>
          </div>

          <div className="shrink-0 self-start sm:self-center">
            <img
              src={branding.logoUrl || '/assets/logos/dama-logo-color.png'}
              alt="Logo Corporativo"
              className="h-9 w-auto max-w-[150px] object-contain dark:hidden"
              data-testid="portal-company-logo"
            />
            <img
              src={branding.logoUrl || '/assets/logos/dama-logo-white.png'}
              alt="Logo Corporativo"
              className="h-9 w-auto max-w-[150px] object-contain hidden dark:block"
            />
          </div>
        </div>

        {/* Company Selector + Real DB Portal Summary */}
        <div className="pt-4 border-t border-[var(--glass-divider)] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label htmlFor="portal-company-select" className="text-[#334155] dark:text-[#CBD5E1] font-semibold flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#60A5FA]" />
              <span>Empresa cliente (BD):</span>
            </label>
            <select
              id="portal-company-select"
              aria-label="Simular vista como cliente"
              data-testid="portal-company-select"
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className="glass-soft rounded-xl px-3 py-1.5 text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC] focus:outline-none cursor-pointer"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {portalData?.company && (
            <div className="grid grid-cols-3 gap-2.5">
              <div className="glass-soft rounded-xl px-3 py-2 text-center">
                <div className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-[#94A3B8]">Facturas</div>
                <div className="text-sm font-bold font-mono tabular-nums text-[#0A1730] dark:text-[#F8FAFC]">{portalInvoices.length}</div>
              </div>
              <div className="glass-soft rounded-xl px-3 py-2 text-center">
                <div className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-[#94A3B8]">Importe</div>
                <div className="text-sm font-bold font-mono tabular-nums text-[#1E3A8A] dark:text-[#60A5FA]">
                  {totalInvoicesAmount.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
                </div>
              </div>
              <div className="glass-soft rounded-xl px-3 py-2 text-center">
                <div className="text-[10px] font-semibold uppercase text-[#64748B] dark:text-[#94A3B8]">Cobradas</div>
                <div className="text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{paidInvoicesCount}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Secciones del Portal de Clientes" className="glass-card rounded-2xl p-1.5 flex flex-wrap gap-1.5">
        <button
          role="tab"
          aria-selected={activeTab === 'invoices'}
          data-testid="portal-tab-invoices"
          onClick={() => setActiveTab('invoices')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'invoices'
              ? 'brand-solid-gradient text-white shadow-brand'
              : 'text-[#475569] dark:text-[#CBD5E1] hover:bg-white/70 dark:hover:bg-white/10'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>{t('invoicing')}</span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'tickets'}
          data-testid="portal-tab-tickets"
          onClick={() => setActiveTab('tickets')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'tickets'
              ? 'brand-solid-gradient text-white shadow-brand'
              : 'text-[#475569] dark:text-[#CBD5E1] hover:bg-white/70 dark:hover:bg-white/10'
          }`}
        >
          <LifeBuoy className="w-4 h-4" />
          <span>{t('supportTickets')}</span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'privacy'}
          data-testid="portal-tab-privacy"
          onClick={() => setActiveTab('privacy')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'privacy'
              ? 'brand-solid-gradient text-white shadow-brand'
              : 'text-[#475569] dark:text-[#CBD5E1] hover:bg-white/70 dark:hover:bg-white/10'
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>{t('privacyPolicy')}</span>
        </button>
      </div>

      {isLoading && <SkeletonTable rows={4} cols={4} />}

      {/* Tab 1: Invoices */}
      {!isLoading && activeTab === 'invoices' && portalData && (
        <div className="space-y-4">
          <div className="glass-card p-5 rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                {portalData.company.name}
              </div>
              <div className="text-xs text-[#64748B] dark:text-[#94A3B8] font-mono mt-0.5">
                {[
                  portalData.company.taxId ? `CIF: ${portalData.company.taxId}` : null,
                  portalData.company.email,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </div>
            </div>
            <StatusPill label="Cliente Verificado" tone="emerald" dot />
          </div>

          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--glass-divider)] font-bold text-xs text-[#0A1730] dark:text-[#F8FAFC] flex items-center space-x-2">
              <FileText className="w-4 h-4 text-[#1E3A8A] dark:text-[#60A5FA]" />
              <span>Mis Facturas Disponibles en PostgreSQL</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--glass-divider)] text-[11px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                    <th className="px-4 py-3">{t('portal.invoiceNumber')}</th>
                    <th className="px-4 py-3">{t('portal.issueDate')}</th>
                    <th className="px-4 py-3">{t('status')}</th>
                    <th className="px-4 py-3">{t('portal.totalAmount')}</th>
                    <th className="px-4 py-3 text-right">{t('portal.download')}</th>
                  </tr>
                </thead>
                <tbody>
                  {portalInvoices.length > 0 ? (
                    portalInvoices.map((inv: any) => (
                      <tr key={inv.id} className="border-b border-[var(--glass-divider)] last:border-b-0 hover:bg-[#1E3A8A]/5 dark:hover:bg-white/5 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                          {inv.invoiceNumber}
                        </td>
                        <td className="px-4 py-3 font-mono text-[#475569] dark:text-[#CBD5E1]">
                          {new Date(inv.issueDate).toLocaleDateString('es-ES')}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill
                            label={inv.status}
                            tone={
                              inv.status === 'PAID'
                                ? 'emerald'
                                : inv.status === 'OVERDUE'
                                ? 'rose'
                                : 'navy'
                            }
                          />
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                          {inv.total.toLocaleString('es-ES', { style: 'currency', currency: inv.currency || 'EUR' })}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(inv.id, inv.invoiceNumber)}
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 brand-solid-gradient hover:opacity-95 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{t('portal.downloadPdf')}</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                        No hay facturas emitidas para esta empresa aún.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Tickets */}
      {!isLoading && activeTab === 'tickets' && (
        <div className="space-y-6">
          <div className="glass-card p-6 rounded-2xl space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                Abrir Nueva Incidencia de Soporte Técnico
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-0.5">
                Las solicitudes se registran en base de datos con SLA y se asignan al equipo técnico.
              </p>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-3" data-testid="portal-ticket-form">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="portal-ticket-subject" className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                    Asunto de la Incidencia
                  </label>
                  <input
                    id="portal-ticket-subject"
                    aria-label="Asunto de la Incidencia"
                    data-testid="portal-ticket-subject"
                    type="text"
                    required
                    placeholder="Problema con sincronización o facturación..."
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl"
                  />
                </div>
                <div>
                  <label htmlFor="portal-ticket-priority" className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                    Prioridad
                  </label>
                  <select
                    id="portal-ticket-priority"
                    aria-label="Prioridad"
                    data-testid="portal-ticket-priority"
                    value={ticketPriority}
                    onChange={(e) => setTicketPriority(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl"
                  >
                    <option value="LOW">{t('portal.priorityLow')}</option>
                    <option value="MEDIUM">{t('portal.priorityMedium')}</option>
                    <option value="HIGH">{t('portal.priorityHigh')}</option>
                    <option value="URGENT">{t('portal.priorityUrgent')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="portal-ticket-message" className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                  Descripción Detallada
                </label>
                <textarea
                  id="portal-ticket-message"
                  aria-label="Descripción Detallada"
                  data-testid="portal-ticket-message"
                  rows={3}
                  required
                  placeholder="Describe los pasos para reproducir la incidencia..."
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl"
                />
              </div>

              <button
                type="submit"
                data-testid="portal-ticket-submit"
                className="inline-flex items-center space-x-2 px-4 py-2.5 brand-solid-gradient hover:opacity-95 text-white font-semibold text-xs rounded-xl shadow-brand transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{t('portal.sendSupportTicket')}</span>
              </button>
            </form>

            {ticketSuccess && (
              <div data-testid="portal-ticket-success" className="p-3.5 rounded-xl glass-soft text-xs text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{ticketSuccess}</span>
              </div>
            )}
          </div>

          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--glass-divider)] font-bold text-xs text-[#0A1730] dark:text-[#F8FAFC] flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-[#1E3A8A] dark:text-[#60A5FA]" />
                <span>Historial de Tickets de Soporte</span>
              </div>
              <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] font-normal">
                {tickets.length} registrados
              </span>
            </div>

            <div>
              {tickets.length > 0 ? (
                tickets.map((tk) => (
                  <div key={tk.id} className="p-4 border-b border-[var(--glass-divider)] last:border-b-0 hover:bg-[#1E3A8A]/5 dark:hover:bg-white/5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span className="font-mono text-xs font-bold text-[#1E3A8A] dark:text-[#60A5FA] shrink-0">
                          {tk.ticketNumber}
                        </span>
                        <span className="text-xs font-bold text-[#0A1730] dark:text-[#F8FAFC] truncate">
                          {tk.subject}
                        </span>
                      </div>
                      <StatusPill
                        label={tk.status === 'RESOLVED' ? 'RESUELTO' : 'EN TRAMITACIÓN'}
                        tone={tk.status === 'RESOLVED' ? 'emerald' : 'navy'}
                      />
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-mono">
                      Fecha: {new Date(tk.createdAt).toLocaleString('es-ES')} · Prioridad: {tk.priority}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No tienes tickets de soporte registrados.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Privacy & GDPR */}
      {!isLoading && activeTab === 'privacy' && (
        <div className="glass-card p-6 rounded-2xl space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
              Tus Derechos de Privacidad & RGPD
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-0.5">
              Portabilidad directa de registros en PostgreSQL, control de consentimiento y solicitudes ARCO+.
            </p>
          </div>

          <div className="p-5 rounded-xl glass-soft space-y-3 text-xs">
            <div>
              <span className="font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                Descarga de datos personales (Portabilidad Art. 20 RGPD):
              </span>
              <p className="text-[#475569] dark:text-[#CBD5E1] text-[11px] mt-1">
                Exporta una copia estructurada en JSON con todas las facturas, negociaciones, tickets y comunicaciones asociadas a{' '}
                <strong className="font-mono text-[#0A1730] dark:text-[#F8FAFC]">
                  {portalData?.company?.email || user?.email || 'tu cuenta'}
                </strong>.
              </p>
            </div>
            <button
              type="button"
              data-testid="portal-gdpr-export-btn"
              disabled={isExportingGdpr}
              onClick={handleExportGdprJson}
              className="inline-flex items-center space-x-2 px-4 py-2 brand-solid-gradient hover:opacity-95 text-white rounded-xl text-xs font-semibold shadow-brand transition-all cursor-pointer disabled:opacity-50"
            >
              {isExportingGdpr ? (
                <>
                  <LoadingSpinner size="sm" color="white" />
                  <span>Generando JSON desde PostgreSQL...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('portal.downloadFullDataJson')}</span>
                </>
              )}
            </button>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--glass-divider)]">
            <button
              type="button"
              onClick={() => {
                if (onNavigatePrivacy) {
                  onNavigatePrivacy();
                } else {
                  window.location.hash = '#/privacy';
                }
              }}
              className="inline-flex items-center space-x-1.5 text-xs text-[#1E3A8A] dark:text-[#60A5FA] font-semibold hover:underline cursor-pointer"
            >
              <span>{t('portal.viewFullPrivacyPolicy', 'Abrir Centro Completo de Privacidad, ARCO+ & Cookies')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('dama:open-cookie-banner'))}
              className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] hover:text-[#1E3A8A] dark:hover:text-[#60A5FA] underline cursor-pointer"
            >
              Gestionar Preferencias de Cookies
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
