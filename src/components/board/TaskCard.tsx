import { CleanedTask } from '@/lib/clean';

export function TaskCard({ task }: { task: CleanedTask }) {
  return (
    <div className="bg-white dark:bg-gray-700 p-3 rounded shadow-sm border border-gray-200 dark:border-gray-600 cursor-grab active:cursor-grabbing">
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs font-mono text-gray-500">{task.id}</span>
        {task.has_warning && (
          <span className="text-yellow-500" title="Data issue flagged during import">⚠️</span>
        )}
      </div>
      <h3 className="text-sm font-medium mb-2 text-gray-900 dark:text-gray-100">{task.title}</h3>
      <div className="flex justify-between items-center text-xs text-gray-500">
        <span className="bg-gray-100 dark:bg-gray-600 px-2 py-1 rounded">
          {task.assignee || 'Unassigned'}
        </span>
        <span>{task.estimate_hours}h</span>
      </div>
    </div>
  );
}
