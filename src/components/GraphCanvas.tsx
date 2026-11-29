import { useEffect, useMemo, useRef, useState } from 'react';
import ReactForceGraph2D from 'react-force-graph-2d';
import { useStore } from '../store';
import { colorFor } from '../utils/color';

const imgCache: Record<string, HTMLImageElement> = {};
function getImg(url?: string): HTMLImageElement | null {
  if (!url) return null;
  if (imgCache[url]) return imgCache[url];
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  imgCache[url] = img;
  return img;
}

interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export default function GraphCanvas({ fgRef, connectMode, compact }: { fgRef: React.MutableRefObject<any>; connectMode: boolean; compact: boolean }) {
  const nodes = useStore((s) => s.nodes);
  const edges = useStore((s) => s.edges);
  const theme = useStore((s) => s.theme);
  const selectedId = useStore((s) => s.selectedId);
  const search = useStore((s) => s.search);
  const select = useStore((s) => s.select);
  const addEdge = useStore((s) => s.addEdge);
  const updateNode = useStore((s) => s.updateNode);
  const removeEdge = useStore((s) => s.removeEdge);

  const wrapRef = useRef<HTMLDivElement>(null);
  const didFit = useRef(false);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [graph, setGraph] = useState<{ nodes: any[]; links: any[] }>({ nodes: [], links: [] });
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [connectTarget, setConnectTarget] = useState<string | null>(null);
  const [connectLine, setConnectLine] = useState<Line | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ kind: 'node' | 'link'; id: string; x: number; y: number; pinned?: boolean } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!menu) return;
    const h = () => {
      setMenu(null);
      setSelectedEdgeId(null);
    };
    window.addEventListener('click', h);
    return () => window.removeEventListener('click', h);
  }, [menu]);

  // ノード位置を維持しつつ store と同期（編集時に全体が初期化されるバグを防止）
  useEffect(() => {
    setGraph((prev) => {
      const old = new Map(prev.nodes.map((n) => [n.id, n]));
      const newNodes = nodes.map((n) => {
        const ex = old.get(n.id);
        const base: any = { ...n };
        if (ex) {
          base.x = ex.x;
          base.y = ex.y;
          base.vx = ex.vx;
          base.vy = ex.vy;
          if (n.pinned) {
            base.fx = ex.x;
            base.fy = ex.y;
          } else {
            base.fx = undefined;
            base.fy = undefined;
          }
        } else {
          const c = fgRef.current ? fgRef.current.screen2GraphCoords(size.w / 2, size.h / 2) : { x: 0, y: 0 };
          base.x = c.x + (Math.random() - 0.5) * 60;
          base.y = c.y + (Math.random() - 0.5) * 60;
          base.fx = n.pinned ? base.x : undefined;
          base.fy = n.pinned ? base.y : undefined;
        }
        return base;
      });
      const newLinks = edges.map((e) => ({ ...e, source: e.source, target: e.target }));
      return { nodes: newNodes, links: newLinks };
    });
  }, [nodes, edges, size.w, size.h]);

  const bg = theme === 'dark' ? '#0f1115' : '#ffffff';
  const fg = theme === 'dark' ? '#e9ecef' : '#212529';

  // 物理演算のチューニング：つないだノードが重ならず、かつドラッグで周りが弾けないように
  useEffect(() => {
    const f = fgRef.current;
    if (!f || typeof f.d3Force !== 'function') return;
    const linkDist = compact ? 45 : 140;
    const linkStr = compact ? 0.5 : 0.12;
    const chargeStr = compact ? 0 : -70;
    const charge = f.d3Force('charge');
    if (charge && typeof charge.strength === 'function') charge.strength(chargeStr);
    const lf = f.d3Force('link');
    if (lf && typeof lf.distance === 'function') lf.distance(linkDist).strength(linkStr);
    if (typeof f.d3VelocityDecay === 'function') f.d3VelocityDecay(0.4);
    if (typeof f.d3AlphaDecay === 'function') f.d3AlphaDecay(0.08); // 再熱後すぐ収束させて周りが飛ばないように
    if (typeof f.cooldownTicks === 'function') f.cooldownTicks(100);
    // 中心フォースを無効化：固定時に重心がずれてグラフ全体が平行移動（画面が動く）するのを防ぐ
    if (typeof f.d3Force === 'function') f.d3Force('center', null);
    // 間隔モード切替時に再熱してレイアウトを再計算
    if (typeof f.d3ReheatSimulation === 'function') f.d3ReheatSimulation();
    // 固定ノードの fx/fy を再適用（force-graph が更新時に上書きする場合への備え）
    graph.nodes.forEach((n: any) => {
      if (n.pinned) {
        n.fx = n.x;
        n.fy = n.y;
      }
    });
  }, [graph, compact]);

  // 初期のみ画面に収める（それ以降の操作で勝手にズーム/パンしない）
  useEffect(() => {
    if (didFit.current || graph.nodes.length === 0) return;
    const f = fgRef.current;
    if (!f || typeof f.zoomToFit !== 'function') return;
    const t = setTimeout(() => {
      f.zoomToFit(400, 50);
      didFit.current = true;
    }, 700);
    return () => clearTimeout(t);
  }, [graph.nodes.length]);

  function nodeAtScreen(clientX: number, clientY: number): any | null {
    const f = fgRef.current;
    const el = wrapRef.current;
    if (!f || !el) return null;
    const rect = el.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const data = graph;
    let best: any = null;
    let bestD = Infinity;
    for (const n of data.nodes) {
      const s = f.graph2ScreenCoords(n.x, n.y);
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return bestD <= 26 ? best : null;
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!connectMode) return;
    const n = nodeAtScreen(e.clientX, e.clientY);
    if (n) {
      setConnectFrom(n.id);
      const s = fgRef.current.graph2ScreenCoords(n.x, n.y);
      const rect = wrapRef.current!.getBoundingClientRect();
      setConnectLine({ x1: s.x, y1: s.y, x2: e.clientX - rect.left, y2: e.clientY - rect.top });
    }
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!connectFrom) return;
    const rect = wrapRef.current!.getBoundingClientRect();
    setConnectLine((l) => (l ? { ...l, x2: e.clientX - rect.left, y2: e.clientY - rect.top } : l));
    const n = nodeAtScreen(e.clientX, e.clientY);
    setConnectTarget(n && n.id !== connectFrom ? n.id : null);
  }
  function onPointerUp(e: React.PointerEvent) {
    if (!connectFrom) return;
    const n = nodeAtScreen(e.clientX, e.clientY);
    if (n && n.id !== connectFrom) {
      addEdge({ id: 'e' + Date.now(), source: connectFrom, target: n.id, type: '相互フォロー', weight: 2 });
    }
    setConnectFrom(null);
    setConnectTarget(null);
    setConnectLine(null);
  }

  function pinNode(id: string, pinned: boolean) {
    const live = graph.nodes.find((n: any) => n.id === id) || null;
    if (live) {
      if (pinned) {
        live.fx = live.x;
        live.fy = live.y;
      } else {
        live.fx = null;
        live.fy = null;
      }
    }
    updateNode(id, { pinned });
    setMenu(null);
  }

  function openLinkMenu(l: any, ev?: any) {
    const f = fgRef.current;
    let x = 0;
    let y = 0;
    if (ev) {
      x = ev.clientX;
      y = ev.clientY;
    } else if (f && wrapRef.current && l.source && l.target && typeof l.source === 'object' && typeof l.target === 'object') {
      const mid = { x: (l.source.x + l.target.x) / 2, y: (l.source.y + l.target.y) / 2 };
      const s = f.graph2ScreenCoords(mid.x, mid.y);
      const rect = wrapRef.current.getBoundingClientRect();
      x = rect.left + s.x;
      y = rect.top + s.y;
    } else if (wrapRef.current) {
      const rect = wrapRef.current.getBoundingClientRect();
      x = rect.left + size.w / 2;
      y = rect.top + size.h / 2;
    }
    setSelectedEdgeId(l.id);
    setMenu({ kind: 'link', id: l.id, x, y });
  }

  return (
    <div
      ref={wrapRef}
      style={{ width: '100%', height: '100%', position: 'relative', cursor: connectMode ? 'crosshair' : 'default' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      {connectMode && (
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--accent)',
            color: '#06283b',
            padding: '4px 10px',
            borderRadius: 6,
            fontSize: 12,
            zIndex: 5,
          }}
        >
          ノードを長押しして引っ張り、別のノードで離すと関係がつながります（線をクリックで解除）
        </div>
      )}
      <ReactForceGraph2D
        ref={fgRef}
        width={size.w}
        height={size.h}
        graphData={graph}
        backgroundColor={bg}
        nodeRelSize={6}
        cooldownTicks={120}
        enableNodeDrag={!connectMode}
        enablePanInteraction={!connectMode}
        linkColor={(l: any) =>
          l.id === selectedEdgeId ? '#ff6b6b' : theme === 'dark' ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.2)'
        }
        linkWidth={(l: any) => (l.id === selectedEdgeId ? 2.5 : 0) + (l.weight || 1) * 0.6}
        linkLabel={(l: any) => l.type || ''}
        onLinkClick={(l: any) => {
          if (!connectMode) openLinkMenu(l);
        }}
        onLinkRightClick={(l: any, ev: any) => {
          if (!connectMode) openLinkMenu(l, ev);
        }}
        nodeLabel={(n: any) => `${n.displayName} (@${n.handle})`}
        onNodeClick={(n: any) => {
          if (!connectMode) select(n.id);
        }}
        onNodeDragEnd={(n: any) => {
          if (n.pinned) {
            n.fx = n.x;
            n.fy = n.y;
          }
        }}
        onNodeRightClick={(n: any, ev: any) => {
          setMenu({ kind: 'node', id: n.id, x: ev.clientX, y: ev.clientY, pinned: n.fx != null });
        }}
        nodeCanvasObject={(n: any, ctx: CanvasRenderingContext2D) => {
          try {
            if (typeof n.x !== 'number' || typeof n.y !== 'number') return;
            const r = 16;
            const isSel = n.id === selectedId;
            const q = search.replace('@', '').toLowerCase();
            const isSearch = !!q && (n.handle.toLowerCase().includes(q) || n.displayName.toLowerCase().includes(q));
            ctx.save();
            ctx.beginPath();
            ctx.arc(n.x, n.y, r, 0, 2 * Math.PI);
            ctx.fillStyle = colorFor(n.group || 'その他');
            ctx.fill();
            ctx.lineWidth = isSel ? 3 : isSearch ? 2 : 1;
            ctx.strokeStyle = isSel ? '#ffd43b' : isSearch ? '#4dabf7' : 'rgba(0,0,0,0.35)';
            ctx.stroke();
            const img = getImg(n.avatarUrl);
            if (img && img.complete && img.naturalWidth) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(n.x, n.y, r, 0, 2 * Math.PI);
              ctx.clip();
              ctx.drawImage(img, n.x - r, n.y - r, 2 * r, 2 * r);
              ctx.restore();
            }
            if (n.fx != null) {
              ctx.beginPath();
              ctx.arc(n.x, n.y, r + 4, 0, 2 * Math.PI);
              ctx.strokeStyle = '#ffd43b';
              ctx.lineWidth = 1.5;
              ctx.setLineDash([3, 3]);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            if (n.id === connectFrom) {
              ctx.beginPath();
              ctx.arc(n.x, n.y, r + 6, 0, 2 * Math.PI);
              ctx.strokeStyle = '#ffd43b';
              ctx.lineWidth = 2.5;
              ctx.stroke();
            }
            if (n.id === connectTarget) {
              ctx.beginPath();
              ctx.arc(n.x, n.y, r + 9, 0, 2 * Math.PI);
              ctx.strokeStyle = '#4dabf7';
              ctx.lineWidth = 2;
              ctx.setLineDash([4, 3]);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.fillStyle = fg;
            ctx.font = '11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(n.displayName || n.handle, n.x, n.y + r + 3);
            ctx.restore();
          } catch (e) {
            console.error('nodeCanvasObject error', e);
          }
        }}
      />
      {connectLine && (
        <svg style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          <line
            x1={connectLine.x1}
            y1={connectLine.y1}
            x2={connectLine.x2}
            y2={connectLine.y2}
            stroke="#4dabf7"
            strokeWidth={2}
            strokeDasharray="5,4"
          />
        </svg>
      )}
      {menu && (
        <div
          style={{
            position: 'fixed',
            left: menu.x,
            top: menu.y,
            background: 'var(--panel)',
            border: '1px solid var(--border)',
            borderRadius: 6,
            boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
            zIndex: 50,
            overflow: 'hidden',
          }}
        >
          {menu.kind === 'node' ? (
            <button
              className="btn"
              style={{ display: 'block', width: '100%', borderRadius: 0, border: 'none', textAlign: 'left' }}
              onClick={() => pinNode(menu.id, !menu.pinned)}
            >
              {menu.pinned ? '📌 固定を解除' : '📌 このノードを固定'}
            </button>
          ) : (
            <button
              className="btn"
              style={{ display: 'block', width: '100%', borderRadius: 0, border: 'none', textAlign: 'left' }}
              onClick={() => {
                removeEdge(menu.id);
                setSelectedEdgeId(null);
                setMenu(null);
              }}
            >
              ✕ 関係を解除
            </button>
          )}
        </div>
      )}
    </div>
  );
}
