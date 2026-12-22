use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use argon2::{Algorithm, Argon2, Params, Version};
use chrono::Utc;
use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

const MAGIC: &[u8; 4] = b"SCNP";
const FORMAT_VERSION: u8 = 2;
const FLAG_PASSWORD: u8 = 0x01;
const SALT_LEN: usize = 16;
const NONCE_LEN: usize = 12;
const HEADER_LEN: usize = 4 + 1 + 1 + SALT_LEN + NONCE_LEN;

// App-level pepper so unpassworded .scnproj packages are still sealed inside Scenario Studio's binary format.
const APP_PEPPER: &[u8] = b"ScenarioStudio::v2::ProprietaryVaultEnvelope::9f7a3c2e";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSummary {
    pub id: String,
    pub title: String,
    pub author: String,
    pub genre: String,
    pub project_type: String,
    pub logline: String,
    pub cover_image: Option<String>,
    #[serde(default)]
    pub external_path: Option<String>,
    pub is_locked: bool,
    pub updated_at: String,
    pub created_at: String,
    pub scenes: usize,
    pub chapters: usize,
    pub words: usize,
    pub sheets: usize,
    pub shots: usize,
}

fn derive_key(password: Option<&str>, salt: &[u8]) -> Result<[u8; 32], String> {
    let has_pw = password.map(|s| !s.is_empty()).unwrap_or(false);
    // Use faster KDF for unpassworded app-only envelope; stronger KDF for user-passworded vaults.
    let params = if has_pw {
        Params::new(19_456, 2, 1, Some(32))
    } else {
        Params::new(4_096, 1, 1, Some(32))
    }
    .map_err(|e| format!("KDF_PARAMS_ERROR: {e}"))?;

    let argon = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    let mut material = Vec::with_capacity(APP_PEPPER.len() + 64);
    material.extend_from_slice(APP_PEPPER);
    if let Some(pw) = password {
        if !pw.is_empty() {
            material.push(0xFF);
            material.extend_from_slice(pw.as_bytes());
        }
    }

    let mut key = [0u8; 32];
    argon
        .hash_password_into(&material, salt, &mut key)
        .map_err(|e| format!("KDF_ERROR: {e}"))?;
    Ok(key)
}

pub fn seal_project(json_bytes: &[u8], password: Option<&str>) -> Result<Vec<u8>, String> {
    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder
        .write_all(json_bytes)
        .map_err(|e| format!("COMPRESS_ERROR: {e}"))?;
    let compressed = encoder
        .finish()
        .map_err(|e| format!("COMPRESS_FINISH_ERROR: {e}"))?;

    let mut salt = [0u8; SALT_LEN];
    let mut nonce_bytes = [0u8; NONCE_LEN];
    rand::thread_rng().fill_bytes(&mut salt);
    rand::thread_rng().fill_bytes(&mut nonce_bytes);

    let normalized_pw = password.filter(|s| !s.is_empty());
    let flags = if normalized_pw.is_some() {
        FLAG_PASSWORD
    } else {
        0
    };

    let key = derive_key(normalized_pw, &salt)?;
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| format!("CIPHER_ERROR: {e}"))?;
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ciphertext = cipher
        .encrypt(nonce, compressed.as_ref())
        .map_err(|e| format!("ENCRYPT_ERROR: {e}"))?;

    let mut out = Vec::with_capacity(HEADER_LEN + ciphertext.len());
    out.extend_from_slice(MAGIC);
    out.push(FORMAT_VERSION);
    out.push(flags);
    out.extend_from_slice(&salt);
    out.extend_from_slice(&nonce_bytes);
    out.extend_from_slice(&ciphertext);
    Ok(out)
}

pub fn inspect_sealed_header(blob: &[u8]) -> Result<bool, String> {
    if blob.len() < HEADER_LEN + 16 {
        return Err("INVALID_FORMAT".to_string());
    }
    if &blob[0..4] != MAGIC {
        return Err("INVALID_FORMAT".to_string());
    }
    if blob[4] != FORMAT_VERSION {
        return Err("UNSUPPORTED_VERSION".to_string());
    }
    Ok((blob[5] & FLAG_PASSWORD) != 0)
}

pub fn open_sealed_project(blob: &[u8], password: Option<&str>) -> Result<String, String> {
    let is_locked = inspect_sealed_header(blob)?;
    let normalized_pw = password.filter(|s| !s.is_empty());
    if is_locked && normalized_pw.is_none() {
        return Err("PASSWORD_REQUIRED".to_string());
    }

    let salt = &blob[6..6 + SALT_LEN];
    let nonce_bytes = &blob[6 + SALT_LEN..HEADER_LEN];
    let ciphertext = &blob[HEADER_LEN..];

    let key = derive_key(if is_locked { normalized_pw } else { None }, salt)?;
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| format!("CIPHER_ERROR: {e}"))?;
    let nonce = Nonce::from_slice(nonce_bytes);
    let compressed = cipher.decrypt(nonce, ciphertext).map_err(|_| {
        if is_locked {
            "WRONG_PASSWORD".to_string()
        } else {
            "CORRUPTED_FILE".to_string()
        }
    })?;

    let mut decoder = GzDecoder::new(compressed.as_slice());
    let mut json_bytes = Vec::new();
    decoder
        .read_to_end(&mut json_bytes)
        .map_err(|_| "CORRUPTED_FILE".to_string())?;

    String::from_utf8(json_bytes).map_err(|_| "CORRUPTED_FILE".to_string())
}

pub fn vault_dir(base_data_dir: &Path) -> Result<PathBuf, String> {
    let dir = base_data_dir.join("vault");
    fs::create_dir_all(&dir).map_err(|e| format!("VAULT_DIR_ERROR: {e}"))?;
    Ok(dir)
}

fn index_path(dir: &Path) -> PathBuf {
    dir.join("index.scnidx")
}

fn legacy_index_path(dir: &Path) -> PathBuf {
    dir.join("index.json")
}

pub fn project_file_path(dir: &Path, id: &str) -> Result<PathBuf, String> {
    if id.is_empty()
        || !id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
    {
        return Err("INVALID_PROJECT_ID".to_string());
    }
    Ok(dir.join(format!("{id}.scnproj")))
}

fn count_words(text: &str) -> usize {
    text.split_whitespace().count()
}

pub fn extract_summary(
    value: &Value,
    is_locked: bool,
    existing_created_at: Option<&str>,
    external_path: Option<String>,
) -> ProjectSummary {
    let id = value
        .get("id")
        .and_then(|v| v.as_str())
        .unwrap_or("proj_unknown")
        .to_string();
    let title = value
        .get("title")
        .and_then(|v| v.as_str())
        .unwrap_or("Untitled")
        .to_string();
    let author = value
        .get("author")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let genre = value
        .get("genre")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let project_type = value
        .get("type")
        .and_then(|v| v.as_str())
        .unwrap_or("hybrid")
        .to_string();
    let logline = value
        .get("logline")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let cover_image = value
        .get("coverImage")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());
    let now = Utc::now().to_rfc3339();
    let updated_at = value
        .get("updatedAt")
        .and_then(|v| v.as_str())
        .unwrap_or(&now)
        .to_string();
    let created_at = existing_created_at
        .map(|s| s.to_string())
        .unwrap_or_else(|| updated_at.clone());

    let scenes = value
        .get("script")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter(|b| b.get("type").and_then(|t| t.as_str()) == Some("scene"))
                .count()
        })
        .unwrap_or(0);

    let (chapters, words) = value
        .get("chapters")
        .and_then(|v| v.as_array())
        .map(|arr| {
            let wc: usize = arr
                .iter()
                .filter_map(|c| c.get("content").and_then(|x| x.as_str()))
                .map(count_words)
                .sum();
            (arr.len(), wc)
        })
        .unwrap_or((0, 0));

    let sheets = value
        .get("sheets")
        .and_then(|v| v.as_array())
        .map(|a| a.len())
        .unwrap_or(0);

    let shots = value
        .get("storyboard")
        .and_then(|v| v.as_array())
        .map(|a| a.len())
        .unwrap_or(0);

    ProjectSummary {
        id,
        title,
        author,
        genre,
        project_type,
        logline,
        cover_image,
        external_path,
        is_locked,
        updated_at,
        created_at,
        scenes,
        chapters,
        words,
        sheets,
        shots,
    }
}

pub fn load_index(dir: &Path) -> Vec<ProjectSummary> {
    let encrypted_p = index_path(dir);
    let legacy_p = legacy_index_path(dir);
    let mut items: Vec<ProjectSummary> = if encrypted_p.exists() {
        fs::read(&encrypted_p)
            .ok()
            .and_then(|blob| open_sealed_project(&blob, None).ok())
            .and_then(|json| serde_json::from_str(&json).ok())
            .unwrap_or_default()
    } else if legacy_p.exists() {
        let migrated: Vec<ProjectSummary> = fs::read_to_string(&legacy_p)
            .ok()
            .and_then(|raw| serde_json::from_str(&raw).ok())
            .unwrap_or_default();
        let _ = save_index(dir, &migrated);
        migrated
    } else {
        Vec::new()
    };

    // Filter out orphaned index rows whose .scnproj file no longer exists.
    items.retain(|item| {
        project_file_path(dir, &item.id)
            .map(|fp| fp.exists())
            .unwrap_or(false)
    });

    items.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
    items
}

pub fn save_index(dir: &Path, items: &[ProjectSummary]) -> Result<(), String> {
    let json = serde_json::to_string(items).map_err(|e| format!("INDEX_JSON_ERROR: {e}"))?;
    let sealed = seal_project(json.as_bytes(), None)?;
    fs::write(index_path(dir), sealed).map_err(|e| format!("INDEX_WRITE_ERROR: {e}"))?;
    let legacy_p = legacy_index_path(dir);
    if legacy_p.exists() {
        let _ = fs::remove_file(legacy_p);
    }
    Ok(())
}

pub fn upsert_summary(dir: &Path, summary: ProjectSummary) -> Result<(), String> {
    let mut items = load_index(dir);
    items.retain(|i| i.id != summary.id);
    items.push(summary);
    items.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
    save_index(dir, &items)
}

pub fn remove_summary(dir: &Path, id: &str) -> Result<(), String> {
    let mut items = load_index(dir);
    items.retain(|i| i.id != id);
    save_index(dir, &items)
}

pub fn save_project_entry_ext(
    dir: &Path,
    id: &str,
    project_json: &str,
    password: Option<&str>,
    external_override: Option<Option<String>>,
) -> Result<ProjectSummary, String> {
    let value: Value =
        serde_json::from_str(project_json).map_err(|e| format!("INVALID_JSON: {e}"))?;
    let fp = project_file_path(dir, id)?;
    let sealed = seal_project(project_json.as_bytes(), password)?;
    fs::write(&fp, &sealed).map_err(|e| format!("WRITE_ERROR: {e}"))?;

    let existing = load_index(dir).into_iter().find(|i| i.id == id);
    let existing_created = existing.as_ref().map(|i| i.created_at.clone());
    let is_explicit_external = external_override.is_some();
    let effective_external = match external_override {
        Some(ov) => ov,
        None => existing.and_then(|i| i.external_path),
    };

    if let Some(ref ext_path_str) = effective_external {
        let ext_path = PathBuf::from(ext_path_str);
        if is_explicit_external {
            fs::write(&ext_path, &sealed).map_err(|e| format!("EXTERNAL_WRITE_ERROR: {e}"))?;
        } else if ext_path.parent().map(|p| p.exists()).unwrap_or(false) {
            // Keep linked custom location synced without failing default vault saves if drive is unplugged.
            let _ = fs::write(&ext_path, &sealed);
        }
    }

    let is_locked = password.map(|s| !s.is_empty()).unwrap_or(false);
    let summary = extract_summary(
        &value,
        is_locked,
        existing_created.as_deref(),
        effective_external,
    );
    upsert_summary(dir, summary.clone())?;
    Ok(summary)
}

pub fn save_project_entry(
    dir: &Path,
    id: &str,
    project_json: &str,
    password: Option<&str>,
) -> Result<ProjectSummary, String> {
    save_project_entry_ext(dir, id, project_json, password, None)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seal_and_open_unpassworded_round_trip() {
        let sample = br#"{"id":"p1","title":"Crimson Orbit","script":[]}"#;
        let sealed = seal_project(sample, None).expect("seal should succeed");
        assert_eq!(&sealed[0..4], MAGIC);
        assert!(!inspect_sealed_header(&sealed).unwrap());
        // Verify plaintext is not exposed inside the sealed binary
        let raw_lossy = String::from_utf8_lossy(&sealed);
        assert!(!raw_lossy.contains("Crimson Orbit"));

        let opened = open_sealed_project(&sealed, None).expect("open should succeed");
        assert_eq!(opened, std::str::from_utf8(sample).unwrap());
    }

    #[test]
    fn seal_and_open_passworded_enforces_password() {
        let sample = br#"{"id":"p2","title":"Top Secret Script","chapters":[]}"#;
        let sealed = seal_project(sample, Some("my-strong-pass")).expect("seal with password");
        assert!(inspect_sealed_header(&sealed).unwrap());

        assert_eq!(
            open_sealed_project(&sealed, None).unwrap_err(),
            "PASSWORD_REQUIRED"
        );
        assert_eq!(
            open_sealed_project(&sealed, Some("wrong")).unwrap_err(),
            "WRONG_PASSWORD"
        );

        let opened =
            open_sealed_project(&sealed, Some("my-strong-pass")).expect("valid password unlocks");
        assert_eq!(opened, std::str::from_utf8(sample).unwrap());
    }

    #[test]
    fn rejects_invalid_or_corrupted_files() {
        assert_eq!(
            open_sealed_project(b"not a scnproj file", None).unwrap_err(),
            "INVALID_FORMAT"
        );
        let sample = br#"{"id":"p3","title":"Check Tamper"}"#;
        let mut sealed = seal_project(sample, Some("pw123")).unwrap();
        let last = sealed.len() - 1;
        sealed[last] ^= 0xAA;
        assert_eq!(
            open_sealed_project(&sealed, Some("pw123")).unwrap_err(),
            "WRONG_PASSWORD"
        );
    }

    #[test]
    fn index_is_stored_encrypted_and_migrates_legacy() {
        let dir = std::env::temp_dir().join(format!(
            "scn_vault_idx_test_{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();

        let proj_json = r#"{"id":"p_idx","title":"Hidden Vault Title","coverImage":"data:image/png;base64,SECRETCOVER","script":[],"chapters":[],"sheets":[],"storyboard":[]}"#;
        let _ = save_project_entry(&dir, "p_idx", proj_json, None).unwrap();

        // Encrypted index must exist with SCNP header and hide plaintext title/cover
        let enc_bytes = fs::read(index_path(&dir)).unwrap();
        assert_eq!(&enc_bytes[0..4], MAGIC);
        let lossy = String::from_utf8_lossy(&enc_bytes);
        assert!(!lossy.contains("Hidden Vault Title"));
        assert!(!lossy.contains("SECRETCOVER"));

        // Legacy migration test
        let loaded_before = load_index(&dir);
        assert_eq!(loaded_before.len(), 1);
        let legacy_json = serde_json::to_string(&loaded_before).unwrap();
        fs::remove_file(index_path(&dir)).unwrap();
        fs::write(legacy_index_path(&dir), legacy_json).unwrap();

        let migrated = load_index(&dir);
        assert_eq!(migrated.len(), 1);
        assert_eq!(migrated[0].title, "Hidden Vault Title");
        assert!(index_path(&dir).exists());
        assert!(!legacy_index_path(&dir).exists());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn external_path_mirrors_sealed_project() {
        let base = std::env::temp_dir().join(format!(
            "scn_vault_ext_test_{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let vault_d = base.join("vault");
        let custom_dir = base.join("custom");
        fs::create_dir_all(&vault_d).unwrap();
        fs::create_dir_all(&custom_dir).unwrap();
        let custom_file = custom_dir.join("my-story.scnproj");
        let custom_str = custom_file.to_string_lossy().to_string();

        let v1 = r#"{"id":"p_ext","title":"Draft One","script":[],"chapters":[],"sheets":[],"storyboard":[]}"#;
        let s1 = save_project_entry_ext(&vault_d, "p_ext", v1, None, Some(Some(custom_str.clone())))
            .expect("explicit custom save should succeed");
        assert_eq!(s1.external_path.as_deref(), Some(custom_str.as_str()));
        assert!(custom_file.exists());
        let opened_v1 = open_sealed_project(&fs::read(&custom_file).unwrap(), None).unwrap();
        assert!(opened_v1.contains("Draft One"));

        // Subsequent regular vault save must preserve external_path and mirror updated content
        let v2 = r#"{"id":"p_ext","title":"Draft Two","script":[],"chapters":[],"sheets":[],"storyboard":[]}"#;
        let s2 = save_project_entry(&vault_d, "p_ext", v2, None).expect("regular save should succeed");
        assert_eq!(s2.external_path.as_deref(), Some(custom_str.as_str()));
        let opened_v2 = open_sealed_project(&fs::read(&custom_file).unwrap(), None).unwrap();
        assert!(opened_v2.contains("Draft Two"));

        let _ = fs::remove_dir_all(&base);
    }
}
