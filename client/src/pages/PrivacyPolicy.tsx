import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Lock,
  FileText,
  Download,
  ArrowLeft,
  UserCheck,
  Database,
  Globe,
  Cookie,
  Key,
  Send,
  Settings,
  CheckCircle2,
  History,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { LoadingSpinner } from '../components/common/Loading';
import { useToast } from '../context/ToastContext';
import { StatusPill } from '../components/ui/StatusPill';

interface PrivacyPolicyProps {
  onBack?: () => void;
}

export const PrivacyPolicy: React.FC<PrivacyPolicyProps> = ({ onBack }) => {
  const { t } = useLanguage();
  const { branding } = useBranding();
  const { user, isAuthenticated, updatePreferences } = useAuth();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'policy' | 'arco_form' | 'cookies' | 'preferences' | 'export'>('policy');

  // Real DB RGPD Preferences State
  const [userEmail, setUserEmail] = useState(() => user?.email || '');
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [consentLastUpdated, setConsentLastUpdated] = useState<string | null>(null);
  const [consentStatus, setConsentStatus] = useState<string>('');
  const [isUpdatingConsent, setIsUpdatingConsent] = useState(false);

  // Real DB Data Export State
  const [exportEmail, setExportEmail] = useState(() => user?.email || '');
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string>('');

  // Real DB ARCO Requests State
  const [arcoType, setArcoType] = useState<'access' | 'rectification' | 'erasure' | 'opposition' | 'portability' | 'limitation'>('access');
  const [arcoName, setArcoName] = useState(() => user?.name || '');
  const [arcoEmail, setArcoEmail] = useState(() => user?.email || '');
  const [arcoDni, setArcoDni] = useState('');
  const [arcoDetails, setArcoDetails] = useState('');
  const [isSubmittingArco, setIsSubmittingArco] = useState(false);
  const [arcoTicketResult, setArcoTicketResult] = useState<string>('');
  const [arcoHistory, setArcoHistory] = useState<any[]>([]);

  // Real Cookie Consent State synced with localStorage & CookieBanner
  const [cookieAnalytics, setCookieAnalytics] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('dama_cookie_consent');
      if (saved) return Boolean(JSON.parse(saved).analytics);
    } catch {}
    return true;
  });

  useEffect(() => {
    if (user) {
      if (!userEmail) setUserEmail(user.email);
      if (!exportEmail) setExportEmail(user.email);
      if (!arcoName) setArcoName(user.name);
      if (!arcoEmail) setArcoEmail(user.email);
    }
  }, [user]);

  const loadArcoHistory = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await apiRequest('/lead-capture/arco-requests');
      if (res.success && Array.isArray(res.data)) {
        setArcoHistory(res.data);
      }
    } catch {}
  };

  useEffect(() => {
    loadArcoHistory();
  }, [isAuthenticated]);

  useEffect(() => {
    if (!userEmail) return;
    apiRequest(`/lead-capture/consent-status?email=${encodeURIComponent(userEmail)}`, { suppressToast: true })
      .then((res) => {
        if (res.success && typeof res.consent === 'boolean') {
          setMarketingConsent(res.consent);
          setConsentLastUpdated(res.lastUpdated || null);
        }
      })
      .catch(() => {});
  }, [userEmail]);

  useEffect(() => {
    const onConsentUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && typeof detail.analytics === 'boolean') {
        setCookieAnalytics(detail.analytics);
      }
    };
    window.addEventListener('dama:cookie-consent-updated', onConsentUpdated);
    return () => window.removeEventListener('dama:cookie-consent-updated', onConsentUpdated);
  }, []);

  const handleToggleConsent = async (nextVal: boolean) => {
    if (!userEmail) {
      setConsentStatus(t('privacy.enterEmailError', 'Por favor, indica tu dirección de correo electrónico.'));
      return;
    }

    setIsUpdatingConsent(true);
    setConsentStatus('');
    try {
      const res = await apiRequest('/lead-capture/consent', {
        method: 'POST',
        body: JSON.stringify({
          email: userEmail,
          consent: nextVal,
          source: 'privacy_policy_page',
        }),
      });

      setIsUpdatingConsent(false);
      if (res.success) {
        setMarketingConsent(nextVal);
        setConsentLastUpdated(new Date().toISOString());
        setConsentStatus(res.message || t('privacy.consentSaved', 'Preferencia guardada con éxito en PostgreSQL.'));
        toast.success(t('privacy.consentUpdated', 'Consentimiento Actualizado'), res.message);
      } else {
        setConsentStatus(res.message || t('privacy.consentError', 'Error al actualizar el consentimiento.'));
      }
    } catch {
      setIsUpdatingConsent(false);
      setConsentStatus(t('privacy.serverConnError', 'Error de conexión con el servidor de privacidad.'));
    }
  };

  const handleSaveCookiePrefs = async (nextAnalytics: boolean) => {
    setCookieAnalytics(nextAnalytics);
    const payload = { technical: true, analytics: nextAnalytics, timestamp: new Date().toISOString() };
    localStorage.setItem('dama_cookie_consent', JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('dama:cookie-consent-updated', { detail: payload }));
    if (isAuthenticated) {
      await updatePreferences({ cookieAnalytics: nextAnalytics } as any);
    }
    toast.success('Preferencias de Cookies guardadas', nextAnalytics ? 'Cookies analíticas activadas.' : 'Solo cookies técnicas esenciales activas.');
  };

  const handleExportData = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exportEmail) return;

    setIsExporting(true);
    setExportMessage('');

    try {
      const res = await apiRequest(`/lead-capture/privacy-export?email=${encodeURIComponent(exportEmail)}`);
      setIsExporting(false);
      const exportPayload = res.data || (res.exportTimestamp ? res : null);

      if (res.success !== false && exportPayload) {
        const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute('href', url);
        downloadAnchor.setAttribute('download', `datos-privacidad-${exportEmail}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        window.URL.revokeObjectURL(url);

        setExportMessage(t('privacy.exportSuccess', 'Tus datos han sido recopilados de PostgreSQL y descargados en formato JSON.'));
        toast.success(t('privacy.dataDownloaded', 'Datos Descargados'), t('privacy.jsonReady', 'Archivo JSON generado correctamente.'));
      } else {
        setExportMessage(res.message || t('privacy.noRecordsFound', 'No se encontraron registros asociados al correo indicado.'));
      }
    } catch {
      setIsExporting(false);
      setExportMessage(t('privacy.exportError', 'Error al generar la exportación de datos.'));
    }
  };

  const handleSubmitArco = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!arcoEmail || !arcoName) return;

    setIsSubmittingArco(true);
    setArcoTicketResult('');

    try {
      const res = await apiRequest('/lead-capture/arco-request', {
        method: 'POST',
        body: JSON.stringify({
          rightType: arcoType,
          fullName: arcoName,
          email: arcoEmail,
          dniPassport: arcoDni,
          details: arcoDetails,
        }),
      });

      setIsSubmittingArco(false);
      if (res.success) {
        setArcoTicketResult(res.message || 'Solicitud registrada correctamente en PostgreSQL.');
        toast.success(t('privacy.arcoTicketCreated', 'Expediente ARCO Creado'), `Ticket ID: ${res.ticketNumber}`);
        setArcoDetails('');
        loadArcoHistory();
      } else {
        toast.error(t('error'), res.message || t('privacy.arcoError', 'No se pudo enviar la solicitud.'));
      }
    } catch {
      setIsSubmittingArco(false);
      toast.error(t('error'), t('privacy.serverConnError', 'Error de conexión con el servidor.'));
    }
  };

  const cookiesList = [
    {
      name: 'dama_jwt',
      category: t('privacy.essential', 'Esencial / Técnico'),
      provider: `Propio (${branding.companyName})`,
      expiry: '7 días',
      purpose: 'Autenticación segura del usuario mediante token firmado JWT.',
    },
    {
      name: 'dama_lang',
      category: 'Preferencias',
      provider: `Propio (${branding.companyName})`,
      expiry: '1 año',
      purpose: 'Almacenar el idioma seleccionado para la interfaz.',
    },
    {
      name: 'dama_theme',
      category: 'Preferencias',
      provider: `Propio (${branding.companyName})`,
      expiry: '1 año',
      purpose: 'Recordar la preferencia de tema visual (Modo Claro / Modo Oscuro).',
    },
    {
      name: 'dama_cookie_consent',
      category: 'Cumplimiento RGPD',
      provider: `Propio (${branding.companyName})`,
      expiry: '1 año',
      purpose: 'Registrar la decisión de consentimiento de cookies conforme a la AEPD y LSSI-CE.',
    },
    {
      name: 'dama_analytics_id',
      category: 'Analítica Interna',
      provider: `Propio (${branding.companyName})`,
      expiry: '30 días',
      purpose: 'Identificador efímero opcional para telemetría interna sin rastreo publicitario de terceros.',
    },
    {
      name: 'dama_g_state',
      category: 'Esencial / Técnico',
      provider: 'Google Inc.',
      expiry: 'Sesión',
      purpose: 'Gestión de inicio de sesión seguro con Google OAuth 2.0.',
    },
  ];

  return (
    <div className="min-h-screen text-[#0A1730] dark:text-[#F8FAFC] py-4 px-2 sm:px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Action Strip */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack || (() => window.history.back())}
            className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl glass-soft text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] hover:text-[#0A1730] dark:hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('back', 'Volver')}</span>
          </button>

          <div className="flex items-center space-x-2 text-xs text-[#475569] dark:text-[#94A3B8]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-mono">{t('privacy.gdprCompliance', 'RGPD UE 2016/679 · LOPDGDD')}</span>
          </div>
        </div>

        {/* Hero Header Card */}
        <div className="glass-card rounded-2xl p-6 sm:p-8 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#1E3A8A]/10 dark:bg-[#3B82F6]/18 border border-[#1E3A8A]/20 dark:border-[#60A5FA]/25 text-[#0F2D6B] dark:text-[#93C5FD] text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <span>Centro de Privacidad & Cumplimiento RGPD</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0A1730] dark:text-[#F8FAFC]">
                {t('privacyPolicy', 'Política de Privacidad')} · {branding.companyName}
              </h1>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-[#CBD5E1] max-w-2xl leading-relaxed">
                Control centralizado y auditable en base de datos sobre consentimientos, inventario de cookies, portabilidad JSON (Art. 20) y expedientes ARCO+ (Arts. 15–22 RGPD).
              </p>
              <div className="text-xs text-[#64748B] dark:text-[#94A3B8] pt-1 flex flex-wrap gap-3 font-mono">
                <span>Responsable: <strong className="text-[#0A1730] dark:text-[#F8FAFC]">{branding.companyName}</strong></span>
                {branding.companyTaxId && <span>· NIF/CIF: <strong className="text-[#0A1730] dark:text-[#F8FAFC]">{branding.companyTaxId}</strong></span>}
                {branding.companyEmail && <span>· DPO: <strong className="text-[#0A1730] dark:text-[#F8FAFC]">{branding.companyEmail}</strong></span>}
              </div>
            </div>

            <div className="shrink-0">
              <img
                src="/assets/logos/dama-logo-color.png"
                alt="DAMA CRM"
                className="h-9 w-auto max-w-[150px] object-contain dark:hidden"
              />
              <img
                src="/assets/logos/dama-logo-white.png"
                alt="DAMA CRM"
                className="h-9 w-auto max-w-[150px] object-contain hidden dark:block"
              />
            </div>
          </div>

          {/* Sub Navigation Tabs */}
          <div className="flex flex-wrap gap-2 mt-6 pt-5 border-t border-[var(--glass-divider)]">
            {[
              { id: 'policy', label: t('privacy.tabPolicy', 'Política & Bases Legales'), icon: FileText },
              { id: 'arco_form', label: t('privacy.tabArco', 'Derechos ARCO+ (BD)'), icon: UserCheck },
              { id: 'cookies', label: t('privacy.tabCookies', 'Cookies & AEPD'), icon: Cookie },
              { id: 'preferences', label: t('privacy.tabPreferences', 'Consentimiento'), icon: Lock },
              { id: 'export', label: t('privacy.tabExport', 'Portabilidad JSON'), icon: Download },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center space-x-1.5 cursor-pointer ${
                  activeTab === tab.id
                    ? 'brand-solid-gradient text-white shadow-brand'
                    : 'glass-soft text-[#334155] dark:text-[#CBD5E1] hover:bg-white/90 dark:hover:bg-white/10'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Tab 1: Legal Policy */}
        {activeTab === 'policy' && (
          <div className="glass-card rounded-2xl p-6 sm:p-8 space-y-8">
            <section className="space-y-3">
              <div className="flex items-center space-x-2.5 text-[#1E3A8A] dark:text-[#60A5FA]">
                <Lock className="w-5 h-5" />
                <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                  1. Responsable del Tratamiento (Datos Reales de Organización)
                </h2>
              </div>
              <div className="p-4 rounded-xl glass-soft text-xs text-[#334155] dark:text-[#CBD5E1] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">Razón Social</span>
                  <span className="font-semibold text-[#0A1730] dark:text-[#F8FAFC]">{branding.companyName}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">Identificación Fiscal</span>
                  <span className="font-mono font-semibold text-[#0A1730] dark:text-[#F8FAFC]">{branding.companyTaxId || 'Configurar en Ajustes'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">Domicilio Social</span>
                  <span>{branding.companyAddress || 'Configurar en Ajustes'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">Contacto Privacidad / DPO</span>
                  <span className="font-mono">{branding.companyEmail || 'privacidad@dama-crm.com'}</span>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-center space-x-2.5 text-[#1E3A8A] dark:text-[#60A5FA]">
                <Database className="w-5 h-5" />
                <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                  2. Finalidades y Puntos de Captura en la Plataforma
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl glass-soft space-y-1.5">
                  <h3 className="font-bold text-[#0A1730] dark:text-[#F8FAFC]">{t('privacy.smartFormsAndLeads')}</h3>
                  <p className="text-[#475569] dark:text-[#94A3B8]">
                    Los formularios de captura, citas y portales registran únicamente los campos necesarios con base contractual o consentimiento verificable en auditoría PostgreSQL.
                  </p>
                </div>
                <div className="p-4 rounded-xl glass-soft space-y-1.5">
                  <h3 className="font-bold text-[#0A1730] dark:text-[#F8FAFC]">Facturación, Veri*Factu y Contabilidad</h3>
                  <p className="text-[#475569] dark:text-[#94A3B8]">
                    Conservación legal de facturas emitidas y recibidas conforme al Reglamento Veri*Factu (RD 1007/2023) y obligaciones tributarias aplicables.
                  </p>
                </div>
                <div className="p-4 rounded-xl glass-soft space-y-1.5">
                  <h3 className="font-bold text-[#0A1730] dark:text-[#F8FAFC]">Registro Horario & Portal del Empleado</h3>
                  <p className="text-[#475569] dark:text-[#94A3B8]">
                    Fichajes laborales y registros de jornada persistidos bajo control horario obligatorio (RD-ley 8/2019) con aislamiento multi-tenant.
                  </p>
                </div>
                <div className="p-4 rounded-xl glass-soft space-y-1.5">
                  <h3 className="font-bold text-[#0A1730] dark:text-[#F8FAFC]">Seguridad & Auditoría Inmutable</h3>
                  <p className="text-[#475569] dark:text-[#94A3B8]">
                    Registro en AuditLog de accesos, modificaciones de permisos RBAC y expedientes ARCO+ para trazabilidad y defensa ante brechas.
                  </p>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-center space-x-2.5 text-[#1E3A8A] dark:text-[#60A5FA]">
                <Globe className="w-5 h-5" />
                <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                  3. Integraciones & Subencargados
                </h2>
              </div>
              <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                Cada conector ERP o e-commerce (Sage 200, a3ERP, Shopify, WooCommerce, PrestaShop, Meta Cloud) sincroniza datos bajo políticas de mínimo privilegio y verificación HMAC-SHA256 / OAuth2 configurable en Conectores.
              </p>
            </section>

            <section className="space-y-2">
              <div className="flex items-center space-x-2.5 text-[#1E3A8A] dark:text-[#60A5FA]">
                <Key className="w-5 h-5" />
                <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                  4. Medidas Técnicas y Cifrado
                </h2>
              </div>
              <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                {t('privacy.securityDesc', 'Cifrado en tránsito TLS, hashing seguro de credenciales, control de acceso basado en roles (RBAC), tokens JWT firmados y aislamiento estricto de datos por organización.')}
              </p>
            </section>
          </div>
        )}

        {/* Tab 2: Formulario ARCO+ & Real DB History */}
        {activeTab === 'arco_form' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="glass-card rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC] flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-emerald-500" />
                  <span>{t('privacy.arcoTitle', 'Ejercer Derechos ARCO+')}</span>
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                  Las solicitudes se registran directamente en PostgreSQL AuditLog y generan expediente oficial.
                </p>
              </div>

              <form onSubmit={handleSubmitArco} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                    {t('privacy.selectRight', 'Derecho RGPD a ejercer')}
                  </label>
                  <select
                    value={arcoType}
                    onChange={(e) => setArcoType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl font-medium"
                  >
                    <option value="access">Acceso (Art. 15 RGPD)</option>
                    <option value="rectification">Rectificación (Art. 16 RGPD)</option>
                    <option value="erasure">Supresión / Olvido (Art. 17 RGPD)</option>
                    <option value="limitation">Limitación del Tratamiento (Art. 18 RGPD)</option>
                    <option value="portability">Portabilidad de Datos (Art. 20 RGPD)</option>
                    <option value="opposition">Oposición / Cancelación (Art. 21 RGPD)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                      {t('privacy.fullName', 'Nombre completo')}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nombre y apellidos"
                      value={arcoName}
                      onChange={(e) => setArcoName(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                      {t('privacy.email', 'Correo electrónico')}
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="usuario@empresa.es"
                      value={arcoEmail}
                      onChange={(e) => setArcoEmail(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                    {t('privacy.dniPassport', 'NIF / DNI / Pasaporte (Opcional)')}
                  </label>
                  <input
                    type="text"
                    placeholder="NIF / DNI / Pasaporte"
                    value={arcoDni}
                    onChange={(e) => setArcoDni(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                    {t('privacy.details', 'Detalle de la solicitud')}
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Indica el alcance o datos concretos..."
                    value={arcoDetails}
                    onChange={(e) => setArcoDetails(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingArco}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl brand-solid-gradient hover:opacity-95 text-white font-semibold text-xs transition-all shadow-brand disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingArco ? (
                    <>
                      <LoadingSpinner size="sm" color="white" />
                      <span>{t('privacy.submittingArco', 'Registrando en BD...')}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{t('privacy.submitArco', 'Enviar Solicitud Oficial ARCO+')}</span>
                    </>
                  )}
                </button>

                {arcoTicketResult && (
                  <div className="p-4 rounded-xl glass-soft text-xs text-emerald-700 dark:text-emerald-300 font-medium flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{arcoTicketResult}</span>
                  </div>
                )}
              </form>
            </div>

            {/* Real DB ARCO Requests Audit History */}
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC] flex items-center gap-2">
                    <History className="w-4 h-4 text-[#1E3A8A] dark:text-[#60A5FA]" />
                    <span>Expedientes ARCO Registrados (BD)</span>
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    Auditados en tabla `audit_logs` de PostgreSQL
                  </p>
                </div>
                <StatusPill label={`${arcoHistory.length} registros`} tone="navy" />
              </div>

              {!isAuthenticated ? (
                <div className="p-6 rounded-xl glass-soft text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Inicia sesión en el CRM para consultar el historial autenticado de tus solicitudes ARCO.
                </div>
              ) : arcoHistory.length === 0 ? (
                <div className="p-6 rounded-xl glass-soft text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No hay solicitudes ARCO registradas todavía en la base de datos.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {arcoHistory.map((item) => (
                    <div key={item.id} className="p-3.5 rounded-xl glass-soft flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1E3A8A] dark:text-[#60A5FA]">
                            {item.ticketNumber}
                          </span>
                          <StatusPill label={String(item.rightType).toUpperCase()} tone="navy" />
                        </div>
                        <div className="text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC] truncate mt-1">
                          {item.fullName} · <span className="font-mono font-normal text-[#475569] dark:text-[#CBD5E1]">{item.email}</span>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                        {new Date(item.createdAt).toLocaleDateString('es-ES')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Cookies & Live Consent Controls */}
        {activeTab === 'cookies' && (
          <div className="glass-card rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC] flex items-center gap-2">
                  <Cookie className="w-5 h-5 text-[#1E3A8A] dark:text-[#60A5FA]" />
                  <span>{t('privacy.cookieTitle', 'Inventario de Cookies & Control AEPD / LSSI-CE')}</span>
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                  {t('privacy.cookieSubtitle', 'Control granular entre cookies técnicas estrictamente necesarias y analíticas opcionales.')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('dama:open-cookie-banner'))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-soft text-xs font-semibold text-[#0A1730] dark:text-[#F8FAFC] hover:bg-white/90 dark:hover:bg-white/10 cursor-pointer shrink-0"
              >
                <Settings className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#60A5FA]" />
                <span>Abrir Panel de Cookies</span>
              </button>
            </div>

            {/* Interactive Cookie Toggle Panel */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl glass-soft flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#0A1730] dark:text-[#F8FAFC]">Cookies Técnicas y JWT</div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Obligatorias para seguridad y sesión multi-tenant.</div>
                </div>
                <StatusPill label="Activas" tone="emerald" />
              </div>

              <div className="p-4 rounded-xl glass-soft flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#0A1730] dark:text-[#F8FAFC]">Cookies Analíticas Internas</div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Opcionales para rendimiento del workspace.</div>
                </div>
                <button
                  type="button"
                  aria-label="Alternar cookies analíticas"
                  onClick={() => handleSaveCookiePrefs(!cookieAnalytics)}
                  className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    cookieAnalytics ? 'bg-[#1E3A8A] dark:bg-[#2563EB] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--glass-divider)] text-[#475569] dark:text-[#94A3B8] uppercase text-[10px]">
                    <th className="py-2.5 px-3 font-semibold">{t('privacy.cookieName', 'Cookie')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('privacy.cookieCategory', 'Categoría')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('privacy.cookieProvider', 'Proveedor')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('privacy.cookieExpiry', 'Vigencia')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('privacy.cookiePurpose', 'Finalidad')}</th>
                  </tr>
                </thead>
                <tbody>
                  {cookiesList.map((c, idx) => (
                    <tr key={idx} className="border-b border-[var(--glass-divider)] last:border-b-0 hover:bg-[#1E3A8A]/5 dark:hover:bg-white/5">
                      <td className="py-3 px-3 font-mono font-bold text-[#1E3A8A] dark:text-[#60A5FA]">{c.name}</td>
                      <td className="py-3 px-3">
                        <StatusPill label={c.category} tone="neutral" />
                      </td>
                      <td className="py-3 px-3 text-[#475569] dark:text-[#CBD5E1]">{c.provider}</td>
                      <td className="py-3 px-3 font-mono text-[#64748B] dark:text-[#94A3B8]">{c.expiry}</td>
                      <td className="py-3 px-3 text-[#334155] dark:text-[#CBD5E1] max-w-xs">{c.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: Consent Preferences (DB Backed) */}
        {activeTab === 'preferences' && (
          <div className="glass-card rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                Centro de Consentimiento & Preferencias (PostgreSQL)
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                Activa o revoca tu consentimiento comercial auditado en tiempo real sobre `contacts` y `audit_logs`.
              </p>
            </div>

            <div className="space-y-4 max-w-xl">
              <div>
                <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                  Correo Electrónico Verificado
                </label>
                <input
                  type="email"
                  placeholder="usuario@empresa.es"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl"
                />
              </div>

              <div className="p-4 rounded-xl glass-soft flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                    Comunicaciones Comerciales (Opt-in / Opt-out)
                  </div>
                  <div className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    {consentLastUpdated
                      ? `Última sincronización BD: ${new Date(consentLastUpdated).toLocaleString('es-ES')}`
                      : 'Estado consultado en base de datos para este correo.'}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isUpdatingConsent}
                  onClick={() => handleToggleConsent(!marketingConsent)}
                  className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    marketingConsent ? 'bg-[#1E3A8A] dark:bg-[#2563EB] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <div className="bg-white w-4 h-4 rounded-full shadow-md" />
                </button>
              </div>

              {isUpdatingConsent && (
                <div className="flex items-center space-x-2 text-xs text-[#1E3A8A] dark:text-[#60A5FA]">
                  <LoadingSpinner size="sm" color="currentColor" />
                  <span>{t('privacy.syncingPrivacy', 'Sincronizando con PostgreSQL...')}</span>
                </div>
              )}

              {consentStatus && (
                <div className="p-3.5 rounded-xl glass-soft text-xs text-[#0F2D6B] dark:text-[#93C5FD] font-medium">
                  {consentStatus}
                </div>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleToggleConsent(false)}
                  className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-semibold cursor-pointer"
                >
                  Revocar comunicaciones comerciales en 1-clic (Opt-out RGPD)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Data Portability Export (DB Backed) */}
        {activeTab === 'export' && (
          <div className="glass-card rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A1730] dark:text-[#F8FAFC]">
                Portabilidad de Datos (Artículo 20 RGPD)
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8] mt-1">
                Descarga en JSON todos los registros vinculados en PostgreSQL a un contacto o usuario (perfil, facturas, negociaciones, tareas, mensajes y actividades).
              </p>
            </div>

            <form onSubmit={handleExportData} className="space-y-4 max-w-lg">
              <div>
                <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1] mb-1">
                  Correo electrónico a exportar
                </label>
                <input
                  type="email"
                  required
                  placeholder="usuario@empresa.es"
                  value={exportEmail}
                  onChange={(e) => setExportEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={isExporting}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl brand-solid-gradient hover:opacity-95 text-white font-semibold text-xs transition-all shadow-brand disabled:opacity-50 cursor-pointer"
              >
                {isExporting ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>{t('privacy.packagingData', 'Consultando PostgreSQL...')}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>{t('privacy.downloadMyDataJson', 'Descargar mis datos (JSON)')}</span>
                  </>
                )}
              </button>

              {exportMessage && (
                <div className="p-3.5 rounded-xl glass-soft text-xs text-[#334155] dark:text-[#CBD5E1]">
                  {exportMessage}
                </div>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
