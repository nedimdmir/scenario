mod vault;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use vault::{
    inspect_sealed_header, load_index, open_sealed_project, project_file_path, remove_summary,
    save_project_entry, save_project_entry_ext, upsert_summary, vault_dir, ProjectSummary,
};

fn get_vault_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("DATA_DIR_ERROR: {e}"))?;
    vault_dir(&base)
}

#[tauri::command]
fn vault_list_projects(app: AppHandle) -> Result<Vec<ProjectSummary>, String> {
    let dir = get_vault_dir(&app)?;
    Ok(load_index(&dir))
}

#[tauri::command]
fn vault_create_project(
    app: AppHandle,
    project_json: String,
    password: Option<String>,
) -> Result<ProjectSummary, String> {
    let dir = get_vault_dir(&app)?;
    let value: Value =
        serde_json::from_str(&project_json).map_err(|e| format!("INVALID_JSON: {e}"))?;
    let id = value
        .get("id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "MISSING_PROJECT_ID".to_string())?;
    save_project_entry(&dir, id, &project_json, password.as_deref())
}

#[tauri::command]
fn vault_open_project(
    app: AppHandle,
    id: String,
    password: Option<String>,
) -> Result<String, String> {
    let dir = get_vault_dir(&app)?;
    let fp = project_file_path(&dir, &id)?;
    let blob = fs::read(&fp).map_err(|e| format!("READ_ERROR: {e}"))?;
    open_sealed_project(&blob, password.as_deref())
}

#[tauri::command]
fn vault_save_project(
    app: AppHandle,
    id: String,
    project_json: String,
    password: Option<String>,
) -> Result<ProjectSummary, String> {
    let dir = get_vault_dir(&app)?;
    save_project_entry(&dir, &id, &project_json, password.as_deref())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SaveCustomResult {
    canceled: bool,
    file_path: Option<String>,
    summary: Option<ProjectSummary>,
}

#[tauri::command]
async fn vault_save_to_custom_path(
    app: AppHandle,
    id: String,
    project_json: String,
    password: Option<String>,
    default_name: String,
) -> Result<SaveCustomResult, String> {
    let dir = get_vault_dir(&app)?;
    let chosen = app
        .dialog()
        .file()
        .set_title("Save Project Package (.scnproj)")
        .set_file_name(&default_name)
        .add_filter("Scenario Studio Vault", &["scnproj"])
        .blocking_save_file();

    let Some(path) = chosen else {
        return Ok(SaveCustomResult {
            canceled: true,
            file_path: None,
            summary: None,
        });
    };
    let mut target = path
        .into_path()
        .map_err(|e| format!("PATH_ERROR: {e}"))?;
    if target.extension().and_then(|e| e.to_str()) != Some("scnproj") {
        target.set_extension("scnproj");
    }
    let target_str = target.to_string_lossy().to_string();
    let summary = save_project_entry_ext(
        &dir,
        &id,
        &project_json,
        password.as_deref(),
        Some(Some(target_str.clone())),
    )?;
    Ok(SaveCustomResult {
        canceled: false,
        file_path: Some(target_str),
        summary: Some(summary),
    })
}

#[tauri::command]
fn vault_clear_external_path(app: AppHandle, id: String) -> Result<ProjectSummary, String> {
    let dir = get_vault_dir(&app)?;
    let mut summary = load_index(&dir)
        .into_iter()
        .find(|i| i.id == id)
        .ok_or_else(|| "NOT_FOUND".to_string())?;
    summary.external_path = None;
    upsert_summary(&dir, summary.clone())?;
    Ok(summary)
}

#[tauri::command]
fn vault_set_password(
    app: AppHandle,
    id: String,
    current_password: Option<String>,
    new_password: Option<String>,
) -> Result<ProjectSummary, String> {
    let dir = get_vault_dir(&app)?;
    let fp = project_file_path(&dir, &id)?;
    let blob = fs::read(&fp).map_err(|e| format!("READ_ERROR: {e}"))?;
    let json = open_sealed_project(&blob, current_password.as_deref())?;
    save_project_entry(&dir, &id, &json, new_password.as_deref())
}

#[tauri::command]
fn vault_delete_project(app: AppHandle, id: String) -> Result<(), String> {
    let dir = get_vault_dir(&app)?;
    let fp = project_file_path(&dir, &id)?;
    if fp.exists() {
        fs::remove_file(&fp).map_err(|e| format!("DELETE_ERROR: {e}"))?;
    }
    remove_summary(&dir, &id)
}

#[tauri::command]
fn vault_duplicate_project(
    app: AppHandle,
    id: String,
    password: Option<String>,
    new_title: String,
) -> Result<ProjectSummary, String> {
    let dir = get_vault_dir(&app)?;
    let fp = project_file_path(&dir, &id)?;
    let blob = fs::read(&fp).map_err(|e| format!("READ_ERROR: {e}"))?;
    let json = open_sealed_project(&blob, password.as_deref())?;
    let mut val: Value = serde_json::from_str(&json).map_err(|e| format!("INVALID_JSON: {e}"))?;
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let new_id = format!("proj_{ts}");
    val["id"] = Value::String(new_id.clone());
    val["title"] = Value::String(new_title);
    val["updatedAt"] = Value::String(chrono::Utc::now().to_rfc3339());
    let updated_json = serde_json::to_string(&val).map_err(|e| format!("JSON_ERROR: {e}"))?;
    save_project_entry(&dir, &new_id, &updated_json, password.as_deref())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FileOpResult {
    canceled: bool,
    file_path: Option<String>,
}

#[tauri::command]
async fn vault_export_package(
    app: AppHandle,
    id: String,
    default_name: String,
) -> Result<FileOpResult, String> {
    let dir = get_vault_dir(&app)?;
    let fp = project_file_path(&dir, &id)?;
    let blob = fs::read(&fp).map_err(|e| format!("READ_ERROR: {e}"))?;

    let chosen = app
        .dialog()
        .file()
        .set_title("Export Encrypted Project (.scnproj)")
        .set_file_name(&default_name)
        .add_filter("Scenario Studio Vault", &["scnproj"])
        .blocking_save_file();

    let Some(path) = chosen else {
        return Ok(FileOpResult {
            canceled: true,
            file_path: None,
        });
    };
    let mut target = path
        .into_path()
        .map_err(|e| format!("PATH_ERROR: {e}"))?;
    if target.extension().and_then(|e| e.to_str()) != Some("scnproj") {
        target.set_extension("scnproj");
    }
    fs::write(&target, blob).map_err(|e| format!("WRITE_ERROR: {e}"))?;
    Ok(FileOpResult {
        canceled: false,
        file_path: Some(target.to_string_lossy().to_string()),
    })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ImportPackageResult {
    canceled: bool,
    needs_password: bool,
    file_path: Option<String>,
    summary: Option<ProjectSummary>,
}

#[tauri::command]
async fn vault_import_package(
    app: AppHandle,
    password: Option<String>,
    file_path: Option<String>,
) -> Result<ImportPackageResult, String> {
    let target_path = if let Some(p) = file_path {
        PathBuf::from(p)
    } else {
        let chosen = app
            .dialog()
            .file()
            .set_title("Import Scenario Studio Package (.scnproj)")
            .add_filter("Scenario Studio Vault", &["scnproj"])
            .blocking_pick_file();
        let Some(path) = chosen else {
            return Ok(ImportPackageResult {
                canceled: true,
                needs_password: false,
                file_path: None,
                summary: None,
            });
        };
        path.into_path().map_err(|e| format!("PATH_ERROR: {e}"))?
    };

    let blob = fs::read(&target_path).map_err(|e| format!("READ_ERROR: {e}"))?;
    let is_locked = inspect_sealed_header(&blob)?;
    if is_locked && password.as_deref().map(|s| s.is_empty()).unwrap_or(true) {
        return Ok(ImportPackageResult {
            canceled: false,
            needs_password: true,
            file_path: Some(target_path.to_string_lossy().to_string()),
            summary: None,
        });
    }

    let json = open_sealed_project(&blob, password.as_deref())?;
    let mut val: Value = serde_json::from_str(&json).map_err(|e| format!("INVALID_JSON: {e}"))?;
    let dir = get_vault_dir(&app)?;
    let mut id = val
        .get("id")
        .and_then(|v| v.as_str())
        .unwrap_or("proj_import")
        .to_string();

    if project_file_path(&dir, &id).map(|p| p.exists()).unwrap_or(true) {
        let ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        id = format!("proj_{ts}");
        val["id"] = Value::String(id.clone());
    }
    let updated_json = serde_json::to_string(&val).map_err(|e| format!("JSON_ERROR: {e}"))?;
    let summary = save_project_entry(&dir, &id, &updated_json, password.as_deref())?;
    Ok(ImportPackageResult {
        canceled: false,
        needs_password: false,
        file_path: Some(target_path.to_string_lossy().to_string()),
        summary: Some(summary),
    })
}

#[tauri::command]
async fn export_text_file(
    app: AppHandle,
    content: String,
    default_name: String,
    filter_name: String,
    extensions: Vec<String>,
) -> Result<FileOpResult, String> {
    let ext_refs: Vec<&str> = extensions.iter().map(|s| s.as_str()).collect();
    let chosen = app
        .dialog()
        .file()
        .set_file_name(&default_name)
        .add_filter(&filter_name, &ext_refs)
        .blocking_save_file();

    let Some(path) = chosen else {
        return Ok(FileOpResult {
            canceled: true,
            file_path: None,
        });
    };
    let target = path.into_path().map_err(|e| format!("PATH_ERROR: {e}"))?;
    fs::write(&target, content).map_err(|e| format!("WRITE_ERROR: {e}"))?;
    Ok(FileOpResult {
        canceled: false,
        file_path: Some(target.to_string_lossy().to_string()),
    })
}

#[tauri::command]
async fn export_binary_file(
    app: AppHandle,
    base64_data: String,
    default_name: String,
    filter_name: String,
    extensions: Vec<String>,
) -> Result<FileOpResult, String> {
    let bytes = BASE64
        .decode(base64_data.trim())
        .map_err(|e| format!("BASE64_ERROR: {e}"))?;
    let ext_refs: Vec<&str> = extensions.iter().map(|s| s.as_str()).collect();
    let chosen = app
        .dialog()
        .file()
        .set_file_name(&default_name)
        .add_filter(&filter_name, &ext_refs)
        .blocking_save_file();

    let Some(path) = chosen else {
        return Ok(FileOpResult {
            canceled: true,
            file_path: None,
        });
    };
    let target = path.into_path().map_err(|e| format!("PATH_ERROR: {e}"))?;
    fs::write(&target, bytes).map_err(|e| format!("WRITE_ERROR: {e}"))?;
    Ok(FileOpResult {
        canceled: false,
        file_path: Some(target.to_string_lossy().to_string()),
    })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ImportTextResult {
    canceled: bool,
    content: Option<String>,
}

#[tauri::command]
async fn import_text_file(
    app: AppHandle,
    filter_name: String,
    extensions: Vec<String>,
) -> Result<ImportTextResult, String> {
    let ext_refs: Vec<&str> = extensions.iter().map(|s| s.as_str()).collect();
    let chosen = app
        .dialog()
        .file()
        .add_filter(&filter_name, &ext_refs)
        .blocking_pick_file();

    let Some(path) = chosen else {
        return Ok(ImportTextResult {
            canceled: true,
            content: None,
        });
    };
    let target = path.into_path().map_err(|e| format!("PATH_ERROR: {e}"))?;
    let content = fs::read_to_string(&target).map_err(|e| format!("READ_ERROR: {e}"))?;
    Ok(ImportTextResult {
        canceled: false,
        content: Some(content),
    })
}

fn find_headless_browser() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    let candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ];
    #[cfg(target_os = "macos")]
    let candidates = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];
    #[cfg(all(unix, not(target_os = "macos")))]
    let candidates = [
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/microsoft-edge",
    ];

    candidates.iter().map(PathBuf::from).find(|p| p.exists())
}

fn path_to_file_url(path: &Path) -> String {
    let s = path.to_string_lossy().replace('\\', "/");
    if s.starts_with('/') {
        format!("file://{s}")
    } else {
        format!("file:///{s}")
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PdfExportResult {
    canceled: bool,
    mode: String,
    file_path: Option<String>,
}

#[tauri::command]
async fn export_pdf_from_html(
    app: AppHandle,
    html: String,
    default_name: String,
    landscape: bool,
) -> Result<PdfExportResult, String> {
    let Some(browser) = find_headless_browser() else {
        return Ok(PdfExportResult {
            canceled: false,
            mode: "print_fallback".to_string(),
            file_path: None,
        });
    };

    let chosen = app
        .dialog()
        .file()
        .set_file_name(&default_name)
        .add_filter("PDF Document", &["pdf"])
        .blocking_save_file();

    let Some(path) = chosen else {
        return Ok(PdfExportResult {
            canceled: true,
            mode: "direct".to_string(),
            file_path: None,
        });
    };
    let mut target = path.into_path().map_err(|e| format!("PATH_ERROR: {e}"))?;
    if target.extension().and_then(|e| e.to_str()) != Some("pdf") {
        target.set_extension("pdf");
    }

    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let temp_html = std::env::temp_dir().join(format!("scenario-pdf-{ts}.html"));
    let final_html = if landscape && !html.contains("landscape") {
        html.replace("</style>", "\n@page { size: A4 landscape; }\n</style>")
    } else {
        html
    };
    fs::write(&temp_html, final_html).map_err(|e| format!("TEMP_WRITE_ERROR: {e}"))?;

    let status = Command::new(browser)
        .arg("--headless=new")
        .arg("--disable-gpu")
        .arg("--no-pdf-header-footer")
        .arg(format!("--print-to-pdf={}", target.to_string_lossy()))
        .arg(path_to_file_url(&temp_html))
        .status();

    let _ = fs::remove_file(&temp_html);

    match status {
        Ok(s) if s.success() && target.exists() => Ok(PdfExportResult {
            canceled: false,
            mode: "direct".to_string(),
            file_path: Some(target.to_string_lossy().to_string()),
        }),
        _ => Ok(PdfExportResult {
            canceled: false,
            mode: "print_fallback".to_string(),
            file_path: None,
        }),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            vault_list_projects,
            vault_create_project,
            vault_open_project,
            vault_save_project,
            vault_save_to_custom_path,
            vault_clear_external_path,
            vault_set_password,
            vault_delete_project,
            vault_duplicate_project,
            vault_export_package,
            vault_import_package,
            export_text_file,
            export_binary_file,
            import_text_file,
            export_pdf_from_html,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Scenario Studio");
}
