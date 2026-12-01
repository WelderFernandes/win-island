mod media_art;
mod settings;
mod source_app;
mod timeline;
mod tray;
mod volume;

use serde::{Deserialize, Serialize};
use tauri::Manager;

#[cfg(windows)]
static ALBUM_ART: media_art::ArtCache = media_art::ArtCache::new();

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct MediaSessionInfo {
    pub title: String,
    pub artist: String,
    pub is_playing: bool,
    pub has_media: bool,
    pub thumbnail_base64: Option<String>,
    /// Posição atual da faixa (ms), já projetada se estiver tocando.
    pub position_ms: u64,
    /// Duração da faixa (ms); 0 quando o player não informa.
    pub duration_ms: u64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SystemStatusInfo {
    pub battery_percent: u8,
    pub is_charging: bool,
    pub has_battery: bool,
}

#[cfg(windows)]
#[tauri::command]
async fn get_media_info() -> Result<MediaSessionInfo, String> {
    tauri::async_runtime::spawn_blocking(|| {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

        if let Ok(op) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            && let Ok(session_manager) = op.get()
            && let Ok(current_session) = session_manager.GetCurrentSession()
        {
            let is_playing = if let Ok(playback_info) = current_session.GetPlaybackInfo() {
                if let Ok(status) = playback_info.PlaybackStatus() {
                    status == windows::Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing
                } else {
                    false
                }
            } else {
                false
            };

            if let Ok(media_properties_op) = current_session.TryGetMediaPropertiesAsync()
                && let Ok(props) = media_properties_op.get()
            {
                let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
                let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
                let timeline = timeline::read(&current_session)
                    .map(|raw| timeline::current(raw, timeline::now_ticks(), is_playing))
                    .unwrap_or_default();
                let thumbnail_base64 = ALBUM_ART
                    .get_or_load(&media_art::track_key(&title, &artist), || {
                        media_art::read_thumbnail(&props)
                    });

                return Ok(MediaSessionInfo {
                    title: if title.is_empty() { "Desconhecido".to_string() } else { title },
                    artist: if artist.is_empty() { "Artista Desconhecido".to_string() } else { artist },
                    is_playing,
                    has_media: true,
                    thumbnail_base64,
                    position_ms: timeline.position_ms,
                    duration_ms: timeline.duration_ms,
                });
            }
        }

        Ok(MediaSessionInfo {
            title: "Nenhuma mídia".to_string(),
            artist: "Windows Media".to_string(),
            is_playing: false,
            has_media: false,
            thumbnail_base64: None,
            ..Default::default()
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(not(windows))]
#[tauri::command]
async fn get_media_info() -> Result<MediaSessionInfo, String> {
    Ok(MediaSessionInfo {
        title: "Mock Title".to_string(),
        artist: "Mock Artist".to_string(),
        is_playing: false,
        has_media: false,
        thumbnail_base64: None,
        ..Default::default()
    })
}

#[cfg(windows)]
#[tauri::command]
fn get_system_status() -> Result<SystemStatusInfo, String> {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

    let mut status = SYSTEM_POWER_STATUS::default();
    unsafe {
        if GetSystemPowerStatus(&mut status).is_ok() {
            let has_battery = status.BatteryFlag != 128 && status.BatteryLifePercent != 255;
            let battery_percent = if status.BatteryLifePercent <= 100 {
                status.BatteryLifePercent
            } else {
                100
            };
            let is_charging = status.ACLineStatus == 1;

            return Ok(SystemStatusInfo {
                battery_percent,
                is_charging,
                has_battery,
            });
        }
    }

    Ok(SystemStatusInfo {
        battery_percent: 100,
        is_charging: true,
        has_battery: false,
    })
}

#[cfg(not(windows))]
#[tauri::command]
fn get_system_status() -> Result<SystemStatusInfo, String> {
    Ok(SystemStatusInfo {
        battery_percent: 100,
        is_charging: true,
        has_battery: false,
    })
}

#[cfg(windows)]
#[tauri::command]
async fn toggle_play_pause() -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(|| {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

        if let Ok(op) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            && let Ok(session_manager) = op.get()
            && let Ok(current_session) = session_manager.GetCurrentSession()
        {
            let _ = current_session.TryTogglePlayPauseAsync();
            return Ok(true);
        }
        Ok(false)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(not(windows))]
#[tauri::command]
async fn toggle_play_pause() -> Result<bool, String> {
    Ok(false)
}

#[cfg(windows)]
#[tauri::command]
async fn skip_next() -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(|| {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

        if let Ok(op) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            && let Ok(session_manager) = op.get()
            && let Ok(current_session) = session_manager.GetCurrentSession()
        {
            let _ = current_session.TrySkipNextAsync();
            return Ok(true);
        }
        Ok(false)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(not(windows))]
#[tauri::command]
async fn skip_next() -> Result<bool, String> {
    Ok(false)
}

#[cfg(windows)]
#[tauri::command]
async fn skip_previous() -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(|| {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

        if let Ok(op) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            && let Ok(session_manager) = op.get()
            && let Ok(current_session) = session_manager.GetCurrentSession()
        {
            let _ = current_session.TrySkipPreviousAsync();
            return Ok(true);
        }
        Ok(false)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(not(windows))]
#[tauri::command]
async fn skip_previous() -> Result<bool, String> {
    Ok(false)
}

/// Sessão de mídia atual da GSMTC, se houver.
#[cfg(windows)]
fn current_media_session()
-> Option<windows::Media::Control::GlobalSystemMediaTransportControlsSession> {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;
    GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
        .ok()?
        .get()
        .ok()?
        .GetCurrentSession()
        .ok()
}

/// Pula para `position_ms` na faixa atual.
#[cfg(windows)]
#[tauri::command]
async fn seek(position_ms: u64) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(session) = current_media_session() else {
            return Ok(false);
        };
        let Some(raw) = timeline::read(&session) else {
            return Ok(false);
        };
        let target = timeline::seek_target(raw, position_ms);
        let accepted = session
            .TryChangePlaybackPositionAsync(target)
            .and_then(|op| op.get())
            .unwrap_or(false);
        Ok(accepted)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(not(windows))]
#[tauri::command]
async fn seek(_position_ms: u64) -> Result<bool, String> {
    Ok(false)
}

/// Traz para a frente o app que está tocando (Spotify, navegador...).
#[cfg(windows)]
#[tauri::command]
async fn open_source_app() -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let Some(session) = current_media_session() else {
            return Ok(false);
        };
        let aumid = session
            .SourceAppUserModelId()
            .map(|s| s.to_string())
            .unwrap_or_default();
        let title = session
            .TryGetMediaPropertiesAsync()
            .and_then(|op| op.get())
            .and_then(|p| p.Title())
            .map(|s| s.to_string())
            .unwrap_or_default();
        Ok(source_app::bring_to_front(&aumid, &title))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(not(windows))]
#[tauri::command]
async fn open_source_app() -> Result<bool, String> {
    Ok(false)
}

/// Roda uma operação de volume numa thread de bloqueio (Core Audio é COM síncrono).
#[cfg(windows)]
async fn volume_op(
    op: impl FnOnce() -> Option<volume::Volume> + Send + 'static,
) -> Result<Option<volume::Volume>, String> {
    tauri::async_runtime::spawn_blocking(op)
        .await
        .map_err(|e| e.to_string())
}

#[cfg(windows)]
#[tauri::command]
async fn get_volume() -> Result<Option<volume::Volume>, String> {
    volume_op(volume::get).await
}

#[cfg(windows)]
#[tauri::command]
async fn set_volume(level: f32) -> Result<Option<volume::Volume>, String> {
    volume_op(move || volume::set_level(level)).await
}

#[cfg(windows)]
#[tauri::command]
async fn set_muted(muted: bool) -> Result<Option<volume::Volume>, String> {
    volume_op(move || volume::set_muted(muted)).await
}

#[cfg(not(windows))]
#[tauri::command]
async fn get_volume() -> Result<Option<volume::Volume>, String> {
    Ok(None)
}

#[cfg(not(windows))]
#[tauri::command]
async fn set_volume(_level: f32) -> Result<Option<volume::Volume>, String> {
    Ok(None)
}

#[cfg(not(windows))]
#[tauri::command]
async fn set_muted(_muted: bool) -> Result<Option<volume::Volume>, String> {
    Ok(None)
}

#[tauri::command]
fn set_ignore_cursor_events(app: tauri::AppHandle, ignore: bool) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_ignore_cursor_events(ignore);
    }
    Ok(())
}

/// Área (px lógicos da janela) onde o cursor conta como "sobre o notch".
/// O frontend atualiza: pequena quando fechado, do tamanho do painel quando aberto.
#[derive(Debug, Deserialize, Clone, Copy, Default)]
pub struct HotRect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

impl HotRect {
    /// Bordas inclusivas: o cursor exatamente na borda ainda conta como dentro.
    pub fn contains(&self, x: f64, y: f64) -> bool {
        x >= self.x && x <= self.x + self.w && y >= self.y && y <= self.y + self.h
    }
}

/// Converte a posição física do cursor na tela para px lógicos dentro da janela.
pub fn cursor_to_window_logical(
    cursor: (i32, i32),
    window_pos: (i32, i32),
    scale: f64,
) -> (f64, f64) {
    (
        (cursor.0 - window_pos.0) as f64 / scale,
        (cursor.1 - window_pos.1) as f64 / scale,
    )
}

/// X físico que centraliza uma janela de largura lógica `win_w` num monitor.
pub fn centered_x(monitor_x: i32, monitor_w: u32, scale: f64, win_w: f64) -> i32 {
    monitor_x + ((monitor_w as f64 - win_w * scale) / 2.0).round() as i32
}

#[derive(Default)]
struct HotState(std::sync::Mutex<HotRect>);

#[tauri::command]
fn set_hot_rect(state: tauri::State<HotState>, rect: HotRect) {
    if let Ok(mut r) = state.0.lock() {
        *r = rect;
    }
}

/// Fora do notch a janela deixa os cliques passarem; como ela então não recebe eventos de mouse,
/// o cursor é acompanhado aqui e o frontend é avisado com o evento "notch-hover".
#[cfg(windows)]
fn watch_cursor(app: tauri::AppHandle) {
    use tauri::Emitter;
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    std::thread::spawn(move || {
        let mut inside = false;
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.set_ignore_cursor_events(true);
        }
        loop {
            std::thread::sleep(std::time::Duration::from_millis(16));
            let Some(window) = app.get_webview_window("main") else {
                continue;
            };
            let mut p = POINT::default();
            if unsafe { GetCursorPos(&mut p) }.is_err() {
                continue;
            }
            let (Ok(pos), Ok(scale)) = (window.outer_position(), window.scale_factor()) else {
                continue;
            };
            let (lx, ly) = cursor_to_window_logical((p.x, p.y), (pos.x, pos.y), scale);
            let r = app
                .state::<HotState>()
                .0
                .lock()
                .map(|r| *r)
                .unwrap_or_default();
            let now = r.contains(lx, ly);
            if now != inside {
                inside = now;
                let _ = window.set_ignore_cursor_events(!now);
                let _ = window.emit("notch-hover", now);
            }
        }
    });
}

#[cfg(windows)]
fn setup_window_overlay(window: &tauri::WebviewWindow) {
    use tauri::{LogicalSize, PhysicalPosition};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        GWL_EXSTYLE, GetWindowLongW, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
        SWP_SHOWWINDOW, SetWindowLongW, SetWindowPos, WS_EX_TOOLWINDOW,
    };

    // Tamanho em px lógicos (o frontend desenha numa área de 640 de largura) e centralizado
    // no monitor principal em px físicos, para funcionar com qualquer escala do Windows.
    const WIN_W: f64 = 640.0;
    const WIN_H: f64 = 240.0;
    let _ = window.set_size(LogicalSize::new(WIN_W, WIN_H));
    if let Ok(Some(mon)) = window.primary_monitor() {
        let x = centered_x(
            mon.position().x,
            mon.size().width,
            mon.scale_factor(),
            WIN_W,
        );
        let _ = window.set_position(PhysicalPosition::new(x, mon.position().y));
    }

    if let Ok(hwnd_ptr) = window.hwnd() {
        let hwnd = HWND(hwnd_ptr.0 as _);
        unsafe {
            let ex_style = GetWindowLongW(hwnd, GWL_EXSTYLE);
            SetWindowLongW(hwnd, GWL_EXSTYLE, ex_style | WS_EX_TOOLWINDOW.0 as i32);
            let _ = SetWindowPos(
                hwnd,
                HWND_TOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW,
            );
        }
    }
}

#[tauri::command]
fn get_settings(state: tauri::State<settings::SettingsState>) -> settings::Settings {
    state.get()
}

/// Aplica um patch parcial, salva no disco e avisa todas as janelas.
#[tauri::command]
fn update_settings(
    app: tauri::AppHandle,
    state: tauri::State<settings::SettingsState>,
    patch: serde_json::Value,
) -> Result<settings::Settings, String> {
    use tauri::Emitter;
    let updated = {
        let mut current = state.current.lock().map_err(|e| e.to_string())?;
        let updated = settings::merge(&current, &patch)?;
        settings::save(&state.path, &updated).map_err(|e| e.to_string())?;
        *current = updated.clone();
        updated
    };
    let _ = app.emit(settings::CHANGED_EVENT, &updated);
    Ok(updated)
}

/// Abre a janela de configurações (também acessível pela bandeja).
/// Precisa ser `async`: criar janela num comando síncrono trava a thread principal no Windows.
#[tauri::command]
async fn open_settings(app: tauri::AppHandle) -> Result<(), String> {
    settings::open_window(&app).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_autostart(app: tauri::AppHandle) -> bool {
    use tauri_plugin_autostart::ManagerExt;
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
fn set_autostart(app: tauri::AppHandle, enabled: bool) -> bool {
    tray::set_autostart(&app, enabled)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .manage(HotState::default())
        .invoke_handler(tauri::generate_handler![
            get_media_info,
            get_system_status,
            toggle_play_pause,
            skip_next,
            skip_previous,
            set_ignore_cursor_events,
            set_hot_rect,
            seek,
            open_source_app,
            get_volume,
            set_volume,
            set_muted,
            get_settings,
            update_settings,
            get_autostart,
            set_autostart,
            open_settings
        ])
        .setup(|app| {
            let config_dir = app.path().app_config_dir()?;
            app.manage(settings::SettingsState::load_from(
                config_dir.join(settings::FILE_NAME),
            ));
            if let Some(window) = app.get_webview_window("main") {
                #[cfg(windows)]
                setup_window_overlay(&window);
            }
            #[cfg(windows)]
            watch_cursor(app.handle().clone());
            tray::setup(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    const R: HotRect = HotRect {
        x: 160.0,
        y: 0.0,
        w: 320.0,
        h: 40.0,
    };

    #[test]
    fn hot_rect_contains_inside_and_edges() {
        assert!(R.contains(320.0, 20.0));
        assert!(R.contains(160.0, 0.0));
        assert!(R.contains(480.0, 40.0));
    }

    #[test]
    fn hot_rect_rejects_outside() {
        assert!(!R.contains(159.9, 20.0));
        assert!(!R.contains(480.1, 20.0));
        assert!(!R.contains(320.0, 40.1));
        assert!(!HotRect::default().contains(1.0, 1.0));
    }

    #[test]
    fn cursor_is_converted_to_logical_px() {
        assert_eq!(
            cursor_to_window_logical((1300, 30), (1000, 0), 1.0),
            (300.0, 30.0)
        );
        assert_eq!(
            cursor_to_window_logical((1450, 45), (1000, 0), 1.5),
            (300.0, 30.0)
        );
    }

    // Regressão: a janela era posicionada com 600 px físicos, o que a cortava com escala > 100 %.
    #[test]
    fn window_is_centered_using_scaled_width() {
        assert_eq!(centered_x(0, 1920, 1.0, 640.0), 640);
        assert_eq!(centered_x(0, 2880, 1.5, 640.0), 960);
        assert_eq!(centered_x(-1920, 1920, 1.0, 640.0), -1280);
    }
}
