<p align="center">
  <img src="client/public/assets/logos/dama-logo-color.png" alt="DAMA-Connect Logo" width="300" />
</p>

<h1 align="center">DAMA-Connect</h1>

<p align="center">
  <strong>Open-Source Modular CRM, n8n Orchestrator &amp; ERP/E-Commerce Sync Hub</strong>
</p>

<p align="center">
  <img src="docs/assets/icons/languages.svg" width="16" height="16" alt="Language" />
  &nbsp;<a href="README.md">Español</a> &nbsp;|&nbsp; <strong>English</strong>
</p>

<p align="center">
  <a href="https://github.com/Ignaciobrenas/DAMA-Connect/releases/tag/v0.2.0"><img src="https://img.shields.io/badge/Release-v0.2.0%20stable-16A34A?style=flat-square" alt="Release v0.2.0 stable" /></a>
  <a href="https://dama-connect.vercel.app"><img src="https://img.shields.io/badge/Live%20Demo-dama--connect.vercel.app-0F2D6B?style=flat-square&logo=vercel&logoColor=white" alt="Live Demo" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563EB?style=flat-square" alt="License MIT" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 20+" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.0%2B-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5+" /></a>
  <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-15%2B-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 15+" /></a>
</p>

DAMA-Connect is a fast, secure, and highly customizable open-source business management and integration platform. It delivers a full modular ecosystem covering Sales CRM, Agile & Kanban Planning, Veri\*Factu Invoicing, Expenses & P&L, Multi-Warehouse Inventory & Multi-Carrier Logistics, HR & Harvest Time Tracking, Omnichannel Chat, B2B Client Portal, GDPR Compliance, n8n Workflow Orchestration, and native connectors for **a3ERP**, **Sage 200**, **PrestaShop**, **Shopify**, **WooCommerce**, and **Odoo**.

---

## <img src="docs/assets/icons/globe.svg" width="20" height="20" alt="" /> Live Demo & Demo Credentials

Try the live platform immediately with zero setup, deployed on **Vercel + Supabase PostgreSQL**:

<p>
  <img src="docs/assets/icons/external-link.svg" width="16" height="16" alt="" />
  &nbsp;<strong>Live Demo URL:</strong> <a href="https://dama-connect.vercel.app"><strong>https://dama-connect.vercel.app</strong></a>
</p>

| <img src="docs/assets/icons/key-round.svg" width="15" height="15" alt="" /> Account | Email | Password | Role & Permissions |
| :--- | :--- | :--- | :--- |
| **Demo User (Full Access)** | `demo@demo.com` | `demo` | **Administrator (`ADMIN`)** — Unrestricted access to every module, view, connector, and RBAC settings panel (`95/95` RBAC permissions) |

> <img src="docs/assets/icons/circle-check.svg" width="15" height="15" alt="" /> **Ready to explore:** open [https://dama-connect.vercel.app](https://dama-connect.vercel.app) and sign in with `demo@demo.com` / `demo` to inspect every module populated with realistic data.

---

## <img src="docs/assets/icons/list.svg" width="20" height="20" alt="" /> Table of Contents

- [Live Demo & Demo Credentials](#live-demo--demo-credentials)
- [Visual Identity & Official Logos](#visual-identity--official-logos)
- [Complete Visual Tour (All Pages)](#complete-visual-tour-all-pages)
- [Roles, Permissions & Multi-Organization](#roles-permissions--multi-organization)
- [Local Installation & Deployment](#local-installation--deployment)
- [Multi-Language Support](#multi-language-support)

---

## <img src="docs/assets/icons/palette.svg" width="20" height="20" alt="" /> Visual Identity & Official Logos

DAMA-Connect uses a cohesive enterprise design system powered by **Lucide** vector icons and immutable brand assets located in `client/public/assets/logos/`:

| Color Version | Dark Version | White Version | Monochrome |
| :---: | :---: | :---: | :---: |
| <img src="client/public/assets/logos/dama-logo-color.png" width="150" alt="Color logo" /> | <img src="client/public/assets/logos/dama-logo-dark.png" width="150" alt="Dark logo" /> | <div style="background:#1e293b;padding:10px;border-radius:8px"><img src="client/public/assets/logos/dama-logo-white.png" width="150" alt="White logo" /></div> | <img src="client/public/assets/logos/dama-logo-black.png" width="150" alt="Black logo" /> |
| **Color Symbol:**<br><img src="client/public/assets/logos/dama-symbol-color.png" width="50" alt="Color symbol" /> | **Dark Symbol:**<br><img src="client/public/assets/logos/dama-symbol-dark.png" width="50" alt="Dark symbol" /> | **White Symbol:**<br><div style="background:#1e293b;padding:10px;border-radius:8px"><img src="client/public/assets/logos/dama-symbol-white.png" width="50" alt="White symbol" /></div> | **Vertical Dark:**<br><img src="client/public/assets/logos/dama-logo-vertical-dark.png" width="100" alt="Vertical logo" /> |

---

## <img src="docs/assets/icons/camera.svg" width="20" height="20" alt="" /> Complete Visual Tour (All Pages)

Real screenshots captured directly from the live production deployment ([https://dama-connect.vercel.app](https://dama-connect.vercel.app)) authenticated as `demo@demo.com`. Also available in the [official Visual Tour documentation](docs/docs/visual-tour.md).

### <img src="docs/assets/icons/lock.svg" width="18" height="18" alt="" /> Access & Authentication

#### 0. <img src="docs/assets/icons/lock.svg" width="16" height="16" alt="" /> Sign In (`/login`)
Email/password authentication, Google OAuth2 sign-in, language switcher, light/dark theme toggle, and direct access to the B2B Client Portal and GDPR Privacy Center.
> ![Sign In](docs/assets/screenshots/00-login.png)

---

### <img src="docs/assets/icons/compass.svg" width="18" height="18" alt="" /> Core & Schedule

#### 1. <img src="docs/assets/icons/layout-dashboard.svg" width="16" height="16" alt="" /> Executive Dashboard (`/`)
Command center featuring real-time sales metrics, revenue trends, team performance, interactive BI charts, and quick shortcuts to key KPIs.
> ![Dashboard](docs/assets/screenshots/01-dashboard.png)

#### 2. <img src="docs/assets/icons/calendar.svg" width="16" height="16" alt="" /> Calendar & Schedule (`/calendar`)
Interactive corporate calendar with monthly, weekly, and daily views for managing meetings, client events, and team reminders.
> ![Calendar](docs/assets/screenshots/02-calendar.png)

#### 3. <img src="docs/assets/icons/calendar-check.svg" width="16" height="16" alt="" /> Appointments & Services (`/appointments`)
Service booking and appointment management with time-slot availability, client scheduling, and confirmation statuses.
> ![Appointments](docs/assets/screenshots/03-appointments.png)

#### 4. <img src="docs/assets/icons/clock.svg" width="16" height="16" alt="" /> My Time — Harvest Time Tracking (`/my-time`)
Server-persisted work-shift clock-in/out compliant with statutory timekeeping, pause/resume tracking, task work logs, and Excel/PDF export.
> ![My Time](docs/assets/screenshots/04-my-time.png)

#### 5. <img src="docs/assets/icons/truck.svg" width="16" height="16" alt="" /> Multi-Carrier Logistics & Shipping (`/logistics`)
Real-time parcel tracking across 22 integrated carriers (MRW, SEUR, GLS, NACEX, DHL, Correos Express, FedEx, UPS, etc.), rate comparison, and PDF shipping labels.
> ![Logistics](docs/assets/screenshots/05-logistics.png)

---

### <img src="docs/assets/icons/briefcase.svg" width="18" height="18" alt="" /> Commercial CRM

#### 6. <img src="docs/assets/icons/trending-up.svg" width="16" height="16" alt="" /> Sales Pipeline & Deals (`/pipeline`)
Visual Kanban deal pipeline with weighted revenue forecasting, customizable stages, quick value filters, and Excel/PDF export.
> ![Sales Pipeline](docs/assets/screenshots/06-pipeline.png)

#### 7. <img src="docs/assets/icons/users.svg" width="16" height="16" alt="" /> Contacts & Leads Directory (`/contacts`)
Centralized 360-degree contact directory linking communication history, lead stages, parent companies, and active opportunities.
> ![Contacts](docs/assets/screenshots/07-contacts.png)

#### 8. <img src="docs/assets/icons/building-2.svg" width="16" height="16" alt="" /> Companies & B2B Accounts (`/companies`)
Corporate B2B account management with tax IDs, industry classification, billing summaries, and associated contacts.
> ![Companies](docs/assets/screenshots/08-companies.png)

#### 9. <img src="docs/assets/icons/magnet.svg" width="16" height="16" alt="" /> Lead Capture & Embeddable Forms (`/lead-capture`)
Form builder and capture endpoints to route inbound website leads directly into the CRM pipeline.
> ![Lead Capture](docs/assets/screenshots/09-lead-capture.png)

---

### <img src="docs/assets/icons/settings.svg" width="18" height="18" alt="" /> Operations, Finance & HR

#### 10. <img src="docs/assets/icons/file-text.svg" width="16" height="16" alt="" /> Invoicing, Quotes & Veri\*Factu (`/invoicing`)
Invoice, quote, subscription, and contract lifecycle management with AEAT Veri\*Factu compliance, receivables tracking, and native PDF rendering.
> ![Invoicing](docs/assets/screenshots/10-invoicing.png)

#### 11. <img src="docs/assets/icons/receipt.svg" width="16" height="16" alt="" /> Expenses, Purchases & P&L (`/expenses`)
Operating expense tracking, vendor bills, accounting categories, and real-time Profit & Loss (P&L) monitoring.
> ![Expenses](docs/assets/screenshots/11-expenses.png)

#### 12. <img src="docs/assets/icons/package.svg" width="16" height="16" alt="" /> Inventory, Warehouses & FEFO Lots (`/inventory`)
Real-time multi-warehouse stock control, product catalog, FEFO batch traceability, and automated restock alerts.
> ![Inventory](docs/assets/screenshots/12-inventory.png)

#### 13. <img src="docs/assets/icons/folder-kanban.svg" width="16" height="16" alt="" /> Agile Planner — Projects & Tasks (`/agile`)
Corporate project delivery using Agile/Scrum workflows, effort estimation, assignees, and milestone tracking.
> ![Agile Planner](docs/assets/screenshots/13-agile-planner.png)

#### 14. <img src="docs/assets/icons/kanban.svg" width="16" height="16" alt="" /> Kanban Board & Sprints (`/planner`)
Collaborative Kanban boards and Sprint management with configurable columns, priority filters, and instant database persistence.
> ![Planner Board](docs/assets/screenshots/14-planner-board.png)

#### 15. <img src="docs/assets/icons/user-check.svg" width="16" height="16" alt="" /> Employee Portal & Payroll (`/portal-empleado`)
Human Resources hub featuring statutory shift history, PDF payslip downloads, staff directory, and ERP attendance sync.
> ![Employee Portal](docs/assets/screenshots/15-employee-portal.png)

---

### <img src="docs/assets/icons/message-square.svg" width="18" height="18" alt="" /> Communication, Automation & Connectors

#### 16. <img src="docs/assets/icons/life-buoy.svg" width="16" height="16" alt="" /> Helpdesk & Support Tickets (`/tickets`)
Centralized ticket desk with SLA priorities, agent assignments, internal notes, and full resolution history.
> ![Helpdesk Tickets](docs/assets/screenshots/16-tickets.png)

#### 17. <img src="docs/assets/icons/message-square.svg" width="16" height="16" alt="" /> Omnichannel — WhatsApp & Team Chat (`/omnichannel`)
Unified inbox combining WhatsApp Meta Cloud API, customer email threads, and internal team messaging with quick-reply templates.
> ![Omnichannel Chat](docs/assets/screenshots/17-omnichannel.png)

#### 18. <img src="docs/assets/icons/workflow.svg" width="16" height="16" alt="" /> Workflows & Automations (`/workflows`)
Background *If-This-Then-That* rule engine automating notifications, record updates, and outbound webhooks with execution logs.
> ![Workflows](docs/assets/screenshots/18-workflows.png)

#### 19. <img src="docs/assets/icons/plug.svg" width="16" height="16" alt="" /> ERP, E-Commerce & n8n Integrations (`/integrations`)
Modular connector hub supporting **a3ERP**, **Sage 200**, **PrestaShop**, **Shopify**, **WooCommerce**, **Odoo**, and the **n8n** orchestrator with declarative field mapping.
> ![Integrations](docs/assets/screenshots/19-integrations.png)

---

### <img src="docs/assets/icons/chart-column.svg" width="18" height="18" alt="" /> System, Analytics, B2B Portal, Legal & Settings

#### 20. <img src="docs/assets/icons/chart-column.svg" width="16" height="16" alt="" /> BI Reports & Analytics (`/reports`)
Dynamic operational and financial report builder with visual charts and PDF/CSV export for audits.
> ![Reports](docs/assets/screenshots/20-reports.png)

#### 21. <img src="docs/assets/icons/activity.svg" width="16" height="16" alt="" /> Executive Admin BI (`/admin-bi`)
Full-ecosystem telemetry displaying global revenue, active users, opportunity distribution, server health, and audit logs.
> ![Admin BI](docs/assets/screenshots/21-admin-bi.png)

#### 22. <img src="docs/assets/icons/store.svg" width="16" height="16" alt="" /> B2B Self-Service Client Portal (`/portal`)
Private customer area to review PostgreSQL invoices, download Veri\*Factu PDFs, submit support tickets, and exercise GDPR rights.
> ![Client Portal](docs/assets/screenshots/22-client-portal.png)

#### 23. <img src="docs/assets/icons/shield-check.svg" width="16" height="16" alt="" /> Privacy Center & GDPR Compliance (`/privacy`)
Auditable GDPR compliance workspace with legal disclosures, cookie inventory, opt-in/opt-out consent management, JSON data portability, and ARCO+ requests.
> ![Privacy & GDPR](docs/assets/screenshots/23-privacy.png)

#### 24. <img src="docs/assets/icons/circle-help.svg" width="16" height="16" alt="" /> FAQ & Help Center (`/faq`)
Searchable knowledge base categorized across platform modules, connectors, security, invoicing, and customization.
> ![FAQ](docs/assets/screenshots/24-faq.png)

#### 25. <img src="docs/assets/icons/sliders-horizontal.svg" width="16" height="16" alt="" /> General Settings & Profile (`/settings`)
Workspace configuration covering user profile, sidebar & dashboard widget customization, active modules, corporate branding, PDF studio, and backups.
> ![General Settings](docs/assets/screenshots/25-settings.png)

#### 26. <img src="docs/assets/icons/shield-check.svg" width="16" height="16" alt="" /> Security, Roles & RBAC Permissions (`/settings`)
Two-factor authentication (2FA) management and granular role-based permission matrix (`read`, `create`, `update`, `delete`, `manage`) across every organization resource.
> ![RBAC Settings](docs/assets/screenshots/26-settings-roles.png)

---

## <img src="docs/assets/icons/shield-check.svg" width="20" height="20" alt="" /> Roles, Permissions & Multi-Organization

DAMA-Connect provides database-backed Role-Based Access Control (RBAC) and strict *Multi-tenant* data isolation per organization.

### Built-in Roles
1. **Lead Administrator:** Full access across managed organizations and all system modules.
2. **Admin:** Organization administrator with access to workspace configuration, invoicing, roles, and all company records.
3. **Manager / PM:** Manages teams, oversees leads, and orchestrates project workflows and sprints.
4. **Agent / Sales:** Manages assigned leads, sales deals, and customer tickets.
5. **HR (Human Resources):** Access to employee directory, payroll documents, and shift validation.
6. **Support / Tech:** Access to helpdesk tickets, technical boards, and operations.
7. **Client:** External self-service access to the B2B Client Portal for invoices and support requests.

### Permission Matrix
Permissions are configured granularly under **Settings > Security & RBAC Permissions**, defining `read`, `create`, `update`, `delete`, and `manage` scopes per entity.

---

## <img src="docs/assets/icons/terminal.svg" width="20" height="20" alt="" /> Local Installation & Deployment

DAMA-Connect can be deployed for free in the cloud (**Vercel + Supabase PostgreSQL**) or self-hosted locally.

### 1. Prerequisites
- Node.js (v20 or higher)
- PostgreSQL (v15 or higher) locally or via **Supabase**
- Redis (optional)

### 2. Clone the Repository
```bash
git clone https://github.com/Ignaciobrenas/DAMA-Connect.git
cd DAMA-Connect
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Configure Environment Variables (.env)
Copy the example environment files in both workspaces:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Update `DATABASE_URL` in `server/.env` to point to your local PostgreSQL or Supabase instance:
```env
DATABASE_URL=postgresql://user:password@localhost:5432/dama_crm?schema=public
```

### 5. Database Schema & Demo Seed
Generate the Prisma client, push the schema, and seed the demo dataset:
```bash
cd server
npx prisma generate
npx prisma db push
npm run db:seed
```

Full-access demo account created automatically by the seed:
- **Email:** `demo@demo.com`
- **Password:** `demo`

### 6. Start the Application
Launch both backend and frontend concurrently with hot-reload:
```bash
npm run dev
```
*(On Windows, you can also double-click `start-dama.bat` to launch backend and frontend together.)*

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:4000/api
- **Swagger API Docs:** http://localhost:4000/api/docs

---

## <img src="docs/assets/icons/languages.svg" width="20" height="20" alt="" /> Multi-Language Support

DAMA-Connect natively supports 11 synchronized locales powered by `i18next`: Spanish, English, French, German, Portuguese, Italian, Catalan, Arabic, Hebrew (RTL), Chinese, and Japanese.

<p align="center">
  <img src="client/public/assets/logos/dama-symbol-color.png" alt="DAMA-Connect Symbol" width="80" />
</p>
