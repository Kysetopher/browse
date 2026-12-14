import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, StickyNote } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Icon,
  Input,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@chris/ui';
import {
  TauriAPI,
  type FileNote,
  type FileAnnotation,
  type CustomMetadataField,
} from '@/lib/tauri-api';

export type FileDetailsTab = 'notes' | 'annotations' | 'metadata';

interface FileDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  filePath: string;
  initialTab?: FileDetailsTab;
}

const FileDetailsDialog = ({
  isOpen,
  onClose,
  filePath,
  initialTab = 'notes',
}: FileDetailsDialogProps) => {
  const [activeTab, setActiveTab] = useState<FileDetailsTab>(initialTab);

  // Reset tab when dialog opens with a new initialTab
  useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  const fileName = filePath.split(/[\\/]/).pop() ?? filePath;

  return (
    // Escape / Close close it; an outside click does nothing (it would throw away a typed note or
    // unsaved metadata). Escape inside an inline editor marked data-local-escape only closes that editor.
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="max-h-[80dvh] max-w-lg gap-0 overflow-hidden p-0 sm:p-0"
        onFocusOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => {
          if ((e.target as HTMLElement | null)?.closest?.('[data-local-escape]')) {
            e.preventDefault();
          }
        }}
      >
        {/* Header */}
        <DialogHeader className="flex-row items-center gap-2.5 py-3.5 pr-12 pl-5">
          <Icon name="file-text" className="text-foreground" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <DialogTitle className="text-sm">File Details</DialogTitle>
            <DialogDescription
              className="text-muted-foreground max-w-72 truncate text-xs"
              title={filePath}
            >
              {fileName}
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* Tab bar */}
        <TabBar activeTab={activeTab} setActiveTab={setActiveTab} filePath={filePath} />

        {/* Tab content */}
        {activeTab === 'notes' && <NotesTab filePath={filePath} />}
        {activeTab === 'annotations' && <AnnotationsTab filePath={filePath} />}
        {activeTab === 'metadata' && <MetadataTab filePath={filePath} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
};

// ── Tab Bar ─────────────────────────────────────────────────────────────────

const TabBar = ({
  activeTab,
  setActiveTab,
  filePath,
}: {
  activeTab: FileDetailsTab;
  setActiveTab: (tab: FileDetailsTab) => void;
  filePath: string;
}) => {
  const [counts, setCounts] = useState({ notes: 0, annotations: 0, metadata: 0 });

  useEffect(() => {
    if (!filePath) return;
    Promise.all([
      TauriAPI.getFileNotes(filePath)
        .then((n) => n.length)
        .catch(() => 0),
      TauriAPI.getFileAnnotations(filePath)
        .then((a) => a.length)
        .catch(() => 0),
      TauriAPI.getFileMetadata(filePath)
        .then((m) => m.length)
        .catch(() => 0),
    ]).then(([notes, annotations, metadata]) => setCounts({ notes, annotations, metadata }));
  }, [filePath]);

  const tabs: { id: FileDetailsTab; label: string; icon: React.ReactNode; count: number }[] = [
    {
      id: 'notes',
      label: 'Notes',
      // "sticky-note" is not in @chris/ui's icon set.
      icon: <StickyNote className="size-icon-sm" aria-hidden />,
      count: counts.notes,
    },
    {
      id: 'annotations',
      label: 'Annotations',
      // "message-square" is not in @chris/ui's icon set.
      icon: <MessageSquare className="size-icon-sm" aria-hidden />,
      count: counts.annotations,
    },
    {
      id: 'metadata',
      label: 'Metadata',
      icon: <Icon name="database" size="sm" />,
      count: counts.metadata,
    },
  ];

  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => setActiveTab(v as FileDetailsTab)}
      className="border-border shrink-0 border-b px-4 py-2"
    >
      <TabsList>
        {tabs.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id} className="text-xs font-medium">
            {tab.icon}
            <span>{tab.label}</span>
            {tab.count > 0 && (
              <span className="bg-hover text-foreground px-1.5 py-0.5 text-xs leading-none font-semibold">
                {tab.count}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};

// ── Notes Tab ───────────────────────────────────────────────────────────────

const NotesTab = ({ filePath }: { filePath: string }) => {
  const [notes, setNotes] = useState<FileNote[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [saving, setSaving] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!filePath) return;
    setError(null);
    setShowAddForm(false);
    setEditingNoteId(null);
    setExpandedNoteId(null);
    setLoading(true);
    TauriAPI.getFileNotes(filePath)
      .then(setNotes)
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [filePath]);

  useEffect(() => {
    if (showAddForm) setTimeout(() => titleInputRef.current?.focus(), 50);
  }, [showAddForm]);

  const handleAddNote = async () => {
    const title = newTitle.trim();
    if (!title) return;
    setSaving(true);
    setError(null);
    try {
      const note = await TauriAPI.addFileNote(filePath, title, newContent);
      setNotes((prev) => [...prev, note]);
      setNewTitle('');
      setNewContent('');
      setShowAddForm(false);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateNote = async (noteId: string) => {
    setSaving(true);
    setError(null);
    try {
      await TauriAPI.updateFileNote(filePath, noteId, editTitle, editContent);
      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? { ...n, title: editTitle, content: editContent, updated_at: new Date().toISOString() }
            : n,
        ),
      );
      setEditingNoteId(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    setError(null);
    try {
      await TauriAPI.deleteFileNote(filePath, noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      if (editingNoteId === noteId) setEditingNoteId(null);
      if (expandedNoteId === noteId) setExpandedNoteId(null);
    } catch (err) {
      setError(String(err));
    }
  };

  const startEditing = (note: FileNote) => {
    setEditingNoteId(note.id);
    setEditTitle(note.title);
    setEditContent(note.content);
    setExpandedNoteId(note.id);
  };

  return (
    <>
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3 px-4 py-3">
          {/* eslint-disable-next-line no-nested-ternary */}
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : notes.length === 0 && !showAddForm ? (
            <p className="text-muted-foreground text-sm italic">No notes yet — add one below.</p>
          ) : (
            notes.map((note) => (
              <div key={note.id} className="border-border border">
                <div className="hover:bg-hover active:bg-pressed flex w-full items-center justify-between px-3 py-1 transition-colors active:transition-none">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left"
                    onClick={() => setExpandedNoteId(expandedNoteId === note.id ? null : note.id)}
                  >
                    <Icon
                      name={expandedNoteId === note.id ? 'chevron-down' : 'chevron-right'}
                      size="sm"
                      className="text-muted-foreground"
                    />
                    <span className="text-foreground truncate text-sm font-medium">
                      {note.title}
                    </span>
                  </button>
                  <div className="ml-2 flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => startEditing(note)}
                      title="Edit"
                      aria-label="Edit"
                    >
                      <Icon name="pencil" size="sm" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="hover:text-bad active:opacity-70 active:transition-none"
                      onClick={() => handleDeleteNote(note.id)}
                      title="Delete"
                      aria-label="Delete"
                    >
                      <Icon name="trash-2" size="sm" />
                    </Button>
                  </div>
                </div>

                {expandedNoteId === note.id && (
                  <div className="border-border border-t px-3 pb-3">
                    {editingNoteId === note.id ? (
                      <div className="space-y-2 pt-2">
                        <Input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Title"
                          aria-label="Title"
                        />
                        <Textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          rows={5}
                          placeholder="Note content (markdown supported)..."
                          aria-label="Note content"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" onClick={() => setEditingNoteId(null)}>
                            Cancel
                          </Button>
                          <Button
                            variant="primary"
                            icon="check"
                            onClick={() => handleUpdateNote(note.id)}
                            disabled={saving || !editTitle.trim()}
                          >
                            Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-2">
                        <p className="text-foreground text-sm whitespace-pre-wrap">
                          {note.content || (
                            <span className="text-muted-foreground italic">No content</span>
                          )}
                        </p>
                        <p className="text-muted-foreground mt-2 text-xs">
                          Updated {new Date(note.updated_at).toLocaleString()}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {showAddForm && (
            <div className="border-border space-y-2 border p-3">
              <Input
                ref={titleInputRef}
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setShowAddForm(false);
                }}
                data-local-escape
                placeholder="Note title..."
                aria-label="Note title"
                maxLength={100}
              />
              <Textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                rows={4}
                placeholder="Note content (markdown supported)..."
                aria-label="Note content"
              />
              <div className="flex items-center justify-end gap-2">
                <Button variant="ghost" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  icon="check"
                  onClick={handleAddNote}
                  loading={saving}
                  disabled={!newTitle.trim()}
                >
                  Add Note
                </Button>
              </div>
            </div>
          )}

          {error && (
            <p className="border-bad/30 bg-bad/10 text-bad border px-2 py-1 text-xs">{error}</p>
          )}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="border-border flex shrink-0 items-center justify-between border-t px-4 py-3">
        <span className="text-muted-foreground text-xs">
          {notes.length} note{notes.length !== 1 ? 's' : ''}
        </span>
        {!showAddForm && (
          <Button variant="primary" icon="plus" onClick={() => setShowAddForm(true)}>
            Add Note
          </Button>
        )}
      </div>
    </>
  );
};

// ── Annotations Tab ─────────────────────────────────────────────────────────

const AnnotationsTab = ({ filePath }: { filePath: string }) => {
  const [annotations, setAnnotations] = useState<FileAnnotation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newText, setNewText] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!filePath) return;
    setError(null);
    setNewText('');
    setLoading(true);
    TauriAPI.getFileAnnotations(filePath)
      .then(setAnnotations)
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [filePath]);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  const handleAdd = async () => {
    const text = newText.trim();
    if (!text) return;
    setSaving(true);
    setError(null);
    try {
      const annotation = await TauriAPI.addFileAnnotation(filePath, text);
      setAnnotations((prev) => [...prev, annotation]);
      setNewText('');
      inputRef.current?.focus();
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleResolved = async (annotationId: string) => {
    setError(null);
    try {
      await TauriAPI.toggleAnnotationResolved(filePath, annotationId);
      setAnnotations((prev) =>
        prev.map((a) => (a.id === annotationId ? { ...a, resolved: !a.resolved } : a)),
      );
    } catch (err) {
      setError(String(err));
    }
  };

  const handleDelete = async (annotationId: string) => {
    setError(null);
    try {
      await TauriAPI.deleteFileAnnotation(filePath, annotationId);
      setAnnotations((prev) => prev.filter((a) => a.id !== annotationId));
    } catch (err) {
      setError(String(err));
    }
  };

  const activeAnnotations = annotations.filter((a) => !a.resolved);
  const resolvedAnnotations = annotations.filter((a) => a.resolved);

  return (
    <>
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3 px-4 py-3">
          {(() => {
            if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;
            if (annotations.length === 0) {
              return (
                <p className="text-muted-foreground text-sm italic">
                  No annotations yet — add one below.
                </p>
              );
            }
            return (
              <>
                {activeAnnotations.length > 0 && (
                  <div className="space-y-1.5">
                    {activeAnnotations.map((a) => (
                      <div
                        key={a.id}
                        className="hover:bg-hover group active:bg-pressed flex items-start gap-2 px-2 py-2 transition-colors active:transition-none"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleResolved(a.id)}
                          className="text-muted-foreground hover:text-good mt-0.5 shrink-0 transition-colors active:opacity-70 active:transition-none"
                          title="Mark as resolved"
                          aria-label="Mark as resolved"
                        >
                          <Icon name="circle" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-foreground text-sm">{a.text}</p>
                          <p className="text-muted-foreground mt-0.5 text-xs">
                            {a.author} &middot; {new Date(a.created_at).toLocaleString()}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(a.id)}
                          className="hover:text-bad opacity-0 group-hover:opacity-100 focus-visible:opacity-100 active:opacity-70 active:transition-none"
                          title="Delete"
                          aria-label="Delete"
                        >
                          <Icon name="trash-2" size="sm" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {resolvedAnnotations.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-muted-foreground pt-1 text-xs font-medium tracking-wide uppercase">
                      Resolved ({resolvedAnnotations.length})
                    </p>
                    {resolvedAnnotations.map((a) => (
                      <div
                        key={a.id}
                        className="hover:bg-hover group active:bg-pressed flex items-start gap-2 px-2 py-2 opacity-60 transition-colors active:transition-none"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleResolved(a.id)}
                          className="hover:text-muted-foreground text-good mt-0.5 shrink-0 transition-colors active:opacity-70 active:transition-none"
                          title="Unresolve"
                          aria-label="Unresolve"
                        >
                          <Icon name="circle-check" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-foreground text-sm line-through">{a.text}</p>
                          <p className="text-muted-foreground mt-0.5 text-xs">
                            {a.author} &middot; {new Date(a.created_at).toLocaleString()}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(a.id)}
                          className="hover:text-bad opacity-0 group-hover:opacity-100 focus-visible:opacity-100 active:opacity-70 active:transition-none"
                          title="Delete"
                          aria-label="Delete"
                        >
                          <Icon name="trash-2" size="sm" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            );
          })()}

          {error && (
            <p className="border-bad/30 bg-bad/10 text-bad border px-2 py-1 text-xs">{error}</p>
          )}
        </div>
      </ScrollArea>

      {/* Add annotation form in footer */}
      <div className="border-border shrink-0 border-t px-4 py-3">
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            type="text"
            value={newText}
            onChange={(e) => {
              setNewText(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Add an annotation..."
            aria-label="Add an annotation"
            maxLength={500}
            className="flex-1"
          />
          <Button
            variant="primary"
            icon="plus"
            onClick={handleAdd}
            loading={saving}
            disabled={!newText.trim()}
          >
            Add
          </Button>
        </div>
      </div>
    </>
  );
};

// ── Metadata Tab ────────────────────────────────────────────────────────────

const FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'url', label: 'URL' },
  { value: 'boolean', label: 'Boolean' },
];

interface EditableField extends CustomMetadataField {
  _localId: number;
}

let nextLocalId = 0;

const MetadataTab = ({ filePath, onClose }: { filePath: string; onClose: () => void }) => {
  const [fields, setFields] = useState<EditableField[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allKeys, setAllKeys] = useState<string[]>([]);
  const [showKeySuggestions, setShowKeySuggestions] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const keyInputRefs = useRef<Map<number, HTMLInputElement>>(new Map());

  useEffect(() => {
    if (!filePath) return;
    setError(null);
    setDirty(false);
    setLoading(true);
    Promise.all([TauriAPI.getFileMetadata(filePath), TauriAPI.getAllMetadataKeys()])
      .then(([existingFields, keys]) => {
        setFields(existingFields.map((f) => ({ ...f, _localId: nextLocalId++ })));
        setAllKeys(keys);
      })
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [filePath]);

  const handleAddField = () => {
    const id = nextLocalId++;
    setFields((prev) => [...prev, { key: '', value: '', field_type: 'text', _localId: id }]);
    setDirty(true);
    setTimeout(() => keyInputRefs.current.get(id)?.focus(), 50);
  };

  const handleRemoveField = (localId: number) => {
    setFields((prev) => prev.filter((f) => f._localId !== localId));
    setDirty(true);
  };

  const handleFieldChange = (localId: number, key: keyof CustomMetadataField, value: string) => {
    setFields((prev) => prev.map((f) => (f._localId === localId ? { ...f, [key]: value } : f)));
    setDirty(true);
  };

  const handleSave = async () => {
    const validFields = fields.filter((f) => f.key.trim());
    const duplicateKeys = validFields.filter(
      (f, i, arr) => arr.findIndex((a) => a.key === f.key) !== i,
    );
    if (duplicateKeys.length > 0) {
      setError(`Duplicate key: "${duplicateKeys[0].key}"`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const toSave: CustomMetadataField[] = validFields.map(({ key, value, field_type }) => ({
        key: key.trim(),
        value,
        field_type,
      }));
      await TauriAPI.setFileMetadata(filePath, toSave);
      setDirty(false);
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  const getFilteredSuggestions = (currentValue: string) => {
    if (!currentValue.trim()) return allKeys;
    const lower = currentValue.toLowerCase();
    return allKeys.filter((k) => k.toLowerCase().includes(lower) && k.toLowerCase() !== lower);
  };

  return (
    <>
      <ScrollArea className="flex-1">
        <div className="space-y-2 px-4 py-3">
          {(() => {
            if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;
            if (fields.length === 0) {
              return (
                <p className="text-muted-foreground text-sm italic">
                  No metadata fields — click Add Field below.
                </p>
              );
            }
            return (
              <>
                <div className="grid grid-cols-[1fr_1fr_90px_28px] gap-2 px-1">
                  <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    Key
                  </span>
                  <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    Value
                  </span>
                  <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    Type
                  </span>
                  <span />
                </div>

                {fields.map((field) => (
                  <div
                    key={field._localId}
                    className="grid grid-cols-[1fr_1fr_90px_28px] items-start gap-2"
                  >
                    <div className="relative">
                      <Input
                        ref={(el) => {
                          if (el) keyInputRefs.current.set(field._localId, el);
                          else keyInputRefs.current.delete(field._localId);
                        }}
                        type="text"
                        value={field.key}
                        onChange={(e) => handleFieldChange(field._localId, 'key', e.target.value)}
                        onFocus={() => setShowKeySuggestions(field._localId)}
                        onBlur={() => setTimeout(() => setShowKeySuggestions(null), 150)}
                        placeholder="Key"
                        aria-label="Key"
                        maxLength={50}
                      />
                      {showKeySuggestions === field._localId &&
                        (() => {
                          const suggestions = getFilteredSuggestions(field.key);
                          if (suggestions.length === 0) return null;
                          return (
                            <ScrollArea className="bg-popover border-border absolute top-full right-0 left-0 z-10 mt-0.5 max-h-32 border">
                              {suggestions.map((key) => (
                                <button
                                  type="button"
                                  key={key}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleFieldChange(field._localId, 'key', key);
                                    setShowKeySuggestions(null);
                                  }}
                                  className="text-foreground hover:bg-hover active:bg-pressed w-full px-2 py-1 text-left text-sm transition-colors active:transition-none"
                                >
                                  {key}
                                </button>
                              ))}
                            </ScrollArea>
                          );
                        })()}
                    </div>

                    {field.field_type === 'boolean' ? (
                      <Select
                        value={field.value || undefined}
                        onValueChange={(v) => handleFieldChange(field._localId, 'value', v)}
                      >
                        <SelectTrigger aria-label="Value">
                          <SelectValue placeholder="Select..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="true">True</SelectItem>
                          <SelectItem value="false">False</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        type={
                          // eslint-disable-next-line no-nested-ternary
                          field.field_type === 'number'
                            ? 'number'
                            : field.field_type === 'date'
                              ? 'date'
                              : 'text'
                        }
                        value={field.value}
                        onChange={(e) => handleFieldChange(field._localId, 'value', e.target.value)}
                        placeholder="Value"
                        aria-label="Value"
                      />
                    )}

                    <Select
                      value={field.field_type}
                      onValueChange={(v) => handleFieldChange(field._localId, 'field_type', v)}
                    >
                      <SelectTrigger aria-label="Type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FIELD_TYPES.map((t) => (
                          <SelectItem key={t.value} value={t.value}>
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="hover:text-bad active:opacity-70 active:transition-none"
                      onClick={() => handleRemoveField(field._localId)}
                      title="Remove field"
                      aria-label="Remove field"
                    >
                      <Icon name="trash-2" size="sm" />
                    </Button>
                  </div>
                ))}
              </>
            );
          })()}

          <Button icon="plus" className="w-full" onClick={handleAddField}>
            Add Field
          </Button>

          {error && (
            <p className="border-bad/30 bg-bad/10 text-bad border px-2 py-1 text-xs">{error}</p>
          )}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="border-border flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3">
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="primary"
          icon="check"
          onClick={handleSave}
          loading={saving}
          disabled={loading || !dirty}
        >
          {saving ? 'Saving...' : 'Save'}
        </Button>
      </div>
    </>
  );
};

export default FileDetailsDialog;
