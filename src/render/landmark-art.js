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

function tree(context, x, y, size = 1) {
  line(context, [[x, y + 3 * size], [x, y + 12 * size]], '#775f50', 2 * size);
  circle(context, x, y, 7 * size, COLORS.leaf);
  circle(context, x - 4 * size, y + 2 * size, 4 * size, COLORS.darkLeaf);
}

function awning(context) {
  shape(context, [[6, 19], [44, 19], [42, 25], [8, 25]], COLORS.paper);
  for (const x of [11, 21, 31]) {
    shape(context, [[x, 19], [x + 5, 19], [x + 4, 25], [x - 1, 25]], COLORS.roof, COLORS.roof);
  }
}

/** Draw a small illustration for a Landmark kind, with a generic building for other kinds. */
export function drawLandmarkArt(context, kind, x, y, size) {
  context.save();
  context.translate(x, y);
  context.scale(size / 50, size / 50);
  context.lineCap = 'round';
  context.lineJoin = 'round';

  if (kind === 'park') {
    tree(context, 14, 21, 1.1);
    tree(context, 35, 18, 1.25);
    line(context, [[18, 38], [33, 38]], '#916b52', 3);
    line(context, [[20, 38], [20, 43]], '#916b52', 2);
    line(context, [[31, 38], [31, 43]], '#916b52', 2);
  } else if (kind === 'fountain') {
    shape(context, [[5, 34], [45, 34], [39, 43], [11, 43]], COLORS.water);
    shape(context, [[14, 28], [36, 28], [33, 34], [17, 34]], COLORS.paper);
    line(context, [[25, 28], [25, 12]], COLORS.water, 3);
    line(context, [[25, 14], [18, 21]], COLORS.water, 2);
    line(context, [[25, 14], [32, 21]], COLORS.water, 2);
    circle(context, 16, 23, 2, COLORS.water);
    circle(context, 34, 23, 2, COLORS.water);
  } else if (kind === 'harbor') {
    line(context, [[4, 42], [13, 39], [22, 42], [31, 39], [43, 42]], COLORS.water, 3);
    shape(context, [[7, 30], [43, 30], [37, 37], [13, 37]], COLORS.roof);
    line(context, [[25, 29], [25, 8]], COLORS.ink, 2);
    shape(context, [[27, 9], [27, 27], [39, 27]], COLORS.paper);
  } else {
    building(context);
    switch (kind) {
      case 'station':
        circle(context, 25, 18, 5, COLORS.paper);
        line(context, [[25, 15], [25, 18], [28, 20]]);
        break;
      case 'theater':
        shape(context, [[8, 20], [42, 20], [42, 28], [8, 28]], COLORS.roof);
        line(context, [[14, 20], [14, 28]], COLORS.paper, 2);
        line(context, [[25, 20], [25, 28]], COLORS.paper, 2);
        line(context, [[36, 20], [36, 28]], COLORS.paper, 2);
        break;
      case 'church':
        shape(context, [[18, 17], [18, 8], [25, 1], [32, 8], [32, 17]], COLORS.paper);
        line(context, [[25, 1], [25, 7]], COLORS.ink, 2);
        line(context, [[22, 4], [28, 4]], COLORS.ink, 2);
        break;
      case 'museum':
        shape(context, [[7, 20], [43, 20], [43, 24], [7, 24]], COLORS.paper);
        for (const x of [12, 19, 31, 38]) line(context, [[x, 26], [x, 42]], COLORS.paper, 3);
        break;
      case 'school':
        line(context, [[25, 8], [25, 1]], COLORS.ink, 2);
        shape(context, [[25, 1], [34, 3], [25, 6]], COLORS.roof);
        circle(context, 25, 19, 3, COLORS.paper);
        break;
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
      case 'library':
      case 'bookshop':
        shape(context, [[17, 14], [25, 17], [33, 14], [33, 22], [25, 25], [17, 22]], COLORS.paper);
        line(context, [[25, 17], [25, 24]]);
        if (kind === 'bookshop') awning(context);
        break;
      case 'cafe':
      case 'restaurant':
        awning(context);
        if (kind === 'cafe') {
          line(context, [[13, 36], [13, 41], [19, 41], [19, 36], [13, 36]]);
          line(context, [[19, 37], [22, 37], [22, 40], [19, 40]]);
        } else {
          line(context, [[12, 35], [12, 42]]);
          line(context, [[9, 35], [15, 35]]);
          line(context, [[38, 35], [38, 42]]);
        }
        break;
      case 'pharmacy':
        shape(context, [[22, 14], [28, 14], [28, 18], [32, 18], [32, 23], [28, 23], [28, 27], [22, 27], [22, 23], [18, 23], [18, 18], [22, 18]], COLORS.darkLeaf, COLORS.darkLeaf);
        break;
      case 'hotel':
        shape(context, [[19, 14], [31, 14], [31, 25], [19, 25]], COLORS.paper);
        line(context, [[22, 17], [22, 22]]);
        line(context, [[28, 17], [28, 22]]);
        line(context, [[22, 20], [28, 20]]);
        break;
      case 'bakery':
        awning(context);
        shape(context, [[12, 37], [14, 33], [20, 33], [22, 37], [22, 40], [12, 40]], '#dca46f');
        line(context, [[15, 34], [15, 37]], COLORS.paper);
        line(context, [[19, 34], [19, 37]], COLORS.paper);
        break;
      case 'post_office':
        shape(context, [[18, 16], [32, 16], [32, 25], [18, 25]], COLORS.paper);
        line(context, [[18, 16], [25, 21], [32, 16]]);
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
