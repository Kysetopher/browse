import React from 'react';
import { Input } from '@chris/ui';
import { cn } from '@/lib/utils';
import {
  PRESETS,
  PATTERN_TEMPLATES,
  REGEX_SNIPPETS,
  ChevronIcon,
  type Preset,
  type PatternTemplate,
  type RegexSnippet,
} from '../bulk-rename-helpers';

interface RenamePatternFormProps {
  pattern: string;
  replacement: string;
  patternError: string | null;
  renaming: boolean;
  regexHelperOpen: boolean;
  activeTemplateLabel: string | null;
  patternInputRef: React.RefObject<HTMLInputElement | null>;
  onPatternChange: (value: string) => void;
  onReplacementChange: (value: string) => void;
  onApplyPreset: (preset: Preset) => void;
  onApplyTemplate: (template: PatternTemplate) => void;
  onInsertRegexSnippet: (snippet: RegexSnippet) => void;
  onRegexHelperToggle: (open: boolean) => void;
}

const RenamePatternForm = ({
  pattern,
  replacement,
  patternError,
  renaming,
  regexHelperOpen,
  activeTemplateLabel,
  patternInputRef,
  onPatternChange,
  onReplacementChange,
  onApplyPreset,
  onApplyTemplate,
  onInsertRegexSnippet,
  onRegexHelperToggle,
}: RenamePatternFormProps) => (
  <div className="flex flex-col gap-4">
    {/* Pattern Template Buttons */}
    <div>
      <label
        className="text-muted-foreground mb-2 block text-sm font-medium uppercase"
        style={{ letterSpacing: '0.05em' }}
      >
        Pattern Templates
      </label>
      <div className="flex flex-wrap gap-1.5">
        {PATTERN_TEMPLATES.map((tmpl) => (
          <button
            key={tmpl.label}
            onClick={() => onApplyTemplate(tmpl)}
            disabled={renaming}
            title={tmpl.description}
            className="flex items-center gap-1.5 px-3 py-1.5 font-mono text-sm font-medium"
            style={{
              border: `1px solid ${activeTemplateLabel === tmpl.label ? 'var(--color-foreground)' : 'var(--color-border)'}`,
              background:
                activeTemplateLabel === tmpl.label
                  ? 'color-mix(in srgb, var(--color-primary) 15%, transparent)'
                  : 'var(--color-surface)',
              color:
                activeTemplateLabel === tmpl.label
                  ? 'var(--color-foreground)'
                  : 'var(--color-foreground)',
              cursor: renaming ? 'not-allowed' : 'pointer',
              opacity: renaming ? 0.5 : 1,
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => {
              if (!renaming && activeTemplateLabel !== tmpl.label) {
                (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-foreground)';
                (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-hover)';
              }
            }}
            onMouseLeave={(e) => {
              if (activeTemplateLabel !== tmpl.label) {
                (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)';
                (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-surface)';
              }
            }}
          >
            <span className="text-xs opacity-70">{tmpl.icon}</span>
            {tmpl.label}
          </button>
        ))}
      </div>
    </div>

    {/* Preset buttons */}
    <div>
      <label
        className="text-muted-foreground mb-2 block text-sm font-medium uppercase"
        style={{ letterSpacing: '0.05em' }}
      >
        Quick Presets
      </label>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: '1fr 1fr' }}>
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            onClick={() => onApplyPreset(preset)}
            disabled={renaming}
            className="border-border bg-surface border px-3 py-2 text-left"
            style={{
              cursor: renaming ? 'not-allowed' : 'pointer',
              opacity: renaming ? 0.5 : 1,
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => {
              if (!renaming) {
                (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-foreground)';
                (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-hover)';
              }
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)';
              (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-surface)';
            }}
          >
            <div className="text-foreground text-base font-medium">{preset.label}</div>
            <div className="text-muted-foreground mt-0.5 text-xs">{preset.description}</div>
          </button>
        ))}
      </div>
    </div>

    {/* Pattern input */}
    <div>
      <label
        className="text-muted-foreground mb-1.5 block text-sm font-medium uppercase"
        style={{ letterSpacing: '0.05em' }}
      >
        Pattern (Regex)
      </label>
      <Input
        ref={patternInputRef as React.RefObject<HTMLInputElement>}
        value={pattern}
        onChange={(e) => onPatternChange(e.target.value)}
        disabled={renaming}
        className={cn('font-mono', patternError && 'border-bad')}
        placeholder="e.g. ^(.+)\.txt$ or find_this"
      />
      {patternError && <p className="text-bad mt-1 text-xs">{patternError}</p>}
      <p className="text-muted-foreground mt-1 text-xs">
        Applied to the filename only (not the full path). Uses regex syntax.
      </p>
    </div>

    {/* Replacement input */}
    <div>
      <label
        className="text-muted-foreground mb-1.5 block text-sm font-medium uppercase"
        style={{ letterSpacing: '0.05em' }}
      >
        Replacement
      </label>
      <Input
        value={replacement}
        onChange={(e) => onReplacementChange(e.target.value)}
        disabled={renaming}
        className="font-mono"
        placeholder="e.g. $1_renamed.txt or new_name"
      />
      <p className="text-muted-foreground mt-1 text-xs">
        Supports <code className="bg-surface px-1 py-0.5 text-xs">$1</code>,{' '}
        <code className="bg-surface px-1 py-0.5 text-xs">$2</code> (capture groups),{' '}
        <code className="bg-surface px-1 py-0.5 text-xs">{'{N}'}</code> (zero-padded),{' '}
        <code className="bg-surface px-1 py-0.5 text-xs">{'{date}'}</code> (YYYY-MM-DD)
      </p>
    </div>

    {/* Regex Helper Panel (collapsible) */}
    <div className="border-border overflow-hidden border">
      <button
        onClick={() => onRegexHelperToggle(!regexHelperOpen)}
        className="bg-surface text-muted-foreground flex w-full cursor-pointer items-center gap-2 border-0 px-3 py-2 text-sm font-medium uppercase"
        style={{ letterSpacing: '0.05em' }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-hover)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-surface)';
        }}
      >
        <ChevronIcon open={regexHelperOpen} />
        Regex Quick Reference
      </button>
      {regexHelperOpen && (
        <div className="border-border bg-surface border-t px-3 py-2.5">
          <p className="text-muted-foreground mt-0 mb-2 text-xs">
            Click a pattern to insert it into the search field.
          </p>
          <div className="flex flex-wrap gap-1">
            {REGEX_SNIPPETS.map((snippet) => (
              <button
                key={snippet.label}
                onClick={() => onInsertRegexSnippet(snippet)}
                title={snippet.description}
                className="border-border bg-surface-dim text-muted-foreground cursor-pointer border px-2 py-1 font-mono text-sm"
                style={{ transition: 'all 0.1s' }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor =
                    'var(--color-muted-foreground)';
                  (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-hover)';
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)';
                  (e.currentTarget as HTMLElement).style.backgroundColor =
                    'var(--color-surface-dim)';
                }}
              >
                {snippet.label}
              </button>
            ))}
          </div>
          <div className="mt-2 grid gap-0.5" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {REGEX_SNIPPETS.map((snippet) => (
              <div
                key={`${snippet.label}-desc`}
                className="text-muted-foreground px-0 py-0.5 text-[10px]"
              >
                <code className="text-muted-foreground font-mono">{snippet.label}</code>
                <span className="ml-1.5">{snippet.description}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  </div>
);

export default RenamePatternForm;
