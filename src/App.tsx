import { useEffect, useRef, useState } from 'react';
import GraphCanvas from './components/GraphCanvas';
import { useStore } from './store';
import { colorFor } from './utils/color';
import { exportJSON, exportCSV, importFile, parseHandles, shareToX } from './utils/io';

const REL_TYPES = ['相互フォロー', '片思い', '親交', '協力', '影響', '対立', '言及', '取引'];

export default function App() {
  const {
    nodes, edges, mode, theme, selectedId, search, title,
    toggleTheme, setMode, setSearch, select,
    addNode, updateNode, removeNode, addEdge, removeEdge, loadGraph, setTitle,
  } = useStore();

  const fgRef = useRef<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [showIngest, setShowIngest] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [connectMode, setConnectMode] = useState(false);
  const [compact, setCompact] = useState(false);
  const [ingestText, setIngestText] = useState('');
  const [ingestPreview, setIngestPreview] = useState<{ handle: string; displayName: string }[]>([]);
  const [newNode, setNewNode] = useState({ handle: '', displayName: '', group: '', notes: '' });
  const [newEdge, setNewEdge] = useState({ target: '', type: '相互フォロー', weight: 2 });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const selected = nodes.find((n) => n.id === selectedId) || null;
  const relatedEdges = edges.filter((e) => e.source === selectedId || e.target === selectedId);
  const filteredNodes = nodes.filter(
    (n) =>
      !search ||
      n.handle.toLowerCase().includes(search.replace('@', '').toLowerCase()) ||
      n.displayName.toLowerCase().includes(search.toLowerCase())
  );

  function onIngestChange(t: string) {
    setIngestText(t);
    setIngestPreview(parseHandles(t));
  }
  function doIngest() {
    const existing = new Set(nodes.map((n) => n.handle.toLowerCase()));
    const added = ingestPreview
      .filter((p) => !existing.has(p.handle.toLowerCase()))
      .map((p) => ({
        id: '@' + p.handle,
        handle: p.handle,
        displayName: p.displayName,
        group: '取り込み',
        avatarUrl: `https://unavatar.io/x/${p.handle}`,
      }));
    added.forEach((n) => addNode(n));
    setShowIngest(false);
    setIngestText('');
    setIngestPreview([]);
  }

  function submitNewNode() {
    const h = newNode.handle.replace('@', '').trim();
    if (!h) return;
    addNode({
      id: '@' + h,
      handle: h,
      displayName: newNode.displayName || h,
      group: newNode.group || 'その他',
      notes: newNode.notes,
      avatarUrl: `https://unavatar.io/x/${h}`,
    });
    setNewNode({ handle: '', displayName: '', group: '', notes: '' });
    setShowNew(false);
  }

  function submitNewEdge() {
    if (!selectedId || !newEdge.target) return;
    const t = newEdge.target.replace('@', '');
    const targetId = '@' + t;
    if (targetId === selectedId) return;
    addEdge({
      id: 'e' + Date.now(),
      source: selectedId,
      target: targetId,
      type: newEdge.type,
      weight: Number(newEdge.weight) || 1,
    });
    setNewEdge({ target: '', type: '相互フォロー', weight: 2 });
  }

  function onImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    importFile(f)
      .then((g) => {
        if (g) loadGraph(g);
      })
      .catch((err) => alert('インポート失敗: ' + err.message));
    e.target.value = '';
  }

  function doExportJSON() {
    exportJSON({
      version: 1,
      meta: { title, mode, updatedAt: new Date().toISOString() },
      nodes,
      edges,
    });
  }
  function doExportCSV() {
    exportCSV(nodes, edges);
  }
  function doShare() {
    shareToX(fgRef, title);
  }

  return (
    <div className="app">
      <header className="header">
        <strong className="brand">🔗 X関係表</strong>
        <input className="input title-input" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="seg">
          <button className={'seg-btn' + (mode === 'personal' ? ' active' : '')} onClick={() => setMode('personal')}>
            個人
          </button>
          <button className={'seg-btn' + (mode === 'group' ? ' active' : '')} onClick={() => setMode('group')}>
            グループ
          </button>
        </div>
        <input
          className="input search"
          placeholder="検索 (@handle / 名前)"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn" onClick={toggleTheme} title="テーマ切替">
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
        <div className="spacer" />
        <button className="btn" onClick={() => setShowIngest(true)}>
          取り込み
        </button>
        <button className="btn" onClick={doExportJSON}>
          出力JSON
        </button>
        <button className="btn" onClick={doExportCSV}>
          出力CSV
        </button>
        <button className="btn" onClick={() => fileRef.current?.click()}>
          インポート
        </button>
        <button
          className={'btn' + (connectMode ? ' btn-primary' : '')}
          onClick={() => setConnectMode((v) => !v)}
          title="ノードをドラッグでつないで関係を作る"
        >
          {connectMode ? '線で結ぶ中…' : '線で結ぶ'}
        </button>
        <button
          className={'btn' + (compact ? ' btn-primary' : '')}
          onClick={() => setCompact((v) => !v)}
          title="ノード間の間隔を詰める／広げる"
        >
          {compact ? '間隔を広げる' : '間隔を詰める'}
        </button>
        <button className="btn" onClick={doShare}>
          画像で出力
        </button>
        <button className="btn btn-primary" onClick={doShare}>
          Xへ投稿
        </button>
        <input ref={fileRef} type="file" accept=".json,.csv" style={{ display: 'none' }} onChange={onImportFile} />
      </header>

      <div className="body">
        <aside className="left panel">
          <div className="panel-head">
            <span>ノード ({nodes.length})</span>
            <button className="btn btn-sm" onClick={() => setShowNew((v) => !v)}>
              {showNew ? '閉じる' : '+追加'}
            </button>
          </div>
          {showNew && (
            <div className="form">
              <input
                className="input"
                placeholder="handle（@なし）"
                value={newNode.handle}
                onChange={(e) => setNewNode({ ...newNode, handle: e.target.value })}
              />
              <input
                className="input"
                placeholder="表示名"
                value={newNode.displayName}
                onChange={(e) => setNewNode({ ...newNode, displayName: e.target.value })}
              />
              <input
                className="input"
                placeholder="グループ/分類"
                value={newNode.group}
                onChange={(e) => setNewNode({ ...newNode, group: e.target.value })}
              />
              <button className="btn btn-primary btn-sm" onClick={submitNewNode}>
                追加
              </button>
            </div>
          )}
          <ul className="node-list">
            {filteredNodes.map((n) => (
              <li
                key={n.id}
                className={'node-item' + (n.id === selectedId ? ' sel' : '')}
                onClick={() => select(n.id)}
              >
                <span className="dot" style={{ background: colorFor(n.group) }} />
                <span className="ni-name">{n.displayName}</span>
                <span className="ni-handle">@{n.handle}</span>
                <button
                  className="x"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeNode(n.id);
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <main className="center">
          <GraphCanvas fgRef={fgRef} connectMode={connectMode} compact={compact} />
          <div className="canvas-tools">
            <button className="btn btn-sm" onClick={() => fgRef.current?.zoomToFit(600)}>
              全体表示
            </button>
          </div>
        </main>

        <aside className="right panel">
          {selected ? (
            <div className="detail">
              <div className="panel-head">詳細</div>
              <label>表示名</label>
              <input
                className="input"
                value={selected.displayName}
                onChange={(e) => updateNode(selected.id, { displayName: e.target.value })}
              />
              <label>handle</label>
              <input
                className="input"
                value={selected.handle}
                onChange={(e) =>
                  updateNode(selected.id, {
                    handle: e.target.value,
                    avatarUrl: `https://unavatar.io/x/${e.target.value.replace('@', '')}`,
                  })
                }
              />
              <label>グループ</label>
              <input
                className="input"
                value={selected.group}
                onChange={(e) => updateNode(selected.id, { group: e.target.value })}
              />
              <label>メモ</label>
              <textarea
                className="input"
                value={selected.notes || ''}
                onChange={(e) => updateNode(selected.id, { notes: e.target.value })}
              />
              <div className="row">
                <button
                  className="btn btn-sm"
                  onClick={() => updateNode(selected.id, { avatarUrl: `https://unavatar.io/x/${selected.handle}` })}
                >
                  アバター再取得
                </button>
                <button className="btn btn-sm" onClick={() => updateNode(selected.id, { avatarUrl: '' })}>
                  画像消去
                </button>
              </div>

              <div className="panel-head" style={{ marginTop: 12 }}>
                関係を追加
              </div>
              <div className="form">
                <input
                  className="input"
                  placeholder="相手のhandle"
                  value={newEdge.target}
                  onChange={(e) => setNewEdge({ ...newEdge, target: e.target.value })}
                />
                <select
                  className="input"
                  value={newEdge.type}
                  onChange={(e) => setNewEdge({ ...newEdge, type: e.target.value })}
                >
                  {REL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={5}
                  value={newEdge.weight}
                  onChange={(e) => setNewEdge({ ...newEdge, weight: Number(e.target.value) })}
                />
                <button className="btn btn-primary btn-sm" onClick={submitNewEdge}>
                  関係追加
                </button>
              </div>

              <div className="panel-head" style={{ marginTop: 12 }}>
                関係一覧 ({relatedEdges.length})
              </div>
              <ul className="edge-list">
                {relatedEdges.map((e) => {
                  const other = e.source === selected.id ? e.target : e.source;
                  const otherNode = nodes.find((n) => n.id === other);
                  return (
                    <li key={e.id}>
                      <span>{otherNode ? otherNode.displayName : '?'}</span>
                      <span className="etype">{e.type}</span>
                      <button className="x" onClick={() => removeEdge(e.id)}>
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="empty">ノードを選択すると編集できます</div>
          )}
        </aside>
      </div>

      {showIngest && (
        <div className="modal-backdrop" onClick={() => setShowIngest(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">情報取り込み（X API不使用）</div>
            <p className="hint">X の画面からコピーしたテキスト・URLを貼り付け → @handle を自動抽出</p>
            <textarea
              className="input ingest"
              value={ingestText}
              onChange={(e) => onIngestChange(e.target.value)}
              placeholder={'@elonmusk Elon Musk\n@sama Sam Altman\n...'}
            />
            <div className="preview">
              抽出: {ingestPreview.length} 件{' '}
              {ingestPreview
                .slice(0, 12)
                .map((p) => '@' + p.handle)
                .join(' ')}
            </div>
            <div className="row end">
              <button className="btn" onClick={() => setShowIngest(false)}>
                閉じる
              </button>
              <button className="btn btn-primary" onClick={doIngest} disabled={!ingestPreview.length}>
                ノードとして追加
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
