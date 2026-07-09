export interface RawTask {
  id: string;
  title: string;
  status: any;
  assignee: any;
  priority: any;
  labels?: string[];
  due_date?: any;
  estimate_hours?: any;
}

export interface CleanedTask {
  id: string;
  title: string;
  status: string;
  assignee: string | null;
  priority: string;
  labels: string[];
  due_date: string | null;
  estimate_hours: number;
  has_warning: boolean;
  position: number;
}

function parseDate(dateStr: string): Date | null {
  // ISO: 2026-06-10
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) return d;
  }
  
  // DD/MM/YYYY: 10/06/2026
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) {
    const [dd, mm, yyyy] = dateStr.split('/');
    const d = new Date(`${yyyy}-${mm}-${dd}`);
    if (!isNaN(d.getTime())) return d;
  }
  
  // June 5, 2026
  const d3 = new Date(dateStr);
  if (!isNaN(d3.getTime())) return d3;
  
  return null;
}

export function cleanTasks(rawTasks: RawTask[]) {
  let issuesFixed = 0;
  
  // 1. Dedupe (keep later)
  const idMap = new Map<string, RawTask>();
  let duplicates = 0;
  
  for (const t of rawTasks) {
    if (idMap.has(t.id)) {
      duplicates++;
    }
    idMap.set(t.id, t);
  }
  
  issuesFixed += duplicates;
  
  const validStatuses = ['Backlog', 'In Progress', 'Review', 'Done'];
  const validStatusesLower = validStatuses.map(s => s.toLowerCase());
  
  const cleaned: CleanedTask[] = [];
  let position = 0;
  
  for (const raw of idMap.values()) {
    let has_warning = false;
    let status = 'Backlog';
    
    // Status
    if (typeof raw.status === 'string') {
      const idx = validStatusesLower.indexOf(raw.status.toLowerCase());
      if (idx !== -1) {
        status = validStatuses[idx];
      } else {
        has_warning = true;
        issuesFixed++;
      }
    } else {
      has_warning = true;
      issuesFixed++;
    }
    
    // Assignee
    let assignee = raw.assignee;
    if (assignee === null || assignee === '' || assignee === 'N/A' || assignee === 'n/a') {
      assignee = 'Unassigned';
      issuesFixed++;
    } else if (typeof assignee !== 'string') {
       assignee = 'Unassigned';
       issuesFixed++;
    }
    
    // Estimate
    let estimate_hours = 0;
    if (typeof raw.estimate_hours === 'number') {
      if (raw.estimate_hours < 0) {
        issuesFixed++;
      } else {
        estimate_hours = raw.estimate_hours;
      }
    } else if (typeof raw.estimate_hours === 'string') {
      const parsed = parseInt(raw.estimate_hours, 10);
      if (isNaN(parsed)) {
        issuesFixed++;
      } else if (parsed < 0) {
        issuesFixed++;
      } else {
        estimate_hours = parsed; // valid string, not a repair
      }
    } else if (raw.estimate_hours !== undefined && raw.estimate_hours !== null) {
      issuesFixed++;
    }
    
    // Dates
    let due_date = null;
    if (raw.due_date && typeof raw.due_date === 'string') {
      const d = parseDate(raw.due_date);
      if (d) {
        due_date = d.toISOString();
      }
    }
    
    cleaned.push({
      id: raw.id,
      title: raw.title,
      status,
      assignee,
      priority: typeof raw.priority === 'string' ? raw.priority.toLowerCase() : 'medium',
      labels: Array.isArray(raw.labels) ? raw.labels : [],
      due_date,
      estimate_hours,
      has_warning,
      position: position++
    });
  }
  
  return {
    cleaned,
    issuesFixed,
    tasksLoaded: cleaned.length
  };
}
