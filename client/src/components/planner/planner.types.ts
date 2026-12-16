export interface PlannerUser {
  id: string;
  name: string;
  email?: string;
  avatar?: string | null;
}

export interface PlannerComment {
  id: string;
  taskId: string;
  content: string;
  createdAt: string;
  user?: PlannerUser | null;
}

export interface PlannerSprint {
  id: string;
  boardId: string;
  name: string;
  goal?: string | null;
  startDate: string;
  endDate: string;
  status: 'planned' | 'active' | 'completed' | string;
  board?: { id: string; name: string; key?: string | null };
  tasks?: PlannerTask[];
}

export interface PlannerTask {
  id: string;
  key: string;
  title: string;
  description?: string | null;
  type: 'task' | 'feature' | 'bug' | 'improvement' | string;
  priority: 'low' | 'medium' | 'high' | 'urgent' | string;
  status: string;
  dueDate?: string | null;
  labels?: string | string[] | null;
  boardId: string;
  columnId?: string | null;
  sprintId?: string | null;
  assigneeId?: string | null;
  verified?: boolean;
  createdAt?: string;
  assignee?: PlannerUser | null;
  sprint?: { id: string; name: string; status: string } | null;
  column?: { id: string; title: string; status?: string | null } | null;
  _count?: { comments: number };
}

export interface PlannerColumn {
  id: string;
  boardId: string;
  title: string;
  status?: string | null;
  position: number;
  wipLimit?: number | null;
  tasks: PlannerTask[];
}

export interface PlannerBoardModel {
  id: string;
  key?: string | null;
  name: string;
  description?: string | null;
  color?: string;
  methodology: 'scrum' | 'kanban' | 'hybrid' | string;
  boardType?: string;
  budgetedHours?: number | null;
  archived?: boolean;
  columns: PlannerColumn[];
  sprints: PlannerSprint[];
}

export function parseTaskLabels(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()) : [];
  } catch {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

export const PRIORITY_META: Record<string, { label: string; badgeClass: string; dotClass: string }> = {
  urgent: {
    label: 'Urgente',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
    dotClass: 'bg-rose-500',
  },
  high: {
    label: 'Alta',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    dotClass: 'bg-amber-500',
  },
  medium: {
    label: 'Media',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
    dotClass: 'bg-blue-500',
  },
  low: {
    label: 'Baja',
    badgeClass: 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-400',
  },
};

export const TASK_TYPE_META: Record<string, { label: string; className: string }> = {
  feature: {
    label: 'Funcionalidad',
    className: 'bg-indigo-100/90 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  bug: {
    label: 'Incidencia',
    className: 'bg-rose-100/90 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  },
  improvement: {
    label: 'Mejora',
    className: 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  task: {
    label: 'Tarea',
    className: 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export const SPRINT_STATUS_META: Record<string, { label: string; className: string }> = {
  active: {
    label: 'Activo',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  planned: {
    label: 'Planificado',
    className: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  },
  completed: {
    label: 'Completado',
    className: 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
};
