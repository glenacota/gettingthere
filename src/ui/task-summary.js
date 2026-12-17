import { landmarkName } from './location-label.js';

export function taskSummary(task, labels) {
  return [
    { kind: 'start', label: 'Start', value: landmarkName(labels, task.start), lang: 'de' },
    { kind: 'heading', label: 'Facing', value: task.heading, lang: 'en' },
    { kind: 'destination', label: 'Destination', value: landmarkName(labels, task.destination), lang: 'de' },
  ];
}
