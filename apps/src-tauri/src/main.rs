// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Emitter, Listener, Manager, WindowEvent};

// All modules are declared in lib.rs (the `browse` library crate).
// Import them here so the binary can register Tauri commands.
use browse::file_watcher;
use browse::git;
use browse::mcp_host;
use browse::mcp_server;
use browse::operations;
use browse::picker;
use browse::shortcuts;
use browse::storage;
use browse::user_info;
// git_integration is consolidated into git module

use tracing::warn;

/// browse was Xplorer: its data folders kept the old names until 2026-12. Move them once, before anything opens
/// them (Tauri's app data dir holds the WebView's localStorage, i.e. the settings), so nothing is lost.
fn migrate_xplorer_dirs() {
    let Some(base) = dirs::data_local_dir() else { return };
    for (old, new) in [
        ("com.xplorer.app", "com.chris.browse"),
        ("xplorer", "browse"),
        (".xplorer_trash", ".browse_trash"),
    ] {
        let (old, new) = (base.join(old), base.join(new));
        if old.is_dir() && !new.exists() {
            if let Err(e) = std::fs::rename(&old, &new) {
                eprintln!("browse: could not move {} to {}: {e}", old.display(), new.display());
            }
        }
    }
}

fn main() {
    migrate_xplorer_dirs();

    // Load environment variables from .env file
    dotenvy::dotenv().ok();

    // Initialize structured logging
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("browse=info,warn")),
        )
        .with_target(true)
        .init();

    // ── MCP Server mode ──────────────────────────────────────────────
    // When launched with `--mcp-server`, run a headless MCP JSON-RPC
    // server over stdio instead of the full Tauri GUI.
    if std::env::args().any(|a| a == "--mcp-server") {
        mcp_server::run_mcp_server();
        return;
    }

    // ── File-chooser portal (Linux) ──────────────────────────────────
    // `--portal`: serve org.freedesktop.impl.portal.FileChooser; each dialog runs browse in picker mode.
    #[cfg(target_os = "linux")]
    if std::env::args().any(|a| a == "--portal") {
        browse::portal::run_portal();
        return;
    }

    // Picker mode: its own window class (Wayland app_id), so the compositor can float it like a dialog
    #[cfg(target_os = "linux")]
    if picker::request().is_some() {
        glib::set_prgname(Some("browse-picker"));
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_drag::init())
        .setup(|app| {
            // Initialize progress manager
            let progress_manager =
                operations::ProgressManager::new().with_app_handle(app.handle().clone());
            app.manage(std::sync::Arc::new(progress_manager));

            // App data directory
            let app_data_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::path::PathBuf::from("./data"));
            std::fs::create_dir_all(&app_data_dir).unwrap_or_default();

            // Initialize shortcuts manager in app data dir (NOT source tree)
            let shortcuts_dir = app_data_dir.join("shortcuts");
            std::fs::create_dir_all(&shortcuts_dir).unwrap_or_default();
            shortcuts::init_shortcuts_manager(shortcuts_dir.to_str().unwrap_or("shortcuts"));

            // Picker mode: the window is a dialog for another app (titled by it, dialog-sized).
            if let Some(req) = picker::request() {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.set_title(&req.title);
                    let _ = window.set_size(tauri::LogicalSize::new(960.0, 640.0));
                }
            }

            // Collect deferred CLI events (folder opens)
            // to emit once the frontend signals readiness via "frontend-ready".
            let handle = app.handle().clone();
            let args: Vec<String> = std::env::args().collect();
            let mut deferred_events: Vec<(&str, String)> = Vec::new();

            // Check CLI args for folder path (opened via "Open with browse" or set-as-default)
            for arg in &args[1..] {
                let path = std::path::Path::new(arg);
                if path.is_dir() {
                    deferred_events.push(("folder-opened", arg.to_string()));
                    break;
                }
            }

            // Wait for the frontend to signal readiness before emitting deferred events.
            // Falls back to a timeout if the frontend never signals (e.g. older builds).
            if !deferred_events.is_empty() {
                let owned_events: Vec<(String, String)> = deferred_events
                    .into_iter()
                    .map(|(name, payload)| (name.to_string(), payload))
                    .collect();
                let handle_for_listener = handle.clone();
                let handle_for_emit = handle.clone();

                let (tx, rx) = std::sync::mpsc::channel::<()>();

                let listener_id = handle_for_listener.listen("frontend-ready", move |_| {
                    let _ = tx.send(());
                });

                tauri::async_runtime::spawn(async move {
                    // Wait up to 5 seconds for frontend-ready, then proceed anyway
                    let _ = tokio::task::spawn_blocking(move || {
                        let _ = rx.recv_timeout(std::time::Duration::from_secs(5));
                    })
                    .await;

                    handle_for_emit.unlisten(listener_id);

                    for (event_name, payload) in owned_events {
                        let _ = handle_for_emit.emit(&event_name, &payload);
                    }
                });
            }

            // browse: the inspector only on request (BROWSE_DEVTOOLS=1), not on every debug run
            #[cfg(debug_assertions)]
            {
                if std::env::var_os("BROWSE_DEVTOOLS").is_some() {
                    if let Some(window) = app.get_webview_window("main") {
                        window.open_devtools();
                    } else {
                        warn!("[browse] could not find 'main' webview window to open devtools");
                    }
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            picker::picker_request,
            picker::picker_finish,
            operations::read_system_theme,
            operations::read_theme_overrides,
            operations::open_new_window,
            // File system operations (modular)
            operations::read_directory,
            operations::read_text_file,
            operations::read_binary_file,
            operations::get_file_properties,
            operations::copy,
            operations::copy_with_progress,
            operations::cancel_file_operation,
            operations::accelerated_copy_file,
            operations::accelerated_copy_directory,
            operations::move_file,
            operations::move_with_progress,
            operations::rename,
            operations::move_to_trash,
            operations::open_recycle_bin,
            operations::get_trash_items,
            operations::restore_trash_item,
            operations::empty_recycle_bin,
            operations::permanently_delete_trash_item,
            // Properties operations
            operations::set_file_permissions,
            // AI Agent operations
            operations::agent_write_file_with_permission,
            operations::is_dir,
            operations::open_file,
            operations::open_in_vscode,
            operations::file_exist,
            operations::create_dir_recursive,
            operations::create_file,
            operations::create_file_with_content,
            operations::bulk_rename,
            operations::open_in_terminal,
            operations::execute_command,
            operations::find_files,
            operations::video_thumbnail,
            operations::grep_search,
            operations::list_drives,
            operations::drive_health,
            operations::mount_drive,
            operations::eject_volume,
            operations::folder_ops::calculate_folder_size,
            operations::folder_ops::get_cached_folder_sizes,
            operations::folder_ops::clear_folder_size_cache,
            user_info::get_user_directories,
            user_info::get_recent_folders,
            user_info::add_to_recent_folders,
            user_info::get_system_info,
            // Undo/Redo
            operations::undo_operation,
            operations::redo_operation,
            operations::transfer_with_progress,
            operations::transfer,
            operations::trash_paths,
            operations::file_history,
            operations::undo_file_action,
            operations::redo_file_action,
            // Conflict resolution
            operations::file_ops::check_conflicts,
            operations::file_ops::get_rename_destination,
            // Symlink creation
            operations::file_ops::create_symlink,
            // Search engine v2 (replaces old tokenizer commands)
            browse::search::compat_commands::set_tokenizer_settings,
            browse::search::compat_commands::get_tokenizer_settings,
            browse::search::compat_commands::rebuild_token_index,
            browse::search::compat_commands::search_tokens,
            browse::search::compat_commands::get_tokenizer_stats,
            browse::search::compat_commands::is_tokenizer_indexing,
            browse::search::compat_commands::enhanced_search,
            // Auto-index and context-aware search
            browse::search::compat_commands::index_directory,
            browse::search::compat_commands::set_search_context,
            browse::search::compat_commands::add_whitelisted_path,
            // AI indexing (new search engine v2 pipeline)
            // Shortcut operations
            shortcuts::get_shortcuts,
            shortcuts::update_shortcut,
            shortcuts::reset_shortcuts,
            shortcuts::reset_single_shortcut,
            // Git history operations
            git::status::find_git_repository,
            git::status::get_repository_info,
            // File comparison operations
            operations::compute_file_hash,
            // Compression operations
            operations::compress_files,
            operations::get_compression_info,
            // Extraction operations
            operations::extract_archive,
            operations::extract_selected_entries,
            operations::get_archive_info,
            // MCP Host — tool provider for external AI clients
            mcp_host::mcp_list_tools,
            mcp_host::mcp_call_tool,
            // Recent files operations
            storage::add_recent_file,
            storage::get_recent_files,
            storage::clear_recent_files,
            storage::remove_recent_file,
            // Bookmark operations
            storage::add_bookmark,
            // File tags operations
            storage::get_file_tags,
            storage::set_file_tags,
            storage::get_all_file_tags,
            storage::get_file_tags_batch,
            // Batch tag operations
            storage::batch_add_tags,
            storage::batch_remove_tags,
            // Notes operations
            storage::get_file_notes,
            storage::add_file_note,
            storage::update_file_note,
            storage::delete_file_note,
            // Batch notes operations
            storage::batch_set_notes,
            // Annotation operations
            storage::get_file_annotations,
            storage::add_file_annotation,
            storage::toggle_annotation_resolved,
            storage::delete_file_annotation,
            // Custom metadata operations
            storage::get_file_metadata,
            storage::set_file_metadata,
            storage::get_all_metadata_keys,
            // Chat-as-Files operations
            // Encryption operations
            operations::encrypt_file,
            operations::decrypt_file,
            // Secure delete operations
            operations::secure_delete,
            // File watcher operations (primary + multi-watcher)
            file_watcher::watch_directory,
            file_watcher::unwatch_directory,
            // Git integration (consolidated into git module)
            git::status::get_git_status,
            git::status::git_last_commit,
            // Shell integration operations (Windows registry)
            operations::set_default_folder_handler,
            operations::add_context_menu_entry,
            operations::remove_context_menu_entry,
            operations::get_shell_integration_status,
        ])
        .on_window_event(|_window, event| {
            if let WindowEvent::CloseRequested { .. } = event {
                file_watcher::stop_all_watchers();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
