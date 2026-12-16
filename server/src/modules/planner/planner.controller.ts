import { Request, Response } from 'express';
import { prisma } from '../../prisma';
import { getRequestTenant, isGodSuperAdmin } from '../../utils/tenant';
import { NotificationService } from '../notifications/notifications.service';
import { getNextBoardTaskKey } from '../../utils/document-number';

// -----------------------------------------------------------------------------
// Boards (Agile Projects / Kanban Boards)
// -----------------------------------------------------------------------------

async function ensureDefaultBoardsForTenant(tenantId: string, creatorUserId?: string): Promise<void> {
  const existingCount = await prisma.board.count({ where: { tenantId } });
  if (existingCount > 0) return;

  const prefix = tenantId === 'master' ? 'DAMA' : tenantId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'TEAM';
  const suffix = Math.floor(100 + Math.random() * 900);
  const coreKey = `${prefix}-CORE-${suffix}`;
  const opsKey = `${prefix}-OPS-${suffix}`;

  try {
    const coreBoard = await prisma.board.create({
      data: {
        key: coreKey,
        name: 'Roadmap Producto & Arquitectura',
        description: 'Planificación Scrum de integraciones ERP/e-Commerce, seguridad RBAC y mejoras UX.',
        color: 'gradient-primary',
        methodology: 'scrum',
        boardType: 'group',
        budgetedHours: 160,
        tenantId,
        columns: {
          create: [
            { title: 'Por Hacer', status: 'todo', position: 0, wipLimit: 8 },
            { title: 'En Progreso', status: 'in_progress', position: 1, wipLimit: 4 },
            { title: 'En Revisión', status: 'review', position: 2, wipLimit: 3 },
            { title: 'Completado', status: 'done', position: 3 },
          ],
        },
      },
      include: { columns: { orderBy: { position: 'asc' } } },
    });

    const now = new Date();
    const sprintEnd = new Date(now.getTime() + 14 * 86400000);
    const activeSprint = await prisma.boardSprint.create({
      data: {
        boardId: coreBoard.id,
        name: 'Sprint Actual — Conectores & Estabilidad',
        goal: 'Consolidar flujos de sincronización bidireccional, tableros Kanban y control horario.',
        startDate: now,
        endDate: sprintEnd,
        status: 'active',
      },
    });

    const [colTodo, colProg, colRev, colDone] = coreBoard.columns;
    const sampleTasks = [
      {
        column: colTodo,
        title: 'Configurar webhooks HMAC para pedidos Shopify B2B',
        description: 'Validar firma criptográfica en tiempo constante y deduplicación por ID de pedido.',
        priority: 'high',
        type: 'feature',
        labels: ['shopify', 'backend'],
        dueOffsetDays: 5,
      },
      {
        column: colTodo,
        title: 'Revisar mapeo de tarifas IVA incluido en WooCommerce',
        description: 'Comprobar tax_class reducida y reconciliación de cliente por NIF.',
        priority: 'medium',
        type: 'task',
        labels: ['woocommerce', 'erp'],
        dueOffsetDays: 7,
      },
      {
        column: colProg,
        title: 'Optimizar consultas de telemetría BI y caché de informes',
        description: 'Reducir latencia en el panel ejecutivo con agregaciones indexadas en PostgreSQL.',
        priority: 'high',
        type: 'improvement',
        labels: ['performance', 'postgresql'],
        dueOffsetDays: 3,
      },
      {
        column: colRev,
        title: 'Auditoría de permisos RBAC y aislamiento multitenant',
        description: 'Verificar matriz de permisos por rol y cobertura de tests automatizados.',
        priority: 'urgent',
        type: 'bug',
        labels: ['seguridad', 'qa'],
        dueOffsetDays: 1,
      },
      {
        column: colDone,
        title: 'Despliegue del temporizador Harvest persistente en servidor',
        description: 'Sincronización UTC inmune a desconexiones con soporte para Chrome y Firefox.',
        priority: 'medium',
        type: 'feature',
        labels: ['harvest', 'extension'],
        dueOffsetDays: -2,
      },
    ];

    for (const item of sampleTasks) {
      if (!item.column) continue;
      const key = await getNextBoardTaskKey(prisma, coreBoard.id, coreBoard.key || 'TASK');
      await prisma.boardTask.create({
        data: {
          boardId: coreBoard.id,
          columnId: item.column.id,
          sprintId: activeSprint.id,
          key,
          title: item.title,
          description: item.description,
          priority: item.priority,
          type: item.type,
          status: item.column.status || 'todo',
          assigneeId: creatorUserId || null,
          dueDate: new Date(now.getTime() + item.dueOffsetDays * 86400000),
          labels: JSON.stringify(item.labels),
        },
      });
    }

    const opsBoard = await prisma.board.create({
      data: {
        key: opsKey,
        name: 'Operaciones & Implantaciones Cliente',
        description: 'Seguimiento Kanban de puestas en marcha, formación de equipos y soporte nivel 2.',
        color: 'gradient-emerald',
        methodology: 'kanban',
        boardType: 'group',
        budgetedHours: 80,
        tenantId,
        columns: {
          create: [
            { title: 'Backlog', status: 'todo', position: 0 },
            { title: 'En Curso', status: 'in_progress', position: 1, wipLimit: 5 },
            { title: 'Validación Cliente', status: 'review', position: 2 },
            { title: 'Entregado', status: 'done', position: 3 },
          ],
        },
      },
      include: { columns: { orderBy: { position: 'asc' } } },
    });

    const [opsTodo, opsProg] = opsBoard.columns;
    if (opsTodo && opsProg) {
      const k1 = await getNextBoardTaskKey(prisma, opsBoard.id, opsBoard.key || 'OPS');
      await prisma.boardTask.create({
        data: {
          boardId: opsBoard.id,
          columnId: opsProg.id,
          key: k1,
          title: 'Implantación Veri*Factu y firma digital de presupuestos',
          description: 'Activar encadenamiento SHA-256 y plantillas PDF corporativas para el cliente piloto.',
          priority: 'high',
          type: 'task',
          status: 'in_progress',
          assigneeId: creatorUserId || null,
          dueDate: new Date(now.getTime() + 4 * 86400000),
          labels: JSON.stringify(['verifactu', 'implantacion']),
        },
      });
      const k2 = await getNextBoardTaskKey(prisma, opsBoard.id, opsBoard.key || 'OPS');
      await prisma.boardTask.create({
        data: {
          boardId: opsBoard.id,
          columnId: opsTodo.id,
          key: k2,
          title: 'Sesión de formación de flujo comercial y portal de empleado',
          description: 'Walkthrough de 60 minutos con responsables de ventas y RRHH.',
          priority: 'medium',
          type: 'task',
          status: 'todo',
          assigneeId: creatorUserId || null,
          dueDate: new Date(now.getTime() + 6 * 86400000),
          labels: JSON.stringify(['onboarding']),
        },
      });
    }
  } catch {
    // Ignore concurrent auto-seed race condition
  }
}

export async function getBoards(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getRequestTenant(req);
    const isSuper = isGodSuperAdmin(req);

    const where: any = {};
    if (!isSuper || req.query.tenantId || req.headers['x-switch-tenant-id'] || req.headers['x-tenant-id']) {
      where.tenantId = tenantId;
    }

    let boards = await prisma.board.findMany({
      where,
      include: {
        columns: {
          orderBy: { position: 'asc' },
          include: {
            tasks: {
              include: {
                assignee: { select: { id: true, name: true, email: true, avatar: true } },
                supervisor: { select: { id: true, name: true, email: true, avatar: true } },
                sprint: { select: { id: true, name: true, status: true } },
                assignees: { include: { user: { select: { id: true, name: true, avatar: true } } } },
                watchers: { select: { userId: true } },
                _count: { select: { comments: true } },
              },
              orderBy: { createdAt: 'desc' },
            },
          },
        },
        sprints: { orderBy: { createdAt: 'desc' } },
        members: { include: { user: { select: { id: true, name: true, email: true, avatar: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (boards.length === 0) {
      await ensureDefaultBoardsForTenant(tenantId, req.user?.id);
      boards = await prisma.board.findMany({
        where,
        include: {
          columns: {
            orderBy: { position: 'asc' },
            include: {
              tasks: {
                include: {
                  assignee: { select: { id: true, name: true, email: true, avatar: true } },
                  supervisor: { select: { id: true, name: true, email: true, avatar: true } },
                  sprint: { select: { id: true, name: true, status: true } },
                  assignees: { include: { user: { select: { id: true, name: true, avatar: true } } } },
                  watchers: { select: { userId: true } },
                  _count: { select: { comments: true } },
                },
                orderBy: { createdAt: 'desc' },
              },
            },
          },
          sprints: { orderBy: { createdAt: 'desc' } },
          members: { include: { user: { select: { id: true, name: true, email: true, avatar: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    res.json({ success: true, data: boards });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function getBoardById(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const tenantId = getRequestTenant(req);
    const isSuper = isGodSuperAdmin(req);

    const board = await prisma.board.findUnique({
      where: { id },
      include: {
        columns: {
          orderBy: { position: 'asc' },
          include: {
            tasks: {
              include: {
                assignee: { select: { id: true, name: true, email: true, avatar: true } },
                supervisor: { select: { id: true, name: true, email: true, avatar: true } },
                assignees: { include: { user: { select: { id: true, name: true, avatar: true } } } },
                watchers: { select: { userId: true } },
                comments: {
                  include: { user: { select: { id: true, name: true, avatar: true } }, attachments: true },
                  orderBy: { createdAt: 'asc' },
                },
                activities: {
                  include: { user: { select: { id: true, name: true, avatar: true } } },
                  orderBy: { createdAt: 'desc' },
                },
              },
              orderBy: { createdAt: 'desc' },
            },
          },
        },
        sprints: { orderBy: { createdAt: 'desc' } },
        members: { include: { user: { select: { id: true, name: true, email: true, avatar: true } } } },
        githubRepos: true,
        forgejoRepos: true,
      },
    });

    if (!board) {
      res.status(404).json({ success: false, message: 'Tablero no encontrado' });
      return;
    }

    if (!isSuper && board.tenantId !== tenantId) {
      res.status(403).json({ success: false, message: 'Acceso denegado a este tablero' });
      return;
    }

    res.json({ success: true, data: board });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function createBoard(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getRequestTenant(req);
    const { name, description, color, methodology, boardType, budgetedHours } = req.body;

    if (!name || !name.trim()) {
      res.status(400).json({ success: false, message: 'El nombre del tablero es obligatorio' });
      return;
    }

    const key = name.trim().slice(0, 4).toUpperCase() + '-' + Math.floor(100 + Math.random() * 900);

    const board = await prisma.board.create({
      data: {
        key,
        name: name.trim(),
        description: description ? description.trim() : null,
        color: color || 'gradient-primary',
        methodology: methodology || 'scrum',
        boardType: boardType || 'individual',
        budgetedHours: budgetedHours ? parseFloat(budgetedHours) : null,
        tenantId,
        columns: {
          create: [
            { title: 'Por Hacer', status: 'todo', position: 0 },
            { title: 'En Progreso', status: 'in_progress', position: 1 },
            { title: 'En Revisión', status: 'review', position: 2 },
            { title: 'Completado', status: 'done', position: 3 },
          ],
        },
      },
      include: {
        columns: { orderBy: { position: 'asc' }, include: { tasks: true } },
      },
    });

    res.status(201).json({ success: true, data: board, message: 'Tablero creado con éxito' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function updateBoard(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const tenantId = getRequestTenant(req);
    const isSuper = isGodSuperAdmin(req);
    const { name, description, color, methodology, archived, budgetedHours } = req.body;

    const existing = await prisma.board.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Tablero no encontrado' });
      return;
    }
    if (!isSuper && existing.tenantId !== tenantId) {
      res.status(403).json({ success: false, message: 'Acceso denegado a este tablero' });
      return;
    }

    const board = await prisma.board.update({
      where: { id },
      data: {
        name: name ? name.trim() : undefined,
        description: description !== undefined ? (description ? description.trim() : null) : undefined,
        color: color || undefined,
        methodology: methodology || undefined,
        archived: archived !== undefined ? Boolean(archived) : undefined,
        budgetedHours: budgetedHours !== undefined ? (budgetedHours ? parseFloat(budgetedHours) : null) : undefined,
      },
      include: {
        columns: { orderBy: { position: 'asc' } },
      },
    });

    res.json({ success: true, data: board, message: 'Tablero actualizado' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function deleteBoard(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const tenantId = getRequestTenant(req);
    const isSuper = isGodSuperAdmin(req);
    const existing = await prisma.board.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Tablero no encontrado' });
      return;
    }
    if (!isSuper && existing.tenantId !== tenantId) {
      res.status(403).json({ success: false, message: 'Acceso denegado a este tablero' });
      return;
    }
    await prisma.board.delete({ where: { id } });
    res.json({ success: true, message: 'Tablero eliminado correctamente' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

// -----------------------------------------------------------------------------
// Columns
// -----------------------------------------------------------------------------

export async function createColumn(req: Request, res: Response): Promise<void> {
  try {
    const { boardId, title, wipLimit, allowedRoles } = req.body;

    if (!boardId || !title) {
      res.status(400).json({ success: false, message: 'Se requiere boardId y título' });
      return;
    }

    const lastColumn = await prisma.boardColumn.findFirst({
      where: { boardId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });
    const nextPosition = (lastColumn?.position ?? -1) + 1;

    const column = await prisma.boardColumn.create({
      data: {
        boardId,
        title: title.trim(),
        status: req.body.status || 'in_progress',
        position: nextPosition,
        wipLimit: wipLimit ? parseInt(wipLimit, 10) : null,
        allowedRoles: allowedRoles ? JSON.stringify(allowedRoles) : '[]',
      },
    });

    res.status(201).json({ success: true, data: column });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function updateColumn(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { title, position, wipLimit, allowedRoles, blockedUserIds } = req.body;

    const column = await prisma.boardColumn.update({
      where: { id },
      data: {
        title: title ? title.trim() : undefined,
        position: position !== undefined ? parseInt(position, 10) : undefined,
        wipLimit: wipLimit !== undefined ? (wipLimit ? parseInt(wipLimit, 10) : null) : undefined,
        allowedRoles: allowedRoles !== undefined ? JSON.stringify(allowedRoles) : undefined,
        blockedUserIds: blockedUserIds !== undefined ? JSON.stringify(blockedUserIds) : undefined,
      },
    });

    res.json({ success: true, data: column });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function deleteColumn(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    await prisma.boardColumn.delete({ where: { id } });
    res.json({ success: true, message: 'Columna eliminada' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

// -----------------------------------------------------------------------------
// Board Tasks
// -----------------------------------------------------------------------------

export async function createBoardTask(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = getRequestTenant(req);
    const { boardId, columnId, sprintId, title, description, priority, type, dueDate, assigneeId, supervisorId, labels } = req.body;

    if (!boardId || !title) {
      res.status(400).json({ success: false, message: 'Tablero y título son obligatorios' });
      return;
    }

    const board = await prisma.board.findUnique({
      where: { id: boardId },
      include: { columns: { orderBy: { position: 'asc' } } },
    });

    if (!board) {
      res.status(404).json({ success: false, message: 'Tablero no encontrado' });
      return;
    }

    const matchedColumn = columnId
      ? board.columns.find((c) => c.id === columnId)
      : board.columns[0];
    const targetColumnId = matchedColumn ? matchedColumn.id : null;
    const derivedStatus = matchedColumn?.status || 'todo';
    const key = await getNextBoardTaskKey(prisma, boardId, board.key || 'TASK');

    const task = await prisma.boardTask.create({
      data: {
        boardId,
        columnId: targetColumnId,
        sprintId: sprintId || null,
        key,
        title: title.trim(),
        description: description ? description.trim() : null,
        priority: priority || 'medium',
        type: type || 'task',
        status: derivedStatus,
        dueDate: dueDate ? new Date(dueDate) : null,
        assigneeId: assigneeId || null,
        supervisorId: supervisorId || null,
        labels: labels ? (typeof labels === 'string' ? labels : JSON.stringify(labels)) : '[]',
      },
      include: {
        assignee: { select: { id: true, name: true, avatar: true } },
        column: { select: { id: true, title: true, status: true } },
        sprint: { select: { id: true, name: true, status: true } },
        board: { select: { tenantId: true } },
      },
    });

    if (req.user?.id) {
      await prisma.boardTaskActivity.create({
        data: {
          taskId: task.id,
          userId: req.user.id,
          type: 'task_created',
          content: `Tarea ${task.key} creada`,
          metadata: JSON.stringify({ title: task.title, priority: task.priority }),
        },
      }).catch(() => {});
    }

    await NotificationService.notifyTaskCreated({
      id: task.id,
      key: task.key,
      title: task.title,
      assigneeId: task.assigneeId,
      tenantId: task.board?.tenantId || tenantId,
    });

    res.status(201).json({ success: true, data: task });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function updateBoardTask(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { title, description, columnId, sprintId, status, priority, type, dueDate, assigneeId, supervisorId, labels, verified } = req.body;

    const existingTask = await prisma.boardTask.findUnique({
      where: { id },
      include: { board: { select: { tenantId: true } } },
    });

    if (!existingTask) {
      res.status(404).json({ success: false, message: 'Tarea no encontrada' });
      return;
    }

    if (!isGodSuperAdmin(req) && existingTask.board?.tenantId && existingTask.board.tenantId !== getRequestTenant(req)) {
      res.status(403).json({ success: false, message: 'Acceso denegado a esta tarea' });
      return;
    }

    const data: any = {};
    if (title !== undefined) data.title = title.trim();
    if (description !== undefined) data.description = description ? description.trim() : null;
    if (columnId !== undefined) {
      data.columnId = columnId;
      if (status === undefined && columnId) {
        const destCol = await prisma.boardColumn.findUnique({ where: { id: columnId }, select: { status: true } });
        if (destCol?.status) {
          data.status = destCol.status;
        }
      }
    }
    if (sprintId !== undefined) data.sprintId = sprintId || null;
    if (status !== undefined) data.status = status;
    if (priority !== undefined) data.priority = priority;
    if (type !== undefined) data.type = type;
    if (dueDate !== undefined) data.dueDate = dueDate ? new Date(dueDate) : null;
    if (assigneeId !== undefined) data.assigneeId = assigneeId || null;
    if (supervisorId !== undefined) data.supervisorId = supervisorId || null;
    if (labels !== undefined) data.labels = typeof labels === 'string' ? labels : JSON.stringify(labels);
    if (verified !== undefined) {
      data.verified = Boolean(verified);
      data.verifiedAt = verified ? new Date() : null;
    }

    const updated = await prisma.boardTask.update({
      where: { id },
      data,
      include: {
        assignee: { select: { id: true, name: true, avatar: true } },
        supervisor: { select: { id: true, name: true, avatar: true } },
        column: { select: { id: true, title: true, status: true } },
        sprint: { select: { id: true, name: true, status: true } },
        board: { select: { tenantId: true } },
      },
    });

    const actorId = req.user?.id;
    const actorName = req.user?.name || req.user?.email || undefined;
    const tenantId = updated.board?.tenantId || getRequestTenant(req);

    // Track status change activity and dispatch notification
    if (status !== undefined && status !== existingTask.status) {
      if (actorId) {
        await prisma.boardTaskActivity.create({
          data: {
            taskId: updated.id,
            userId: actorId,
            type: 'status_changed',
            content: `Estado cambiado de ${existingTask.status} a ${status}`,
            metadata: JSON.stringify({ oldStatus: existingTask.status, newStatus: status }),
          },
        }).catch(() => {});
      }

      await NotificationService.notifyTaskStatusChanged(
        {
          id: updated.id,
          key: updated.key,
          title: updated.title,
          assigneeId: updated.assigneeId,
          supervisorId: updated.supervisorId,
          tenantId,
        },
        existingTask.status,
        status,
        actorName
      );
    }

    // Track column change activity
    if (columnId !== undefined && columnId !== existingTask.columnId) {
      if (actorId) {
        await prisma.boardTaskActivity.create({
          data: {
            taskId: updated.id,
            userId: actorId,
            type: 'column_changed',
            content: `Movido a columna ${updated.column?.title || columnId}`,
            metadata: JSON.stringify({ oldColumnId: existingTask.columnId, newColumnId: columnId }),
          },
        }).catch(() => {});
      }
    }

    // Track assignee change activity and notify new assignee
    if (assigneeId !== undefined && assigneeId !== existingTask.assigneeId && assigneeId) {
      if (actorId) {
        await prisma.boardTaskActivity.create({
          data: {
            taskId: updated.id,
            userId: actorId,
            type: 'assignee_changed',
            content: `Asignado a usuario ${updated.assignee?.name || assigneeId}`,
            metadata: JSON.stringify({ oldAssigneeId: existingTask.assigneeId, newAssigneeId: assigneeId }),
          },
        }).catch(() => {});
      }

      await NotificationService.notifyTaskAssigned(
        {
          id: updated.id,
          key: updated.key,
          title: updated.title,
          assigneeId,
          tenantId,
        },
        actorName
      );
    }

    // Track verification activity
    if (verified !== undefined && verified !== existingTask.verified) {
      if (actorId) {
        await prisma.boardTaskActivity.create({
          data: {
            taskId: updated.id,
            userId: actorId,
            type: 'verified',
            content: verified ? 'Tarea verificada' : 'Verificación eliminada',
            metadata: JSON.stringify({ verified }),
          },
        }).catch(() => {});
      }
    }

    res.json({ success: true, data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function deleteBoardTask(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const existingTask = await prisma.boardTask.findUnique({
      where: { id },
      include: { board: { select: { tenantId: true } } },
    });
    if (!existingTask) {
      res.status(404).json({ success: false, message: 'Tarea no encontrada' });
      return;
    }
    if (!isGodSuperAdmin(req) && existingTask.board?.tenantId && existingTask.board.tenantId !== getRequestTenant(req)) {
      res.status(403).json({ success: false, message: 'Acceso denegado a esta tarea' });
      return;
    }
    await prisma.boardTask.delete({ where: { id } });
    res.json({ success: true, message: 'Tarea eliminada correctamente' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

// -----------------------------------------------------------------------------
// Reminders, Notes, Templates & Changelog Releases
// -----------------------------------------------------------------------------

export async function getReminders(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'No autenticado' });
      return;
    }

    const reminders = await prisma.plannerReminder.findMany({
      where: { assignedToId: userId },
      orderBy: { scheduledAt: 'asc' },
    });

    res.json({ success: true, data: reminders });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function createReminder(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { title, description, scheduledAt, priority, relatedTaskId } = req.body;

    if (!userId || !title || !scheduledAt) {
      res.status(400).json({ success: false, message: 'Faltan campos obligatorios' });
      return;
    }

    const reminder = await prisma.plannerReminder.create({
      data: {
        title: title.trim(),
        description: description ? description.trim() : null,
        scheduledAt: new Date(scheduledAt),
        priority: priority || 'medium',
        createdById: userId,
        assignedToId: userId,
        relatedTaskId: relatedTaskId || null,
      },
    });

    res.status(201).json({ success: true, data: reminder });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function getUserNotes(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'No autenticado' });
      return;
    }

    // AUTO-SEED-NOTES
    const noteCount = await prisma.userNote.count({ where: { userId } });
    if (noteCount === 0) {
      await prisma.userNote.createMany({
        data: [
          {
            userId,
            title: 'Revisión de Sprint & QA E2E',
            content: 'Reunión con el equipo de ingeniería para validar métricas de velocidad, cobertura Playwright y cierre de Sprint.',
            color: 'amber',
            pinned: true,
            order: 0,
          },
          {
            userId,
            title: 'Control de Presupuesto de Proyectos',
            content: 'Verificar imputaciones horarias de consultoría e implantación antes del cierre mensual de facturación.',
            color: 'blue',
            pinned: true,
            order: 1,
          },
        ],
      });
    }
    const notes = await prisma.userNote.findMany({
      where: { userId },
      orderBy: [{ pinned: 'desc' }, { order: 'asc' }, { createdAt: 'desc' }],
    });

    res.json({ success: true, data: notes });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function createUserNote(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { title, content, color, pinned } = req.body;

    if (!userId || !content) {
      res.status(400).json({ success: false, message: 'El contenido es obligatorio' });
      return;
    }

    const note = await prisma.userNote.create({
      data: {
        userId,
        title: title ? title.trim() : null,
        content: content.trim(),
        color: color || 'yellow',
        pinned: Boolean(pinned),
      },
    });

    res.status(201).json({ success: true, data: note });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function getTaskTemplates(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const tplCount = await prisma.taskTemplate.count();
    if (tplCount === 0) {
      await prisma.taskTemplate.createMany({
        data: [
          {
            name: 'Historia de Usuario Enterprise (INVEST)',
            description: 'Especificación funcional con criterios de aceptación Gherkin y definición de terminado (DoD).',
            content: '## Historia de Usuario\n**Como** [rol de usuario]\n**Quiero** [objetivo funcional]\n**Para** [valor de negocio]\n\n### Criterios de Aceptación\n- [ ] Escenario 1: Flujo feliz verificado\n- [ ] Escenario 2: Validación de permisos RBAC y accesibilidad WCAG AA',
            scope: 'general',
            createdById: userId || null,
          },
          {
            name: 'Reporte de Incidencia / Bug Crítico',
            description: 'Plantilla estructurada para reproducción técnica, logs y análisis de causa raíz (RCA).',
            content: '## Descripción del Bug\n- **Entorno**: Producción / Staging\n- **Severidad**: Alta\n\n### Pasos para Reproducir\n1. Navegar al módulo correspondiente\n2. Ejecutar la acción\n\n### Resultado Esperado vs Obtenido\n- **Esperado**: Respuesta HTTP 200 y persistencia en PostgreSQL',
            scope: 'general',
            createdById: userId || null,
          },
        ],
      });
    }
    const templates = await prisma.taskTemplate.findMany({
      where: {
        OR: [
          { scope: 'general' },
          { createdById: userId },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: templates });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function getChangelogReleases(req: Request, res: Response): Promise<void> {
  try {
    const relCount = await prisma.changelogRelease.count();
    if (relCount === 0) {
      await prisma.changelogRelease.create({
        data: {
          version: 'v2.4.0',
          title: 'Suite Enterprise Veri*Factu AEAT, Multi-Almacén Sage LOTT & Estudio PDF',
          createdById: req.user?.id || null,
          entries: {
            create: [
              { category: 'feature', description: 'Encadenamiento criptográfico SHA-256 Veri*Factu y verificador en vivo AEAT.', order: 0 },
              { category: 'feature', description: 'Traspasos entre almacenes en 2 fases (Sage 50/200) con Albarán de Circulación LOTT.', order: 1 },
              { category: 'improvement', description: 'Estudio de Diseño PDF con 4 plantillas corporativas y fallback al logo oficial DAMA.', order: 2 },
            ],
          },
        },
      });
    }
    const releases = await prisma.changelogRelease.findMany({
      include: {
        entries: { orderBy: { order: 'asc' } },
        createdBy: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { releasedAt: 'desc' },
    });

    res.json({ success: true, data: releases });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

// -----------------------------------------------------------------------------
// Sprints Management
// -----------------------------------------------------------------------------

export async function getSprints(req: Request, res: Response): Promise<void> {
  try {
    const { boardId, status } = req.query;
    const tenantId = getRequestTenant(req);
    const isSuper = isGodSuperAdmin(req);
    const where: any = {};
    if (boardId) where.boardId = boardId as string;
    if (status) where.status = status as string;
    if (!isSuper || req.query.tenantId || req.headers['x-switch-tenant-id'] || req.headers['x-tenant-id']) {
      where.board = { tenantId };
    }

    const sprints = await prisma.boardSprint.findMany({
      where,
      include: {
        board: { select: { id: true, name: true, key: true } },
        tasks: {
          include: {
            assignee: { select: { id: true, name: true, avatar: true } },
            column: { select: { id: true, title: true, status: true } },
          },
        },
      },
      orderBy: { startDate: 'desc' },
    });

    res.json({ success: true, data: sprints });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function createSprint(req: Request, res: Response): Promise<void> {
  try {
    const { boardId, name, goal, startDate, endDate, status } = req.body;
    if (!boardId || !name || !startDate || !endDate) {
      res.status(400).json({ success: false, message: 'Faltan campos obligatorios para el sprint' });
      return;
    }

    const sprint = await prisma.boardSprint.create({
      data: {
        boardId,
        name: name.trim(),
        goal: goal ? goal.trim() : null,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        status: status || 'planned',
      },
      include: {
        board: { select: { id: true, name: true } },
      },
    });

    res.status(201).json({ success: true, data: sprint, message: 'Sprint creado correctamente' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function updateSprint(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name, goal, startDate, endDate, status } = req.body;

    const sprint = await prisma.boardSprint.update({
      where: { id },
      data: {
        name: name ? name.trim() : undefined,
        goal: goal !== undefined ? (goal ? goal.trim() : null) : undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        status: status || undefined,
      },
    });

    res.json({ success: true, data: sprint, message: 'Sprint actualizado' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function deleteSprint(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    await prisma.boardSprint.delete({ where: { id } });
    res.json({ success: true, message: 'Sprint eliminado' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

// -----------------------------------------------------------------------------
// Comments & Worklogs
// -----------------------------------------------------------------------------

export async function getTaskComments(req: Request, res: Response): Promise<void> {
  try {
    const { taskId } = req.params;
    const comments = await prisma.boardTaskComment.findMany({
      where: { taskId },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
        attachments: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json({ success: true, data: comments });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function createTaskComment(req: Request, res: Response): Promise<void> {
  try {
    const { taskId } = req.params;
    const userId = req.user?.id;
    const { content } = req.body;

    if (!content || !content.trim()) {
      res.status(400).json({ success: false, message: 'El contenido del comentario es obligatorio' });
      return;
    }

    const comment = await prisma.boardTaskComment.create({
      data: {
        taskId,
        userId: userId || null,
        content: content.trim(),
      },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
        attachments: true,
        task: {
          include: { board: { select: { tenantId: true } } },
        },
      },
    });

    if (userId) {
      await prisma.boardTaskActivity.create({
        data: {
          taskId,
          userId,
          type: 'comment_added',
          content: `Añadió un comentario: "${content.trim().slice(0, 50)}"`,
          metadata: JSON.stringify({ commentId: comment.id }),
        },
      }).catch(() => {});
    }

    const authorName = comment.user?.name || req.user?.name || 'Un usuario';
    if (comment.task) {
      await NotificationService.notifyTaskComment(
        {
          id: comment.task.id,
          key: comment.task.key,
          title: comment.task.title,
          assigneeId: comment.task.assigneeId,
          supervisorId: comment.task.supervisorId,
          tenantId: comment.task.board?.tenantId || 'master',
        },
        authorName,
        comment.content
      );
    }

    res.status(201).json({ success: true, data: comment });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function deleteTaskComment(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    await prisma.boardTaskComment.delete({ where: { id } });
    res.json({ success: true, message: 'Comentario eliminado' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

// -----------------------------------------------------------------------------
// Reminders & User Notes Mutations
// -----------------------------------------------------------------------------

export async function updateReminder(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { status, snoozedUntil, priority, title, description, scheduledAt } = req.body;

    const reminder = await prisma.plannerReminder.update({
      where: { id },
      data: {
        status: status || undefined,
        snoozedUntil: snoozedUntil ? new Date(snoozedUntil) : undefined,
        priority: priority || undefined,
        title: title ? title.trim() : undefined,
        description: description !== undefined ? (description ? description.trim() : null) : undefined,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
      },
    });

    res.json({ success: true, data: reminder });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function deleteReminder(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    await prisma.plannerReminder.delete({ where: { id } });
    res.json({ success: true, message: 'Recordatorio eliminado' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function updateUserNote(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;
    const { title, content, color, pinned, order } = req.body;

    const existing = await prisma.userNote.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Nota no encontrada' });
      return;
    }
    if (userId && existing.userId !== userId && !isGodSuperAdmin(req)) {
      res.status(403).json({ success: false, message: 'No tienes permisos para editar esta nota' });
      return;
    }

    const note = await prisma.userNote.update({
      where: { id },
      data: {
        title: title !== undefined ? (title ? title.trim() : null) : undefined,
        content: content ? content.trim() : undefined,
        color: color || undefined,
        pinned: pinned !== undefined ? Boolean(pinned) : undefined,
        order: order !== undefined ? parseInt(order, 10) : undefined,
      },
    });

    res.json({ success: true, data: note });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function togglePinUserNote(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;
    const existing = await prisma.userNote.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Nota no encontrada' });
      return;
    }
    if (userId && existing.userId !== userId && !isGodSuperAdmin(req)) {
      res.status(403).json({ success: false, message: 'No tienes permisos para modificar esta nota' });
      return;
    }
    const note = await prisma.userNote.update({
      where: { id },
      data: { pinned: !existing.pinned },
    });
    res.json({ success: true, data: note });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function deleteUserNote(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;
    const existing = await prisma.userNote.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Nota no encontrada' });
      return;
    }
    if (userId && existing.userId !== userId && !isGodSuperAdmin(req)) {
      res.status(403).json({ success: false, message: 'No tienes permisos para eliminar esta nota' });
      return;
    }
    await prisma.userNote.delete({ where: { id } });
    res.json({ success: true, message: 'Nota eliminada' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function createTaskTemplate(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { name, description, content, scope } = req.body;

    if (!name || !content) {
      res.status(400).json({ success: false, message: 'Se requiere nombre y contenido para la plantilla' });
      return;
    }

    const template = await prisma.taskTemplate.create({
      data: {
        name: name.trim(),
        description: description ? description.trim() : null,
        content: content.trim(),
        scope: scope || 'personal',
        createdById: userId || null,
      },
    });

    res.status(201).json({ success: true, data: template });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function deleteTaskTemplate(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    await prisma.taskTemplate.delete({ where: { id } });
    res.json({ success: true, message: 'Plantilla eliminada' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function createChangelogRelease(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    const { version, title, entries } = req.body;

    if (!version) {
      res.status(400).json({ success: false, message: 'La versión es obligatoria' });
      return;
    }

    const release = await prisma.changelogRelease.create({
      data: {
        version: version.trim(),
        title: title ? title.trim() : null,
        createdById: userId || null,
        entries: {
          create: Array.isArray(entries)
            ? entries.map((e: any, idx: number) => ({
                category: e.category || 'feature',
                description: e.description,
                issueNumber: e.issueNumber ? parseInt(e.issueNumber, 10) : null,
                issueUrl: e.issueUrl || null,
                order: idx,
              }))
            : [],
        },
      },
      include: { entries: true },
    });

    res.status(201).json({ success: true, data: release });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

// -----------------------------------------------------------------------------
// Odoo ERP Integration for Agile Planner
// -----------------------------------------------------------------------------

import { IntegrationsService } from '../integrations/integrations.service';

export async function getOdooStatus(req: Request, res: Response): Promise<void> {
  try {
    const config = IntegrationsService.loadConfig().odoo;
    res.json({
      success: true,
      data: {
        enabled: config.enabled,
        status: config.status,
        url: config.url,
        db: config.db,
        username: config.username,
        lastSyncAt: config.lastSyncAt,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}

export async function syncOdoo(req: Request, res: Response): Promise<void> {
  try {
    const result = await IntegrationsService.syncOdooAgilePlanner();
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
}


