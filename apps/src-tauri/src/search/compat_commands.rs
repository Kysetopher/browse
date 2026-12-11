// Xplorer Search Engine — Tauri Command Wrappers
//
// Drop-in replacements for the old tokenizer.rs Tauri commands.
// They delegate to the global SearchEngine singleton.
// Signatures match the old commands (async fn, Result<T, String>).

use super::SearchResult;

use super::compat_engine::{get_ai_pipeline, get_search_engine};
use super::compat_types::{
    EnhancedSearchResult, TokenizerSettings, TokenizerStats, DEFAULT_SEARCH_LIMIT,
};

use super::ai_pipeline::AIIndexEntry;

#[tauri::command]
pub async fn set_tokenizer_settings(settings: TokenizerSettings) -> Result<(), String> {
    get_search_engine().set_settings(settings);
    Ok(())
}

#[tauri::command]
pub async fn get_tokenizer_settings() -> Result<TokenizerSettings, String> {
    Ok(get_search_engine().get_settings())
}

#[tauri::command]
pub async fn rebuild_token_index() -> Result<(), String> {
    let engine = get_search_engine();
    if engine.is_indexing() {
        return Err("Indexing is already in progress".to_string());
    }
    engine.rebuild_full_index();
    Ok(())
}

#[tauri::command]
pub async fn search_tokens(
    query: String,
    limit: Option<usize>,
) -> Result<Vec<SearchResult>, String> {
    tokio::task::spawn_blocking(move || {
        Ok(get_search_engine().search(&query, limit.unwrap_or(DEFAULT_SEARCH_LIMIT)))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn get_tokenizer_stats() -> Result<Option<TokenizerStats>, String> {
    tokio::task::spawn_blocking(move || Ok(get_search_engine().get_stats()))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn is_tokenizer_indexing() -> Result<bool, String> {
    tokio::task::spawn_blocking(move || Ok(get_search_engine().is_indexing()))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn enhanced_search(
    query: String,
    language: Option<String>,
    limit: Option<usize>,
) -> Result<EnhancedSearchResult, String> {
    tokio::task::spawn_blocking(move || {
        Ok(get_search_engine().enhanced_search(
            &query,
            language.as_deref(),
            limit.unwrap_or(DEFAULT_SEARCH_LIMIT),
        ))
    })
    .await
    .map_err(|e| e.to_string())?
}

// ===== Auto-index and context commands =======================================

#[tauri::command]
pub async fn index_directory(path: String, max_depth: Option<u32>) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        get_search_engine().index_directory(&path, max_depth);
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn set_search_context(path: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        get_search_engine().set_context_path(&path);
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn add_whitelisted_path(path: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        let engine = get_search_engine();
        let mut settings = engine.get_settings();

        // Check blacklisted paths -- don't add if blacklisted.
        for bp in &settings.blacklisted_paths {
            let norm_bp = bp.replace('\\', "/").to_lowercase();
            let norm_path = path.replace('\\', "/").to_lowercase();
            if norm_path.starts_with(&norm_bp) {
                return Ok(());
            }
        }

        if !settings.whitelisted_paths.contains(&path) {
            settings.whitelisted_paths.push(path);
            engine.set_settings(settings);
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

// ===== AI Tauri commands =====================================================

#[tauri::command]
pub async fn trigger_ai_indexing(
    paths: Vec<String>,
    provider: Option<String>,
    api_key: Option<String>,
    model: Option<String>,
) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        let pipeline = get_ai_pipeline();
        pipeline.queue_files(paths);

        let config = provider.map(|p| {
            use super::ai_pipeline::{VisionProvider, VisionProviderConfig};
            let prov = match p.as_str() {
                "claude" => VisionProvider::Claude,
                "openai" => VisionProvider::Openai,
                _ => VisionProvider::Ollama,
            };
            VisionProviderConfig {
                provider: prov,
                api_key,
                model,
            }
        });

        pipeline.start_processing(config);
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn get_ai_index_entry(path: String) -> Result<Option<AIIndexEntry>, String> {
    tokio::task::spawn_blocking(move || Ok(get_ai_pipeline().get_entry(&path)))
        .await
        .map_err(|e| e.to_string())?
}
