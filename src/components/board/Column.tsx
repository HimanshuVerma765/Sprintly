import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { SortableCard } from './SortableCard';
import { CleanedTask } from '@/lib/clean';

interface ColumnProps {
  id: string;
  title: string;
  tasks: CleanedTask[];
  totalHours: number;
  doneThisWeek?: number;
}

export function Column({ id, title, tasks, totalHours, doneThisWeek }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: {
      type: 'Column',
    }
  });

  return (
    <div className={`w-80 flex flex-col bg-gray-100 dark:bg-gray-800 rounded-lg max-h-full transition-colors ${isOver ? 'bg-gray-200 dark:bg-gray-700' : ''}`}>
      <div className="p-3 border-b dark:border-gray-700 flex justify-between items-center">
        <h2 className="font-semibold text-gray-700 dark:text-gray-200">{title}</h2>
        <div className="text-xs text-gray-500 dark:text-gray-400">
          {tasks.length} cards · {totalHours}h
          {doneThisWeek !== undefined && (
            <span className="ml-1 text-green-600 dark:text-green-400">({doneThisWeek}h)</span>
          )}
        </div>
      </div>
      
      <div ref={setNodeRef} className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[150px]">
        <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map(task => (
            <SortableCard key={task.id} task={task} />
          ))}
        </SortableContext>
      </div>
    </div>
  );
}
