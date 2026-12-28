import { Box, Divider, Link, List, ListItem, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';

// React Markdown receives actual MUI exports. This map defines no UI wrappers.
export const muiMarkdownComponents = {
  div: Box, span: Box, br: Box, p: Typography, h1: Typography, h2: Typography, h3: Typography,
  h4: Typography, h5: Typography, h6: Typography, blockquote: Typography,
  strong: Typography, em: Typography, del: Typography, pre: Typography, code: Typography,
  a: Link, ul: List, ol: List, li: ListItem, hr: Divider,
  table: Table, thead: TableHead, tbody: TableBody, tr: TableRow, th: TableCell, td: TableCell,
};

// Content-only HAST transformation. Semantic roots and formatting travel as MUI props.
export function muiMarkdownTree({ headingStart = 1 } = {}) {
  return tree => {
    function visit(node) {
      for (const child of node.children ?? []) visit(child);
      if (node.type !== 'element') return;
      const tag = node.tagName;
      node.properties ??= {};
      if (/^h[1-6]$/.test(tag)) {
        const level = Math.min(6, Math.max(headingStart, Number(tag[1])));
        Object.assign(node.properties, { component: 'h' + level, variant: 'h' + Math.max(4, level), gutterBottom: true });
      } else if (['p', 'blockquote', 'strong', 'em', 'del', 'pre', 'code', 'span'].includes(tag)) {
        node.properties.component = tag;
        node.properties.variant = 'inherit';
      }
      if (tag === 'p') node.properties.gutterBottom = true;
      if (tag === 'br') node.properties.component = 'br';
      if (tag === 'strong') node.properties.sx = { fontWeight: 'bold' };
      if (tag === 'em') node.properties.sx = { fontStyle: 'italic' };
      if (tag === 'code') node.properties.sx = { fontFamily: 'monospace' };
      if (tag === 'blockquote') node.properties.sx = { borderLeft: 2, borderColor: 'divider', pl: 2, my: 2 };
      if (tag === 'ol') node.properties.component = 'ol';
      if (tag === 'li') node.properties.sx = { display: 'list-item', py: 0.25, pl: 0 };
      if (tag === 'ul' || tag === 'ol') node.properties.sx = { pl: 3, listStyleType: tag === 'ol' ? 'decimal' : 'disc' };
      if (tag === 'pre') Object.assign(node.properties, { tabIndex: 0, sx: { whiteSpace: 'pre', overflowX: 'auto', maxWidth: '100%', p: 2, bgcolor: 'background.default', borderRadius: 1 } });
      if (tag === 'a') Object.assign(node.properties, { target: '_blank', rel: 'noopener noreferrer' });
      if (tag === 'th') Object.assign(node.properties, { component: 'th', scope: 'col' });
      if (tag === 'pre') {
        const code = node.children?.find(child => child.tagName === 'code');
        const source = code?.children?.map(child => child.value ?? '').join('') ?? '';
        const language = /language-([^ ]+)/.exec((code?.properties?.className ?? []).join(' '))?.[1] ?? 'Code';
        const pre = { ...node };
        node.tagName = 'div';
        node.properties = { className: ['am-code'] };
        node.children = [{ type: 'element', tagName: 'div', properties: { className: ['am-code-heading'], sx: { display: 'flex', justifyContent: 'space-between', gap: 2 } }, children: [language, source.replace(/\n$/, '').split('\n').length + ' lines'].map(value => ({ type: 'element', tagName: 'span', properties: { component: 'span' }, children: [{ type: 'text', value }] })) }, pre];
      }
    }
    visit(tree);
  };
}
