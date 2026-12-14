import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Input,
  Label,
  cn,
} from '@chris/ui';
import {
  getAllTemplates,
  extractVariables,
  renderTemplate,
  getDefaultVariables,
  deleteCustomTemplate,
  type FileTemplate,
  type TemplateCategory,
  TEMPLATE_CATEGORIES,
} from '@/lib/file-templates';

// ── Props ───────────────────────────────────────────────────────────────────

interface TemplatePickerDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateFile: (filename: string, content: string) => void;
  currentPath: string;
}

// ── File icon ───────────────────────────────────────────────────────────────

const FileIcon = ({ extension }: { extension: string }) => (
  <Icon
    name="file"
    className={['.ts', '.tsx'].includes(extension) ? 'text-foreground' : 'text-muted-foreground'}
  />
);

// ── Component ───────────────────────────────────────────────────────────────

const TemplatePickerDialog = ({
  isOpen,
  onClose,
  onCreateFile,
  currentPath,
}: TemplatePickerDialogProps) => {
  const [activeCategory, setActiveCategory] = useState<TemplateCategory | 'all'>('all');
  const [selectedTemplate, setSelectedTemplate] = useState<FileTemplate | null>(null);
  const [filename, setFilename] = useState('');
  const [variables, setVariables] = useState<Record<string, string>>({});

  const templates = useMemo(() => getAllTemplates(), []);

  const filteredTemplates = useMemo(() => {
    if (activeCategory === 'all') return templates;
    return templates.filter((t) => t.category === activeCategory);
  }, [templates, activeCategory]);

  const defaultVars = useMemo(() => getDefaultVariables(currentPath), [currentPath]);

  // Reset state when dialog opens
  useEffect(() => {
    if (isOpen) {
      setActiveCategory('all');
      setSelectedTemplate(null);
      setFilename('');
      setVariables({});
    }
  }, [isOpen]);

  // When a template is selected, initialize filename and variables
  useEffect(() => {
    if (selectedTemplate) {
      setFilename(selectedTemplate.filename);
      const vars = extractVariables(selectedTemplate.content);
      const initialVars: Record<string, string> = {};
      for (const v of vars) {
        initialVars[v] = defaultVars[v] || '';
      }
      setVariables(initialVars);
    }
  }, [selectedTemplate, defaultVars]);

  const renderedContent = useMemo(() => {
    if (!selectedTemplate) return '';
    return renderTemplate(selectedTemplate, variables);
  }, [selectedTemplate, variables]);

  const templateVars = useMemo(() => {
    if (!selectedTemplate) return [];
    return extractVariables(selectedTemplate.content);
  }, [selectedTemplate]);

  const handleVariableChange = useCallback((key: string, value: string) => {
    setVariables((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleCreate = useCallback(() => {
    if (!selectedTemplate || !filename.trim()) return;
    onCreateFile(filename.trim(), renderedContent);
    onClose();
  }, [selectedTemplate, filename, renderedContent, onCreateFile, onClose]);

  const handleDeleteCustom = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      deleteCustomTemplate(id);
      if (selectedTemplate?.id === id) {
        setSelectedTemplate(null);
      }
    },
    [selectedTemplate],
  );

  const canCreate = !!selectedTemplate && !!filename.trim();

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        aria-label="New from Template"
        className="max-h-[80dvh] max-w-3xl"
        // A stray click outside shouldn't throw away a chosen template and typed values.
        onFocusOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-base">New from Template</DialogTitle>
          <DialogDescription className="sr-only">
            Pick a template, name the file and fill in its variables.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1">
          {/* Category sidebar */}
          <div className="border-border flex w-40 shrink-0 flex-col gap-0.5 overflow-y-auto border-r pr-2">
            {TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                className={cn(
                  'hover:bg-hover active:bg-pressed w-full px-3 py-2 text-left text-sm transition-colors active:transition-none',
                  activeCategory === cat.value
                    ? 'bg-hover text-foreground font-semibold'
                    : 'text-muted-foreground',
                )}
                onClick={() => setActiveCategory(cat.value)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Template grid */}
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {filteredTemplates.length === 0 ? (
              <div className="text-muted-foreground flex h-full items-center justify-center p-10 text-sm italic">
                No templates in this category.
              </div>
            ) : (
              <div className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(180px,1fr))] content-start gap-2.5 overflow-y-auto px-4 py-3">
                {filteredTemplates.map((template) => {
                  const selected = selectedTemplate?.id === template.id;
                  return (
                    // A div, not a <button>: custom templates carry their own delete button.
                    <div
                      key={template.id}
                      className={cn(
                        'hover:border-foreground focus-visible:ring-ring flex cursor-pointer flex-col gap-1.5 border p-3 transition-colors focus-visible:ring-1 focus-visible:outline-none active:opacity-70 active:transition-none',
                        selected ? 'border-foreground bg-hover' : 'border-border bg-surface-dim',
                      )}
                      onClick={() => setSelectedTemplate(template)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedTemplate(template);
                        }
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <FileIcon extension={template.extension} />
                        <span className="text-foreground truncate text-sm font-semibold">
                          {template.name}
                        </span>
                        {!template.isBuiltin && (
                          <button
                            type="button"
                            className="text-muted-foreground hover:bg-hover hover:text-foreground active:bg-pressed ml-auto flex shrink-0 items-center justify-center p-0.5 active:transition-none"
                            onClick={(e) => handleDeleteCustom(e, template.id)}
                            title="Delete custom template"
                            aria-label={`Delete template ${template.name}`}
                          >
                            <Icon name="x" size="sm" />
                          </button>
                        )}
                      </div>
                      <span className="text-muted-foreground text-xs tracking-wide uppercase">
                        {template.category}
                      </span>
                      <div className="text-muted-foreground max-h-9 overflow-hidden font-mono text-xs leading-3 text-ellipsis whitespace-pre">
                        {template.content.slice(0, 80)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Configuration panel (shown when a template is selected) */}
            {selectedTemplate && (
              <div className="border-border flex shrink-0 flex-col gap-3 border-t px-4 pt-4">
                <div className="flex items-start gap-3">
                  {/* Filename input */}
                  <div className="flex flex-1 flex-col gap-1">
                    <Label htmlFor="template-filename" className="text-muted-foreground text-xs">
                      Filename
                    </Label>
                    <Input
                      id="template-filename"
                      value={filename}
                      onChange={(e) => setFilename(e.target.value)}
                      placeholder={selectedTemplate.filename}
                      autoFocus
                    />
                  </div>
                  {/* Variable inputs */}
                  {templateVars.map((varName) => (
                    <div key={varName} className="flex flex-1 flex-col gap-1">
                      <Label
                        htmlFor={`template-var-${varName}`}
                        className="text-muted-foreground text-xs"
                      >
                        {varName.replace(/_/g, ' ')}
                      </Label>
                      <Input
                        id={`template-var-${varName}`}
                        value={variables[varName] || ''}
                        onChange={(e) => handleVariableChange(varName, e.target.value)}
                        placeholder={defaultVars[varName] || varName}
                      />
                    </div>
                  ))}
                </div>

                {/* Live preview */}
                <div className="flex flex-col gap-1">
                  <span className="text-muted-foreground text-xs font-medium">Preview</span>
                  <div className="border-border bg-surface text-muted-foreground max-h-[200px] overflow-y-auto border px-3 py-2.5 font-mono text-xs leading-normal break-all whitespace-pre-wrap">
                    {renderedContent}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleCreate} disabled={!canCreate}>
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default React.memo(TemplatePickerDialog);
