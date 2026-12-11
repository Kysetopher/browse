import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { TauriAPI, type FileNote } from '@/lib/tauri-api';
import { ScrollArea } from '@chris/ui';
import {
  StickyNote,
  X,
  Plus,
  Check,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

interface FileNotesDialogProps {
  isOpen: boolean;
  onClose: () => void;
  filePath: string;
  onSaved?: () => void;
}

const FileNotesDialog = ({ isOpen, onClose, filePath, onSaved }: FileNotesDialogProps) => {
  const { t } = useTranslation();
  const [notes, setNotes] = useState<FileNote[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);

  // New note form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen || !filePath) return;
    setError(null);
    setShowAddForm(false);
    setEditingNoteId(null);
    setExpandedNoteId(null);

    setLoading(true);
    TauriAPI.getFileNotes(filePath)
      .then(setNotes)
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [isOpen, filePath]);

  useEffect(() => {
    if (showAddForm) {
      setTimeout(() => titleInputRef.current?.focus(), 50);
    }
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
      onSaved?.();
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
      onSaved?.();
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
      onSaved?.();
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

  if (!isOpen) return null;

  const fileName = filePath.split(/[\\/]/).pop() ?? filePath;

  return (
    <div
      className="bg-opacity-60 fixed inset-0 z-50 flex items-center justify-center bg-black"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface-dim border-border mx-4 flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border shadow-2xl">
        {/* Header */}
        <div className="border-border flex flex-shrink-0 items-center justify-between border-b px-4 py-3">
          <div className="flex items-center space-x-2">
            <StickyNote className="text-text-dim h-4 w-4" />
            <div>
              <h2 className="text-foreground text-sm font-semibold">{t('dialogs.notes.title')}</h2>
              <p className="text-text-dim max-w-xs truncate text-xs" title={filePath}>
                {fileName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="hover:bg-hover text-text-dim hover:text-foreground rounded p-1 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <ScrollArea className="flex-1">
          <div className="space-y-3 px-4 py-3">
            {/* eslint-disable-next-line no-nested-ternary */}
            {loading ? (
              <p className="text-text-dim text-sm">{t('common.loading')}</p>
            ) : notes.length === 0 && !showAddForm ? (
              <p className="text-text-dim text-sm italic">{t('dialogs.notes.empty')}</p>
            ) : (
              notes.map((note) => (
                <div key={note.id} className="border-border overflow-hidden rounded-md border">
                  {/* Note header */}
                  <button
                    className="hover:bg-hover flex w-full items-center justify-between px-3 py-2 text-left transition-colors"
                    onClick={() => setExpandedNoteId(expandedNoteId === note.id ? null : note.id)}
                  >
                    <div className="flex min-w-0 items-center space-x-2">
                      {expandedNoteId === note.id ? (
                        <ChevronDown className="text-text-dim h-3.5 w-3.5 flex-shrink-0" />
                      ) : (
                        <ChevronRight className="text-text-dim h-3.5 w-3.5 flex-shrink-0" />
                      )}
                      <span className="text-foreground truncate text-sm font-medium">
                        {note.title}
                      </span>
                    </div>
                    <div className="ml-2 flex flex-shrink-0 items-center space-x-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditing(note);
                        }}
                        className="hover:bg-hover text-text-dim hover:text-foreground rounded p-1 transition-colors"
                        title={t('common.edit')}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteNote(note.id);
                        }}
                        className="hover:bg-hover text-text-dim hover:text-bad rounded p-1 transition-colors"
                        title={t('common.delete')}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </button>

                  {/* Expanded content */}
                  {expandedNoteId === note.id && (
                    <div className="border-border border-t px-3 pb-3">
                      {editingNoteId === note.id ? (
                        <div className="space-y-2 pt-2">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="bg-surface border-border text-foreground focus:border-foreground w-full rounded border px-3 py-1.5 text-sm transition-colors focus:outline-none"
                            placeholder={t('dialogs.notes.titlePlaceholder')}
                          />
                          <textarea
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            rows={5}
                            className="bg-surface border-border text-foreground focus:border-foreground w-full resize-y rounded border px-3 py-1.5 text-sm transition-colors focus:outline-none"
                            placeholder={t('dialogs.notes.contentPlaceholder')}
                          />
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              onClick={() => setEditingNoteId(null)}
                              className="text-text-dim hover:text-foreground rounded px-2.5 py-1 text-xs transition-colors"
                            >
                              {t('common.cancel')}
                            </button>
                            <button
                              onClick={() => handleUpdateNote(note.id)}
                              disabled={saving || !editTitle.trim()}
                              className="bg-selection text-foreground hover:bg-opacity-90 flex items-center space-x-1 rounded px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40"
                            >
                              <Check className="h-3 w-3" />
                              <span>{t('common.save')}</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2">
                          <p className="text-foreground text-sm whitespace-pre-wrap">
                            {note.content || (
                              <span className="text-text-dim italic">
                                {t('dialogs.notes.noContent')}
                              </span>
                            )}
                          </p>
                          <p className="text-text-dim mt-2 text-xs">
                            {t('dialogs.notes.updated', {
                              date: new Date(note.updated_at).toLocaleString(),
                            })}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {/* Add note form */}
            {showAddForm && (
              <div className="border-foreground border-opacity-50 space-y-2 rounded-md border p-3">
                <input
                  ref={titleInputRef}
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowAddForm(false);
                  }}
                  className="bg-surface border-border text-foreground placeholder-text-dim focus:border-foreground w-full rounded border px-3 py-1.5 text-sm transition-colors focus:outline-none"
                  placeholder={t('dialogs.notes.titlePlaceholder')}
                  maxLength={100}
                />
                <textarea
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  rows={4}
                  className="bg-surface border-border text-foreground placeholder-text-dim focus:border-foreground w-full resize-y rounded border px-3 py-1.5 text-sm transition-colors focus:outline-none"
                  placeholder={t('dialogs.notes.contentPlaceholder')}
                />
                <div className="flex items-center justify-end space-x-2">
                  <button
                    onClick={() => setShowAddForm(false)}
                    className="text-text-dim hover:text-foreground rounded px-2.5 py-1 text-xs transition-colors"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    onClick={handleAddNote}
                    disabled={saving || !newTitle.trim()}
                    className="bg-selection text-foreground hover:bg-opacity-90 flex items-center space-x-1 rounded px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40"
                  >
                    {saving ? (
                      <span className="border-border h-3 w-3 animate-spin rounded-full border-2 border-t-transparent" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    <span>{t('dialogs.notes.addNote')}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <p className="border-bad border-opacity-30 bg-bad bg-opacity-10 text-bad rounded border px-2 py-1 text-xs">
                {error}
              </p>
            )}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="border-border flex flex-shrink-0 items-center justify-between border-t px-4 py-3">
          <span className="text-text-dim text-xs">
            {t('dialogs.notes.noteCount', { count: notes.length })}
          </span>
          <div className="flex items-center space-x-2">
            {!showAddForm && (
              <button
                onClick={() => setShowAddForm(true)}
                className="bg-selection text-foreground hover:bg-opacity-90 flex items-center space-x-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('dialogs.notes.addNote')}</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="text-text-dim hover:text-foreground hover:bg-hover rounded px-3 py-1.5 text-sm transition-colors"
            >
              {t('common.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FileNotesDialog;
