import { test, expect } from 'vitest';
import { cleanTasks } from './clean';
import rawData from '../data/tasks.json';

test('cleans data correctly based on spec rules', () => {
  const result = cleanTasks(rawData);
  expect(result.issuesFixed).toBe(13);
  expect(result.tasksLoaded).toBe(37);
});
