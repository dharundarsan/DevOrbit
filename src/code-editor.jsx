import { useEffect, useRef, useState } from 'react';
import { basicSetup, EditorView } from 'codemirror';
import { Compartment, EditorState, Transaction } from '@codemirror/state';
import { HighlightStyle, LanguageDescription, syntaxHighlighting } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { tags } from '@lezer/highlight';
const highlighting = syntaxHighlighting(HighlightStyle.define([{
  tag: [tags.keyword, tags.modifier],
  class: 'solution-keyword'
}, {
  tag: [tags.typeName, tags.className, tags.namespace],
  class: 'solution-type'
}, {
  tag: [tags.function(tags.variableName), tags.function(tags.propertyName)],
  class: 'solution-function'
}, {
  tag: [tags.variableName, tags.propertyName, tags.attributeName, tags.name],
  class: 'solution-variable'
}, {
  tag: [tags.string, tags.regexp],
  class: 'solution-string'
}, {
  tag: [tags.number, tags.bool, tags.null, tags.atom],
  class: 'solution-literal'
}, {
  tag: [tags.comment, tags.docComment],
  class: 'solution-comment'
}, {
  tag: [tags.operator, tags.brace, tags.bracket],
  class: 'solution-operator'
}]));
const languageAliases = new Map([['python3', 'Python'], ['pandas', 'Python'], ['ms sql server', 'SQL'], ['mssql', 'SQL'], ['oraclesql', 'SQL'], ['oraclesql/sql', 'SQL'], ['postgres', 'PostgreSQL']]);
export default function CodeEditor({
  code,
  language,
  readOnly,
  autofocus,
  onChange
}) {
  const host = useRef(null);
  const editor = useRef(null);
  const initial = useRef({
    code,
    autofocus
  });
  const listener = useRef(onChange);
  const [languageMode] = useState(() => new Compartment());
  useEffect(() => {
    listener.current = onChange;
  }, [onChange]);
  useEffect(() => {
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initial.current.code,
        extensions: [basicSetup, highlighting, languageMode.of([]), EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly), EditorView.contentAttributes.of({
          'aria-label': 'Your code',
          tabindex: '0',
          spellcheck: 'false'
        }), EditorView.updateListener.of(update => {
          if (!readOnly && update.docChanged) listener.current?.(update.state.doc.toString());
        })]
      })
    });
    editor.current = view;
    if (initial.current.autofocus) view.focus();
    return () => {
      view.destroy();
      editor.current = null;
    };
  }, [languageMode, readOnly]);
  useEffect(() => {
    const view = editor.current;
    if (view.state.doc.toString() !== code) {
      view.dispatch({
        changes: {
          from: 0,
          to: view.state.doc.length,
          insert: code
        },
        annotations: Transaction.addToHistory.of(false)
      });
    }
  }, [code]);
  useEffect(() => {
    const view = editor.current;
    let current = true;
    view.dispatch({
      effects: languageMode.reconfigure([])
    });
    const name = language?.trim() || '';
    const description = name && LanguageDescription.matchLanguageName(languages, languageAliases.get(name.toLowerCase()) ?? name, false);
    if (description) description.load().then(mode => {
      if (current) view.dispatch({
        effects: languageMode.reconfigure(mode)
      });
    }).catch(() => {/* The editor remains available if the syntax module fails to load. */});
    return () => {
      current = false;
    };
  }, [language, languageMode, readOnly]);
  return <div ref={host} className="solution-editor" />;
}
