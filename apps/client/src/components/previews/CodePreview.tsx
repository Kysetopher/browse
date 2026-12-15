import React, { useState, useEffect, Suspense, lazy } from 'react';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { PreviewProps } from '@/lib/preview-factory';
import { TauriAPI } from '@/lib/tauri-api';
import { PreviewRoot, PreviewState } from './PreviewParts';

const SyntaxHighlighter = lazy(() =>
  import('react-syntax-highlighter/dist/esm/prism-light').then(async (m) => {
    const [
      typescript,
      javascript,
      jsx,
      tsx,
      python,
      rust,
      go,
      java,
      c,
      cpp,
      json,
      yaml,
      toml,
      bash,
      css,
      markup,
      sql,
      markdown,
    ] = await Promise.all([
      import('react-syntax-highlighter/dist/esm/languages/prism/typescript'),
      import('react-syntax-highlighter/dist/esm/languages/prism/javascript'),
      import('react-syntax-highlighter/dist/esm/languages/prism/jsx'),
      import('react-syntax-highlighter/dist/esm/languages/prism/tsx'),
      import('react-syntax-highlighter/dist/esm/languages/prism/python'),
      import('react-syntax-highlighter/dist/esm/languages/prism/rust'),
      import('react-syntax-highlighter/dist/esm/languages/prism/go'),
      import('react-syntax-highlighter/dist/esm/languages/prism/java'),
      import('react-syntax-highlighter/dist/esm/languages/prism/c'),
      import('react-syntax-highlighter/dist/esm/languages/prism/cpp'),
      import('react-syntax-highlighter/dist/esm/languages/prism/json'),
      import('react-syntax-highlighter/dist/esm/languages/prism/yaml'),
      import('react-syntax-highlighter/dist/esm/languages/prism/toml'),
      import('react-syntax-highlighter/dist/esm/languages/prism/bash'),
      import('react-syntax-highlighter/dist/esm/languages/prism/css'),
      import('react-syntax-highlighter/dist/esm/languages/prism/markup'),
      import('react-syntax-highlighter/dist/esm/languages/prism/sql'),
      import('react-syntax-highlighter/dist/esm/languages/prism/markdown'),
    ]);

    const HL = m.default;
    HL.registerLanguage('typescript', typescript.default);
    HL.registerLanguage('javascript', javascript.default);
    HL.registerLanguage('jsx', jsx.default);
    HL.registerLanguage('tsx', tsx.default);
    HL.registerLanguage('python', python.default);
    HL.registerLanguage('rust', rust.default);
    HL.registerLanguage('go', go.default);
    HL.registerLanguage('java', java.default);
    HL.registerLanguage('c', c.default);
    HL.registerLanguage('cpp', cpp.default);
    HL.registerLanguage('json', json.default);
    HL.registerLanguage('yaml', yaml.default);
    HL.registerLanguage('toml', toml.default);
    HL.registerLanguage('bash', bash.default);
    HL.registerLanguage('css', css.default);
    HL.registerLanguage('html', markup.default);
    HL.registerLanguage('sql', sql.default);
    HL.registerLanguage('markdown', markdown.default);

    return { default: HL };
  }),
);

// Language mapping for file extensions
const getLanguageFromExtension = (filename: string): string => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';

  const languageMap: Record<string, string> = {
    js: 'javascript',
    jsx: 'jsx',
    ts: 'typescript',
    tsx: 'tsx',
    py: 'python',
    java: 'java',
    cpp: 'cpp',
    c: 'c',
    cs: 'text',
    php: 'text',
    rb: 'text',
    go: 'go',
    rs: 'rust',
    html: 'html',
    css: 'css',
    scss: 'css',
    less: 'css',
    vue: 'html',
    svelte: 'html',
    json: 'json',
    xml: 'html',
    yaml: 'yaml',
    yml: 'yaml',
    sql: 'sql',
    sh: 'bash',
    bash: 'bash',
    ps1: 'text',
    dockerfile: 'text',
    makefile: 'text',
    toml: 'toml',
    ini: 'text',
    cfg: 'text',
    conf: 'text',
    md: 'markdown',
    markdown: 'markdown',
  };

  return languageMap[ext] || 'text';
};

const CodePreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState<string>('text');

  useEffect(() => {
    const loadCode = async () => {
      try {
        setLoading(true);

        // Determine language from file extension
        const detectedLanguage = getLanguageFromExtension(file.name);
        setLanguage(detectedLanguage);

        // Read file content
        const fileContent = await TauriAPI.readTextFile(file.path);

        // Limit content for preview (first 2000 characters)
        const truncatedContent =
          file.size > 100000
            ? `${fileContent.slice(0, 2000)}\n... (file truncated for preview)`
            : fileContent;

        setContent(truncatedContent);
        onLoad?.();
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load code file';
        setError(errorMessage);
        onError?.(err instanceof Error ? err : new Error(errorMessage));
      } finally {
        setLoading(false);
      }
    };

    loadCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, file.name, file.size]);

  return (
    <PreviewRoot>
      {loading && <PreviewState loading title="Loading code…" />}
      {error && <PreviewState title="Cannot preview code" detail={error} />}
      {!error && content && (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<PreviewState loading title="Loading code…" />}>
            <SyntaxHighlighter
              language={language}
              style={oneDark}
              customStyle={{
                // the highlighter only takes a style: sizes from the theme's tokens; no box of its own (the panel's
                // surface shows through), the same inset as the other text previews
                margin: 0,
                padding: 'calc(var(--spacing) * 4)',
                fontSize: 'var(--text-xs)',
                lineHeight: 'var(--text-xs--line-height)',
                height: '100%',
                background: 'transparent',
                color: 'var(--color-foreground)',
              }}
              showLineNumbers={true}
              wrapLines={true}
              wrapLongLines={true}
            >
              {content}
            </SyntaxHighlighter>
          </Suspense>
        </div>
      )}
    </PreviewRoot>
  );
};

export default CodePreview;
