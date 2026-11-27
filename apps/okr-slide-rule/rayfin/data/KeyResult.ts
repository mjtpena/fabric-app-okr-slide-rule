import { boolean, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type KrCommitment = 'committed' | 'aspirational';
export type KrStatus = 'open' | 'closed';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class KeyResult {
  @uuid() id!: string;
  @uuid() objectiveId!: string;
  @uuid() quarterId!: string;
  @text({ min: 1, max: 60 }) ownerSub!: string;
  @text({ min: 3, max: 120 }) title!: string;
  @decimal() startValue!: number;
  @decimal() targetValue!: number;
  @text({ min: 1, max: 20 }) unit!: string;
  @set('committed', 'aspirational') commitment!: KrCommitment;
  @int() weight!: number;
  @boolean() frozen!: boolean;
  @set('open', 'closed') status!: KrStatus;
}
