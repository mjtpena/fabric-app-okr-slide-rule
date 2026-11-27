import { date, decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class KrCheckIn {
  @uuid() id!: string;
  @uuid() keyResultId!: string;
  @text({ min: 1, max: 60 }) ownerSub!: string;
  @date() week!: Date;
  @decimal() value!: number;
  @int() confidence!: number;
  @text({ max: 300, optional: true }) note?: string;
}
