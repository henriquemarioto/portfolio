import type { PaletteName, PictureData, Scene, SceneContext } from '../core';
import type { CurrentOptions } from './current';
import type { EdgeOptions } from './edge';
import type { FlowOptions } from './flow';
import type { SeaOptions } from './sea';
import type { SeatsOptions } from './seats';

export type PictureKey = 'rabbitmq-flow';

/** Serializable description of a scene, so server components can ask for one. */
export type SceneSpec =
  | ({ kind: 'sea' } & SeaOptions)
  | ({ kind: 'current' } & CurrentOptions)
  | ({ kind: 'edge' } & EdgeOptions)
  | ({ kind: 'seats' } & SeatsOptions)
  | ({ kind: 'flow' } & FlowOptions)
  | { kind: 'picture'; picture: PictureKey; palette?: PaletteName }
  | { kind: 'portrait' };

const PICTURES: Record<PictureKey, () => Promise<{ default: PictureData }>> = {
  'rabbitmq-flow': () => import('../data/rabbitmq-flow.json')
};

/** Loads only the code and data the scene needs. */
export async function createScene(spec: SceneSpec, context: SceneContext): Promise<Scene> {
  switch (spec.kind) {
    case 'sea':
      return (await import('./sea')).createSea(context, spec);
    case 'current':
      return (await import('./current')).createCurrent(context, spec);
    case 'edge':
      return (await import('./edge')).createEdge(context, spec);
    case 'seats':
      return (await import('./seats')).createSeats(context, spec);
    case 'flow':
      return (await import('./flow')).createFlow(context, spec);
    case 'picture': {
      const [{ createPicture }, data] = await Promise.all([import('./picture'), PICTURES[spec.picture]()]);
      return createPicture(context, { data: data.default, palette: spec.palette });
    }
    case 'portrait': {
      const [{ createPortrait }, data, smallData] = await Promise.all([
        import('./portrait'),
        import('../data/avatar.json'),
        import('../data/avatar-small.json')
      ]);
      return createPortrait(context, { data: data.default, smallData: smallData.default });
    }
  }
}
