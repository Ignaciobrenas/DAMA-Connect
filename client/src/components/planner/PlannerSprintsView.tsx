import React from 'react';
import { Calendar, CheckCircle2, Play, Plus, Trash2, Zap } from 'lucide-react';
import { PlannerBoardModel, PlannerSprint, SPRINT_STATUS_META } from './planner.types';

interface PlannerSprintsViewProps {
  board: PlannerBoardModel | null;
  sprints: PlannerSprint[];
  onCreateSprint: () => void;
  onUpdateStatus: (sprint: PlannerSprint, status: 'planned' | 'active' | 'completed') => void;
  onDeleteSprint: (sprint: PlannerSprint) => void;
}

export const PlannerSprintsView: React.FC<PlannerSprintsViewProps> = ({
  board,
  sprints,
  onCreateSprint,
  onUpdateStatus,
  onDeleteSprint,
}) => {
  const boardTasks = board ? board.columns.flatMap((c) => c.tasks) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Sprints Scrum {board ? `— ${board.name}` : ''}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Organiza iteraciones con objetivos claros y seguimiento automático de tareas completadas.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateSprint}
          disabled={!board}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nuevo Sprint</span>
        </button>
      </div>

      {sprints.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center space-y-2 border border-slate-200 dark:border-slate-800">
          <Zap className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No hay sprints creados en este tablero
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Crea un sprint para agrupar tareas y medir el avance de cada iteración.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sprints.map((sprint) => {
            const linkedTasks = boardTasks.filter((t) => t.sprintId === sprint.id);
            const doneTasks = linkedTasks.filter((t) => t.status === 'done').length;
            const pct = linkedTasks.length > 0 ? Math.round((doneTasks / linkedTasks.length) * 100) : 0;
            const meta = SPRINT_STATUS_META[sprint.status] || SPRINT_STATUS_META.planned;

            return (
              <div
                key={sprint.id}
                className="glass-card rounded-2xl p-5 border border-slate-200/90 dark:border-slate-800 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{sprint.name}</h3>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.className}`}>
                        {meta.label}
                      </span>
                    </div>
                    {sprint.goal && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{sprint.goal}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteSprint(sprint)}
                    aria-label={`Eliminar ${sprint.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(sprint.startDate).toLocaleDateString('es-ES')} —{' '}
                    {new Date(sprint.endDate).toLocaleDateString('es-ES')}
                  </span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {doneTasks}/{linkedTasks.length} tareas ({pct}%)
                  </span>
                </div>

                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  {sprint.status === 'planned' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(sprint, 'active')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>Iniciar Sprint</span>
                    </button>
                  )}
                  {sprint.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(sprint, 'completed')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Cerrar Sprint</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
