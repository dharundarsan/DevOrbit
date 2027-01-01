import React, { useEffect, useRef } from 'react';
import css from './previews/stitch.css?raw';
import { href } from './data';
const files = import.meta.glob('./previews/*.html', { query: '?raw', import: 'default', eager: true });
const sections = {
  ai: [
    ['ai', 'Overview'],
    ['ai/requests', 'Request logs'],
    ['ai/configuration', 'Configuration'],
  ],
  content: [
    ['content', 'Content'],
    ['content/editor', 'Plan editor'],
    ['content/problems', 'Coding problems'],
    ['content/feed', 'Tech feed'],
  ],
  audit: [
    ['audit', 'Actual log'],
    ['audit/example', 'Example'],
  ],
};
export default function Preview({ number, page, notify }) {
  const host = useRef();
  useEffect(() => {
    // Only static, locally bundled markup from the exported designs.
    const view = host.current.attachShadow({ mode: 'open' });
    view.innerHTML =
      '<style>' +
      css +
      ' :host{display:block;background:#101016;color:#f1eff8;font:14px Geist,sans-serif;overflow:auto;min-height:80vh}main{min-width:950px}button,a{cursor:pointer}aside{max-width:100vw;overflow:auto}aside[hidden]{display:none}.fixed.bottom-0.left-0{position:sticky}button:hover{color:#c0aaff}</style>' +
      files['./previews/' + number + '.html'];
    const drawer = view.querySelector('aside');
    if (drawer) drawer.hidden = true;
    const toggle = () => {
      if (drawer) drawer.hidden = !drawer.hidden;
    };
    view.addEventListener('input', (e) => {
      if (e.target.matches('input[placeholder*="Search" i]'))
        view
          .querySelectorAll('tbody tr')
          .forEach((r) => (r.hidden = !r.textContent.toLowerCase().includes(e.target.value.toLowerCase())));
    });
    view.addEventListener('click', (e) => {
      const el = e.target.closest('button,a,[role=switch],tr');
      if (!el || e.target.matches('input,select,textarea')) return;
      const label = el.textContent.trim() || el.getAttribute('aria-label') || '';
      if (el.matches('[role=switch]')) {
        el.setAttribute('aria-checked', String(el.getAttribute('aria-checked') !== 'true'));
        el.style.opacity = el.style.opacity === '0.45' ? '1' : '0.45';
        return;
      }
      if (number === 19 && /^(Edit|Learning Plans|Coding Problems|Tech Feed)/.test(label)) {
        location.assign(
          href(
            label.startsWith('Edit')
              ? 'content/editor'
              : label.startsWith('Coding')
                ? 'content/problems'
                : label.startsWith('Tech')
                  ? 'content/feed'
                  : 'content',
          ),
        );
        return;
      }
      if (drawer && (!el.closest('aside') || /close|cancel|×/i.test(label))) {
        toggle();
        return;
      }
      notify('Design preview only. No live changes were made.');
    });
    const close = (e) => {
      if (drawer && e.key === 'Escape') drawer.hidden = true;
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [number]);
  return (
    <>
      <div className="previewbar row wrap">
        <strong>Design preview · Sample data only</strong>
        {sections[page]?.map(([key, n]) => (
          <a key={key} href={href(key)}>
            {n}
          </a>
        ))}
        {[14, 15, 17, 26, 28].includes(number) && (
          <button
            onClick={() => {
              const d = host.current.shadowRoot.querySelector('aside');
              d.hidden = !d.hidden;
            }}
          >
            Toggle example details
          </button>
        )}
      </div>
      <div ref={host} />
    </>
  );
}
