import { RelationGraph } from './types';

const avatar = (h: string) => `https://unavatar.io/x/${h}`;

export const sampleGraph: RelationGraph = {
  version: 1,
  meta: { title: 'サンプル: テック界隈', mode: 'personal', updatedAt: new Date().toISOString() },
  nodes: [
    { id: '@elonmusk', handle: 'elonmusk', displayName: 'Elon Musk', group: '経営', avatarUrl: avatar('elonmusk') },
    { id: '@sama', handle: 'sama', displayName: 'Sam Altman', group: 'AI', avatarUrl: avatar('sama') },
    { id: '@karpathy', handle: 'karpathy', displayName: 'Andrej Karpathy', group: 'AI', avatarUrl: avatar('karpathy') },
    { id: '@naval', handle: 'naval', displayName: 'Naval', group: '投資', avatarUrl: avatar('naval') },
    { id: '@SwiftOnSecurity', handle: 'SwiftOnSecurity', displayName: 'SwiftOnSecurity', group: 'セキュリティ', avatarUrl: avatar('SwiftOnSecurity') },
    { id: '@pmarca', handle: 'pmarca', displayName: 'Marc Andreessen', group: '投資', avatarUrl: avatar('pmarca') },
  ],
  edges: [
    { id: 'e1', source: '@elonmusk', target: '@sama', type: '親交', weight: 3 },
    { id: 'e2', source: '@sama', target: '@karpathy', type: '協力', weight: 4 },
    { id: 'e3', source: '@naval', target: '@elonmusk', type: '相互フォロー', weight: 2 },
    { id: 'e4', source: '@karpathy', target: '@naval', type: '影響', weight: 1 },
    { id: 'e5', source: '@SwiftOnSecurity', target: '@elonmusk', type: '言及', weight: 1 },
    { id: 'e6', source: '@pmarca', target: '@naval', type: '親交', weight: 3 },
    { id: 'e7', source: '@pmarca', target: '@sama', type: '協力', weight: 2 },
  ],
};
