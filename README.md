<p align="center">
  <img src="client/public/assets/logos/dama-logo-color.png" alt="DAMA-Connect Logo" width="300" />
</p>

<h1 align="center">DAMA-Connect</h1>

<p align="center">
  <strong>CRM Modular Open-Source, Orquestador n8n &amp; Hub de Conectores ERP/E-Commerce</strong>
</p>

<p align="center">
  <img src="docs/assets/icons/languages.svg" width="16" height="16" alt="Idioma" />
  &nbsp;<strong>Español</strong> &nbsp;|&nbsp; <a href="README.en.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/Ignaciobrenas/DAMA-Connect/releases/tag/v0.2.0"><img src="https://img.shields.io/badge/Release-v0.2.0%20stable-16A34A?style=flat-square" alt="Release v0.2.0 stable" /></a>
  <a href="https://dama-connect.vercel.app"><img src="https://img.shields.io/badge/Demo%20Online-dama--connect.vercel.app-0F2D6B?style=flat-square&logo=vercel&logoColor=white" alt="Demo Online" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563EB?style=flat-square" alt="License MIT" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 20+" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.0%2B-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5+" /></a>
  <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-15%2B-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 15+" /></a>
</p>

DAMA-Connect es una plataforma de gestión empresarial e integración diseñada para ser rápida, segura y altamente personalizable. Ofrece un ecosistema modular completo que integra CRM y ventas, Planificador Ágil y Kanban, Facturación Veri\*Factu, Gastos y P&L, Inventario y Logística Multi-Carrier, Recursos Humanos y Control Horario Harvest, Chat Omnicanal, Portal B2B, Cumplimiento RGPD, Orquestador n8n y conectores nativos para **a3ERP**, **Sage 200**, **PrestaShop**, **Shopify**, **WooCommerce** y **Odoo**.

---

## <img src="docs/assets/icons/globe.svg" width="20" height="20" alt="" /> Demo Online y Credenciales de Acceso

Prueba la plataforma en vivo sin instalación, desplegada sobre **Vercel + Supabase PostgreSQL**:

<p>
  <img src="docs/assets/icons/external-link.svg" width="16" height="16" alt="" />
  &nbsp;<strong>Enlace a la Demo en Vivo:</strong> <a href="https://dama-connect.vercel.app"><strong>https://dama-connect.vercel.app</strong></a>
</p>

| <img src="docs/assets/icons/key-round.svg" width="15" height="15" alt="" /> Usuario | Correo Electrónico | Contraseña | Rol y Permisos |
| :--- | :--- | :--- | :--- |
| **Usuario Demo (Acceso Total)** | `demo@demo.com` | `demo` | **Administrador (`ADMIN`)** — Acceso completo a todos los módulos, vistas, conectores y panel de configuración (`95/95` permisos RBAC) |

> <img src="docs/assets/icons/circle-check.svg" width="15" height="15" alt="" /> **Listo para probar:** inicia sesión en [https://dama-connect.vercel.app](https://dama-connect.vercel.app) con `demo@demo.com` y contraseña `demo` para explorar todas las funcionalidades con datos reales sin restricciones.

---

## <img src="docs/assets/icons/list.svg" width="20" height="20" alt="" /> Índice

- [Demo Online y Credenciales de Acceso](#demo-online-y-credenciales-de-acceso)
- [Identidad Visual y Logos](#identidad-visual-y-logos)
- [Tour Visual Completo (Todas las Páginas)](#tour-visual-completo-todas-las-páginas)
- [Roles, Permisos y Multi-Organización](#roles-permisos-y-multi-organización)
- [Instalación Local y Despliegue](#instalación-local-y-despliegue)
- [Soporte Multi-idioma](#soporte-multi-idioma)

---

## <img src="docs/assets/icons/palette.svg" width="20" height="20" alt="" /> Identidad Visual y Logos

DAMA-Connect mantiene un sistema de diseño corporativo unificado con iconografía **Lucide** y logotipos oficiales inmutables ubicados en `client/public/assets/logos/`:

| Versión a Color | Versión Oscura (Dark) | Versión Clara (White) | Monocromo |
| :---: | :---: | :---: | :---: |
| <img src="client/public/assets/logos/dama-logo-color.png" width="150" alt="Logo color" /> | <img src="client/public/assets/logos/dama-logo-dark.png" width="150" alt="Logo oscuro" /> | <div style="background:#1e293b;padding:10px;border-radius:8px"><img src="client/public/assets/logos/dama-logo-white.png" width="150" alt="Logo blanco" /></div> | <img src="client/public/assets/logos/dama-logo-black.png" width="150" alt="Logo negro" /> |
| **Símbolo Color:**<br><img src="client/public/assets/logos/dama-symbol-color.png" width="50" alt="Símbolo color" /> | **Símbolo Oscuro:**<br><img src="client/public/assets/logos/dama-symbol-dark.png" width="50" alt="Símbolo oscuro" /> | **Símbolo Claro:**<br><div style="background:#1e293b;padding:10px;border-radius:8px"><img src="client/public/assets/logos/dama-symbol-white.png" width="50" alt="Símbolo blanco" /></div> | **Vertical Oscuro:**<br><img src="client/public/assets/logos/dama-logo-vertical-dark.png" width="100" alt="Logo vertical" /> |

---

## <img src="docs/assets/icons/camera.svg" width="20" height="20" alt="" /> Tour Visual Completo (Todas las Páginas)

Capturas reales tomadas directamente del entorno en producción ([https://dama-connect.vercel.app](https://dama-connect.vercel.app)) con el usuario `demo@demo.com`. También disponibles en la [documentación oficial del Tour Visual](docs/docs/visual-tour.md).

### <img src="docs/assets/icons/lock.svg" width="18" height="18" alt="" /> Acceso y Autenticación

#### 0. <img src="docs/assets/icons/lock.svg" width="16" height="16" alt="" /> Inicio de Sesión (`/login`)
Autenticación por correo y contraseña, acceso con Google OAuth, selector de idioma, cambio de tema y enlaces directos al Portal B2B y Política de Privacidad RGPD.
> ![Inicio de Sesión](docs/assets/screenshots/00-login.png)

---

### <img src="docs/assets/icons/compass.svg" width="18" height="18" alt="" /> Principal y Agenda

#### 1. <img src="docs/assets/icons/layout-dashboard.svg" width="16" height="16" alt="" /> Panel Principal — Dashboard (`/`)
Centro de mando con métricas de ventas, rentabilidad, rendimiento del equipo, gráficos de evolución y accesos rápidos a los KPIs más relevantes.
> ![Panel Principal](docs/assets/screenshots/01-dashboard.png)

#### 2. <img src="docs/assets/icons/calendar.svg" width="16" height="16" alt="" /> Calendario y Agenda (`/calendar`)
Agenda corporativa interactiva con vistas mensual, semanal y diaria para gestionar reuniones, eventos y recordatorios del equipo.
> ![Calendario](docs/assets/screenshots/02-calendar.png)

#### 3. <img src="docs/assets/icons/calendar-check.svg" width="16" height="16" alt="" /> Citas y Servicios (`/appointments`)
Planificación y gestión de citas de servicios con clientes, disponibilidad horaria y estados de confirmación.
> ![Citas y Servicios](docs/assets/screenshots/03-appointments.png)

#### 4. <img src="docs/assets/icons/clock.svg" width="16" height="16" alt="" /> Mi Tiempo — Control Horario Harvest (`/my-time`)
Registro legal de la jornada laboral (RDL 8/2019), fichaje con persistencia exacta en servidor, pausas, imputación de horas en tareas y exportación Excel/PDF.
> ![Mi Tiempo](docs/assets/screenshots/04-my-time.png)

#### 5. <img src="docs/assets/icons/truck.svg" width="16" height="16" alt="" /> Logística y Paquetería Multi-Carrier (`/logistics`)
Seguimiento de envíos en tiempo real con 22 agencias integradas (MRW, SEUR, GLS, NACEX, DHL, Correos Express, FedEx, UPS…), comparador de tarifas y etiquetas PDF.
> ![Logística y Paquetería](docs/assets/screenshots/05-logistics.png)

---

### <img src="docs/assets/icons/briefcase.svg" width="18" height="18" alt="" /> Gestión Comercial (CRM)

#### 6. <img src="docs/assets/icons/trending-up.svg" width="16" height="16" alt="" /> Oportunidades y Pipeline de Ventas (`/pipeline`)
Gestión visual de oportunidades (Deals), cálculo ponderado de previsión de ingresos (Forecasting) y embudos comerciales en formato Kanban.
> ![Pipeline de Ventas](docs/assets/screenshots/06-pipeline.png)

#### 7. <img src="docs/assets/icons/users.svg" width="16" height="16" alt="" /> Directorio de Contactos y Leads (`/contacts`)
Base de datos centralizada de contactos con vista 360º, historial de comunicaciones y vinculación a empresas y oportunidades.
> ![Contactos](docs/assets/screenshots/07-contacts.png)

#### 8. <img src="docs/assets/icons/building-2.svg" width="16" height="16" alt="" /> Gestión de Empresas B2B (`/companies`)
Agrupación de contactos bajo cuentas corporativas B2B, NIF/CIF, facturación global e información fiscal y comercial detallada.
> ![Empresas](docs/assets/screenshots/08-companies.png)

#### 9. <img src="docs/assets/icons/magnet.svg" width="16" height="16" alt="" /> Puntos de Captura y Formularios de Leads (`/lead-capture`)
Generador de formularios y puntos de captura embebibles para incorporar leads entrantes directamente al CRM.
> ![Captura de Leads](docs/assets/screenshots/09-lead-capture.png)

---

### <img src="docs/assets/icons/settings.svg" width="18" height="18" alt="" /> Operaciones, Finanzas y RRHH

#### 10. <img src="docs/assets/icons/file-text.svg" width="16" height="16" alt="" /> Facturación, Presupuestos y Veri\*Factu (`/invoicing`)
Creación, envío y descarga PDF de facturas, presupuestos, suscripciones y contratos, con cumplimiento Veri\*Factu AEAT y control de cobros.
> ![Facturación](docs/assets/screenshots/10-invoicing.png)

#### 11. <img src="docs/assets/icons/receipt.svg" width="16" height="16" alt="" /> Gastos, Compras y P&L (`/expenses`)
Control de gastos operativos, compras a proveedores, categorías contables y seguimiento de la cuenta de resultados (P&L).
> ![Gastos y P&L](docs/assets/screenshots/11-expenses.png)

#### 12. <img src="docs/assets/icons/package.svg" width="16" height="16" alt="" /> Inventario, Almacenes y Lotes FEFO (`/inventory`)
Control de stock multi-almacén en tiempo real, catálogo de productos, trazabilidad por lotes FEFO y alertas de reposición.
> ![Inventario](docs/assets/screenshots/12-inventory.png)

#### 13. <img src="docs/assets/icons/folder-kanban.svg" width="16" height="16" alt="" /> Planificador Ágil — Proyectos y Tareas (`/agile`)
Gestión de proyectos corporativos con metodologías Agile/Scrum, estimación de esfuerzo y seguimiento del progreso.
> ![Planificador Ágil](docs/assets/screenshots/13-agile-planner.png)

#### 14. <img src="docs/assets/icons/kanban.svg" width="16" height="16" alt="" /> Planificador Kanban y Sprints (`/planner`)
Tableros Kanban colaborativos y vista de Sprints con columnas dinámicas, filtros por prioridad y sincronización inmediata en base de datos.
> ![Planificador Kanban y Sprints](docs/assets/screenshots/14-planner-board.png)

#### 15. <img src="docs/assets/icons/user-check.svg" width="16" height="16" alt="" /> Portal del Empleado y Nóminas (`/portal-empleado`)
Gestión de Recursos Humanos con historial oficial de fichajes, descarga de nóminas PDF, directorio de plantilla y sincronización ERP.
> ![Portal del Empleado](docs/assets/screenshots/15-employee-portal.png)

---

### <img src="docs/assets/icons/message-square.svg" width="18" height="18" alt="" /> Comunicación, Automatización y Conectores

#### 16. <img src="docs/assets/icons/life-buoy.svg" width="16" height="16" alt="" /> Mesa de Ayuda / Tickets Helpdesk (`/tickets`)
Gestión centralizada de incidencias y soporte técnico con prioridades, asignación de responsables y seguimiento de resolución.
> ![Tickets Helpdesk](docs/assets/screenshots/16-tickets.png)

#### 17. <img src="docs/assets/icons/message-square.svg" width="16" height="16" alt="" /> Omnicanal — WhatsApp y Chat Interno (`/omnichannel`)
Bandeja unificada de WhatsApp Meta Cloud API, correo electrónico de clientes y chat interno de equipo con plantillas rápidas.
> ![Chat Omnicanal](docs/assets/screenshots/17-omnichannel.png)

#### 18. <img src="docs/assets/icons/workflow.svg" width="16" height="16" alt="" /> Automatizaciones y Flujos de Trabajo (`/workflows`)
Motor de reglas *Si ocurre X → Ejecuta Y* en segundo plano para automatizar alertas, actualizaciones y webhooks a servicios externos.
> ![Automatizaciones](docs/assets/screenshots/18-workflows.png)

#### 19. <img src="docs/assets/icons/plug.svg" width="16" height="16" alt="" /> Integraciones ERP, E-Commerce y n8n (`/integrations`)
Hub modular de conectores nativos para **a3ERP**, **Sage 200**, **PrestaShop**, **Shopify**, **WooCommerce**, **Odoo** y orquestador **n8n**.
> ![Integraciones](docs/assets/screenshots/19-integrations.png)

---

### <img src="docs/assets/icons/chart-column.svg" width="18" height="18" alt="" /> Sistema, Analítica, Portal B2B, Legal y Configuración

#### 20. <img src="docs/assets/icons/chart-column.svg" width="16" height="16" alt="" /> Informes BI y Analytics (`/reports`)
Generador de informes dinámicos con métricas de negocio y exportación de datos en PDF o CSV para auditorías internas.
> ![Informes y Analítica](docs/assets/screenshots/20-reports.png)

#### 21. <img src="docs/assets/icons/activity.svg" width="16" height="16" alt="" /> BI y Analítica Ejecutiva (`/admin-bi`)
Telemetría del ecosistema completo: facturación global, usuarios activos, distribución de oportunidades, salud del servidor y auditoría.
> ![Admin BI](docs/assets/screenshots/21-admin-bi.png)

#### 22. <img src="docs/assets/icons/store.svg" width="16" height="16" alt="" /> Portal Autoservicio de Clientes B2B (`/portal`)
Área privada de clientes para consultar sus facturas desde PostgreSQL, descargar PDFs Veri\*Factu, abrir tickets y gestionar derechos RGPD.
> ![Portal de Clientes B2B](docs/assets/screenshots/22-client-portal.png)

#### 23. <img src="docs/assets/icons/shield-check.svg" width="16" height="16" alt="" /> Privacidad, RGPD y Derechos ARCO+ (`/privacy`)
Centro auditable de cumplimiento RGPD / LOPD-GDD con política de privacidad, tabla de cookies, consentimientos, portabilidad JSON y solicitudes ARCO+.
> ![Privacidad y RGPD](docs/assets/screenshots/23-privacy.png)

#### 24. <img src="docs/assets/icons/circle-help.svg" width="16" height="16" alt="" /> Preguntas Frecuentes y Centro de Ayuda (`/faq`)
Centro de documentación rápida y preguntas frecuentes con búsqueda instantánea y filtros por categoría.
> ![Preguntas Frecuentes](docs/assets/screenshots/24-faq.png)

#### 25. <img src="docs/assets/icons/sliders-horizontal.svg" width="16" height="16" alt="" /> Configuración General y Perfil (`/settings`)
Personalización de perfil, barra lateral y widgets del dashboard, gestión de módulos activos, datos fiscales, diseño de documentos PDF y copias de seguridad.
> ![Configuración General](docs/assets/screenshots/25-settings.png)

#### 26. <img src="docs/assets/icons/shield-check.svg" width="16" height="16" alt="" /> Seguridad, Roles y Permisos RBAC (`/settings`)
Configuración de seguridad, doble factor (2FA) y asignación granular de permisos de lectura, creación, edición, borrado y gestión en toda la organización.
> ![Roles y Permisos RBAC](docs/assets/screenshots/26-settings-roles.png)

---

## <img src="docs/assets/icons/shield-check.svg" width="20" height="20" alt="" /> Roles, Permisos y Multi-Organización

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

## <img src="docs/assets/icons/terminal.svg" width="20" height="20" alt="" /> Instalación Local y Despliegue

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

Cuenta demo con todos los permisos creada automáticamente por el seed:
- **Correo electrónico:** `demo@demo.com`
- **Contraseña:** `demo`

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

## <img src="docs/assets/icons/languages.svg" width="20" height="20" alt="" /> Soporte Multi-idioma

DAMA-Connect soporta de forma nativa 11 idiomas con sincronización inmediata mediante `i18next`: Español, Inglés, Francés, Alemán, Portugués, Italiano, Catalán, Árabe, Hebreo (RTL), Chino y Japonés.

<p align="center">
  <img src="client/public/assets/logos/dama-symbol-color.png" alt="DAMA-Connect Symbol" width="80" />
</p>
