import baseStyles from './styles.css?inline';
import buttonStyles from './eli/button/Button.css?inline';
import learnerStyles from './learner.css?inline';
import airPremiaTheme from './air-premia-theme.css?inline';
import trainingSimulations from './training-simulations.css?inline';

const scopedStyles = css => css.replaceAll(':root', ':host').replace(/(^|[{}])(\s*)body(?=\s*\{)/g, '$1$2:host');

export async function mountPreonSimulation(host, { id, mode, signal }) {
  const { openTrainingSimulation } = await import('./air-premia-ui.js');
  if (signal.aborted) return () => {};
  const scope = host.shadowRoot || host.attachShadow({ mode: 'open' });
  const style = new CSSStyleSheet();
  style.replaceSync(scopedStyles(baseStyles) + '\n' + airPremiaTheme + '\n' + trainingSimulations);
  scope.adoptedStyleSheets = [style];
  const panel = document.createElement('div');
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'btn btn-primary';
  trigger.textContent = '실습 화면 열기';
  panel.append(trigger);
  scope.replaceChildren(panel);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const open = () => openTrainingSimulation(panel, id, escape, trigger, mode);
  trigger.addEventListener('click', open, { signal });
  open();
  return () => {
    panel.querySelector('dialog[open]')?.close();
    scope.replaceChildren();
  };
}

export async function mountPreonOjt(host, { variant, ojtCode, signal, preview, practiceOnly }) {
  const runtime = variant === 'admin' ? await import('./app.js') : await import('./learner.js');
  if (signal.aborted) return () => {};
  const scope = host.shadowRoot || host.attachShadow({ mode: 'open' });
  const stylesheet = new CSSStyleSheet();
  stylesheet.replaceSync(scopedStyles(baseStyles + '\n' + buttonStyles + (variant === 'learner' ? '\n' + learnerStyles : '')) + `
    :host { display: block; min-width: 0; background: transparent; }
    .embedded-operations { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; border-bottom:1px solid var(--line); padding-bottom:14px; }
    .embedded-operations .nav { display:flex; flex-wrap:wrap; }
    .embedded-operations .connection-state { margin-right:8px; font-size:13px; color:var(--muted); }
    .embedded-admin main.content, .learner-main { max-width:none; padding:24px 0 32px; }
    .learner-top { padding:12px 0; }
    .login-page { min-height:300px; border-radius:16px; }
    .learner-login { padding-top:12px; }
    .error-screen { margin:0 auto; }
  ` + '\n' + airPremiaTheme + '\n' + trainingSimulations);
  scope.adoptedStyleSheets = [stylesheet];
  scope.innerHTML = variant === 'admin'
    ? '<div id="app"><p role="status">OJT 운영 화면을 불러오고 있어요…</p></div><div id="toast" class="toast" role="status" aria-live="polite" hidden></div><dialog id="modal" aria-labelledby="modal-title"></dialog>'
    : '<div id="learner-app"><p role="status">배정된 OJT를 불러오고 있어요…</p></div>';
  const apiPrefix = '/ojt-runtime';
  if (preview) {
    const sessionPath = variant === 'learner' ? '/api/learner/session' : '/api/session';
    const current = await fetch(apiPrefix + sessionPath, { signal });
    const authenticated = current.ok && (await current.json()).authenticated;
    if (!authenticated) {
      const session = await fetch(apiPrefix + '/demo/session/' + variant, { method: 'POST', signal });
      if (!session.ok) throw new Error('미리보기 세션을 열지 못했어요.');
    }
  }
  if (signal.aborted) return () => {};
  const options = { apiPrefix, embedded: true, ojtCode, preview, practiceOnly, simulatedOAuth: preview };
  return variant === 'admin' ? runtime.mountAdmin(scope, options) : runtime.mountLearner(scope, options);
}
