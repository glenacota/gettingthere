const COLORS = Object.freeze({
  ink: '#48565a',
  wall: '#ffe5ae',
  roof: '#d97e6f',
  window: '#b5dce1',
  leaf: '#70ae80',
  darkLeaf: '#4d8c68',
  water: '#85c5d0',
  paper: '#fff8e6',
});

function line(context, points, color = COLORS.ink, width = 1.5) {
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) context.lineTo(x, y);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function shape(context, points, fill, stroke = COLORS.ink) {
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) context.lineTo(x, y);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = stroke;
  context.lineWidth = 1.5;
  context.stroke();
}

function circle(context, x, y, radius, fill) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
}

function building(context, roof = COLORS.roof) {
  shape(context, [[6, 19], [6, 45], [44, 45], [44, 19]], COLORS.wall);
  shape(context, [[3, 19], [25, 8], [47, 19]], roof);
  shape(context, [[10, 25], [17, 25], [17, 33], [10, 33]], COLORS.window);
  shape(context, [[33, 25], [40, 25], [40, 33], [33, 33]], COLORS.window);
  shape(context, [[21, 32], [29, 32], [29, 45], [21, 45]], COLORS.paper);
}

function awning(context) {
  shape(context, [[6, 19], [44, 19], [42, 25], [8, 25]], COLORS.paper);
  for (const x of [11, 21, 31]) {
    shape(context, [[x, 19], [x + 5, 19], [x + 4, 25], [x - 1, 25]], COLORS.roof, COLORS.roof);
  }
}

const DETAIL_COLORS = Object.freeze({
  ink: '#26292e',
  cream: '#f5eddc',
  creamDark: '#e6d8be',
  sand: '#dec79e',
  sandDark: '#c9ae80',
  terracotta: '#d4734e',
  terracottaDark: '#b55936',
  coral: '#e08d72',
  red: '#d64d47',
  redDark: '#a83631',
  blue: '#6396bd',
  blueDark: '#456e8f',
  sky: '#a8d0ea',
  skyLight: '#d2e8f7',
  navy: '#476582',
  green: '#79ab76',
  greenDark: '#578555',
  mint: '#a5cfa1',
  gold: '#eab852',
  goldDark: '#c99634',
  wood: '#a86e44',
  woodDark: '#7d4f2d',
  stone: '#cfc9be',
  stoneDark: '#ada69a',
  slate: '#88929c',
  slateDark: '#636c75',
  water: '#95c4de',
  white: '#fcfbf8',
  smoke: '#e6e8eb',
});

function detailSetup(context) {
  context.lineWidth = 2;
  context.strokeStyle = DETAIL_COLORS.ink;
  context.fillStyle = DETAIL_COLORS.cream;
  context.lineCap = 'round';
  context.lineJoin = 'round';
}

function detailRoundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function detailEllipsePath(context, x, y, radiusX, radiusY, start = 0, end = Math.PI * 2) {
  // Polygon sampling stays smooth at the illustration's rendered size without requiring ellipse().
  const steps = Math.max(12, Math.ceil(Math.abs(end - start) * 8));
  for (let step = 0; step <= steps; step++) {
    const angle = start + (end - start) * step / steps;
    const pointX = x + Math.cos(angle) * radiusX;
    const pointY = y + Math.sin(angle) * radiusY;
    if (step === 0) context.moveTo(pointX, pointY);
    else context.lineTo(pointX, pointY);
  }
}

function detailBox(context, x, y, width, height, fill, radius = 0) {
  context.save();
  context.fillStyle = fill;
  if (radius > 0) {
    detailRoundedRect(context, x, y, width, height, radius);
  } else {
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + width, y);
    context.lineTo(x + width, y + height);
    context.lineTo(x, y + height);
    context.closePath();
  }
  context.fill();
  context.stroke();
  context.restore();
}

function detailPoly(context, points, fill) {
  context.save();
  context.fillStyle = fill;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) context.lineTo(x, y);
  context.closePath();
  context.fill();
  context.stroke();
  context.restore();
}

function detailWindow(context, x, y, width, height, fill = DETAIL_COLORS.sky, arched = false, mullions = true) {
  context.save();
  context.fillStyle = fill;
  context.strokeStyle = DETAIL_COLORS.ink;
  context.lineWidth = 1.6;
  if (arched) {
    const radius = width / 2;
    context.beginPath();
    context.moveTo(x, y + height);
    context.lineTo(x, y + radius);
    detailEllipsePath(context, x + radius, y + radius, radius, radius, Math.PI, 0);
    context.lineTo(x + width, y + height);
    context.closePath();
  } else {
    detailRoundedRect(context, x, y, width, height, 1.5);
  }
  context.fill();
  context.stroke();
  if (mullions && width >= 8 && height >= 9) {
    context.beginPath();
    context.moveTo(x + width / 2, y + (arched ? width / 3 : 0));
    context.lineTo(x + width / 2, y + height);
    context.moveTo(x, y + height * 0.55);
    context.lineTo(x + width, y + height * 0.55);
    context.stroke();
  }
  context.restore();
}

function detailWindowGrid(context, x, y, columns, rows, width, height, gapX, gapY, fill = DETAIL_COLORS.sky, arched = false) {
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      detailWindow(context, x + column * (width + gapX), y + row * (height + gapY), width, height, fill, arched);
    }
  }
}

function detailTree(context, x, y, scale = 1, canopy = DETAIL_COLORS.green) {
  detailBox(context, x - 2.5 * scale, y - 14 * scale, 5 * scale, 14 * scale, DETAIL_COLORS.wood);
  context.fillStyle = canopy;
  context.beginPath();
  detailEllipsePath(context, x, y - 23 * scale, 10 * scale, 10 * scale);
  detailEllipsePath(context, x - 6 * scale, y - 18 * scale, 7 * scale, 7 * scale);
  detailEllipsePath(context, x + 6 * scale, y - 18 * scale, 7 * scale, 7 * scale);
  context.fill();
  context.stroke();
}

function detailBush(context, x, y, width = 16, height = 9, color = DETAIL_COLORS.green) {
  context.save();
  context.fillStyle = color;
  context.beginPath();
  context.arc(x - width * 0.25, y - height * 0.4, height * 0.55, 0, Math.PI * 2);
  context.arc(x + width * 0.25, y - height * 0.4, height * 0.55, 0, Math.PI * 2);
  context.arc(x, y - height * 0.6, height * 0.65, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.restore();
}

function detailClock(context, x, y, radius, hour = -1.2, minute = 0.4) {
  context.save();
  context.fillStyle = DETAIL_COLORS.white;
  context.beginPath();
  detailEllipsePath(context, x, y, radius, radius);
  context.fill();
  context.stroke();
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + Math.cos(hour) * radius * 0.55, y + Math.sin(hour) * radius * 0.55);
  context.moveTo(x, y);
  context.lineTo(x + Math.cos(minute) * radius * 0.78, y + Math.sin(minute) * radius * 0.78);
  context.stroke();
  context.restore();
}

function detailFlag(context, x, y, color = DETAIL_COLORS.red, height = 16) {
  context.save();
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x, y - height);
  context.stroke();
  detailPoly(context, [[x, y - height], [x + 11, y - height + 3.5], [x, y - height + 7]], color);
  context.restore();
}

function detailGround(context, color = DETAIL_COLORS.green, y = 134, x = 14, width = 132) {
  detailBox(context, x, y, width, 8, color, 4);
}

function detailBrickLines(context, x, y, width, height, rows = 4) {
  context.save();
  context.strokeStyle = 'rgba(38, 41, 46, 0.22)';
  context.lineWidth = 1.2;
  for (let row = 1; row < rows; row++) {
    const lineY = y + (height / rows) * row;
    context.beginPath();
    context.moveTo(x + 4, lineY);
    context.lineTo(x + width - 4, lineY);
    context.stroke();
  }
  context.restore();
}

function detailSign(context, signs, key, x, y, width, height, background, foreground, fontSize) {
  detailBox(context, x, y, width, height, background, 2);
  const text = requiredSign(signs, key);
  context.save();
  context.fillStyle = foreground;
  context.font = `800 ${fontSize}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, x + width / 2, y + height / 2 + 0.5);
  context.restore();
}

const REQUIRED_SIGN_KEYS = Object.freeze({
  theater: ['theater'],
  cinema: ['cinema', 'cinema_now_showing'],
  post_office: ['post_office'],
  police_station: ['police'],
  bank: ['bank'],
  museum: ['museum'],
  library: ['library'],
  supermarket: ['supermarket'],
  restaurant: ['restaurant'],
  hotel: ['hotel'],
  zoo: ['zoo'],
  pharmacy: ['pharmacy'],
});

function requiredSign(signs, key) {
  const text = signs?.[key];
  if (typeof text !== 'string' || text.trim() === '') {
    throw new RangeError(`Missing localized landmark sign "${key}".`);
  }
  return text;
}

function drawDetailedLandmark(context, kind, signs) {
  const p = DETAIL_COLORS;
  detailSetup(context);

  switch (kind) {
    case 'station':
      detailBox(context, 20, 68, 120, 66, p.cream, 3);
      detailBox(context, 18, 64, 124, 6, p.sandDark, 2);
      context.fillStyle = p.skyLight;
      context.beginPath(); context.arc(80, 64, 34, Math.PI, 0); context.closePath(); context.fill(); context.stroke();
      context.save(); context.strokeStyle = p.navy; context.lineWidth = 1.5;
      for (let i = -2; i <= 2; i++) {
        context.beginPath(); context.moveTo(80, 64); context.lineTo(80 + i * 12, 34 + Math.abs(i) * 4); context.stroke();
      }
      context.restore();
      detailBox(context, 64, 42, 32, 24, p.sand, 2); detailClock(context, 80, 54, 9);
      for (let i = 0; i < 4; i++) detailWindow(context, 28 + i * 28, 76, 20, 32, p.sandDark, true, false);
      detailBox(context, 22, 112, 114, 18, p.white, 6); detailBox(context, 22, 121, 114, 5, p.blue);
      for (let i = 0; i < 5; i++) detailBox(context, 30 + i * 20, 115, 14, 6, p.sky, 1.5);
      detailPoly(context, [[132, 112], [144, 122], [144, 130], [132, 130]], p.blue); detailGround(context, p.slate);
      break;
    case 'harbor':
      detailBox(context, 18, 108, 72, 16, p.stone); detailBox(context, 26, 100, 6, 8, p.woodDark); detailBox(context, 56, 100, 6, 8, p.woodDark);
      detailPoly(context, [[32, 108], [38, 42], [54, 42], [60, 108]], p.white);
      detailPoly(context, [[35.5, 72], [56.5, 72], [58, 86], [34, 86]], p.red);
      detailPoly(context, [[37.5, 48], [54.5, 48], [55.5, 60], [36.5, 60]], p.red);
      detailBox(context, 35, 38, 22, 5, p.slateDark, 2); detailBox(context, 39, 26, 14, 12, p.gold, 2);
      detailPoly(context, [[37, 26], [46, 16], [55, 26]], p.red);
      context.save(); context.strokeStyle = p.goldDark; context.setLineDash([3, 3]); context.beginPath();
      context.moveTo(56, 30); context.lineTo(74, 24); context.moveTo(56, 34); context.lineTo(74, 38); context.stroke(); context.restore();
      detailPoly(context, [[78, 110], [84, 120], [128, 120], [134, 110]], p.terracotta);
      context.beginPath(); context.moveTo(104, 110); context.lineTo(104, 58); context.stroke();
      detailPoly(context, [[104, 62], [104, 104], [82, 104]], p.white); detailPoly(context, [[107, 68], [107, 104], [128, 104]], p.cream);
      detailBox(context, 14, 120, 132, 22, p.water, 5);
      context.save(); context.strokeStyle = p.white; context.lineWidth = 1.8; context.beginPath();
      context.moveTo(26, 128); context.quadraticCurveTo(36, 124, 46, 128); context.moveTo(76, 132); context.quadraticCurveTo(88, 128, 100, 132); context.stroke(); context.restore();
      break;
    case 'theater':
      detailBox(context, 22, 56, 116, 78, p.coral, 3); detailBox(context, 36, 40, 88, 94, p.cream, 3);
      detailPoly(context, [[32, 40], [80, 18], [128, 40]], p.terracotta); detailPoly(context, [[46, 40], [80, 24], [114, 40]], p.sand);
      context.fillStyle = p.gold; context.beginPath(); context.arc(80, 33, 6, 0, Math.PI * 2); context.fill(); context.stroke();
      detailWindowGrid(context, 46, 50, 3, 1, 16, 22, 10, 0, p.sky, true);
      detailWindowGrid(context, 26, 66, 1, 2, 7, 18, 0, 10, p.sky); detailWindowGrid(context, 127, 66, 1, 2, 7, 18, 0, 10, p.sky);
      detailSign(context, signs, 'theater', 42, 78, 76, 14, p.gold, p.ink, 7.5);
      for (let i = 0; i < 3; i++) { detailBox(context, 48 + i * 22, 98, 18, 36, p.redDark, 2); detailBox(context, 51 + i * 22, 101, 12, 33, p.red, 1); }
      detailGround(context, p.slate);
      break;
    case 'town_hall':
      detailBox(context, 20, 62, 120, 72, p.cream, 3); detailBox(context, 18, 58, 124, 6, p.sandDark, 2);
      detailBox(context, 56, 36, 48, 24, p.sand); detailBox(context, 64, 22, 32, 14, p.cream);
      context.fillStyle = p.blue; context.beginPath(); context.arc(80, 22, 16, Math.PI, 0); context.closePath(); context.fill(); context.stroke();
      detailFlag(context, 80, 6, p.red, 12); detailFlag(context, 36, 58, p.blue, 14); detailFlag(context, 124, 58, p.blue, 14); detailClock(context, 80, 48, 8);
      detailPoly(context, [[52, 62], [80, 48], [108, 62]], p.terracotta);
      for (let i = 0; i < 4; i++) detailBox(context, 58 + i * 12, 62, 5, 72, p.white);
      detailBox(context, 72, 102, 16, 32, p.wood, 6); detailWindowGrid(context, 26, 70, 2, 2, 10, 16, 6, 10, p.sky, true);
      detailWindowGrid(context, 114, 70, 2, 2, 10, 16, 6, 10, p.sky, true); detailGround(context);
      break;
    case 'cafe':
      detailBox(context, 24, 42, 86, 92, p.cream, 3); detailBox(context, 20, 36, 94, 8, p.wood, 2);
      detailBox(context, 54, 20, 26, 16, p.white, 3); context.beginPath(); context.arc(80, 28, 5, -Math.PI / 2, Math.PI / 2); context.stroke();
      context.save(); context.strokeStyle = p.slate; context.lineWidth = 1.6; context.beginPath();
      context.moveTo(62, 17); context.quadraticCurveTo(60, 13, 63, 10); context.moveTo(70, 17); context.quadraticCurveTo(68, 13, 71, 10); context.stroke(); context.restore();
      detailWindowGrid(context, 34, 50, 2, 1, 22, 20, 20, 0, p.sky, true); detailBox(context, 32, 70, 26, 5, p.terracotta, 1); detailBox(context, 76, 70, 26, 5, p.terracotta, 1);
      for (let i = 0; i < 7; i++) detailBox(context, 20 + i * (94 / 7), 80, 94 / 7, 14, i % 2 === 0 ? p.terracotta : p.white, 2);
      detailBox(context, 32, 98, 42, 26, p.skyLight, 2); detailBox(context, 82, 98, 20, 36, p.wood, 2);
      context.beginPath(); context.moveTo(128, 134); context.lineTo(128, 86); context.stroke(); detailPoly(context, [[108, 92], [128, 78], [148, 92]], p.red);
      detailBox(context, 118, 114, 20, 4, p.white, 1); context.beginPath(); context.moveTo(128, 118); context.lineTo(128, 134); context.stroke(); detailGround(context, p.slate);
      break;
    case 'cinema':
      detailBox(context, 22, 54, 116, 80, p.cream, 3); detailBox(context, 44, 34, 72, 100, p.sand, 3);
      detailBox(context, 68, 14, 24, 54, p.terracotta, 4);
      const verticalTitle = requiredSign(signs, 'cinema');
      const verticalCharacters = Array.from(verticalTitle);
      const verticalSpacing = Math.min(7.5, 42 / verticalCharacters.length);
      const verticalStart = 41 - (verticalCharacters.length - 1) * verticalSpacing / 2;
      context.save(); context.fillStyle = p.gold; context.font = `800 ${Math.min(7, verticalSpacing)}px system-ui, sans-serif`; context.textAlign = 'center';
      verticalCharacters.forEach((character, index) => context.fillText(character, 80, verticalStart + index * verticalSpacing)); context.restore();
      detailBox(context, 34, 68, 92, 20, p.red, 4); detailSign(context, signs, 'cinema_now_showing', 40, 72, 80, 12, p.white, p.ink, 7.5);
      detailBox(context, 28, 96, 16, 24, p.gold, 2); detailBox(context, 116, 96, 16, 24, p.gold, 2);
      detailBox(context, 54, 96, 52, 38, p.navy, 2); detailBox(context, 68, 102, 24, 32, p.sky, 2); detailGround(context, p.slate);
      break;
    case 'post_office':
      detailBox(context, 24, 44, 96, 90, p.blue, 3); detailBox(context, 20, 38, 104, 7, p.navy, 2);
      detailBox(context, 54, 20, 36, 22, p.gold, 3); context.beginPath(); context.moveTo(55, 21); context.lineTo(72, 33); context.lineTo(89, 21); context.stroke();
      detailSign(context, signs, 'post_office', 44, 48, 56, 12, p.navy, p.white, 7);
      detailWindowGrid(context, 34, 66, 3, 1, 18, 18, 11, 0, p.skyLight, true); detailBox(context, 62, 96, 20, 38, p.wood, 3);
      detailBox(context, 18, 106, 12, 28, p.red, 5); detailBox(context, 20, 112, 8, 3, p.ink);
      detailBox(context, 98, 110, 36, 20, p.white, 4); detailPoly(context, [[134, 114], [144, 120], [144, 130], [134, 130]], p.white);
      detailBox(context, 100, 121, 44, 4, p.gold); context.fillStyle = p.ink; context.beginPath(); detailEllipsePath(context, 108, 131, 4.5, 4.5); detailEllipsePath(context, 134, 131, 4.5, 4.5); context.fill();
      detailGround(context, p.slate);
      break;
    case 'police_station':
      detailBox(context, 24, 44, 112, 90, p.navy, 3); detailBox(context, 20, 38, 120, 7, p.slateDark, 2);
      detailBox(context, 74, 24, 12, 10, p.blue, 4); detailPoly(context, [[56, 38], [80, 28], [104, 38]], p.slate);
      detailPoly(context, [[72, 46], [88, 46], [86, 58], [80, 62], [74, 58]], p.gold);
      detailSign(context, signs, 'police', 54, 65, 52, 12, p.blueDark, p.white, 7.5);
      detailWindowGrid(context, 32, 54, 1, 2, 16, 18, 0, 10, p.sky); detailWindowGrid(context, 112, 54, 1, 2, 16, 18, 0, 10, p.sky);
      detailBox(context, 68, 94, 24, 40, p.slate, 3); detailBox(context, 88, 118, 48, 12, p.white, 5);
      detailPoly(context, [[96, 118], [102, 110], [122, 110], [128, 118]], p.navy); detailBox(context, 109, 106, 6, 4, p.red, 1);
      context.fillStyle = p.ink; context.beginPath(); detailEllipsePath(context, 98, 131, 4.5, 4.5); detailEllipsePath(context, 126, 131, 4.5, 4.5); context.fill(); detailGround(context, p.slate);
      break;
    case 'hospital':
      detailBox(context, 26, 26, 64, 108, p.white, 3); detailBox(context, 90, 56, 46, 78, p.cream, 3);
      detailBox(context, 44, 14, 28, 24, p.blue, 4); context.fillStyle = p.white; context.fillRect(55, 18, 6, 16); context.fillRect(50, 23, 16, 6);
      detailWindowGrid(context, 34, 46, 3, 3, 12, 12, 6, 6, p.sky); detailWindowGrid(context, 98, 66, 2, 2, 12, 12, 6, 6, p.sky);
      detailBox(context, 42, 104, 32, 30, p.skyLight, 2); detailBox(context, 38, 100, 40, 5, p.red, 2);
      detailBox(context, 92, 112, 42, 18, p.white, 4); detailPoly(context, [[134, 116], [144, 122], [144, 130], [134, 130]], p.white);
      context.fillStyle = p.red; context.fillRect(108, 116, 4, 10); context.fillRect(105, 119, 10, 4);
      context.fillStyle = p.ink; context.beginPath(); detailEllipsePath(context, 102, 131, 4.5, 4.5); detailEllipsePath(context, 134, 131, 4.5, 4.5); context.fill(); detailGround(context);
      break;
    case 'fire_station':
      detailBox(context, 20, 46, 94, 88, p.terracotta, 3); detailBrickLines(context, 20, 46, 94, 40, 4);
      detailBox(context, 114, 22, 26, 112, p.red, 3); detailPoly(context, [[111, 22], [127, 11], [143, 22]], p.slateDark);
      detailWindowGrid(context, 121, 32, 1, 3, 12, 14, 0, 10, p.sky); detailWindowGrid(context, 30, 56, 3, 1, 18, 18, 10, 0, p.sky, true);
      detailBox(context, 28, 86, 34, 48, p.cream, 3); detailBox(context, 70, 86, 34, 48, p.cream, 3);
      detailBox(context, 76, 110, 56, 20, p.red, 4); detailBox(context, 82, 105, 42, 4, p.stone, 1); detailBox(context, 118, 113, 10, 8, p.sky, 1);
      context.fillStyle = p.ink; context.beginPath(); context.arc(88, 131, 5, 0, Math.PI * 2); context.arc(122, 131, 5, 0, Math.PI * 2); context.fill(); detailGround(context, p.slate);
      break;
    case 'school':
      detailBox(context, 22, 56, 116, 78, p.terracotta, 3); detailBrickLines(context, 22, 56, 116, 78, 6);
      detailPoly(context, [[18, 56], [80, 30], [142, 56]], p.sandDark); detailBox(context, 68, 16, 24, 20, p.cream, 2);
      detailPoly(context, [[65, 16], [80, 6], [95, 16]], p.red); detailFlag(context, 80, 6, p.gold, 10); detailClock(context, 80, 44, 8);
      detailWindowGrid(context, 30, 66, 4, 2, 16, 16, 11, 10, p.sky);
      detailBox(context, 84, 112, 54, 18, p.gold, 5); for (let i = 0; i < 4; i++) detailBox(context, 90 + i * 11, 115, 8, 6, p.sky, 1);
      context.fillStyle = p.ink; context.beginPath(); detailEllipsePath(context, 96, 131, 4.5, 4.5); detailEllipsePath(context, 126, 131, 4.5, 4.5); context.fill(); detailGround(context);
      break;
    case 'university':
      detailBox(context, 18, 58, 124, 76, p.sand, 3); detailBox(context, 56, 36, 48, 22, p.cream);
      context.fillStyle = p.greenDark; context.beginPath(); context.arc(80, 36, 22, Math.PI, 0); context.closePath(); context.fill(); context.stroke();
      detailBox(context, 76, 10, 8, 6, p.gold, 1); detailPoly(context, [[48, 58], [80, 42], [112, 58]], p.cream);
      for (let i = 0; i < 4; i++) detailBox(context, 56 + i * 14, 58, 6, 70, p.white);
      detailBox(context, 48, 128, 64, 6, p.stone); detailWindowGrid(context, 24, 68, 2, 2, 9, 16, 5, 10, p.sky, true);
      detailWindowGrid(context, 116, 68, 2, 2, 9, 16, 5, 10, p.sky, true); detailGround(context);
      break;
    case 'park':
      detailGround(context, p.mint, 128, 12, 136); detailBox(context, 54, 114, 52, 14, p.stone, 6); detailBox(context, 68, 98, 24, 16, p.stoneDark, 3);
      context.save(); context.strokeStyle = p.water; context.lineWidth = 2.4; context.beginPath();
      context.moveTo(80, 98); context.quadraticCurveTo(64, 78, 58, 114); context.moveTo(80, 98); context.quadraticCurveTo(96, 78, 102, 114); context.stroke(); context.restore();
      detailBox(context, 108, 114, 28, 5, p.wood, 1.5); detailBox(context, 108, 121, 28, 4, p.wood, 1.5);
      context.beginPath(); context.moveTo(112, 114); context.lineTo(112, 128); context.moveTo(132, 114); context.lineTo(132, 128); context.stroke();
      context.beginPath(); context.moveTo(46, 128); context.lineTo(46, 86); context.stroke(); detailBox(context, 42, 78, 8, 9, p.gold, 2);
      detailTree(context, 28, 128, 1.15, p.green); detailTree(context, 134, 128, 1.05, p.greenDark); detailBush(context, 20, 128, 18, 10, p.mint);
      break;
    case 'monument':
      detailBox(context, 44, 122, 72, 12, p.stoneDark, 2); detailBox(context, 54, 106, 52, 16, p.stone, 2); detailBox(context, 64, 94, 32, 12, p.creamDark, 2);
      detailPoly(context, [[70, 94], [74, 28], [86, 28], [90, 94]], p.cream); detailPoly(context, [[74, 28], [80, 14], [86, 28]], p.gold);
      context.fillStyle = p.green; context.beginPath(); context.arc(80, 114, 5, 0, Math.PI * 2); context.fill(); context.stroke();
      for (const bx of [32, 128]) detailBox(context, bx - 3, 118, 6, 16, p.slateDark, 2);
      detailTree(context, 22, 134, 0.85, p.green); detailTree(context, 138, 134, 0.85, p.green); detailGround(context);
      break;
    case 'bank':
      detailBox(context, 22, 54, 116, 80, p.cream, 3); detailPoly(context, [[18, 54], [80, 24], [142, 54]], p.sand);
      detailPoly(context, [[34, 54], [80, 32], [126, 54]], p.creamDark); detailSign(context, signs, 'bank', 62, 42, 36, 11, p.gold, p.ink, 7.5);
      for (let i = 0; i < 4; i++) detailBox(context, 34 + i * 28, 58, 9, 70, p.white);
      detailBox(context, 68, 96, 24, 32, p.navy, 2); detailBox(context, 26, 128, 108, 6, p.stone); detailGround(context, p.slate);
      break;
    case 'museum':
      detailBox(context, 20, 56, 120, 78, p.sand, 3); detailPoly(context, [[16, 56], [80, 28], [144, 56]], p.cream);
      detailSign(context, signs, 'museum', 56, 44, 48, 11, p.terracotta, p.white, 7);
      detailBox(context, 30, 64, 12, 34, p.red); detailBox(context, 118, 64, 12, 34, p.blue);
      detailBox(context, 50, 58, 7, 70, p.white); detailBox(context, 103, 58, 7, 70, p.white);
      detailWindow(context, 64, 72, 32, 56, p.navy, true, false); detailBox(context, 36, 128, 88, 6, p.stone); detailGround(context);
      break;
    case 'library':
      detailBox(context, 22, 52, 116, 82, p.terracotta, 3); detailBrickLines(context, 22, 52, 116, 82, 6);
      detailPoly(context, [[18, 52], [80, 24], [142, 52]], p.woodDark);
      context.fillStyle = p.white; context.beginPath(); context.moveTo(80, 34); context.quadraticCurveTo(72, 31, 66, 34); context.lineTo(66, 44);
      context.quadraticCurveTo(72, 41, 80, 44); context.quadraticCurveTo(88, 41, 94, 44); context.lineTo(94, 34); context.quadraticCurveTo(88, 31, 80, 34); context.fill(); context.stroke();
      detailSign(context, signs, 'library', 56, 48, 48, 11, p.cream, p.ink, 7);
      detailWindowGrid(context, 30, 66, 2, 2, 14, 18, 8, 10, p.skyLight, true); detailWindowGrid(context, 94, 66, 2, 2, 14, 18, 8, 10, p.skyLight, true);
      detailBox(context, 70, 96, 20, 38, p.wood, 6); detailGround(context);
      break;
    case 'church':
      detailBox(context, 28, 74, 104, 60, p.cream, 3); detailPoly(context, [[24, 74], [80, 48], [136, 74]], p.terracotta);
      detailBox(context, 64, 42, 32, 92, p.creamDark); detailPoly(context, [[60, 42], [80, 14], [100, 42]], p.slateDark);
      context.beginPath(); context.moveTo(80, 14); context.lineTo(80, 4); context.moveTo(75, 8); context.lineTo(85, 8); context.stroke();
      context.fillStyle = p.gold; context.beginPath(); context.arc(80, 62, 8, 0, Math.PI * 2); context.fill(); context.stroke();
      detailWindow(context, 38, 86, 14, 24, p.sky, true); detailWindow(context, 108, 86, 14, 24, p.sky, true);
      detailBox(context, 71, 98, 18, 36, p.wood, 8); detailTree(context, 20, 134, 0.8, p.green); detailTree(context, 140, 134, 0.8, p.green); detailGround(context);
      break;
    case 'supermarket':
      detailBox(context, 18, 48, 124, 86, p.cream, 3); detailBox(context, 18, 48, 124, 20, p.green, 3); detailBox(context, 56, 26, 48, 22, p.white, 4);
      context.save(); context.strokeStyle = p.greenDark; context.lineWidth = 2; context.beginPath();
      context.moveTo(68, 32); context.lineTo(72, 32); context.lineTo(75, 41); context.lineTo(88, 41); context.lineTo(91, 34); context.lineTo(73, 34); context.stroke();
      context.fillStyle = p.ink; context.beginPath(); context.arc(76, 44, 1.8, 0, Math.PI * 2); context.arc(87, 44, 1.8, 0, Math.PI * 2); context.fill(); context.restore();
      detailSign(context, signs, 'supermarket', 44, 52, 72, 12, p.gold, p.ink, 7.5);
      detailBox(context, 26, 78, 40, 32, p.skyLight, 2); detailBox(context, 94, 78, 40, 32, p.skyLight, 2); detailBox(context, 70, 88, 20, 46, p.sky, 2);
      detailGround(context, p.slate);
      break;
    case 'restaurant':
      detailBox(context, 22, 46, 116, 88, p.cream, 3); detailSign(context, signs, 'restaurant', 44, 28, 72, 15, p.wood, p.gold, 7.5);
      detailWindowGrid(context, 32, 54, 3, 1, 22, 16, 15, 0, p.sky); const stripeWidth = 124 / 8;
      for (let i = 0; i < 8; i++) detailBox(context, 18 + i * stripeWidth, 78, stripeWidth, 14, i % 2 === 0 ? p.red : p.white, 2);
      detailBox(context, 30, 98, 56, 24, p.skyLight, 2); detailBox(context, 96, 98, 26, 36, p.wood, 2);
      detailBush(context, 24, 134, 14, 8, p.green); detailBush(context, 136, 134, 14, 8, p.green); detailGround(context, p.slate);
      break;
    case 'factory':
      detailPoly(context, [[32, 66], [36, 24], [46, 24], [50, 66]], p.terracotta); detailPoly(context, [[56, 66], [60, 30], [70, 30], [74, 66]], p.terracotta);
      context.fillStyle = p.smoke; context.beginPath(); context.arc(44, 16, 6, 0, Math.PI * 2); context.arc(52, 13, 7, 0, Math.PI * 2); context.arc(68, 21, 5.5, 0, Math.PI * 2); context.fill(); context.stroke();
      detailPoly(context, [[20, 66], [46, 52], [46, 66], [72, 52], [72, 66], [98, 52], [98, 66], [98, 134], [20, 134]], p.slate);
      detailBox(context, 106, 56, 32, 78, p.stone, 12); detailBox(context, 106, 76, 32, 5, p.slateDark); detailBox(context, 106, 102, 32, 5, p.slateDark);
      detailWindowGrid(context, 28, 78, 3, 2, 16, 14, 8, 8, p.gold); detailGround(context, p.slateDark);
      break;
    case 'hotel':
      detailBox(context, 32, 32, 96, 102, p.sand, 3); detailBox(context, 28, 26, 104, 7, p.navy, 2);
      detailSign(context, signs, 'hotel', 54, 12, 52, 14, p.navy, p.gold, 8); detailWindowGrid(context, 42, 42, 3, 3, 18, 14, 11, 7, p.sky);
      detailBox(context, 56, 104, 48, 8, p.red, 3); detailBox(context, 64, 112, 32, 22, p.skyLight, 2);
      detailPoly(context, [[68, 134], [92, 134], [98, 142], [62, 142]], p.red); detailTree(context, 20, 134, 0.85, p.green);
      detailTree(context, 140, 134, 0.85, p.green); detailGround(context);
      break;
    case 'airport':
      detailPoly(context, [[24, 134], [28, 52], [40, 52], [44, 134]], p.stone);
      detailPoly(context, [[18, 52], [22, 36], [46, 36], [50, 52]], p.sky); detailBox(context, 22, 32, 24, 4, p.slateDark, 1);
      context.beginPath(); context.moveTo(34, 32); context.lineTo(34, 20); context.stroke();
      detailBox(context, 44, 80, 96, 54, p.white, 4); context.fillStyle = p.blue; context.beginPath(); context.arc(92, 80, 48, Math.PI, 0); context.closePath(); context.fill(); context.stroke();
      detailWindowGrid(context, 52, 90, 4, 1, 16, 20, 6, 0, p.skyLight);
      context.save(); context.translate(106, 34); context.rotate(-0.32); detailBox(context, -26, -5, 52, 10, p.white, 5);
      detailPoly(context, [[-26, -5], [-32, -16], [-18, -5]], p.red); detailPoly(context, [[-4, 2], [8, 16], [14, 2]], p.blue);
      detailBox(context, -14, -2, 26, 3, p.sky); context.restore(); detailGround(context, p.slate);
      break;
    case 'bus_station':
      detailBox(context, 18, 54, 124, 12, p.blue, 4); detailBox(context, 28, 66, 7, 68, p.slateDark); detailBox(context, 125, 66, 7, 68, p.slateDark);
      detailClock(context, 80, 42, 10); detailBox(context, 38, 76, 26, 24, p.cream, 2); detailBox(context, 40, 114, 24, 5, p.wood);
      detailBox(context, 56, 88, 76, 38, p.gold, 6); detailBox(context, 56, 110, 76, 6, p.terracotta);
      for (let i = 0; i < 4; i++) detailBox(context, 64 + i * 16, 94, 12, 12, p.skyLight, 2);
      context.fillStyle = p.ink; context.beginPath(); context.arc(74, 128, 6, 0, Math.PI * 2); context.arc(114, 128, 6, 0, Math.PI * 2); context.fill(); detailGround(context, p.slate);
      break;
    case 'stadium':
      for (const [x, y] of [[34, 58], [126, 58]]) { context.beginPath(); context.moveTo(x, y); context.lineTo(x, y - 24); context.stroke(); detailBox(context, x - 8, y - 32, 16, 9, p.white, 1.5); }
      context.fillStyle = p.stone; context.beginPath(); detailEllipsePath(context, 80, 96, 62, 34); context.fill(); context.stroke();
      context.fillStyle = p.terracotta; context.beginPath(); detailEllipsePath(context, 80, 88, 56, 26); context.fill(); context.stroke();
      context.fillStyle = p.green; context.beginPath(); detailEllipsePath(context, 80, 88, 40, 16); context.fill(); context.stroke();
      context.save(); context.strokeStyle = p.white; context.lineWidth = 1.5; context.beginPath(); context.moveTo(80, 72); context.lineTo(80, 104); context.stroke();
      context.beginPath(); context.arc(80, 88, 6, 0, Math.PI * 2); context.stroke(); context.restore(); detailGround(context);
      break;
    case 'zoo':
      detailBox(context, 24, 56, 18, 78, p.stone, 3); detailBox(context, 118, 56, 18, 78, p.stone, 3); detailBox(context, 22, 42, 116, 16, p.wood, 6);
      detailSign(context, signs, 'zoo', 56, 34, 48, 18, p.gold, p.ink, 10);
      detailPoly(context, [[64, 134], [68, 76], [76, 76], [80, 134]], p.gold); detailBox(context, 64, 68, 16, 10, p.gold, 4);
      context.fillStyle = p.terracottaDark; context.beginPath(); context.arc(72, 88, 2.5, 0, Math.PI * 2); context.arc(71, 102, 3, 0, Math.PI * 2); context.arc(73, 116, 2.5, 0, Math.PI * 2); context.fill();
      detailBox(context, 42, 112, 76, 4, p.woodDark); detailBox(context, 42, 122, 76, 4, p.woodDark);
      detailTree(context, 18, 134, 0.9, p.green); detailTree(context, 142, 134, 0.9, p.greenDark); detailGround(context);
      break;
    case 'gas_station':
      detailBox(context, 84, 76, 48, 58, p.cream, 3); detailBox(context, 92, 88, 32, 22, p.skyLight, 2);
      detailBox(context, 16, 38, 128, 16, p.terracotta, 4); detailBox(context, 16, 48, 128, 5, p.gold);
      detailBox(context, 32, 54, 8, 80, p.stone); detailBox(context, 72, 54, 8, 80, p.stone);
      for (const x of [44, 60]) { detailBox(context, x, 94, 12, 40, p.white, 2); detailBox(context, x + 2, 98, 8, 8, p.sky, 1); detailBox(context, x, 114, 12, 8, p.red); }
      detailGround(context, p.slate);
      break;
    case 'pharmacy':
      detailBox(context, 22, 48, 116, 86, p.white, 3); detailBox(context, 22, 48, 116, 20, p.mint, 3);
      context.fillStyle = p.white; context.beginPath(); context.arc(80, 32, 15, 0, Math.PI * 2); context.fill(); context.stroke();
      context.fillStyle = p.greenDark; context.fillRect(77, 22, 6, 20); context.fillRect(70, 29, 20, 6);
      detailSign(context, signs, 'pharmacy', 44, 52, 72, 12, p.white, p.greenDark, 7.5);
      detailWindowGrid(context, 30, 78, 2, 1, 30, 32, 10, 0, p.skyLight); detailBox(context, 106, 78, 22, 56, p.mint, 2); detailGround(context, p.slate);
      break;
    case 'bakery':
      detailBox(context, 22, 48, 116, 86, p.cream, 3); detailBox(context, 18, 42, 124, 7, p.wood, 2); detailBox(context, 56, 20, 48, 22, p.sand, 5);
      context.save(); context.fillStyle = p.goldDark; context.beginPath(); detailEllipsePath(context, 80, 31, 14, 6, Math.PI, 0); context.quadraticCurveTo(80, 36, 66, 31); context.fill(); context.stroke(); context.restore();
      for (let i = 0; i < 8; i++) detailBox(context, 18 + i * (124 / 8), 52, 124 / 8, 14, i % 2 === 0 ? p.gold : p.white, 2);
      detailBox(context, 30, 76, 62, 34, p.skyLight, 2); detailBox(context, 36, 98, 50, 8, p.sandDark); detailBox(context, 102, 76, 24, 58, p.wood, 2); detailGround(context, p.slate);
      break;
    case 'clock_tower':
      detailBox(context, 50, 84, 60, 50, p.sand, 2); detailBox(context, 54, 46, 52, 38, p.cream, 2); detailBox(context, 58, 32, 44, 14, p.sandDark, 2);
      detailPoly(context, [[54, 32], [80, 8], [106, 32]], p.slateDark); detailClock(context, 80, 64, 14, -2.1, 0.5);
      detailWindowGrid(context, 64, 92, 2, 1, 12, 18, 8, 0, p.sky, true); detailBox(context, 72, 114, 16, 20, p.wood, 6);
      detailTree(context, 28, 134, 0.9, p.green); detailTree(context, 132, 134, 0.9, p.green); detailGround(context);
      break;
    case 'castle':
      detailBox(context, 34, 64, 92, 70, p.stone, 2); detailBox(context, 56, 40, 48, 30, p.stoneDark, 2);
      detailBox(context, 20, 46, 22, 88, p.stone, 2); detailBox(context, 118, 46, 22, 88, p.stone, 2);
      detailPoly(context, [[17, 46], [31, 22], [45, 46]], p.red); detailPoly(context, [[115, 46], [129, 22], [143, 46]], p.red);
      detailPoly(context, [[52, 40], [80, 18], [108, 40]], p.blueDark); detailFlag(context, 80, 18, p.gold, 12);
      for (let i = 0; i < 5; i++) detailBox(context, 44 + i * 16, 58, 9, 6, p.stone);
      detailBox(context, 66, 94, 28, 40, p.woodDark, 12); detailGround(context);
      break;
  }
}

const DETAILED_LANDMARK_KINDS = new Set([
  'station', 'harbor', 'theater', 'town_hall', 'cafe', 'cinema', 'post_office', 'police_station', 'hospital',
  'fire_station', 'school', 'university', 'park', 'monument', 'bank', 'museum', 'library', 'church',
  'supermarket', 'restaurant', 'factory', 'hotel', 'airport', 'bus_station', 'stadium', 'zoo',
  'gas_station', 'pharmacy', 'bakery', 'clock_tower', 'castle',
]);

/**
 * Draw a small illustration for a Landmark kind.
 * @param {CanvasRenderingContext2D} context
 * @param {string} kind
 * @param {number} x
 * @param {number} y
 * @param {number} size
 * @param {Record<string, string>} [signs] Nonempty localized values for every sign drawn by this kind.
 * @throws {RangeError} When an illustration sign has no nonempty localized value.
 */
export function drawLandmarkArt(context, kind, x, y, size, signs = {}) {
  const detailed = DETAILED_LANDMARK_KINDS.has(kind);
  // Validate before save() so a throw cannot leave the canvas state stack unbalanced.
  if (detailed) {
    for (const key of REQUIRED_SIGN_KEYS[kind] ?? []) requiredSign(signs, key);
  }
  context.save();
  context.translate(x, y);
  context.scale(size / (detailed ? 160 : 50), size / (detailed ? 160 : 50));
  context.lineCap = 'round';
  context.lineJoin = 'round';

  if (detailed) {
    drawDetailedLandmark(context, kind, signs);
  } else if (kind === 'fountain') {
    shape(context, [[5, 34], [45, 34], [39, 43], [11, 43]], COLORS.water);
    shape(context, [[14, 28], [36, 28], [33, 34], [17, 34]], COLORS.paper);
    line(context, [[25, 28], [25, 12]], COLORS.water, 3);
    line(context, [[25, 14], [18, 21]], COLORS.water, 2);
    line(context, [[25, 14], [32, 21]], COLORS.water, 2);
    circle(context, 16, 23, 2, COLORS.water);
    circle(context, 34, 23, 2, COLORS.water);
  } else {
    building(context);
    switch (kind) {
      case 'market':
      case 'kiosk':
        awning(context);
        if (kind === 'market') {
          circle(context, 14, 38, 3, COLORS.leaf);
          circle(context, 36, 38, 3, COLORS.roof);
        } else {
          shape(context, [[13, 28], [37, 28], [37, 37], [13, 37]], COLORS.window);
        }
        break;
      case 'bookshop':
        shape(context, [[17, 14], [25, 17], [33, 14], [33, 22], [25, 25], [17, 22]], COLORS.paper);
        line(context, [[25, 17], [25, 24]]);
        awning(context);
        break;
      case 'flower_shop':
        awning(context);
        line(context, [[15, 36], [15, 43]], COLORS.darkLeaf, 2);
        for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) {
          circle(context, 15 + dx, 34 + dy, 2, COLORS.roof);
        }
        circle(context, 15, 34, 1.5, COLORS.wall);
        break;
    }
  }
  context.restore();
}
