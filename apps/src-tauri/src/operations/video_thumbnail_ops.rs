//! Video thumbnails: one frame of a video, saved small (JPEG, 320 px wide) in ~/.cache/browse/thumbs, so the grid and
//! gallery can show it like an image. Keyed by the file's path, size and modified time: a video is read once, again
//! only when it changes. ffmpeg grabs the frame (the Nix package puts it on browse's PATH); at most a few run at once,
//! so opening a folder of videos doesn't start a process per file.
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::LazyLock;
use std::time::Duration;

use tauri::command;
use tokio::sync::Semaphore;

const WIDTH: u32 = 320;
const AT_ONCE: usize = 3;
const TIMEOUT: Duration = Duration::from_secs(15);

static RUNNING: LazyLock<Semaphore> = LazyLock::new(|| Semaphore::new(AT_ONCE));

fn cache_dir() -> PathBuf {
    dirs::cache_dir().unwrap_or_else(std::env::temp_dir).join("browse").join("thumbs")
}

/// Where a video's frame is (or will be) cached: changes when the file does.
pub fn thumb_path(video: &Path) -> Option<PathBuf> {
    let meta = std::fs::metadata(video).ok()?;
    let mut h = std::collections::hash_map::DefaultHasher::new();
    video.hash(&mut h);
    meta.len().hash(&mut h);
    meta.modified().ok()?.hash(&mut h);
    Some(cache_dir().join(format!("{:016x}.jpg", h.finish())))
}

/// ffmpeg: one frame `at` seconds in, scaled to WIDTH, written to `out`. True when a frame came out.
async fn grab(video: &Path, out: &Path, at: &str) -> bool {
    let run = tokio::process::Command::new("ffmpeg")
        .args(["-v", "error", "-ss", at, "-i"])
        .arg(video)
        .args(["-frames:v", "1", "-vf", &format!("scale={WIDTH}:-2"), "-q:v", "5", "-y"])
        .arg(out)
        .kill_on_drop(true)
        .output();
    matches!(tokio::time::timeout(TIMEOUT, run).await, Ok(Ok(o)) if o.status.success())
        && std::fs::metadata(out).map(|m| m.len() > 0).unwrap_or(false)
}

/// The cached frame of a video (making it the first time); None when no frame can be read.
pub async fn video_frame(video: &Path) -> Option<PathBuf> {
    let out = thumb_path(video)?;
    if out.exists() {
        return Some(out);
    }
    let _turn = RUNNING.acquire().await.ok()?;
    if out.exists() {
        return Some(out); // made while this one waited
    }
    std::fs::create_dir_all(out.parent()?).ok()?;
    // a second in (past a black first frame), else the very start (very short clips)
    if grab(video, &out, "1").await || grab(video, &out, "0").await {
        Some(out)
    } else {
        let _ = std::fs::remove_file(&out);
        None
    }
}

#[command]
pub async fn video_thumbnail(path: String) -> Result<Option<String>, String> {
    crate::operations::validate_file_path(&path)?;
    Ok(video_frame(Path::new(&path)).await.map(|p| p.to_string_lossy().to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_cache_key_follows_the_file() {
        let dir = std::env::temp_dir().join(format!("browse-thumb-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let f = dir.join("a.mp4");
        std::fs::write(&f, b"one").unwrap();
        let first = thumb_path(&f).unwrap();
        assert_eq!(first, thumb_path(&f).unwrap()); // same file, same key
        std::fs::write(&f, b"longer now").unwrap();
        assert_ne!(first, thumb_path(&f).unwrap()); // changed (size): a new key
        assert!(thumb_path(&dir.join("missing.mp4")).is_none());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    /// Run on a real video: VIDEO=/path/clip.mp4 cargo test video_thumbnail -- --ignored --nocapture
    #[tokio::test]
    #[ignore]
    async fn a_real_video() {
        let v = std::env::var("VIDEO").expect("VIDEO");
        let t = std::time::Instant::now();
        let out = video_frame(Path::new(&v)).await;
        println!("FRAME {:?} in {} ms", out, t.elapsed().as_millis());
        assert!(out.is_some());
    }
}
