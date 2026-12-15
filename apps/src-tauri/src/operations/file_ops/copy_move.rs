// Copy, move and rename now run through the system's `fileop` (operations/fileop_bridge.rs). What stays here:
// cancelling a running operation (the progress manager tells fileop to stop).
use crate::operations::progress::ProgressManager;
use std::sync::Arc;
use tauri::command;

#[command]
pub async fn cancel_file_operation(
    operation_id: String,
    progress_manager: tauri::State<'_, Arc<ProgressManager>>,
) -> Result<bool, String> {
    Ok(progress_manager.cancel_operation(&operation_id))
}
