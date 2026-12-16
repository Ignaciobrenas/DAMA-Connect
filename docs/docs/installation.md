# Guía de Instalación y Puesta en Marcha 🛠️

DAMA-CRM puede desplegarse en menos de 2 minutos mediante Docker Compose o ejecutarse de forma desacoplada para desarrollo local.

---

## 🐳 Opción 1: Despliegue con Docker Compose (Recomendado)

### Requisitos Previos
* Docker 24+ y Docker Compose v2+.
* Puertos 80, 443, 3000, 4000 y 5432 disponibles.

```bash
# 1. Clonar el repositorio
git clone <tu-repositorio> dama-crm
cd dama-crm

# 2. Copiar plantilla de variables de entorno
cp .env.example .env

# 3. Arrancar todos los servicios con un solo comando
docker compose up -d --build
```

### Servicios Desplegados
* **Frontend Web:** `http://localhost:3000`
* **API Backend Core:** `http://localhost:4000`
* **Traefik Reverse Proxy:** `http://localhost:80` (Dashboard en `:8080`)
* **Base de Datos PostgreSQL 15:** Interno en contenedor `crm-db:5432`
* **Broker Redis:** Interno en contenedor `crm-redis:6379`

---

## 💻 Opción 2: Instalación para Desarrollo Local

```bash
# 1. Instalar dependencias en raíz, servidor y cliente
npm install

# 2. Generar el cliente Prisma y poblar la base de datos demo
cd server
npx prisma generate
npx prisma db push
npm run db:seed

# 3. Arrancar Backend + Frontend simultáneamente desde la raíz
cd ..
npm run dev
```

*(En Windows también puedes ejecutar directamente `start-dama.bat` para levantar servidor y cliente con un solo clic.)*

---

## 🔑 Credenciales Demo Iniciales

| Rol | Correo Electrónico | Contraseña | Acceso |
| :--- | :--- | :--- | :--- |
| **Demo Completo (Administrador)** | `demo@demo.com` | `demo` | Todos los módulos y permisos (`95/95` RBAC) |
| **Administrador Principal** | `ignaciobrenas@gmail.com` | `1` | Acceso administrativo completo |
| **Administrador (Seed clásico)** | `admin@dama-crm.local` | `Admin1234!` | Administrador de organización |
| **Ventas / Comercial** | `ventas@dama-crm.local` | `Ventas1234!` | Pipeline, Contactos y Empresas |
| **Project Manager** | `pm@dama-crm.local` | `Pm1234!` | Proyectos, Planner y Sprints |
