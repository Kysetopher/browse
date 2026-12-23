//! The one directory walker the search index uses.
//!
//! Two rules, learned 2026-12-23 (folders stopped loading while an image build's Nix store sat in ~/Downloads):
//! - It runs on its own small thread pool. jwalk's default is rayon's global pool, which `read_directory` and
//!   others share: a long walk (on a busy hard disk) left every folder listing in the app waiting behind it.
//! - It stays on the root's filesystem and does not descend into hidden folders or `node_modules`. A whitelisted
//!   `~` used to walk into every disk mounted below it (~/Downloads on the hard disk, a Steam loop image) and
//!   through `.cache`, only to drop those entries afterwards.

use jwalk::{Parallelism, WalkDir};
use std::os::unix::fs::MetadataExt;
use std::path::Path;

/// Threads per walk: enough to overlap disk waits, few enough to leave the machine alone.
const WALK_THREADS: usize = 2;

/// A walk of `root` for indexing (`max_depth` None = no limit).
pub(crate) fn index_walk(root: &Path, max_depth: Option<usize>) -> WalkDir {
    let root_dev = std::fs::metadata(root).map(|m| m.dev()).ok();
    let walk = WalkDir::new(root)
        .sort(false)
        .follow_links(false)
        .skip_hidden(true)
        .parallelism(Parallelism::RayonNewPool(WALK_THREADS))
        .process_read_dir(move |_, _, _, children| {
            for child in children.iter_mut().flatten() {
                if child.read_children_path.is_none() {
                    continue;
                }
                let name = child.file_name.to_string_lossy();
                let other_fs = root_dev.is_some_and(|dev| {
                    std::fs::symlink_metadata(child.path()).map(|m| m.dev() != dev).unwrap_or(true)
                });
                if name == "node_modules" || other_fs {
                    child.read_children_path = None;
                }
            }
        });
    match max_depth {
        Some(d) => walk.max_depth(d),
        None => walk,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn skips_hidden_and_node_modules() {
        let dir = tempfile::tempdir().unwrap();
        let d = dir.path();
        std::fs::create_dir_all(d.join("a/b")).unwrap();
        std::fs::create_dir_all(d.join(".cache/x")).unwrap();
        std::fs::create_dir_all(d.join("node_modules/pkg")).unwrap();
        std::fs::write(d.join("a/b/f.txt"), "x").unwrap();
        std::fs::write(d.join(".cache/x/g.txt"), "x").unwrap();
        std::fs::write(d.join("node_modules/pkg/h.txt"), "x").unwrap();
        let found: Vec<String> = index_walk(d, None)
            .into_iter()
            .filter_map(|e| e.ok())
            .map(|e| e.file_name.to_string_lossy().to_string())
            .collect();
        assert!(found.contains(&"f.txt".to_string()));
        assert!(!found.contains(&"g.txt".to_string()));
        assert!(!found.contains(&"h.txt".to_string()));
    }
}
