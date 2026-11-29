export interface PersonNode {
  id: string;
  handle: string;
  displayName: string;
  group: string;
  avatarUrl?: string;
  notes?: string;
  pinned?: boolean;
  fx?: number;
  fy?: number;
}

export interface RelationEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  weight?: number;
  directed?: boolean;
  note?: string;
}

export interface RelationGraph {
  version: number;
  meta: {
    title: string;
    mode: 'personal' | 'group';
    updatedAt: string;
  };
  nodes: PersonNode[];
  edges: RelationEdge[];
}
