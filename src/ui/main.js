import { germanMapLabels } from '../languages/de/map-labels.js';
import { riversideGridTown } from '../maps/riverside-grid.js';
import { mountTownMap } from './town-map-view.js';

const canvas = document.getElementById('map');
const description = document.getElementById('map-description');

mountTownMap(canvas, description, riversideGridTown, germanMapLabels);
