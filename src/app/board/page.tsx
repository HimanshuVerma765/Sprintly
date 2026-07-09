'use client';

import { useEffect, useState } from 'react';
import { 
  DndContext, 
  DragOverlay, 
  closestCorners, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors,
  DragStartEvent,
  DragOverEvent,
  DragEndEvent,
  defaultDropAnimationSideEffects
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';

import { isCompletedThisWeek } from '@/lib/dates';
import { CleanedTask } from '@/lib/clean';
import { TaskCard } from '@/components/board/TaskCard';
import { Column } from '@/components/board/Column';

const COLUMNS = ['Backlog', 'In Progress', 'Review', 'Done'];

export default function BoardPage() {
  const [tasks, setTasks] = useState<CleanedTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTask, setActiveTask] = useState<CleanedTask | null>(null);
  
  const [issuesFixed, setIssuesFixed] = useState(0);
  const [tasksLoaded, setTasksLoaded] = useState(0);

  useEffect(() => {
    const savedFixed = localStorage.getItem('sprintly_issues_fixed');
    const savedLoaded = localStorage.getItem('sprintly_tasks_loaded');
    if (savedFixed && savedLoaded) {
      setIssuesFixed(parseInt(savedFixed, 10));
      setTasksLoaded(parseInt(savedLoaded, 10));
    }
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    try {
      const res = await fetch('/api/tasks');
      const data = await res.json();
      if (res.ok && data.ok) {
        setTasks(data.data);
      } else {
        setError(data.error || 'Failed to fetch tasks');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!confirm('This will wipe existing data. Continue?')) return;
    setLoading(true);
    try {
      const res = await fetch('/api/board/reset', { method: 'POST' });
      if (res.ok) {
        window.location.reload();
      } else {
        const data = await res.json();
        alert('Import failed: ' + data.error);
      }
    } catch (err) {
      alert('Import failed');
    } finally {
      setLoading(false);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const task = tasks.find(t => t.id === active.id);
    if (task) setActiveTask(task);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    if (activeId === overId) return;

    const isActiveTask = active.data.current?.type === 'Task';
    const isOverTask = over.data.current?.type === 'Task';
    const isOverColumn = over.data.current?.type === 'Column';

    if (!isActiveTask) return;

    setTasks(prev => {
      const activeIndex = prev.findIndex(t => t.id === activeId);
      const activeTaskItem = prev[activeIndex];
      
      if (isOverTask) {
        const overIndex = prev.findIndex(t => t.id === overId);
        const overTaskItem = prev[overIndex];
        
        if (activeTaskItem.status !== overTaskItem.status) {
          activeTaskItem.status = overTaskItem.status;
          return arrayMove(prev, activeIndex, overIndex);
        }
        return arrayMove(prev, activeIndex, overIndex);
      }
      
      if (isOverColumn) {
        const overStatus = overId as string;
        if (activeTaskItem.status !== overStatus) {
          activeTaskItem.status = overStatus;
          return arrayMove(prev, activeIndex, prev.length);
        }
      }
      
      return prev;
    });
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;
    
    const activeTaskMatch = tasks.find(t => t.id === active.id);
    if (!activeTaskMatch) return;

    const colTasks = tasks.filter(t => t.status === activeTaskMatch.status);
    const newPosition = colTasks.findIndex(t => t.id === activeTaskMatch.id);
    
    // Save state for rollback
    const previousTasks = [...tasks];

    try {
      const res = await fetch('/api/tasks/move', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeTaskMatch.id,
          status: activeTaskMatch.status,
          position: newPosition
        })
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        alert(`Move rejected: ${data.error || 'Server error'}`);
        await fetchTasks();
      }
    } catch (err) {
      alert('Network error during move');
      await fetchTasks();
    }
  };

  const dropAnimation = {
    sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.4' } } }),
  };

  if (loading) return <div className="p-8">Loading...</div>;
  if (error) return <div className="p-8 text-red-500">{error}</div>;

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-900">
      <header className="flex justify-between items-center p-4 bg-white dark:bg-gray-800 border-b dark:border-gray-700">
        <h1 className="text-xl font-bold">Sprintly Board</h1>
        <div className="flex items-center gap-4">
          {(issuesFixed > 0 || tasksLoaded > 0) && (
            <span className="px-3 py-1 bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 rounded-full text-sm font-medium">
              {issuesFixed} issues fixed · {tasksLoaded} tasks loaded
            </span>
          )}
          <button 
            onClick={handleImport}
            className="px-4 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 rounded text-sm font-medium"
          >
            Reset & Import Data
          </button>
        </div>
      </header>
      
      <main className="flex-1 overflow-x-auto p-4">
        <DndContext 
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-6 h-full min-w-max">
            {COLUMNS.map(col => {
              const colTasks = tasks.filter(t => t.status === col);
              const totalHours = colTasks.reduce((sum, t) => sum + (t.estimate_hours || 0), 0);
              
              let doneThisWeek = undefined;
              if (col === 'Done') {
                 doneThisWeek = colTasks
                  .filter(t => isCompletedThisWeek(t.completed_date))
                  .reduce((sum, t) => sum + (t.estimate_hours || 0), 0);
              }

              return (
                <Column 
                  key={col} 
                  id={col} 
                  title={col} 
                  tasks={colTasks} 
                  totalHours={totalHours} 
                  doneThisWeek={doneThisWeek} 
                />
              );
            })}
          </div>
          
          <DragOverlay dropAnimation={dropAnimation}>
            {activeTask ? <TaskCard task={activeTask} /> : null}
          </DragOverlay>
        </DndContext>
      </main>
    </div>
  );
}
