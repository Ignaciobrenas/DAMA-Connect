<p align="center">
  <img src="client/public/assets/logos/dama-logo-color.png" alt="DAMA-Connect Logo" width="300" />
</p>

<h1 align="center">DAMA-Connect 🚀</h1>

<p align="center">
  <strong>CRM Modular Open-Source, Orquestador n8n & Hub de Conectores ERP/E-Commerce</strong>
</p>

<p align="center">
  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
  [![Node.js 20+](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
  [![TypeScript 5+](https://img.shields.io/badge/TypeScript-5.0+-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![PostgreSQL 15+](https://img.shields.io/badge/PostgreSQL-15+-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
  [![Demo Online](https://img.shields.io/badge/Demo%20Live-dama--connect.vercel.app-0F2D6B?logo=vercel&logoColor=white)](https://dama-connect.vercel.app)
</p>

DAMA-Connect es una plataforma de gestión empresarial e integración diseñada para ser rápida, segura y altamente personalizable. Ofrece un ecosistema modular completo que incluye CRM y ventas, Planificador Ágil y Kanban, Facturación Veri\*Factu, Gastos y P&L, Inventario y Logística, Recursos Humanos y Control Horario Harvest, Chat Omnicanal, Portal B2B, Cumplimiento RGPD, Orquestador n8n y conectores nativos para **a3ERP**, **Sage 200**, **PrestaShop**, **Shopify**, **WooCommerce** y **Odoo**.

---

## 🌐 Demo Online & Credenciales de Acceso

Prueba la aplicación en vivo desplegada sobre **Vercel + Supabase PostgreSQL**:

🔗 **URL de la Demo:** [https://dama-connect.vercel.app](https://dama-connect.vercel.app)

| Usuario | Correo Electrónico | Contraseña | Rol y Permisos |
| :--- | :--- | :--- | :--- |
| **Usuario Demo (Acceso Total)** | `demo@demo.com` | `demo` | **Administrador (`ADMIN`)** — Acceso completo a todos los módulos, vistas, conectores y panel de configuración (`95/95` permisos RBAC) |

> 💡 Con `demo@demo.com` / `demo` puedes entrar y recorrer todas las secciones de la plataforma sin restricciones.

---

## 📑 Índice
- [🌐 Demo Online & Credenciales de Acceso](#-demo-online--credenciales-de-acceso)
- [🎨 Identidad Visual y Logos](#-identidad-visual-y-logos)
- [📸 Tour Visual Completo (Todas las Páginas)](#-tour-visual-completo-todas-las-páginas)
- [🏢 Roles, Permisos y Multi-Organización](#-roles-permisos-y-multi-organización)
- [🛠️ Cómo Ejecutar y Configurar (Instalación Local)](#️-cómo-ejecutar-y-configurar-instalación-local)
- [🌍 Soporte Multi-idioma](#-soporte-multi-idioma)

---

## 🎨 Identidad Visual y Logos
DAMA-Connect posee un ecosistema de diseño corporativo y un conjunto de logos oficiales ubicados en `client/public/assets/logos/`:

| Versión a Color | Versión Oscura (Dark) | Versión Clara (White) | Monocromo |
| :---: | :---: | :---: | :---: |
| <img src="client/public/assets/logos/dama-logo-color.png" width="150" /> | <img src="client/public/assets/logos/dama-logo-dark.png" width="150" /> | <div style="background:#1e293b;padding:10px;border-radius:8px"><img src="client/public/assets/logos/dama-logo-white.png" width="150" /></div> | <img src="client/public/assets/logos/dama-logo-black.png" width="150" /> |
| **Símbolo Color:**<br><img src="client/public/assets/logos/dama-symbol-color.png" width="50" /> | **Símbolo Oscuro:**<br><img src="client/public/assets/logos/dama-symbol-dark.png" width="50" /> | **Símbolo Claro:**<br><div style="background:#1e293b;padding:10px;border-radius:8px"><img src="client/public/assets/logos/dama-symbol-white.png" width="50" /></div> | **Vertical Oscuro:**<br><img src="client/public/assets/logos/dama-logo-vertical-dark.png" width="100" /> |

---

## 📸 Tour Visual Completo (Todas las Páginas)

A continuación se muestran las capturas reales de **todas las pantallas de DAMA-Connect** (también disponibles en la [documentación oficial del Tour Visual](docs/docs/visual-tour.md)):

### 🔐 Acceso y Autenticación

#### 0. Inicio de Sesión (`/login`)
Autenticación por correo y contraseña, acceso con Google OAuth, selector de idioma, cambio de tema y enlaces al Portal B2B y Política de Privacidad RGPD.
> ![Inicio de Sesión](docs/assets/screenshots/00-login.png)

---

### 🧭 Principal & Agenda

#### 1. Panel Principal — Dashboard (`/`)
Centro de mando con métricas de ventas, rentabilidad, rendimiento del equipo, gráficos de evolución y accesos rápidos a los KPIs más importantes.
> ![Panel Principal](docs/assets/screenshots/01-dashboard.png)

#### 2. Calendario & Agenda (`/calendar`)
Agenda corporativa interactiva con vistas mensual, semanal y diaria para gestionar reuniones, eventos y recordatorios del equipo.
> ![Calendario](docs/assets/screenshots/02-calendar.png)

#### 3. Citas & Servicios (`/appointments`)
Planificación y gestión de citas de servicios con clientes, disponibilidad horaria y estados de confirmación.
> ![Citas y Servicios](docs/assets/screenshots/03-appointments.png)

#### 4. Mi Tiempo — Control Horario Harvest (`/my-time`)
Registro legal de la jornada laboral (RDL 8/2019), fichaje con persistencia exacta en servidor, pausas, registro de horas en tareas y exportación Excel/PDF.
> ![Mi Tiempo](docs/assets/screenshots/04-my-time.png)

#### 5. Logística & Paquetería Multi-Carrier (`/logistics`)
Seguimiento de envíos en tiempo real con 22 agencias integradas (MRW, SEUR, GLS, NACEX, DHL, Correos Express, FedEx, UPS…), comparador de tarifas y etiquetas PDF.
> ![Logística y Paquetería](docs/assets/screenshots/05-logistics.png)

---

### 💼 Gestión Comercial (CRM)

#### 6. Oportunidades & Pipeline de Ventas (`/pipeline`)
Gestión visual de oportunidades (Deals), cálculo ponderado de previsión de ingresos (Forecasting) y embudos comerciales en formato Kanban.
> ![Pipeline de Ventas](docs/assets/screenshots/06-pipeline.png)

#### 7. Directorio de Contactos & Leads (`/contacts`)
Base de datos centralizada de contactos con vista 360º, historial de comunicaciones y vinculación a empresas y oportunidades.
> ![Contactos](docs/assets/screenshots/07-contacts.png)

#### 8. Gestión de Empresas B2B (`/companies`)
Agrupación de contactos bajo cuentas corporativas B2B, NIF/CIF, facturación global e información fiscal y comercial detallada.
> ![Empresas](docs/assets/screenshots/08-companies.png)

#### 9. Puntos de Captura & Formularios de Leads (`/lead-capture`)
Generador de formularios y puntos de captura embebibles para incorporar leads entrantes directamente al CRM.
> ![Captura de Leads](docs/assets/screenshots/09-lead-capture.png)

---

### ⚙️ Operaciones, Finanzas & RRHH

#### 10. Facturación, Presupuestos & Veri\*Factu (`/invoicing`)
Creación, envío y descarga PDF de facturas, presupuestos, suscripciones y contratos, con cumplimiento Veri\*Factu AEAT y control de cobros.
> ![Facturación](docs/assets/screenshots/10-invoicing.png)

#### 11. Gastos, Compras & P&L (`/expenses`)
Control de gastos operativos, compras a proveedores, categorías contables y seguimiento de la cuenta de resultados (P&L).
> ![Gastos y P&L](docs/assets/screenshots/11-expenses.png)

#### 12. Inventario, Almacenes & Lotes FEFO (`/inventory`)
Control de stock multi-almacén en tiempo real, catálogo de productos, trazabilidad por lotes FEFO y alertas de reposición.
> ![Inventario](docs/assets/screenshots/12-inventory.png)

#### 13. Planificador Ágil — Proyectos & Tareas (`/agile`)
Gestión de proyectos corporativos con metodologías Agile/Scrum, estimación de esfuerzo y seguimiento del progreso.
> ![Planificador Ágil](docs/assets/screenshots/13-agile-planner.png)

#### 14. Planificador Kanban & Sprints (`/planner`)
Tableros Kanban colaborativos y vista de Sprints con columnas dinámicas, filtros por prioridad y sincronización inmediata en base de datos.
> ![Planificador Kanban y Sprints](docs/assets/screenshots/14-planner-board.png)

#### 15. Portal del Empleado & Nóminas (`/portal-empleado`)
Gestión de Recursos Humanos con historial oficial de fichajes, descarga de nóminas PDF, directorio de plantilla y sincronización ERP.
> ![Portal del Empleado](docs/assets/screenshots/15-employee-portal.png)

---

### 💬 Comunicación, Automatización & Conectores

#### 16. Mesa de Ayuda / Tickets Helpdesk (`/tickets`)
Gestión centralizada de incidencias y soporte técnico con prioridades, asignación de responsables y seguimiento de resolución.
> ![Tickets Helpdesk](docs/assets/screenshots/16-tickets.png)

#### 17. Omnicanal — WhatsApp & Chat Interno (`/omnichannel`)
Bandeja unificada de WhatsApp Meta Cloud API, correo electrónico de clientes y chat interno de equipo con plantillas rápidas.
> ![Chat Omnicanal](docs/assets/screenshots/17-omnichannel.png)

#### 18. Automatizaciones & Flujos de Trabajo (`/workflows`)
Motor de reglas *Si ocurre X → Ejecuta Y* en segundo plano para automatizar alertas, actualizaciones y webhooks a servicios externos.
> ![Automatizaciones](docs/assets/screenshots/18-workflows.png)

#### 19. Integraciones ERP, E-Commerce & n8n (`/integrations`)
Hub modular de conectores nativos para **a3ERP**, **Sage 200**, **PrestaShop**, **Shopify**, **WooCommerce**, **Odoo** y orquestador **n8n**.
> ![Integraciones](docs/assets/screenshots/19-integrations.png)

---

### 📊 Sistema, Analítica, Portal B2B, Legal & Configuración

#### 20. Informes BI & Analytics (`/reports`)
Generador de informes dinámicos con métricas de negocio y exportación de datos en PDF o CSV para auditorías internas.
> ![Informes y Analítica](docs/assets/screenshots/20-reports.png)

#### 21. BI & Analítica Ejecutiva (`/admin-bi`)
Telemetría del ecosistema completo: facturación global, usuarios activos, distribución de oportunidades, salud del servidor y auditoría.
> ![Admin BI](docs/assets/screenshots/21-admin-bi.png)

#### 22. Portal Autoservicio de Clientes B2B (`/portal`)
Área privada de clientes para consultar sus facturas desde PostgreSQL, descargar PDFs Veri\*Factu, abrir tickets y gestionar derechos RGPD.
> ![Portal de Clientes B2B](docs/assets/screenshots/22-client-portal.png)

#### 23. Privacidad, RGPD & Derechos ARCO+ (`/privacy`)
Centro auditable de cumplimiento RGPD / LOPD-GDD con política de privacidad, tabla de cookies, consentimientos, portabilidad JSON y solicitudes ARCO+.
> ![Privacidad y RGPD](docs/assets/screenshots/23-privacy.png)

#### 24. Preguntas Frecuentes & Centro de Ayuda (`/faq`)
Centro de documentación rápida y preguntas frecuentes con búsqueda instantánea y filtros por categoría.
> ![Preguntas Frecuentes](docs/assets/screenshots/24-faq.png)

#### 25. Configuración General & Perfil (`/settings`)
Personalización de perfil, barra lateral y widgets del dashboard, gestión de módulos activos, datos fiscales, diseño de documentos PDF y copias de seguridad.
> ![Configuración General](docs/assets/screenshots/25-settings.png)

#### 26. Seguridad, Roles & Permisos RBAC (`/settings`)
Configuración de seguridad, doble factor (2FA) y asignación granular de permisos de lectura, creación, edición, borrado y gestión en toda la organización.
> ![Roles y Permisos RBAC](docs/assets/screenshots/26-settings-roles.png)

---

## 🏢 Roles, Permisos y Multi-Organización

DAMA-Connect incluye control de acceso basado en roles (RBAC) y aislamiento de datos *Multi-tenant* por organización.

### Roles Existentes
1. **Administrador Principal:** Acceso completo a las organizaciones administradas y a todos los módulos del sistema.
2. **Admin:** Administrador de la organización actual. Tiene acceso a configuración, facturación, roles y a todos los recursos de su empresa.
3. **Manager / PM:** Gestiona equipos, visualiza leads y modifica flujos de trabajo y planificación de proyectos.
4. **Agent / Sales (Ventas):** Acceso a sus clientes (Leads), oportunidades (Deals) y tickets asignados.
5. **HR (Recursos Humanos):** Acceso al módulo de empleados, nóminas y validación de fichajes.
6. **Support / Tech:** Acceso a tickets de soporte, tableros técnicos e infraestructura.
7. **Client:** Acceso externo al portal de clientes B2B para consultar facturas y tickets.

### Configuración de Permisos
Los permisos se administran de forma granular desde **Configuración > Seguridad & Permisos RBAC**, definiendo capacidades de lectura (`read`), creación (`create`), edición (`update`), borrado (`delete`) y gestión (`manage`) sobre cada módulo.

---

## 🛠️ Cómo Ejecutar y Configurar (Instalación Local)

DAMA-Connect puede desplegarse gratis en la nube (**Vercel + Supabase PostgreSQL**) o ejecutarse localmente en tu propio servidor.

### 1. Prerrequisitos
- Node.js (v20 o superior)
- PostgreSQL (v15 o superior) local o en **Supabase**
- Redis (opcional)

### 2. Clonar el repositorio
```bash
git clone https://github.com/Ignaciobrenas/DAMA-Connect.git
cd DAMA-Connect
```

### 3. Instalar Dependencias
```bash
npm install
```

### 4. Configurar Variables de Entorno (.env)
Duplica los archivos de ejemplo en ambas carpetas:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Edita `server/.env` y configura `DATABASE_URL` apuntando a tu PostgreSQL local o a Supabase:
```env
DATABASE_URL=postgresql://usuario:contraseña@localhost:5432/dama_crm?schema=public
```

### 5. Base de Datos y Datos de Prueba
Genera el cliente Prisma, sincroniza el esquema y carga los datos demo:
```bash
cd server
npx prisma generate
npx prisma db push
npm run db:seed
```

Usuarios administradores creados automáticamente por el seed:
- **Demo acceso completo:** `demo@demo.com` / `demo`
- **Administrador:** `ignaciobrenas@gmail.com` / `1`

### 6. Arrancar la Aplicación
Para ejecutar el entorno de desarrollo con *Hot-Reload* (levanta frontend y backend simultáneamente):
```bash
npm run dev
```
*(En Windows también puedes hacer doble clic en `start-dama.bat` para arrancar backend y frontend de golpe.)*

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:4000/api
- **Documentación Swagger:** http://localhost:4000/api/docs

---

## 🌍 Soporte Multi-idioma

DAMA-Connect soporta de forma nativa 11 idiomas con sincronización inmediata mediante `i18next`: Español, Inglés, Francés, Alemán, Portugués, Italiano, Catalán, Árabe, Hebreo (RTL), Chino y Japonés.

<p align="center">
  <img src="client/public/assets/logos/dama-symbol-color.png" alt="DAMA-Connect Symbol" width="80" />
</p>
