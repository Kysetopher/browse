use std::fs;
use tempfile::TempDir;
use xplorer::shortcuts::manager::*;
use xplorer::shortcuts::types::*;

/// Test shortcuts manager with shortcut bindings and extension action creation
#[test]
fn test_shortcut_binding_with_extension_action_workflow() {
    let temp_dir = TempDir::new().unwrap();
    let shortcuts_dir = temp_dir.path().join("shortcuts");
    fs::create_dir(&shortcuts_dir).unwrap();

    // Create shortcuts manager
    let manager = ShortcutsManager::new(shortcuts_dir.to_str().unwrap());

    // Verify default shortcuts exist
    assert!(!manager.settings.profiles.is_empty());
    let default_profile = &manager.settings.profiles[0];
    assert!(!default_profile.shortcuts.is_empty());

    // Verify we can create extension action shortcut bindings
    let ext_shortcut = ShortcutBinding {
        id: "workflow_analyze".to_string(),
        keys: vec!["ctrl".to_string(), "shift".to_string(), "w".to_string()],
        action: ShortcutAction::ExtensionAction {
            extension_id: "workflow-test".to_string(),
            action_id: "analyze".to_string(),
            params: None,
        },
        context: Some("explorer".to_string()),
        enabled: true,
        profile: "default".to_string(),
        description: Some("Analyze file with workflow extension".to_string()),
        global: false,
        key_combination: "ctrl+shift+w".to_string(),
    };

    // Verify serialization
    let json = serde_json::to_string(&ext_shortcut).unwrap();
    let deserialized: ShortcutBinding = serde_json::from_str(&json).unwrap();
    assert_eq!(deserialized.id, "workflow_analyze");
    match &deserialized.action {
        ShortcutAction::ExtensionAction {
            extension_id,
            action_id,
            ..
        } => {
            assert_eq!(extension_id, "workflow-test");
            assert_eq!(action_id, "analyze");
        }
        _ => panic!("Expected ExtensionAction"),
    }
}
