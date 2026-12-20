import { landmarkName } from './location-label.js';

/** The start, heading and destination chips shown above a task. */
export function taskSummary(task, labels) {
  return [
    { kind: 'start', label: 'Start', value: landmarkName(labels, task.start) },
    { kind: 'heading', label: 'Facing', value: task.heading },
    { kind: 'destination', label: 'Destination', value: landmarkName(labels, task.destination) },
  ];
}

/** The composed model sentence shown after a task, next to the rows the learner assembled. */
export function modelAnswer(task) {
  return { label: 'Model route', text: task.text };
}
