const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = (process.env.SCREENSHOT_BASE_URL || 'https://dama-connect.vercel.app').replace(/\/+$/, '');
const DEMO_EMAIL = process.env.DEMO_EMAIL || 'demo@demo.com';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'demo';

const screenshotsDir = path.join(__dirname, '..', 'docs', 'assets', 'screenshots');
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true });
}

const ROUTES = [
  { file: '01-dashboard.png', route: '/', label: 'Panel Principal (Dashboard)' },
  { file: '02-calendar.png', route: '/calendar', label: 'Calendario & Agenda' },
  { file: '03-appointments.png', route: '/appointments', label: 'Citas & Servicios' },
  { file: '04-my-time.png', route: '/my-time', label: 'Mi Tiempo (Control Horario Harvest)' },
  { file: '05-logistics.png', route: '/logistics', label: 'Logística & Envíos Multi-Carrier' },
  { file: '06-pipeline.png', route: '/pipeline', label: 'Oportunidades & Pipeline de Ventas' },
  { file: '07-contacts.png', route: '/contacts', label: 'Contactos & Leads' },
  { file: '08-companies.png', route: '/companies', label: 'Empresas & Cuentas B2B' },
  { file: '09-lead-capture.png', route: '/lead-capture', label: 'Captura de Leads & Formularios' },
  { file: '10-invoicing.png', route: '/invoicing', label: 'Facturación, Presupuestos & Veri*Factu' },
  { file: '11-expenses.png', route: '/expenses', label: 'Gastos, Compras & P&L' },
  { file: '12-inventory.png', route: '/inventory', label: 'Inventario, Almacenes & Lotes FEFO' },
  { file: '13-agile-planner.png', route: '/agile', label: 'Proyectos & Tareas Ágiles' },
  { file: '14-planner-board.png', route: '/planner', label: 'Planificador Kanban & Sprints' },
  { file: '15-employee-portal.png', route: '/portal-empleado', label: 'Portal del Empleado & Nóminas' },
  { file: '16-tickets.png', route: '/tickets', label: 'Mesa de Ayuda / Tickets Helpdesk' },
  { file: '17-omnichannel.png', route: '/omnichannel', label: 'Omnicanal / WhatsApp & Chat Interno' },
  { file: '18-workflows.png', route: '/workflows', label: 'Automatizaciones & Flujos de Trabajo' },
  { file: '19-integrations.png', route: '/integrations', label: 'Conectores ERP/E-Commerce & Orquestador n8n' },
  { file: '20-reports.png', route: '/reports', label: 'Informes BI & Analytics' },
  { file: '21-admin-bi.png', route: '/admin-bi', label: 'BI & Analítica Ejecutiva (Admin)' },
  { file: '22-client-portal.png', route: '/portal', label: 'Portal Autoservicio de Clientes B2B' },
  { file: '23-privacy.png', route: '/privacy', label: 'Privacidad, RGPD & Derechos ARCO' },
  { file: '24-faq.png', route: '/faq', label: 'Preguntas Frecuentes & Centro de Ayuda' },
  { file: '25-settings.png', route: '/settings', label: 'Configuración General' },
];

async function settle(page, ms = 1600) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(ms);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const failedRequests = [];
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url().includes('/api/')) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.addInitScript(() => {
    window.localStorage.setItem(
      'dama_cookie_consent',
      JSON.stringify({ technical: true, analytics: true, timestamp: new Date().toISOString() })
    );
    window.localStorage.setItem('dama_skip_all_module_tours', 'true');
  });

  // 1. Login page screenshot
  console.log(`[00] Capturing Login (${BASE_URL}/login)...`);
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);
  await page.screenshot({ path: path.join(screenshotsDir, '00-login.png'), fullPage: false });
  await page.screenshot({ path: path.join(screenshotsDir, 'login.png'), fullPage: false });
  console.log('     [OK] 00-login.png');

  // 2. Authenticate as demo@demo.com / demo
  console.log(`Logging in as ${DEMO_EMAIL}...`);
  await page.fill('input[type="email"]', DEMO_EMAIL);
  await page.fill('input[type="password"]', DEMO_PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForSelector('[data-testid="app-sidebar"]', { timeout: 20000 });
  await settle(page, 2200);

  // 3. Capture every single page
  for (let i = 0; i < ROUTES.length; i++) {
    const item = ROUTES[i];
    const targetUrl = `${BASE_URL}${item.route}`;
    console.log(`[${String(i + 1).padStart(2, '0')}/${ROUTES.length}] ${item.label} (${item.route})...`);
    if (i > 0) {
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="app-sidebar"]', { timeout: 15000 }).catch(() => {});
      await settle(page, 1800);
    }
    await page.screenshot({ path: path.join(screenshotsDir, item.file), fullPage: false });
    console.log(`     [OK] ${item.file}`);
  }

  // 4. Also capture Settings -> Security / Roles & Permissions tab
  try {
    console.log('[26] Configuración — Seguridad, Roles & Permisos...');
    const secTab = page.locator('button', { hasText: /Seguridad|Roles|Security/i }).first();
    if (await secTab.isVisible({ timeout: 3000 })) {
      await secTab.click();
      await settle(page, 1500);
      await page.screenshot({ path: path.join(screenshotsDir, '26-settings-roles.png'), fullPage: false });
      console.log('     [OK] 26-settings-roles.png');
    }
  } catch (err) {
    console.warn('     [WARN] Could not capture 26-settings-roles.png:', err.message);
  }

  await browser.close();

  console.log('\n=======================================================');
  console.log(`Total API >=400 errors during full tour: ${failedRequests.length}`);
  if (failedRequests.length > 0) {
    for (const f of failedRequests) console.log('  !', f);
  }
  console.log('All screenshots saved in docs/assets/screenshots/');
  console.log('=======================================================');
})();
