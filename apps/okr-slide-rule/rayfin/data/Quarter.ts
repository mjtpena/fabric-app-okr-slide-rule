import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type QuarterStatus = 'planning' | 'active' | 'grading' | 'closed';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.leadSub),
  exclude: ['leadSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
export class Quarter {
  @uuid() id!: string;
  @text({ min: 4, max: 10 }) label!: string;
  @date() startsOn!: Date;
  @date() endsOn!: Date;
  @set('planning', 'active', 'grading', 'closed') status!: QuarterStatus;
  @text({ min: 1, max: 60 }) leadSub!: string;
}
