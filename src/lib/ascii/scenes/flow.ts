import { CharGrid, type SceneFactory } from '../core';

type NodeId = 'producer' | 'exchange' | 'queue' | 'consumer' | 'deadLetterExchange' | 'deadLetterQueue';
type EdgeId = 'publish' | 'route' | 'deliver' | 'reject' | 'deadLetter' | 'requeue';

export interface FlowOptions {
  /** Role shown on the first line of each box. */
  roles: Record<NodeId, string>;
}

type Cell = readonly [col: number, row: number];

interface Message {
  edge: EdgeId;
  position: number;
  isDead: boolean;
}

interface Layout {
  nodes: Record<NodeId, Cell>;
  edges: Record<EdgeId, readonly Cell[]>;
}

const NAMES: Record<NodeId, string> = {
  producer: 'checkout',
  exchange: 'payments',
  queue: 'payments',
  consumer: 'processor',
  deadLetterExchange: 'payments.dlx',
  deadLetterQueue: 'payments.dlq'
};

const BOX_WIDTH = 19;
const BOX_HEIGHT = 5;
const DEAD_LETTER_LIMIT = 6;
const LINE = '#6b6b6b';
const MUTED = '#a1a1a1';
const ACCENT = '#0384fc';

function line([fromCol, fromRow]: Cell, [toCol, toRow]: Cell) {
  const cells: Cell[] = [[fromCol, fromRow]];
  let col = fromCol;
  let row = fromRow;
  while (col !== toCol || row !== toRow) {
    col += Math.sign(toCol - col);
    row += Math.sign(toRow - row);
    cells.push([col, row]);
  }
  return cells;
}

const WIDE: Layout = {
  nodes: {
    producer: [0, 0],
    exchange: [30, 0],
    queue: [60, 0],
    consumer: [90, 0],
    deadLetterQueue: [60, 11],
    deadLetterExchange: [90, 11]
  },
  edges: {
    publish: line([19, 2], [29, 2]),
    route: line([49, 2], [59, 2]),
    deliver: line([79, 2], [89, 2]),
    reject: line([99, 5], [99, 10]),
    deadLetter: line([89, 13], [79, 13]),
    requeue: line([69, 10], [69, 5])
  }
};

const NARROW: Layout = {
  nodes: {
    producer: [0, 0],
    exchange: [23, 0],
    queue: [23, 9],
    consumer: [0, 9],
    deadLetterExchange: [0, 18],
    deadLetterQueue: [23, 18]
  },
  edges: {
    publish: line([19, 2], [22, 2]),
    route: line([32, 5], [32, 8]),
    deliver: line([22, 11], [19, 11]),
    reject: line([9, 14], [9, 17]),
    deadLetter: line([19, 20], [22, 20]),
    requeue: line([32, 17], [32, 14])
  }
};

const NODE_IDS = Object.keys(NAMES) as NodeId[];

/** Messages travelling through a broker, with rejected ones parked and then requeued. */
export const createFlow: SceneFactory<FlowOptions> = (scene, { roles }) => {
  const isWide = (width: number) => width > 760;
  const grid = new CharGrid(
    scene,
    width => (isWide(width) ? Math.min(width / 109.2 / 0.6, 18.6) : Math.min(width / 42.3 / 0.6, 13.6)),
    1.3
  );
  let layout = WIDE;
  let messages: Message[] = [];
  let parked = 0;
  let accepted = 0;
  let rejected = 0;
  let clock = 0;
  let lastPublish = 0;
  let seed = 1;

  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const send = (edge: EdgeId, isDead = false, position = 0) => messages.push({ edge, isDead, position });

  function arrive(message: Message) {
    switch (message.edge) {
      case 'publish':
        return send('route');
      case 'route':
      case 'requeue':
        return send('deliver');
      case 'deliver':
        if (random() < 0.34) {
          rejected++;
          return send('reject', true);
        }
        accepted++;
        return;
      case 'reject':
        return send('deadLetter', true);
      case 'deadLetter':
        parked++;
        if (parked < DEAD_LETTER_LIMIT) return;
        parked = 0;
        for (let i = 0; i < DEAD_LETTER_LIMIT; i++) send('requeue', true, -i * 1.6);
    }
  }

  function step(seconds: number) {
    clock += seconds;
    if (clock - lastPublish > 0.8) {
      lastPublish = clock;
      send('publish');
    }
    const travelling = messages;
    messages = [];
    for (const message of travelling) {
      message.position += seconds * 11;
      if (message.position < layout.edges[message.edge].length - 1) messages.push(message);
      else arrive(message);
    }
  }

  function text(value: string, [col, row]: Cell, color: string) {
    grid.context.fillStyle = color;
    grid.context.fillText(value, col * grid.cellWidth, (row + 0.3) * grid.cellHeight);
  }

  function drawEdge(cells: readonly Cell[]) {
    const isVertical = cells[0][0] === cells[1][0];
    const isForward = isVertical ? cells[1][1] > cells[0][1] : cells[1][0] > cells[0][0];
    const head = isVertical ? (isForward ? 'v' : '^') : isForward ? '>' : '<';
    cells.forEach((cell, i) => {
      text(i === cells.length - 1 ? head : isVertical ? '|' : '-', cell, LINE);
    });
  }

  function drawNode(id: NodeId) {
    const [col, row] = layout.nodes[id];
    const color = id === 'deadLetterQueue' && parked ? ACCENT : LINE;
    const bar = `+${'-'.repeat(BOX_WIDTH - 2)}+`;
    text(bar, [col, row], color);
    text(bar, [col, row + BOX_HEIGHT - 1], color);
    for (let r = row + 1; r < row + BOX_HEIGHT - 1; r++) {
      text('|', [col, r], color);
      text('|', [col + BOX_WIDTH - 1, r], color);
    }
    text(roles[id], [col + 2, row + 1], MUTED);
    text(NAMES[id], [col + 2, row + 2], '#ffffff');
    if (id === 'deadLetterQueue') {
      text(`[${'#'.repeat(parked)}${'.'.repeat(DEAD_LETTER_LIMIT - parked)}]`, [col + 2, row + 3], '#4aa8ff');
    }
    if (id === 'consumer') text(`ack ${accepted}  nack ${rejected}`, [col + 2, row + 3], MUTED);
  }

  return {
    still: 0,
    animated: true,
    resize() {
      if (!grid.resize()) return false;
      layout = isWide(grid.width) ? WIDE : NARROW;
      messages = [];
      parked = accepted = rejected = clock = lastPublish = 0;
      seed = 1;
      // Start with the flow already running.
      for (let i = 0; i < 520; i++) step(0.04);
      return true;
    },
    frame() {
      if (!scene.reducedMotion()) step(0.045);
      const { context, cellWidth, cellHeight } = grid;
      context.clearRect(0, 0, grid.width, grid.height);
      for (const cells of Object.values(layout.edges)) drawEdge(cells);
      for (const id of NODE_IDS) drawNode(id);
      for (const message of messages) {
        if (message.position < 0) continue;
        const cell = layout.edges[message.edge][Math.floor(message.position)];
        context.clearRect(cell[0] * cellWidth, (cell[1] + 0.3) * cellHeight, cellWidth, cellHeight);
        text('@', cell, message.isDead ? ACCENT : '#ffffff');
      }
    }
  };
};
