import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Webhook,
  Workflow,
  X,
} from 'lucide-react';
import {
  DiscoveredN8nWorkflowDto,
  OrchestratorSettingsDto,
  OrchestratorWorkflowDto,
  SyncConnectionDto,
  SyncOutgoingWebhookDto,
  SyncTaskTypeDto,
  SyncWebhookEndpointDto,
  SyncWebhookEventDto,
  syncHubService,
} from '../../../services/sync-hub.service';
import { useToast } from '../../../context/ToastContext';

interface OrchestratorWebhooksWorkspaceProps {
  isAdmin: boolean;
}

export const OrchestratorWebhooksWorkspace: React.FC<OrchestratorWebhooksWorkspaceProps> = ({
  isAdmin,
}) => {
  const toast = useToast();
  const [subTab, setSubTab] = useState<'orchestrator' | 'inbound' | 'outgoing'>('orchestrator');
  const [loading, setLoading] = useState(true);

  const [settings, setSettings] = useState<OrchestratorSettingsDto>({
    baseUrl: '',
    apiKey: '',
    hasApiKey: false,
    tlsInsecure: false,
    callbackBaseUrl: 'http://localhost:4000',
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingInstance, setTestingInstance] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [discoveredWorkflows, setDiscoveredWorkflows] = useState<DiscoveredN8nWorkflowDto[]>([]);

  const [workflows, setWorkflows] = useState<OrchestratorWorkflowDto[]>([]);
  const [testingWfId, setTestingWfId] = useState<string | null>(null);
  const [wfModalOpen, setWfModalOpen] = useState(false);
  const [editingWf, setEditingWf] = useState<OrchestratorWorkflowDto | null>(null);
  const [wfForm, setWfForm] = useState({
    name: '',
    url: '',
    webhookUrl: '',
    authToken: '',
    version: '1.0.0',
    description: '',
    isActive: true,
  });

  const [connections, setConnections] = useState<SyncConnectionDto[]>([]);
  const [taskTypes, setTaskTypes] = useState<SyncTaskTypeDto[]>([]);
  const [endpoints, setEndpoints] = useState<SyncWebhookEndpointDto[]>([]);
  const [outgoingWebhooks, setOutgoingWebhooks] = useState<SyncOutgoingWebhookDto[]>([]);

  const [newEndpoint, setNewEndpoint] = useState({ name: '', connectionId: '', taskTypeId: '' });
  const [endpointModalOpen, setEndpointModalOpen] = useState(false);
  const [eventsModal, setEventsModal] = useState<{
    open: boolean;
    endpointName: string;
    events: SyncWebhookEventDto[];
  }>({ open: false, endpointName: '', events: [] });

  const [outgoingModalOpen, setOutgoingModalOpen] = useState(false);
  const [newOutgoing, setNewOutgoing] = useState({
    name: '',
    url: '',
    method: 'POST',
    events: 'task.completed, task.failed',
    secret: '',
    description: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, wfs, conns, tts, eps, outs] = await Promise.all([
        syncHubService.getOrchestratorSettings(),
        syncHubService.listOrchestratorWorkflows(),
        syncHubService.listConnections(),
        syncHubService.listTaskTypes(),
        syncHubService.listWebhookEndpoints(),
        syncHubService.listOutgoingWebhooks(),
      ]);
      if (cfg) {
        setSettings({
          baseUrl: cfg.baseUrl || '',
          apiKey: cfg.hasApiKey ? '***' : '',
          hasApiKey: cfg.hasApiKey,
          tlsInsecure: Boolean(cfg.tlsInsecure),
          callbackBaseUrl: cfg.callbackBaseUrl || 'http://localhost:4000',
        });
      }
      setWorkflows(wfs);
      setConnections(conns);
      setTaskTypes(tts);
      setEndpoints(eps);
      setOutgoingWebhooks(outs);
      if (conns.length > 0 && !newEndpoint.connectionId) {
        setNewEndpoint((prev) => ({
          ...prev,
          connectionId: conns[0].id,
          taskTypeId: tts[0]?.id || '',
        }));
      }
    } finally {
      setLoading(false);
    }
  }, [newEndpoint.connectionId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await syncHubService.updateOrchestratorSettings(settings);
      if (res.success) {
        toast.success('Configuración n8n guardada', 'Parámetros cifrados en servidor.');
        await loadAll();
      } else {
        toast.error('Error guardando ajustes', res.message || 'Verifica las URLs');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestInstance = async () => {
    setTestingInstance(true);
    try {
      const res = await syncHubService.testOrchestratorInstance(settings);
      if (res.success) {
        toast.success('Instancia n8n verificada', res.message || 'Conectado en vivo');
      } else {
        toast.error('Instancia n8n inaccesible', res.message || 'No respondió HTTP 200');
      }
    } finally {
      setTestingInstance(false);
    }
  };

  const handleDiscover = async () => {
    setDiscovering(true);
    try {
      const list = await syncHubService.discoverN8nWorkflows();
      setDiscoveredWorkflows(list);
      toast.success('Workflows descubiertos', `${list.length} flujo(s) encontrados en n8n.`);
    } catch (err: any) {
      toast.error('Error al descubrir workflows', err?.message || 'Revisa baseUrl y API Key');
    } finally {
      setDiscovering(false);
    }
  };

  const handleImportDiscovered = async (wf: DiscoveredN8nWorkflowDto) => {
    const res = await syncHubService.createOrchestratorWorkflow({
      name: wf.name,
      url: wf.editorUrl,
      webhookUrl: wf.webhookUrl || '',
      version: '1.0.0',
      description: `Imported from n8n workflow #${wf.externalId}`,
      tags: ['n8n', 'imported'],
      isActive: wf.active,
    });
    if (res.success) {
      toast.success('Workflow importado', wf.name);
      loadAll();
    } else {
      toast.error('No se pudo importar', res.message || 'Error guardando workflow');
    }
  };

  const handleSaveWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = editingWf
      ? await syncHubService.updateOrchestratorWorkflow(editingWf.id, wfForm)
      : await syncHubService.createOrchestratorWorkflow(wfForm);
    if (res.success) {
      toast.success('Workflow guardado', wfForm.name);
      setWfModalOpen(false);
      loadAll();
    } else {
      toast.error('Error guardando workflow', res.message || 'Verifica los campos');
    }
  };

  const handleTestWorkflow = async (id: string) => {
    setTestingWfId(id);
    try {
      const res = await syncHubService.testOrchestratorWorkflow(id);
      if (res.success) {
        toast.success('Webhook n8n activo', res.message || 'Respondió correctamente');
      } else {
        toast.error('Webhook n8n rechazado', res.message || 'No respondió HTTP 2xx');
      }
    } finally {
      setTestingWfId(null);
    }
  };

  const handleCreateEndpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await syncHubService.createWebhookEndpoint(newEndpoint);
    if (res.success) {
      toast.success('Endpoint entrante creado', 'URL lista para copiar');
      setEndpointModalOpen(false);
      loadAll();
    } else {
      toast.error('Error creando endpoint', res.message || 'Verifica conexión y tarea');
    }
  };

  const handleOpenEvents = async (ep: SyncWebhookEndpointDto) => {
    const evs = await syncHubService.getWebhookEndpointEvents(ep.id);
    setEventsModal({ open: true, endpointName: ep.name, events: evs });
  };

  const handleCreateOutgoing = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await syncHubService.createOutgoingWebhook({
      ...newOutgoing,
      events: newOutgoing.events
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    if (res.success) {
      toast.success('Webhook saliente creado', newOutgoing.name);
      setOutgoingModalOpen(false);
      loadAll();
    } else {
      toast.error('Error creando webhook saliente', res.message || 'Verifica URL');
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copiado al portapapeles', text);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('orchestrator')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
              subTab === 'orchestrator'
                ? 'bg-[#0F2D6B] text-white shadow-sm'
                : 'glass-soft text-slate-700 dark:text-slate-200'
            }`}
          >
            <Workflow className="w-4 h-4" />
            <span>Instancia n8n & Workflows ({workflows.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('inbound')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
              subTab === 'inbound'
                ? 'bg-[#0F2D6B] text-white shadow-sm'
                : 'glass-soft text-slate-700 dark:text-slate-200'
            }`}
          >
            <Webhook className="w-4 h-4" />
            <span>Webhooks Entrantes ({endpoints.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('outgoing')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
              subTab === 'outgoing'
                ? 'bg-[#0F2D6B] text-white shadow-sm'
                : 'glass-soft text-slate-700 dark:text-slate-200'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Webhooks Salientes ({outgoingWebhooks.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="px-3 py-2 rounded-xl text-xs font-semibold glass-soft text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
          {isAdmin && subTab === 'orchestrator' && (
            <button
              type="button"
              onClick={() => {
                setEditingWf(null);
                setWfForm({
                  name: '',
                  url: settings.baseUrl ? `${settings.baseUrl}/workflow/` : '',
                  webhookUrl: settings.baseUrl ? `${settings.baseUrl}/webhook/` : '',
                  authToken: '',
                  version: '1.0.0',
                  description: '',
                  isActive: true,
                });
                setWfModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0F2D6B] hover:bg-[#163B8C] text-white flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Workflow n8n</span>
            </button>
          )}
          {isAdmin && subTab === 'inbound' && (
            <button
              type="button"
              onClick={() => setEndpointModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0F2D6B] hover:bg-[#163B8C] text-white flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Webhook Entrante</span>
            </button>
          )}
          {isAdmin && subTab === 'outgoing' && (
            <button
              type="button"
              onClick={() => setOutgoingModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0F2D6B] hover:bg-[#163B8C] text-white flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Webhook Saliente</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: n8n Instance Settings & Orchestrator Workflows */}
      {subTab === 'orchestrator' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveSettings} className="glass-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0A1730] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#1D4ED8]" />
                  <span>Configuración Global del Orquestador n8n (Stoam Architecture)</span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Las tareas asíncronas envían el payload completo a tu servidor n8n junto a los callbacks HMAC/API Key hacia DAMA-Connect.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestInstance}
                  disabled={testingInstance}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5"
                >
                  <Radio className={`w-3.5 h-3.5 ${testingInstance ? 'animate-spin' : ''}`} />
                  <span>{testingInstance ? 'Verificando...' : 'Verificar n8n en Vivo'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDiscover}
                  disabled={discovering}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0F2D6B] hover:bg-[#163B8C] text-white flex items-center gap-1.5"
                >
                  <Download className={`w-3.5 h-3.5 ${discovering ? 'animate-spin' : ''}`} />
                  <span>{discovering ? 'Descubriendo...' : 'Descubrir Workflows n8n'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  n8n Base URL
                </label>
                <input
                  type="url"
                  disabled={!isAdmin}
                  placeholder="https://n8n.miempresa.com"
                  value={settings.baseUrl}
                  onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  API Key de n8n (X-N8N-API-KEY)
                </label>
                <input
                  type="password"
                  disabled={!isAdmin}
                  placeholder={settings.hasApiKey ? '*** (cifrada)' : 'n8n_api_...'}
                  value={settings.apiKey || ''}
                  onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Callback Base URL (Alcanzable por n8n)
                </label>
                <input
                  type="url"
                  disabled={!isAdmin}
                  placeholder="http://localhost:4000"
                  value={settings.callbackBaseUrl}
                  onChange={(e) => setSettings({ ...settings, callbackBaseUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={settings.tlsInsecure}
                  onChange={(e) => setSettings({ ...settings, tlsInsecure: e.target.checked })}
                  className="rounded border-slate-300 text-[#0F2D6B]"
                />
                <span>Permitir certificados TLS autofirmados al conectar con n8n (LAN / Interno)</span>
              </label>
              {isAdmin && (
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0F2D6B] hover:bg-[#163B8C] text-white flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingSettings ? 'Guardando...' : 'Guardar Configuración n8n'}</span>
                </button>
              )}
            </div>
          </form>

          {discoveredWorkflows.length > 0 && (
            <div className="glass-card rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-bold text-[#0A1730] dark:text-white">
                Workflows detectados en la instancia n8n ({discoveredWorkflows.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {discoveredWorkflows.map((wf) => (
                  <div
                    key={wf.externalId}
                    className="p-3.5 rounded-xl glass-soft flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0A1730] dark:text-white truncate">
                        {wf.name} {wf.active ? '· Activo' : '· Inactivo'}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 truncate">
                        {wf.webhookUrl || 'Sin nodo Webhook detectado'}
                      </p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleImportDiscovered(wf)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0F2D6B] text-white shrink-0"
                      >
                        Importar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Registered Orchestrator Workflows */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workflows.map((wf) => (
              <div key={wf.id} className="glass-card rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-[#0A1730] dark:text-white truncate">
                      {wf.name}
                    </h4>
                    <p className="text-[11px] font-mono text-slate-500 truncate">
                      {wf.webhookUrl || wf.url}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      wf.isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {wf.isActive ? 'Activo' : 'Inactivo'}
                  </span>
                </div>

                {wf.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">{wf.description}</p>
                )}

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <span className="font-mono">
                    Ejecuciones: {wf.executionsCount} · v{wf.version}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={wf.url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Abrir en n8n"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleTestWorkflow(wf.id)}
                      disabled={testingWfId === wf.id}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 flex items-center gap-1"
                    >
                      <Activity className={`w-3.5 h-3.5 ${testingWfId === wf.id ? 'animate-spin' : ''}`} />
                      <span>Ping</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          await syncHubService.deleteOrchestratorWorkflow(wf.id);
                          loadAll();
                        }}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Inbound Webhooks */}
      {subTab === 'inbound' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {endpoints.map((ep) => (
            <div key={ep.id} className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-[#0A1730] dark:text-white truncate">
                    {ep.name}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Plataforma: <span className="font-bold uppercase">{ep.platform}</span> · Tarea:{' '}
                    {ep.taskType?.name}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {ep.status}
                </span>
              </div>

              <div className="p-2.5 rounded-xl glass-soft flex items-center justify-between gap-2">
                <code className="text-[11px] font-mono text-[#0F2D6B] dark:text-sky-300 truncate select-all">
                  {ep.url}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(ep.url)}
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <span className="font-mono">
                  Recibidos: {ep.receivedCount} · Errores: {ep.errorCount}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await syncHubService.testWebhookEndpoint(ep.id);
                      if (res.success) toast.success('Endpoint listo', res.message || 'Válido');
                      else toast.error('Configuración incompleta', res.message || 'Falta HMAC key');
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                  >
                    Verificar HMAC
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEvents(ep)}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold glass-soft text-slate-700 dark:text-slate-200"
                  >
                    Eventos
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={async () => {
                        await syncHubService.deleteWebhookEndpoint(ep.id);
                        loadAll();
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Outgoing Webhooks */}
      {subTab === 'outgoing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {outgoingWebhooks.map((wh) => (
            <div key={wh.id} className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-[#0A1730] dark:text-white truncate">
                    {wh.name}
                  </h4>
                  <p className="text-[11px] font-mono text-slate-500 truncate">
                    {wh.method} · {wh.url}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {wh.isActive ? 'Activo' : 'Pausado'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {wh.events.map((ev) => (
                  <span
                    key={ev}
                    className="px-2 py-0.5 rounded-md text-[10px] font-mono glass-soft text-slate-700 dark:text-slate-300"
                  >
                    {ev}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <span className="font-mono">
                  OK: {wh.successCount} · Fallos: {wh.errorCount}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await syncHubService.testOutgoingWebhook(wh.id);
                      if (res.success) toast.success('Webhook enviado', res.message || '200 OK');
                      else toast.error('Fallo entregando webhook', res.message || 'Error HTTP');
                      loadAll();
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Probar Envío</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={async () => {
                        await syncHubService.deleteOutgoingWebhook(wh.id);
                        loadAll();
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Create Orchestrator Workflow */}
      {wfModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 m-auto bg-slate-900/60 backdrop-blur-xs">
          <div className="glass-card rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
              <h3 className="text-base font-bold text-[#0A1730] dark:text-white">
                Registrar Workflow n8n
              </h3>
              <button type="button" onClick={() => setWfModalOpen(false)} className="p-1.5 rounded-lg text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveWorkflow} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nombre del Workflow</label>
                <input
                  required
                  value={wfForm.name}
                  onChange={(e) => setWfForm({ ...wfForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Editor URL en n8n</label>
                <input
                  required
                  type="url"
                  value={wfForm.url}
                  onChange={(e) => setWfForm({ ...wfForm, url: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Webhook Trigger URL (POST)</label>
                <input
                  required
                  type="url"
                  value={wfForm.webhookUrl}
                  onChange={(e) => setWfForm({ ...wfForm, webhookUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Bearer Auth Token (Opcional)</label>
                <input
                  type="password"
                  value={wfForm.authToken}
                  onChange={(e) => setWfForm({ ...wfForm, authToken: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setWfModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0F2D6B] text-white">
                  Guardar Workflow
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Inbound Webhook Endpoint */}
      {endpointModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 m-auto bg-slate-900/60 backdrop-blur-xs">
          <div className="glass-card rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
              <h3 className="text-base font-bold text-[#0A1730] dark:text-white">
                Nuevo Webhook Entrante (Fail-Closed HMAC)
              </h3>
              <button type="button" onClick={() => setEndpointModalOpen(false)} className="p-1.5 rounded-lg text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateEndpoint} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nombre descriptivo</label>
                <input
                  placeholder="Ej: Pedidos Shopify Producción"
                  value={newEndpoint.name}
                  onChange={(e) => setNewEndpoint({ ...newEndpoint, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Conexión Origen</label>
                <select
                  required
                  value={newEndpoint.connectionId}
                  onChange={(e) => setNewEndpoint({ ...newEndpoint, connectionId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                >
                  {connections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.channel?.name} ({c.environment?.name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tipo de Tarea a Disparar</label>
                <select
                  required
                  value={newEndpoint.taskTypeId}
                  onChange={(e) => setNewEndpoint({ ...newEndpoint, taskTypeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                >
                  {taskTypes.map((tt) => (
                    <option key={tt.id} value={tt.id}>
                      {tt.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEndpointModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0F2D6B] text-white">
                  Crear Endpoint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Outgoing Webhook */}
      {outgoingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 m-auto bg-slate-900/60 backdrop-blur-xs">
          <div className="glass-card rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
              <h3 className="text-base font-bold text-[#0A1730] dark:text-white">
                Nuevo Webhook Saliente (Notificación HMAC)
              </h3>
              <button type="button" onClick={() => setOutgoingModalOpen(false)} className="p-1.5 rounded-lg text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateOutgoing} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nombre</label>
                <input
                  required
                  value={newOutgoing.name}
                  onChange={(e) => setNewOutgoing({ ...newOutgoing, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">URL Destino</label>
                <input
                  required
                  type="url"
                  value={newOutgoing.url}
                  onChange={(e) => setNewOutgoing({ ...newOutgoing, url: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Eventos (separados por coma)</label>
                <input
                  value={newOutgoing.events}
                  onChange={(e) => setNewOutgoing({ ...newOutgoing, events: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">HMAC Secret (Opcional)</label>
                <input
                  type="password"
                  value={newOutgoing.secret}
                  onChange={(e) => setNewOutgoing({ ...newOutgoing, secret: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOutgoingModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0F2D6B] text-white">
                  Guardar Webhook
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Inbound Events Log */}
      {eventsModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 m-auto bg-slate-900/60 backdrop-blur-xs">
          <div className="glass-card rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-slate-800">
              <h3 className="text-base font-bold text-[#0A1730] dark:text-white">
                Eventos recientes · {eventsModal.endpointName}
              </h3>
              <button
                type="button"
                onClick={() => setEventsModal({ open: false, endpointName: '', events: [] })}
                className="p-1.5 rounded-lg text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2">
              {eventsModal.events.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">Sin eventos registrados todavía.</p>
              ) : (
                eventsModal.events.map((ev) => (
                  <div key={ev.id} className="p-3 rounded-xl glass-soft text-xs flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold uppercase">{ev.status}</span>{' '}
                      <span className="font-mono text-slate-500">{ev.eventType || 'webhook'}</span>
                      {ev.error && <p className="text-rose-600 mt-0.5">{ev.error}</p>}
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {ev.responseTime}ms · {new Date(ev.receivedAt).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
