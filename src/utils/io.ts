import { PersonNode, RelationEdge, RelationGraph } from '../types';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function download(filename: string, content: string, type = 'text/plain') {
  downloadBlob(new Blob([content], { type }), filename);
}

function csvEscape(s: any): string {
  const t = String(s ?? '');
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}

export function exportJSON(g: RelationGraph) {
  download('x-relation.json', JSON.stringify(g, null, 2), 'application/json');
}

export function exportCSV(nodes: PersonNode[], edges: RelationEdge[]) {
  const nHeader = 'id,handle,displayName,group,notes';
  const nRows = nodes.map((n) => [n.id, n.handle, n.displayName, n.group, n.notes].map(csvEscape).join(',')).join('\n');
  download('nodes.csv', nHeader + '\n' + nRows, 'text/csv');

  const eHeader = 'source,target,type,weight,directed,note';
  const eRows = edges.map((e) => [e.source, e.target, e.type, e.weight, e.directed, e.note].map(csvEscape).join(',')).join('\n');
  download('edges.csv', eHeader + '\n' + eRows, 'text/csv');
}

export async function importFile(file: File): Promise<RelationGraph | null> {
  const text = await file.text();
  if (file.name.endsWith('.json')) {
    return JSON.parse(text) as RelationGraph;
  }
  const isEdge = file.name.toLowerCase().includes('edge');
  const lines = text.trim().split(/\r?\n/);
  const rows = lines.slice(1).map((l) => l.split(','));
  if (isEdge) {
    const edges: RelationEdge[] = rows.map((r, i) => ({
      id: 'e' + Date.now() + '_' + i,
      source: r[0],
      target: r[1],
      type: r[2] || '',
      weight: Number(r[3]) || 1,
      directed: r[4] === 'true',
      note: r[5],
    }));
    return { version: 1, meta: { title: '取り込み', mode: 'personal', updatedAt: new Date().toISOString() }, nodes: [], edges };
  }
  const nodes: PersonNode[] = rows.map((r) => ({
    id: r[0] || '@' + r[1],
    handle: r[1] || r[0].replace('@', ''),
    displayName: r[2] || r[1] || r[0],
    group: r[3] || 'その他',
    notes: r[4],
    avatarUrl: r[1] ? `https://unavatar.io/x/${r[1].replace('@', '')}` : undefined,
  }));
  return { version: 1, meta: { title: '取り込み', mode: 'personal', updatedAt: new Date().toISOString() }, nodes, edges: [] };
}

export function parseHandles(text: string): { handle: string; displayName: string }[] {
  const re = /@([A-Za-z0-9_]{1,15})/g;
  const seen = new Set<string>();
  const out: { handle: string; displayName: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const h = m[1].toLowerCase();
    if (seen.has(h)) continue;
    seen.add(h);
    const lineStart = text.lastIndexOf('\n', m.index);
    const line = text.slice(lineStart + 1, m.index);
    const parts = line.trim().split(/\s+/).filter(Boolean);
    const displayName = parts.length ? parts[parts.length - 1] : h;
    out.push({ handle: h, displayName });
  }
  return out;
}

export function shareToX(fgRef: any, title: string) {
  const fg = fgRef.current;
  if (!fg || typeof fg.toBlob !== 'function') {
    alert('この環境では画像出力に対応していません');
    return;
  }
  fg.toBlob((blob: Blob | null) => {
    if (!blob) {
      alert('画像の出力に失敗しました（アバター画像のCORS制限の可能性があります）');
      return;
    }
    const file = new File([blob], 'x-relation.png', { type: 'image/png' });
    const text = `${title} #X関係表`;
    const navAny = navigator as any;
    if (navAny.canShare && navAny.canShare({ files: [file] })) {
      navAny.share({ files: [file], text }).catch(() => {});
    } else {
      downloadBlob(blob, 'x-relation.png');
      window.open('https://x.com/compose', '_blank', 'noopener');
    }
  }, 'image/png');
}
