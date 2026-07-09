export function getWeekBoundaries() {
  const now = new Date();
  const day = now.getDay();
  // Mon = 1, Sun = 0. If Sun (0), shift to 7 for math.
  const diffToMon = day === 0 ? -6 : 1 - day;
  
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMon);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  return { monday, sunday };
}

export function isCompletedThisWeek(completedDateStr: string | null) {
  if (!completedDateStr) return false;
  
  const { monday, sunday } = getWeekBoundaries();
  const d = new Date(completedDateStr);
  
  return d >= monday && d <= sunday;
}
