type WsListener = (data: any) => void;

class WebSocketClient {
  private ws: WebSocket | null = null;
  private listeners: Map<string, Set<WsListener>> = new Map();
  private reconnectTimeout: any = null;
  private isConnected = false;
  private hasEverOpened = false;
  private failedAttempts = 0;

  public connect(): void {
    if ((import.meta as any).env?.VITE_WS_ENABLED === 'false') {
      return;
    }

    // In serverless deployments (e.g. Vercel without an external VITE_WS_URL), skip WS if unsupported
    const explicitWsUrl = (import.meta as any).env?.VITE_WS_URL as string | undefined;
    if (!explicitWsUrl && window.location.hostname.endsWith('.vercel.app')) {
      return;
    }

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = explicitWsUrl || `${protocol}//${window.location.host}/ws`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.hasEverOpened = true;
        this.failedAttempts = 0;
        console.log('[WebSockets] Conectado a DAMA-CRM');
        const token = localStorage.getItem('dama_token');
        const tenantId = localStorage.getItem('dama_switch_tenant') || undefined;
        if (token) {
          this.send('auth:identify', { token, tenantId });
        }
        this.emit('connection:change', { connected: true });
      };

      this.ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.event) {
            this.emit(parsed.event, parsed.data);
          }
        } catch {
          // Quietly handle parse failures
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.emit('connection:change', { connected: false });
        if (this.hasEverOpened || this.failedAttempts < 2) {
          this.failedAttempts += 1;
          this.scheduleReconnect();
        }
      };

      this.ws.onerror = () => {
        this.isConnected = false;
        this.emit('connection:change', { connected: false });
      };
    } catch {
      this.isConnected = false;
      this.emit('connection:change', { connected: false });
      if (this.hasEverOpened || this.failedAttempts < 2) {
        this.failedAttempts += 1;
        this.scheduleReconnect();
      }
    }
  }

  public isWsConnected(): boolean {
    return this.isConnected && this.ws?.readyState === WebSocket.OPEN;
  }

  public disconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }

  private emit(event: string, data: any): void {
    if (this.listeners.has(event)) {
      this.listeners.get(event)?.forEach((callback) => callback(data));
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) return;
    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null;
      this.connect();
    }, 4000);
  }

  public on(event: string, callback: WsListener): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)?.add(callback);

    // Return cleanup unsubscribe function
    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  public send(event: string, data: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ event, data }));
    }
  }
}

export const wsClient = new WebSocketClient();
export const wsService = wsClient;

