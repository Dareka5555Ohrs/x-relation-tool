import React from 'react';
import ReactDOM from 'react-dom/client';
import './theme.css';

function showError(msg: string) {
  let el = document.getElementById('err-overlay');
  if (!el) {
    el = document.createElement('pre');
    el.id = 'err-overlay';
    document.body.appendChild(el);
    el.style.cssText =
      'position:fixed;left:0;top:0;right:0;z-index:99999;background:#1a0000;color:#ff6b6b;padding:16px;white-space:pre-wrap;font-size:12px;max-height:80vh;overflow:auto;';
  }
  el.textContent = '【エラー】\n' + msg;
}

window.addEventListener('error', (e: any) =>
  showError((e.error && (e.error.stack || e.error.message)) || e.message || String(e))
);
window.addEventListener('unhandledrejection', (e: any) =>
  showError('promise: ' + ((e.reason && (e.reason.stack || e.reason.message)) || e.reason))
);

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { err?: any }> {
  state = { err: null as any };
  static getDerivedStateFromError(err: any) {
    return { err };
  }
  render() {
    if (this.state.err) {
      return (
        <pre
          style={{
            padding: 16,
            color: '#ff6b6b',
            background: '#1a0000',
            whiteSpace: 'pre-wrap',
            fontSize: 13,
            fontFamily: 'monospace',
          }}
        >
          {'【レンダーエラー】\n'}
          {String((this.state.err && this.state.err.stack) || this.state.err)}
        </pre>
      );
    }
    return this.props.children as any;
  }
}

async function boot() {
  try {
    const App = (await import('./App')).default;
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );
  } catch (e: any) {
    showError('読み込み失敗: ' + ((e && (e.stack || e.message)) || e));
  }
}

boot();
