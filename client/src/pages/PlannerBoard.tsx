import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Kanban,
  Plus,
  RefreshCw,
  Search,
  Calendar,
  MessageSquare,
  CheckCircle2,
  Trash2,
  Columns3,
  Zap,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Layers,
  User as UserIcon,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog } from '../components/common/Modal';
import {
  PlannerBoardModel,
  PlannerColumn,
  PlannerSprint,
  PlannerTask,
  PlannerUser,
  PRIORITY_META,
  TASK_TYPE_META,
  parseTaskLabels,
} from '../components/planner/planner.types';
import {
  CreateBoardModal,
  CreateColumnModal,
  CreateSprintModal,
  CreateTaskModal,
  TaskDetailModal,
} from '../components/planner/PlannerModals';
import { PlannerSprintsView } from '../components/planner/PlannerSprintsView';

export const PlannerBoard: React.FC = () => {
  const toast = useToast();

  const [boards, setBoards] = useState<PlannerBoardModel[]>([]);
  const [users, setUsers] = useState<PlannerUser[]>([]);
  const [selectedBoardId, setSelectedBoardId] = useState<string>('');
  const [activeView, setActiveView] = useState<'kanban' | 'sprints'>('kanban');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [sprintFilter, setSprintFilter] = useState<string>('all');

  // Drag & Drop state
  const [draggedTask, setDraggedTask] = useState<{ taskId: string; fromColumnId: string } | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);

  // Modals
  const [isBoardModalOpen, setIsBoardModalOpen] = useState(false);
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [isSprintModalOpen, setIsSprintModalOpen] = useState(false);
  const [taskModalState, setTaskModalState] = useState<{ open: boolean; columnId?: string }>({ open: false });
  const [selectedTask, setSelectedTask] = useState<PlannerTask | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const loadPlannerData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [boardsRes, usersRes] = await Promise.all([
      apiRequest<PlannerBoardModel[]>('/planner/boards', { useCache: false }),
      apiRequest<PlannerUser[]>('/users', { suppressToast: true }),
    ]);

    if (!boardsRes.success) {
      setError(boardsRes.message || 'No se pudieron cargar los tableros del planificador.');
      setLoading(false);
      return;
    }

    const loadedBoards = Array.isArray(boardsRes.data) ? boardsRes.data : [];
    setBoards(loadedBoards);
    setSelectedBoardId((prev) => {
      if (prev && loadedBoards.some((b) => b.id === prev)) return prev;
      return loadedBoards[0]?.id || '';
    });

    if (usersRes.success && Array.isArray(usersRes.data)) {
      setUsers(usersRes.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPlannerData();
  }, [loadPlannerData]);

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === selectedBoardId) || boards[0] || null,
    [boards, selectedBoardId]
  );

  const kpis = useMemo(() => {
    const cols = activeBoard?.columns || [];
    const allTasks = cols.flatMap((c) => c.tasks || []);
    const completed = allTasks.filter((t) => t.status === 'done').length;
    const activeSprints = (activeBoard?.sprints || []).filter((s) => s.status === 'active').length;
    const progressPct = allTasks.length > 0 ? Math.round((completed / allTasks.length) * 100) : 0;
    return {
      boardsCount: boards.length,
      tasksCount: allTasks.length,
      completed,
      progressPct,
      activeSprints,
    };
  }, [boards.length, activeBoard]);

  const filterTasks = (tasks: PlannerTask[]) => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (priorityFilter !== 'all' && (task.priority || 'medium').toLowerCase() !== priorityFilter) {
        return false;
      }
      if (sprintFilter === 'none' && task.sprintId) {
        return false;
      }
      if (sprintFilter !== 'all' && sprintFilter !== 'none' && task.sprintId !== sprintFilter) {
        return false;
      }
      if (q) {
        const hay = `${task.key} ${task.title} ${task.description || ''} ${task.assignee?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };

  const handleMoveTask = async (taskId: string, fromColumnId: string, toColumnId: string) => {
    if (!activeBoard || fromColumnId === toColumnId) return;

    const destColumn = activeBoard.columns.find((c) => c.id === toColumnId);
    if (!destColumn) return;

    // Optimistic UI update
    setBoards((prev) =>
      prev.map((board) => {
        if (board.id !== activeBoard.id) return board;
        let movedTask: PlannerTask | null = null;
        const withoutTask = board.columns.map((col) => {
          if (col.id !== fromColumnId) return col;
          const found = col.tasks.find((t) => t.id === taskId);
          if (found) movedTask = { ...found, columnId: toColumnId, status: destColumn.status || found.status };
          return { ...col, tasks: col.tasks.filter((t) => t.id !== taskId) };
        });
        if (!movedTask) return board;
        return {
          ...board,
          columns: withoutTask.map((col) =>
            col.id === toColumnId ? { ...col, tasks: [movedTask!, ...col.tasks] } : col
          ),
        };
      })
    );

    const res = await apiRequest(`/planner/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        columnId: toColumnId,
        status: destColumn.status || undefined,
      }),
    });

    if (res.success) {
      toast.success('Tarea movida', `Desplazada a "${destColumn.title}".`);
    } else {
      await loadPlannerData();
    }
  };

  const handleDeleteBoard = (board: PlannerBoardModel) => {
    setConfirmState({
      open: true,
      title: 'Eliminar tablero',
      message: `¿Seguro que deseas eliminar "${board.name}" junto con todas sus columnas y tareas? Esta acción no se puede deshacer.`,
      onConfirm: async () => {
        const res = await apiRequest(`/planner/boards/${board.id}`, { method: 'DELETE' });
        setConfirmState(null);
        if (res.success) {
          toast.success('Tablero eliminado', `"${board.name}" ha sido eliminado.`);
          await loadPlannerData();
        }
      },
    });
  };

  const handleDeleteColumn = (column: PlannerColumn) => {
    setConfirmState({
      open: true,
      title: 'Eliminar columna',
      message: `¿Eliminar la columna "${column.title}"? Las tareas asociadas quedarán sin columna asignada.`,
      onConfirm: async () => {
        const res = await apiRequest(`/planner/columns/${column.id}`, { method: 'DELETE' });
        setConfirmState(null);
        if (res.success) {
          toast.success('Columna eliminada', `"${column.title}" eliminada del tablero.`);
          await loadPlannerData();
        }
      },
    });
  };

  const handleDeleteTask = (task: PlannerTask) => {
    setSelectedTask(null);
    setConfirmState({
      open: true,
      title: 'Eliminar tarea',
      message: `¿Seguro que deseas eliminar la tarea ${task.key} ("${task.title}")?`,
      onConfirm: async () => {
        const res = await apiRequest(`/planner/tasks/${task.id}`, { method: 'DELETE' });
        setConfirmState(null);
        if (res.success) {
          toast.success('Tarea eliminada', `${task.key} ha sido eliminada.`);
          await loadPlannerData();
        }
      },
    });
  };

  const handleUpdateSprintStatus = async (sprint: PlannerSprint, status: 'planned' | 'active' | 'completed') => {
    const res = await apiRequest(`/planner/sprints/${sprint.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (res.success) {
      toast.success('Sprint actualizado', `"${sprint.name}" ahora está en estado ${status}.`);
      await loadPlannerData();
    }
  };

  const handleDeleteSprint = (sprint: PlannerSprint) => {
    setConfirmState({
      open: true,
      title: 'Eliminar sprint',
      message: `¿Eliminar "${sprint.name}"? Las tareas volverán al backlog.`,
      onConfirm: async () => {
        const res = await apiRequest(`/planner/sprints/${sprint.id}`, { method: 'DELETE' });
        setConfirmState(null);
        if (res.success) {
          toast.success('Sprint eliminado', `"${sprint.name}" eliminado correctamente.`);
          await loadPlannerData();
        }
      },
    });
  };

  return (
    <div data-testid="planner-board-page" className="space-y-5">
      {/* Header */}
      <div className="glass-card rounded-2xl p-5 border border-slate-200/90 dark:border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-600/12 dark:bg-blue-500/20 border border-blue-600/20 dark:border-blue-400/25 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
              <Kanban className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Planificador & Sprints
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Tableros Kanban y Scrum conectados en tiempo real a PostgreSQL con seguimiento de columnas WIP y comentarios.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadPlannerData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
            <button
              type="button"
              onClick={() => setIsBoardModalOpen(true)}
              data-testid="btn-planner-new-board"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo Tablero</span>
            </button>
            {activeBoard && (
              <>
                <button
                  type="button"
                  onClick={() => setIsColumnModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  <span>Columna</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTaskModalState({ open: true, columnId: activeBoard.columns[0]?.id })}
                  data-testid="btn-planner-new-task"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nueva Tarea</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <div className="rounded-xl bg-slate-100/90 dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tableros activos</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {kpis.boardsCount}
            </div>
          </div>
          <div className="rounded-xl bg-slate-100/90 dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tareas en tablero</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {kpis.tasksCount}
            </div>
          </div>
          <div className="rounded-xl bg-slate-100/90 dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Completadas</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
              {kpis.completed} <span className="text-xs font-semibold text-slate-500">({kpis.progressPct}%)</span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-100/90 dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Sprints activos</div>
            <div className="text-lg font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-0.5">
              {kpis.activeSprints}
            </div>
          </div>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-2xl p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadPlannerData}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Board Selector + View Switcher + Filters */}
      {boards.length > 0 && (
        <div className="glass-card rounded-2xl p-4 border border-slate-200/90 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {boards.map((board) => {
                const isSelected = board.id === activeBoard?.id;
                return (
                  <button
                    key={board.id}
                    type="button"
                    onClick={() => {
                      setSelectedBoardId(board.id);
                      setSprintFilter('all');
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-slate-100/90 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{board.name}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {board.methodology.toUpperCase()}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveView('kanban')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    activeView === 'kanban'
                      ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Kanban className="w-3.5 h-3.5" />
                  <span>Tablero</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('sprints')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    activeView === 'sprints'
                      ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Sprints ({activeBoard?.sprints.length || 0})</span>
                </button>
              </div>

              {activeBoard && boards.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteBoard(activeBoard)}
                  aria-label="Eliminar tablero activo"
                  title="Eliminar tablero activo"
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-transparent hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {activeBoard?.description && (
            <p className="text-xs text-slate-600 dark:text-slate-400">{activeBoard.description}</p>
          )}

          {activeView === 'kanban' && (
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por clave, título o responsable..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                />
              </div>

              <select
                aria-label="Filtrar por prioridad"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
              >
                <option value="all">Todas las prioridades</option>
                <option value="urgent">Urgente</option>
                <option value="high">Alta</option>
                <option value="medium">Media</option>
                <option value="low">Baja</option>
              </select>

              <select
                aria-label="Filtrar por sprint"
                value={sprintFilter}
                onChange={(e) => setSprintFilter(e.target.value)}
                className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
              >
                <option value="all">Todos los sprints</option>
                <option value="none">Sin sprint (Backlog)</option>
                {(activeBoard?.sprints || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Main content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : !activeBoard ? (
        <div className="glass-card rounded-2xl p-10 text-center space-y-3 border border-slate-200 dark:border-slate-800">
          <Kanban className="w-10 h-10 text-blue-600 dark:text-blue-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Crea tu primer tablero</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Organiza tus equipos con columnas Kanban personalizables, límites WIP, sprints Scrum y comentarios por tarea.
          </p>
          <button
            type="button"
            onClick={() => setIsBoardModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Crear Tablero</span>
          </button>
        </div>
      ) : activeView === 'sprints' ? (
        <PlannerSprintsView
          board={activeBoard}
          sprints={activeBoard.sprints || []}
          onCreateSprint={() => setIsSprintModalOpen(true)}
          onUpdateStatus={handleUpdateSprintStatus}
          onDeleteSprint={handleDeleteSprint}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {activeBoard.columns.map((column, colIdx) => {
            const visibleTasks = filterTasks(column.tasks || []);
            const overWip = Boolean(column.wipLimit && (column.tasks?.length || 0) > column.wipLimit);
            const isDropTarget = dragOverColumnId === column.id;
            const prevCol = colIdx > 0 ? activeBoard.columns[colIdx - 1] : null;
            const nextCol = colIdx < activeBoard.columns.length - 1 ? activeBoard.columns[colIdx + 1] : null;

            return (
              <section
                key={column.id}
                aria-label={`Columna ${column.title}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverColumnId !== column.id) setDragOverColumnId(column.id);
                }}
                onDragLeave={() => {
                  if (dragOverColumnId === column.id) setDragOverColumnId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverColumnId(null);
                  if (draggedTask) {
                    handleMoveTask(draggedTask.taskId, draggedTask.fromColumnId, column.id);
                    setDraggedTask(null);
                  }
                }}
                className={`rounded-2xl p-3 bg-slate-100/95 dark:bg-slate-900/75 border transition-colors min-h-[320px] flex flex-col gap-3 ${
                  isDropTarget
                    ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/70 dark:bg-blue-950/30'
                    : overWip
                    ? 'border-amber-400 dark:border-amber-600'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Column header */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate uppercase tracking-wide">
                      {column.title}
                    </h2>
                    <span
                      className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full ${
                        overWip
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          : 'bg-slate-200/90 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {visibleTasks.length}
                      {column.wipLimit ? `/${column.wipLimit}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setTaskModalState({ open: true, columnId: column.id })}
                      aria-label={`Añadir tarea a ${column.title}`}
                      title="Añadir tarea"
                      className="p-1 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    {activeBoard.columns.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(column)}
                        aria-label={`Eliminar columna ${column.title}`}
                        title="Eliminar columna"
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Tasks list */}
                <div className="space-y-2.5 flex-1">
                  {visibleTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-[11px] text-slate-400">
                      Arrastra una tarea aquí o pulsa +
                    </div>
                  ) : (
                    visibleTasks.map((task) => {
                      const prio = PRIORITY_META[(task.priority || 'medium').toLowerCase()] || PRIORITY_META.medium;
                      const typeMeta = TASK_TYPE_META[(task.type || 'task').toLowerCase()] || TASK_TYPE_META.task;
                      const labels = parseTaskLabels(task.labels);
                      const commentCount = task._count?.comments || 0;

                      return (
                        <article
                          key={task.id}
                          draggable
                          onDragStart={() => setDraggedTask({ taskId: task.id, fromColumnId: column.id })}
                          onDragEnd={() => {
                            setDraggedTask(null);
                            setDragOverColumnId(null);
                          }}
                          className="group rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 p-3 shadow-xs hover:border-blue-400/70 dark:hover:border-blue-500/60 transition-all space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                              {task.key}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${typeMeta.className}`}>
                                {typeMeta.label}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${prio.badgeClass}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${prio.dotClass}`} />
                                {prio.label}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedTask(task)}
                            className="block w-full text-left text-xs font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors cursor-pointer"
                          >
                            {task.title}
                          </button>

                          {task.description && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                              {task.description}
                            </p>
                          )}

                          {labels.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {labels.slice(0, 3).map((lbl) => (
                                <span
                                  key={lbl}
                                  className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700"
                                >
                                  #{lbl}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <div className="flex items-center gap-2 min-w-0">
                              {task.assignee ? (
                                <span className="inline-flex items-center gap-1 truncate max-w-[110px]" title={task.assignee.name}>
                                  <UserIcon className="w-3 h-3 text-blue-500 shrink-0" />
                                  <span className="truncate">{task.assignee.name.split(' ')[0]}</span>
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">Sin asignar</span>
                              )}
                              {task.dueDate && (
                                <span className="inline-flex items-center gap-1 shrink-0">
                                  <Calendar className="w-3 h-3" />
                                  {new Date(task.dueDate).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}
                                </span>
                              )}
                              {commentCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 shrink-0">
                                  <MessageSquare className="w-3 h-3" />
                                  {commentCount}
                                </span>
                              )}
                              {task.verified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                            </div>

                            {/* Keyboard & mobile friendly column move controls */}
                            <div className="flex items-center gap-0.5 shrink-0">
                              {prevCol && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveTask(task.id, column.id, prevCol.id)}
                                  aria-label={`Mover ${task.key} a ${prevCol.title}`}
                                  title={`Mover a ${prevCol.title}`}
                                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {nextCol && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveTask(task.id, column.id, nextCol.id)}
                                  aria-label={`Mover ${task.key} a ${nextCol.title}`}
                                  title={`Mover a ${nextCol.title}`}
                                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                                >
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Centered Modals */}
      <CreateBoardModal
        isOpen={isBoardModalOpen}
        onClose={() => setIsBoardModalOpen(false)}
        onCreated={(board) => {
          setSelectedBoardId(board.id);
          loadPlannerData();
        }}
      />

      <CreateColumnModal
        isOpen={isColumnModalOpen}
        boardId={activeBoard?.id || ''}
        onClose={() => setIsColumnModalOpen(false)}
        onCreated={loadPlannerData}
      />

      <CreateTaskModal
        isOpen={taskModalState.open}
        board={activeBoard}
        defaultColumnId={taskModalState.columnId}
        users={users}
        onClose={() => setTaskModalState({ open: false })}
        onCreated={loadPlannerData}
      />

      <CreateSprintModal
        isOpen={isSprintModalOpen}
        board={activeBoard}
        onClose={() => setIsSprintModalOpen(false)}
        onCreated={loadPlannerData}
      />

      <TaskDetailModal
        task={selectedTask}
        columns={activeBoard?.columns || []}
        sprints={activeBoard?.sprints || []}
        users={users}
        onClose={() => setSelectedTask(null)}
        onUpdated={loadPlannerData}
        onDeleteRequest={handleDeleteTask}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmState?.open)}
        onClose={() => setConfirmState(null)}
        onConfirm={() => {
          confirmState?.onConfirm();
        }}
        title={confirmState?.title || 'Confirmar acción'}
        message={confirmState?.message || ''}
        confirmText="Eliminar"
        isDestructive
      />
    </div>
  );
};
