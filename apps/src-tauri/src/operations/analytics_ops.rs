use std::path::Path;

/// Try to get disk-level total/free space for the volume containing `path`.
/// Returns (total_bytes, free_bytes) or None if unavailable.
#[cfg(windows)]
pub(crate) fn get_disk_space(path: &Path) -> Option<(u64, u64)> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    extern "system" {
        fn GetDiskFreeSpaceExW(
            lpDirectoryName: *const u16,
            lpFreeBytesAvailableToCaller: *mut u64,
            lpTotalNumberOfBytes: *mut u64,
            lpTotalNumberOfFreeBytes: *mut u64,
        ) -> i32;
    }

    // We need the root of the volume, e.g. "C:\"
    let path_str = path.to_string_lossy();
    let root: String = if path_str.len() >= 3 && path_str.as_bytes()[1] == b':' {
        format!("{}\\", &path_str[..2])
    } else {
        return None;
    };

    let wide: Vec<u16> = OsStr::new(&root)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    let mut free_bytes_available: u64 = 0;
    let mut total_bytes: u64 = 0;
    let mut total_free_bytes: u64 = 0;

    let ok = unsafe {
        GetDiskFreeSpaceExW(
            wide.as_ptr(),
            &mut free_bytes_available,
            &mut total_bytes,
            &mut total_free_bytes,
        )
    };

    if ok != 0 {
        Some((total_bytes, total_free_bytes))
    } else {
        None
    }
}

#[cfg(not(windows))]
pub(crate) fn get_disk_space(path: &Path) -> Option<(u64, u64)> {
    // `df` (POSIX, in coreutils and on macOS) gives the filesystem holding `path`: size and space available, in bytes.
    let out = std::process::Command::new("df").args(["-kP", "--"]).arg(path).output().ok()?;
    let text = String::from_utf8(out.stdout).ok()?;
    let cols: Vec<&str> = text.lines().nth(1)?.split_whitespace().collect();
    let kib = |s: &str| s.parse::<u64>().ok().map(|k| k * 1024);
    Some((kib(cols.get(1)?)?, kib(cols.get(3)?)?))
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    // ─── get_disk_space tests ────────────────────────────────────────────

    #[cfg(windows)]
    #[test]
    fn test_get_disk_space_for_c_drive() {
        let result = get_disk_space(Path::new("C:\\"));
        // On Windows, C:\ should always return Some
        assert!(result.is_some(), "C:\\ should return disk space info");
        let (total, free) = result.unwrap();
        assert!(total > 0, "total disk space should be positive");
        assert!(free <= total, "free space should not exceed total");
    }

    #[cfg(windows)]
    #[test]
    fn test_get_disk_space_for_invalid_path() {
        // A UNC path or path without drive letter should return None
        let result = get_disk_space(Path::new("/no/drive/letter"));
        assert!(
            result.is_none(),
            "path without drive letter should return None"
        );
    }
}
