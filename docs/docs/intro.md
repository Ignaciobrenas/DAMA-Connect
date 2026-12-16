# Introducción a DAMA-CRM 🚀

**DAMA-CRM** es una plataforma de Customer Relationship Management (CRM) diseñada bajo tres principios fundamentales:
1. **100% Self-Hosted o Cloud Gratuito:** Eres el dueño absoluto de tus datos, clientes y procesos, con despliegue gratuito directo en **Vercel + Supabase** o en tu propio servidor.
2. **Coste Cero en Licencias e Infraestructura (Zero-Cost):** Diseñado para operar tanto en la nube sin coste (Vercel + Supabase PostgreSQL) como en servidores ARM / hardware local.
3. **Modularidad Satelital:** Un núcleo ligero (Core) rodeado de módulos satélite desplegables bajo demanda (Ventas, Planificador Ágil, Facturación Veri*Factu, Inventario, Logística, RRHH, Omnicanal, Automatizaciones y Conectores ERP/E-Commerce).

---

## 🌐 Demo Online y Tour Visual

Puedes probar la plataforma en vivo desde **[https://dama-connect.vercel.app](https://dama-connect.vercel.app)** utilizando la cuenta demo con **todos los permisos habilitados**:

| Campo | Valor |
| :--- | :--- |
| **URL Demo** | `https://dama-connect.vercel.app` |
| **Correo electrónico** | `demo@demo.com` |
| **Contraseña** | `demo` |
| **Rol / Permisos** | `ADMIN` (Acceso total a todos los módulos y ajustes RBAC) |

📸 Explora las **27 pantallas completas** de la plataforma en el **[Tour Visual Completo](./visual-tour)**.

![Panel Principal de DAMA-Connect](../assets/screenshots/01-dashboard.png)

---

## Módulos Integrados

* 🏢 **Directorio Core:** Gestión unificada de empresas (`Company`) y contactos (`Contact`) con soporte multicanal.
* 🔐 **Seguridad Corporativa:** Autenticación JWT y doble factor (2FA) nativo enviando códigos OTP de 6 dígitos mediante Nodemailer y SMTP corporativo sin coste de SMS.
* 🛡️ **Control de Acceso Dinámico (RBAC):** Matriz granular en base de datos PostgreSQL para definir permisos por recurso y acción (`read`, `create`, `update`, `delete`, `manage`).
* 📊 **Embudo de Ventas (Pipeline):** Tableros Kanban interactivos con mutaciones optimizadas vía verbos `PATCH`.
* ⚡ **Planificador Ágil (Agile Planner):** Proyectos, sprints y tareas con estimaciones en puntos de historia y horas, complementado con la vista móvil de *Mis Tareas*.
* 🧾 **Facturación Mercantil:** Generación de presupuestos (`Quotes`) y facturas (`Invoices`) con motor interno de renderizado PDF nativo.
* 📦 **Integración UnoPIM:** Sincronización en tiempo real por webhooks entrantes y consistencia nocturna por barridos cron.
* 🤖 **Motor de Automatizaciones:** Disparadores configurables ("Si ocurre X → Ejecuta Y") en segundo plano.
* 💬 **Omnicanal WhatsApp Meta API:** Conector directo de webhooks de WhatsApp Business y correo para la línea de tiempo del cliente.
* 🌐 **Portal B2B Autoservicio:** Acceso seguro para que los clientes descarguen sus facturas en PDF sin requerir cuenta interna.
