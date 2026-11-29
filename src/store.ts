import { create } from 'zustand';
import { PersonNode, RelationEdge, RelationGraph } from './types';
import { sampleGraph } from './sampleData';

type Mode = 'personal' | 'group';
type Theme = 'light' | 'dark';

interface State {
  nodes: PersonNode[];
  edges: RelationEdge[];
  mode: Mode;
  theme: Theme;
  title: string;
  selectedId: string | null;
  search: string;
  setMode: (m: Mode) => void;
  toggleTheme: () => void;
  setTitle: (t: string) => void;
  setSearch: (s: string) => void;
  select: (id: string | null) => void;
  addNode: (n: PersonNode) => void;
  updateNode: (id: string, p: Partial<PersonNode>) => void;
  removeNode: (id: string) => void;
  addEdge: (e: RelationEdge) => void;
  removeEdge: (id: string) => void;
  loadGraph: (g: RelationGraph) => void;
}

const KEY = (m: Mode) => `xrel:${m}`;
const THEME_KEY = 'xrel:theme';

function readTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === 'light' || t === 'dark') return t;
  } catch {}
  return 'dark';
}

function loadMode(m: Mode): { nodes: PersonNode[]; edges: RelationEdge[]; title: string } {
  try {
    const raw = localStorage.getItem(KEY(m));
    if (raw) {
      const g = JSON.parse(raw) as RelationGraph;
      return { nodes: g.nodes || [], edges: g.edges || [], title: g.meta?.title || '無題' };
    }
  } catch {}
  if (m === 'personal') {
    const g = JSON.parse(JSON.stringify(sampleGraph)) as RelationGraph;
    return { nodes: g.nodes, edges: g.edges, title: g.meta.title };
  }
  return { nodes: [], edges: [], title: 'グループ図' };
}

function saveMode(m: Mode, nodes: PersonNode[], edges: RelationEdge[], title: string) {
  try {
    localStorage.setItem(
      KEY(m),
      JSON.stringify({ version: 1, meta: { title, mode: m, updatedAt: new Date().toISOString() }, nodes, edges })
    );
  } catch {}
}

const init = loadMode('personal');

export const useStore = create<State>((set, get) => ({
  nodes: init.nodes,
  edges: init.edges,
  mode: 'personal',
  theme: readTheme(),
  title: init.title,
  selectedId: null,
  search: '',

  setMode: (m) => {
    const d = loadMode(m);
    set({ mode: m, nodes: d.nodes, edges: d.edges, title: d.title, selectedId: null });
  },
  toggleTheme: () => {
    const t = get().theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, t); } catch {}
    set({ theme: t });
  },
  setTitle: (t) => {
    set({ title: t });
    const { mode, nodes, edges } = get();
    saveMode(mode, nodes, edges, t);
  },
  setSearch: (s) => set({ search: s }),
  select: (id) => set({ selectedId: id }),

  addNode: (n) => {
    const { mode, nodes, edges, title } = get();
    const ns = [...nodes, n];
    set({ nodes: ns });
    saveMode(mode, ns, edges, title);
  },
  updateNode: (id, p) => {
    const { mode, nodes, edges, title } = get();
    const ns = nodes.map((n) => (n.id === id ? { ...n, ...p } : n));
    set({ nodes: ns });
    saveMode(mode, ns, edges, title);
  },
  removeNode: (id) => {
    const { mode, nodes, edges, title, selectedId } = get();
    const ns = nodes.filter((n) => n.id !== id);
    const es = edges.filter((e) => e.source !== id && e.target !== id);
    set({ nodes: ns, edges: es, selectedId: selectedId === id ? null : selectedId });
    saveMode(mode, ns, es, title);
  },
  addEdge: (e) => {
    const { mode, nodes, edges, title } = get();
    const es = [...edges, e];
    set({ edges: es });
    saveMode(mode, nodes, es, title);
  },
  removeEdge: (id) => {
    const { mode, nodes, edges, title } = get();
    const es = edges.filter((e) => e.id !== id);
    set({ edges: es });
    saveMode(mode, nodes, es, title);
  },
  loadGraph: (g) => {
    const { mode } = get();
    const nodes = g.nodes || [];
    const edges = g.edges || [];
    const title = g.meta?.title || get().title;
    set({ nodes, edges, title, selectedId: null });
    saveMode(mode, nodes, edges, title);
  },
}));
