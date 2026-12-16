import React, { useState, useEffect } from 'react';
import {
  Kanban,
  Plus,
  Send,
  Trash2,
  MessageSquare,
  Calendar,
  Columns3,
  Zap,
  CheckCircle2,
  User as UserIcon,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { apiRequest } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  PlannerBoardModel,
  PlannerColumn,
  PlannerComment,
  PlannerSprint,
  PlannerTask,
  PlannerUser,
  parseTaskLabels,
} from './planner.types';

const inputClass =
  'w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20';
const labelClass = 'block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1';

interface CreateBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (board: PlannerBoardModel) => void;
}

export const CreateBoardModal: React.FC<CreateBoardModalProps> = ({ isOpen, onClose, onCreated }) => {
  const toast = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [methodology, setMethodology] = useState<'scrum' | 'kanban' | 'hybrid'>('scrum');
  const [budgetedHours, setBudgetedHours] = useState('120');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    const res = await apiRequest<PlannerBoardModel>('/planner/boards', {
      method: 'POST',
      body: JSON.stringify({
        name: name.trim(),
        description: description.trim() || undefined,
        methodology,
        boardType: 'group',
        budgetedHours: budgetedHours ? Number(budgetedHours) : undefined,
      }),
    });
    setSubmitting(false);
    if (res.success && res.data) {
      toast.success('Tablero creado', `"${res.data.name}" está listo con sus columnas iniciales.`);
      setName('');
      setDescription('');
      setMethodology('scrum');
      setBudgetedHours('120');
      onCreated(res.data);
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nuevo Tablero del Planificador"
      subtitle="Se crearán automáticamente 4 columnas Kanban base"
      icon={Kanban}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="planner-board-name" className={labelClass}>
            Nombre del tablero *
          </label>
          <input
            id="planner-board-name"
            data-testid="input-planner-board-name"
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Lanzamiento Q4 — Integraciones ERP"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="planner-board-desc" className={labelClass}>
            Descripción
          </label>
          <textarea
            id="planner-board-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Objetivo del tablero, alcance y equipo responsable..."
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="planner-board-methodology" className={labelClass}>
              Metodología
            </label>
            <select
              id="planner-board-methodology"
              value={methodology}
              onChange={(e) => setMethodology(e.target.value as any)}
              className={inputClass}
            >
              <option value="scrum">Scrum (Sprints + Tablero)</option>
              <option value="kanban">Kanban (Flujo continuo)</option>
              <option value="hybrid">Híbrido Ágil</option>
            </select>
          </div>
          <div>
            <label htmlFor="planner-board-hours" className={labelClass}>
              Presupuesto de horas
            </label>
            <input
              id="planner-board-hours"
              type="number"
              min={0}
              step={1}
              value={budgetedHours}
              onChange={(e) => setBudgetedHours(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            data-testid="btn-submit-planner-board"
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Creando...' : 'Crear Tablero'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

interface CreateColumnModalProps {
  isOpen: boolean;
  boardId: string;
  onClose: () => void;
  onCreated: () => void;
}

export const CreateColumnModal: React.FC<CreateColumnModalProps> = ({ isOpen, boardId, onClose, onCreated }) => {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('in_progress');
  const [wipLimit, setWipLimit] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !boardId) return;
    setSubmitting(true);
    const res = await apiRequest('/planner/columns', {
      method: 'POST',
      body: JSON.stringify({
        boardId,
        title: title.trim(),
        status,
        wipLimit: wipLimit ? parseInt(wipLimit, 10) : undefined,
      }),
    });
    setSubmitting(false);
    if (res.success) {
      toast.success('Columna añadida', `Columna "${title.trim()}" creada correctamente.`);
      setTitle('');
      setWipLimit('');
      onCreated();
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Añadir Columna al Tablero"
      subtitle="Define un nuevo estado de flujo con límite WIP opcional"
      icon={Columns3}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="planner-col-title" className={labelClass}>
            Nombre de la columna *
          </label>
          <input
            id="planner-col-title"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. QA / Pruebas"
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="planner-col-status" className={labelClass}>
              Estado semántico
            </label>
            <select
              id="planner-col-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={inputClass}
            >
              <option value="todo">Por Hacer</option>
              <option value="in_progress">En Progreso</option>
              <option value="review">En Revisión</option>
              <option value="done">Completado</option>
            </select>
          </div>
          <div>
            <label htmlFor="planner-col-wip" className={labelClass}>
              Límite WIP
            </label>
            <input
              id="planner-col-wip"
              type="number"
              min={1}
              max={50}
              value={wipLimit}
              onChange={(e) => setWipLimit(e.target.value)}
              placeholder="Sin límite"
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Guardando...' : 'Añadir Columna'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

interface CreateTaskModalProps {
  isOpen: boolean;
  board: PlannerBoardModel | null;
  defaultColumnId?: string;
  users: PlannerUser[];
  onClose: () => void;
  onCreated: () => void;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  isOpen,
  board,
  defaultColumnId,
  users,
  onClose,
  onCreated,
}) => {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [columnId, setColumnId] = useState(defaultColumnId || '');
  const [sprintId, setSprintId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [type, setType] = useState('task');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [labelsInput, setLabelsInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && board) {
      setColumnId(defaultColumnId || board.columns[0]?.id || '');
      const activeSprint = board.sprints.find((s) => s.status === 'active');
      setSprintId(activeSprint?.id || '');
    }
  }, [isOpen, board, defaultColumnId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!board || !title.trim()) return;
    setSubmitting(true);
    const labels = labelsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await apiRequest('/planner/tasks', {
      method: 'POST',
      body: JSON.stringify({
        boardId: board.id,
        columnId: columnId || undefined,
        sprintId: sprintId || undefined,
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        type,
        assigneeId: assigneeId || undefined,
        dueDate: dueDate || undefined,
        labels,
      }),
    });
    setSubmitting(false);
    if (res.success) {
      toast.success('Tarea creada', `"${title.trim()}" añadida al tablero.`);
      setTitle('');
      setDescription('');
      setLabelsInput('');
      setDueDate('');
      onCreated();
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva Tarea en Tablero"
      subtitle={board ? `Tablero: ${board.name}` : undefined}
      icon={Plus}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="planner-task-title" className={labelClass}>
            Título de la tarea *
          </label>
          <input
            id="planner-task-title"
            data-testid="input-planner-task-title"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Implementar verificación HMAC en webhooks"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="planner-task-desc" className={labelClass}>
            Descripción técnica
          </label>
          <textarea
            id="planner-task-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Criterios de aceptación, dependencias o notas de implementación..."
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="planner-task-col" className={labelClass}>
              Columna
            </label>
            <select
              id="planner-task-col"
              value={columnId}
              onChange={(e) => setColumnId(e.target.value)}
              className={inputClass}
            >
              {(board?.columns || []).map((col) => (
                <option key={col.id} value={col.id}>
                  {col.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="planner-task-priority" className={labelClass}>
              Prioridad
            </label>
            <select
              id="planner-task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className={inputClass}
            >
              <option value="low">Baja</option>
              <option value="medium">Media</option>
              <option value="high">Alta</option>
              <option value="urgent">Urgente</option>
            </select>
          </div>
          <div>
            <label htmlFor="planner-task-type" className={labelClass}>
              Tipo
            </label>
            <select
              id="planner-task-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className={inputClass}
            >
              <option value="task">Tarea</option>
              <option value="feature">Funcionalidad</option>
              <option value="improvement">Mejora</option>
              <option value="bug">Incidencia</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="planner-task-assignee" className={labelClass}>
              Responsable
            </label>
            <select
              id="planner-task-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className={inputClass}
            >
              <option value="">Sin asignar</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="planner-task-sprint" className={labelClass}>
              Sprint
            </label>
            <select
              id="planner-task-sprint"
              value={sprintId}
              onChange={(e) => setSprintId(e.target.value)}
              className={inputClass}
            >
              <option value="">Backlog (Sin sprint)</option>
              {(board?.sprints || []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="planner-task-due" className={labelClass}>
              Fecha límite
            </label>
            <input
              id="planner-task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="planner-task-labels" className={labelClass}>
            Etiquetas (separadas por coma)
          </label>
          <input
            id="planner-task-labels"
            type="text"
            value={labelsInput}
            onChange={(e) => setLabelsInput(e.target.value)}
            placeholder="backend, erp, prioridad"
            className={inputClass}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            data-testid="btn-submit-planner-task"
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Guardando...' : 'Crear Tarea'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

interface CreateSprintModalProps {
  isOpen: boolean;
  board: PlannerBoardModel | null;
  onClose: () => void;
  onCreated: () => void;
}

export const CreateSprintModal: React.FC<CreateSprintModalProps> = ({ isOpen, board, onClose, onCreated }) => {
  const toast = useToast();
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [status, setStatus] = useState<'planned' | 'active' | 'completed'>('active');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!board || !name.trim()) return;
    setSubmitting(true);
    const res = await apiRequest('/planner/sprints', {
      method: 'POST',
      body: JSON.stringify({
        boardId: board.id,
        name: name.trim(),
        goal: goal.trim() || undefined,
        startDate,
        endDate,
        status,
      }),
    });
    setSubmitting(false);
    if (res.success) {
      toast.success('Sprint creado', `Sprint "${name.trim()}" añadido a ${board.name}.`);
      setName('');
      setGoal('');
      onCreated();
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nuevo Sprint Scrum"
      subtitle={board ? `Tablero: ${board.name}` : undefined}
      icon={Zap}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="planner-sprint-name" className={labelClass}>
            Nombre del sprint *
          </label>
          <input
            id="planner-sprint-name"
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Sprint 4 — Facturación y Conciliación"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="planner-sprint-goal" className={labelClass}>
            Objetivo del sprint
          </label>
          <textarea
            id="planner-sprint-goal"
            rows={2}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Entregables principales comprometidos para esta iteración..."
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="planner-sprint-start" className={labelClass}>
              Inicio *
            </label>
            <input
              id="planner-sprint-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="planner-sprint-end" className={labelClass}>
              Fin *
            </label>
            <input
              id="planner-sprint-end"
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="planner-sprint-status" className={labelClass}>
              Estado
            </label>
            <select
              id="planner-sprint-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className={inputClass}
            >
              <option value="planned">Planificado</option>
              <option value="active">Activo</option>
              <option value="completed">Completado</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Creando...' : 'Crear Sprint'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

interface TaskDetailModalProps {
  task: PlannerTask | null;
  columns: PlannerColumn[];
  sprints: PlannerSprint[];
  users: PlannerUser[];
  onClose: () => void;
  onUpdated: () => void;
  onDeleteRequest: (task: PlannerTask) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  columns,
  sprints,
  users,
  onClose,
  onUpdated,
  onDeleteRequest,
}) => {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [columnId, setColumnId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [type, setType] = useState('task');
  const [assigneeId, setAssigneeId] = useState('');
  const [sprintId, setSprintId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [verified, setVerified] = useState(false);
  const [saving, setSaving] = useState(false);

  const [comments, setComments] = useState<PlannerComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description || '');
    setColumnId(task.columnId || '');
    setPriority(task.priority || 'medium');
    setType(task.type || 'task');
    setAssigneeId(task.assigneeId || '');
    setSprintId(task.sprintId || '');
    setDueDate(task.dueDate ? task.dueDate.slice(0, 10) : '');
    setVerified(Boolean(task.verified));

    apiRequest<PlannerComment[]>(`/planner/tasks/${task.id}/comments`, { useCache: false }).then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setComments(res.data);
      } else {
        setComments([]);
      }
    });
  }, [task]);

  if (!task) return null;

  const labels = parseTaskLabels(task.labels);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const res = await apiRequest(`/planner/tasks/${task.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: title.trim(),
        description: description.trim() || null,
        columnId: columnId || undefined,
        priority,
        type,
        assigneeId: assigneeId || null,
        sprintId: sprintId || null,
        dueDate: dueDate || null,
        verified,
      }),
    });
    setSaving(false);
    if (res.success) {
      toast.success('Tarea actualizada', `Cambios guardados en ${task.key}.`);
      onUpdated();
      onClose();
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    const res = await apiRequest<PlannerComment>(`/planner/tasks/${task.id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content: commentText.trim() }),
    });
    setPostingComment(false);
    if (res.success && res.data) {
      setComments((prev) => [...prev, res.data!]);
      setCommentText('');
      onUpdated();
    }
  };

  return (
    <Modal
      isOpen={Boolean(task)}
      onClose={onClose}
      title={`${task.key} — Detalle de Tarea`}
      subtitle={labels.length > 0 ? `Etiquetas: ${labels.join(', ')}` : 'Edición y seguimiento en tiempo real'}
      icon={CheckCircle2}
      size="2xl"
    >
      <div className="space-y-5">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="detail-task-title" className={labelClass}>
              Título *
            </label>
            <input
              id="detail-task-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="detail-task-desc" className={labelClass}>
              Descripción
            </label>
            <textarea
              id="detail-task-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="detail-task-col" className={labelClass}>
                Columna
              </label>
              <select
                id="detail-task-col"
                value={columnId}
                onChange={(e) => setColumnId(e.target.value)}
                className={inputClass}
              >
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="detail-task-priority" className={labelClass}>
                Prioridad
              </label>
              <select
                id="detail-task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className={inputClass}
              >
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="urgent">Urgente</option>
              </select>
            </div>
            <div>
              <label htmlFor="detail-task-type" className={labelClass}>
                Tipo
              </label>
              <select
                id="detail-task-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className={inputClass}
              >
                <option value="task">Tarea</option>
                <option value="feature">Funcionalidad</option>
                <option value="improvement">Mejora</option>
                <option value="bug">Incidencia</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="detail-task-assignee" className={labelClass}>
                Responsable
              </label>
              <select
                id="detail-task-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className={inputClass}
              >
                <option value="">Sin asignar</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="detail-task-sprint" className={labelClass}>
                Sprint
              </label>
              <select
                id="detail-task-sprint"
                value={sprintId}
                onChange={(e) => setSprintId(e.target.value)}
                className={inputClass}
              >
                <option value="">Backlog (Sin sprint)</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="detail-task-due" className={labelClass}>
                Fecha límite
              </label>
              <input
                id="detail-task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => setVerified(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Marcar tarea como verificada (QA / Revisión completada)</span>
          </label>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onDeleteRequest(task)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Eliminar tarea</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </div>
        </form>

        {/* Comments section */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Comentarios ({comments.length})</span>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {comments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                Aún no hay comentarios en esta tarea.
              </p>
            ) : (
              comments.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <UserIcon className="w-3 h-3 text-blue-500" />
                      {c.user?.name || 'Miembro del equipo'}
                    </span>
                    <span className="text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(c.createdAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{c.content}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddComment} className="flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Escribe una actualización o nota para el equipo..."
              className={inputClass}
            />
            <button
              type="submit"
              disabled={postingComment || !commentText.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Enviar</span>
            </button>
          </form>
        </div>
      </div>
    </Modal>
  );
};
