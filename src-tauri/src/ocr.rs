//! Copiar texto de qualquer área da tela (Ctrl+Alt+T), com o OCR do próprio Windows, offline.
//!
//! Fluxo: o atalho tira uma "foto" do monitor onde está o cursor (antes de qualquer janela
//! aparecer), abre uma janela de seleção por cima e, quando o usuário marca uma área, recorta
//! a foto, reconhece o texto e o coloca na área de transferência.

use serde::Deserialize;
use std::sync::Mutex;

pub const WINDOW_LABEL: &str = "ocr";
/// Aviso para o notch mostrar (texto curto).
pub const ALERT_EVENT: &str = "notch-alert";

/// Foto de um monitor em pixels BGRA (de cima para baixo), com a posição dele na tela.
pub struct Snapshot {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub bgra: Vec<u8>,
}

/// Área escolhida, em pixels físicos relativos ao canto do monitor fotografado.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub struct Region {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// Menor área aceita (evita reconhecer um clique sem arraste).
pub const MIN_SIDE: i32 = 8;

/// Recorta a área da foto, limitada às bordas. Área pequena demais ou fora da foto → None.
pub fn crop(s: &Snapshot, r: Region) -> Option<(Vec<u8>, u32, u32)> {
    let x0 = r.x.clamp(0, s.width as i32);
    let y0 = r.y.clamp(0, s.height as i32);
    let x1 = (r.x + r.width).clamp(0, s.width as i32);
    let y1 = (r.y + r.height).clamp(0, s.height as i32);
    let (w, h) = (x1 - x0, y1 - y0);
    if w < MIN_SIDE || h < MIN_SIDE {
        return None;
    }
    let stride = s.width as usize * 4;
    let mut out = Vec::with_capacity(w as usize * h as usize * 4);
    for row in y0..y1 {
        let start = row as usize * stride + x0 as usize * 4;
        out.extend_from_slice(&s.bgra[start..start + w as usize * 4]);
    }
    Some((out, w as u32, h as u32))
}

/// Junta as linhas reconhecidas, uma por linha, sem linhas vazias.
pub fn join_lines<S: AsRef<str>>(lines: &[S]) -> String {
    lines
        .iter()
        .map(|l| l.as_ref().trim())
        .filter(|l| !l.is_empty())
        .collect::<Vec<_>>()
        .join("\n")
}

/// Texto do aviso no notch depois do OCR.
pub fn alert_text(text: &str) -> String {
    match text.chars().count() {
        0 => "🔍 Nenhum texto encontrado na área".to_owned(),
        n => format!("📋 Texto copiado ({n} caracteres)"),
    }
}

/// Foto aguardando a seleção do usuário.
#[derive(Default)]
pub struct OcrState(pub Mutex<Option<Snapshot>>);

#[cfg(windows)]
pub use win::{capture_monitor_under_cursor, recognize};

#[cfg(windows)]
mod win {
    use super::{Snapshot, join_lines};
    use windows::Graphics::Imaging::{BitmapAlphaMode, BitmapPixelFormat, SoftwareBitmap};
    use windows::Media::Ocr::OcrEngine;
    use windows::Storage::Streams::DataWriter;
    use windows::Win32::Foundation::POINT;
    use windows::Win32::Graphics::Gdi::{
        BI_RGB, BITMAPINFO, BITMAPINFOHEADER, BitBlt, CAPTUREBLT, CreateCompatibleBitmap,
        CreateCompatibleDC, DIB_RGB_COLORS, DeleteDC, DeleteObject, GetDC, GetDIBits,
        GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromPoint, ReleaseDC,
        SRCCOPY, SelectObject,
    };
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    /// Fotografa o monitor onde está o cursor.
    pub fn capture_monitor_under_cursor() -> Option<Snapshot> {
        unsafe {
            let mut cursor = POINT::default();
            GetCursorPos(&mut cursor).ok()?;
            let monitor = MonitorFromPoint(cursor, MONITOR_DEFAULTTONEAREST);
            let mut info = MONITORINFO {
                cbSize: std::mem::size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            if !GetMonitorInfoW(monitor, &mut info).as_bool() {
                return None;
            }
            let r = info.rcMonitor;
            capture(r.left, r.top, r.right - r.left, r.bottom - r.top)
        }
    }

    fn capture(x: i32, y: i32, width: i32, height: i32) -> Option<Snapshot> {
        if width <= 0 || height <= 0 {
            return None;
        }
        unsafe {
            let screen = GetDC(None);
            let mem = CreateCompatibleDC(screen);
            let bitmap = CreateCompatibleBitmap(screen, width, height);
            let old = SelectObject(mem, bitmap);
            let copied =
                BitBlt(mem, 0, 0, width, height, screen, x, y, SRCCOPY | CAPTUREBLT).is_ok();

            let mut info = BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: width,
                    biHeight: -height, // negativo = linhas de cima para baixo
                    biPlanes: 1,
                    biBitCount: 32,
                    biCompression: BI_RGB.0,
                    ..Default::default()
                },
                ..Default::default()
            };
            let mut bgra = vec![0u8; width as usize * height as usize * 4];
            let lines = GetDIBits(
                mem,
                bitmap,
                0,
                height as u32,
                Some(bgra.as_mut_ptr().cast()),
                &mut info,
                DIB_RGB_COLORS,
            );

            SelectObject(mem, old);
            let _ = DeleteObject(bitmap);
            let _ = DeleteDC(mem);
            ReleaseDC(None, screen);

            (copied && lines == height).then_some(Snapshot {
                x,
                y,
                width: width as u32,
                height: height as u32,
                bgra,
            })
        }
    }

    /// Reconhece o texto (idiomas do perfil do Windows), uma linha por linha.
    pub fn recognize(bgra: &[u8], width: u32, height: u32) -> Result<String, String> {
        let run = || -> windows::core::Result<String> {
            let writer = DataWriter::new()?;
            writer.WriteBytes(bgra)?;
            let buffer = writer.DetachBuffer()?;
            let bitmap = SoftwareBitmap::CreateCopyWithAlphaFromBuffer(
                &buffer,
                BitmapPixelFormat::Bgra8,
                width as i32,
                height as i32,
                BitmapAlphaMode::Premultiplied,
            )?;
            let engine = OcrEngine::TryCreateFromUserProfileLanguages()?;
            let result: windows::Media::Ocr::OcrResult = engine.RecognizeAsync(&bitmap)?.get()?;
            let lines: Vec<String> = result
                .Lines()?
                .into_iter()
                .filter_map(|line| line.Text().ok().map(|t| t.to_string()))
                .collect();
            Ok(join_lines(&lines))
        };
        run().map_err(|e| e.to_string())
    }
}

/// Abre a seleção: fotografa o monitor do cursor e mostra a janela por cima.
#[cfg(windows)]
pub fn start_selection(app: &tauri::AppHandle) -> Result<(), String> {
    use tauri::Manager;
    let snapshot = capture_monitor_under_cursor().ok_or("não foi possível fotografar a tela")?;
    let (x, y, w, h) = (snapshot.x, snapshot.y, snapshot.width, snapshot.height);
    *app.state::<OcrState>()
        .0
        .lock()
        .map_err(|e| e.to_string())? = Some(snapshot);
    if let Some(old) = app.get_webview_window(WINDOW_LABEL) {
        let _ = old.close();
    }
    tauri::WebviewWindowBuilder::new(
        app,
        WINDOW_LABEL,
        tauri::WebviewUrl::App("index.html?view=ocr".into()),
    )
    .title("win-island — Copiar texto")
    .decorations(false)
    .transparent(true)
    .always_on_top(true)
    .skip_taskbar(true)
    .resizable(false)
    .position(x as f64, y as f64)
    .inner_size(w as f64, h as f64)
    .focused(true)
    .build()
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Recorta a área escolhida, reconhece o texto, põe na área de transferência e avisa o notch.
#[cfg(windows)]
pub fn finish_selection(app: &tauri::AppHandle, region: Region) -> Result<String, String> {
    use tauri::{Emitter, Manager};
    let text = {
        let state = app.state::<OcrState>();
        let guard = state.0.lock().map_err(|e| e.to_string())?;
        let snapshot = guard.as_ref().ok_or("nenhuma seleção em andamento")?;
        let (px, w, h) = crop(snapshot, region).ok_or("área pequena demais")?;
        recognize(&px, w, h)?
    };
    if !text.is_empty() {
        crate::clipboard::write_text(&text);
    }
    close_selection(app);
    let _ = app.emit(ALERT_EVENT, alert_text(&text));
    spawn_ai_if_enabled(app, &text);
    Ok(text)
}

/// Se a IA estiver ligada e houver chave, manda o texto para a API em segundo plano. Quando
/// responde, troca o que está na área de transferência pelo resultado. Em erro, o texto
/// original (já copiado) fica e o aviso explica.
fn spawn_ai_if_enabled(app: &tauri::AppHandle, text: &str) {
    use tauri::{Emitter, Manager};
    let settings = app.state::<crate::settings::SettingsState>().get();
    let Some(action) = crate::ai::Action::parse(&settings.ai_action) else {
        return;
    };
    if text.trim().is_empty() {
        return;
    }
    let Some(key) = crate::secret::read(crate::secret::AI_KEY_TARGET) else {
        return;
    };
    let text = text.to_owned();
    let lang = settings.ai_target_lang.clone();
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        match crate::ai::run(action, &text, &lang, &key).await {
            Ok(result) => {
                crate::clipboard::write_text(&result);
                let _ = app.emit(ALERT_EVENT, crate::ai::done_alert(action));
            }
            Err(err) => {
                let _ = app.emit(ALERT_EVENT, crate::ai::failed_alert(&err));
            }
        }
    });
}

/// Fecha a seleção sem copiar nada (Esc ou clique sem arrastar).
pub fn close_selection(app: &tauri::AppHandle) {
    use tauri::Manager;
    if let Ok(mut guard) = app.state::<OcrState>().0.lock() {
        *guard = None;
    }
    if let Some(w) = app.get_webview_window(WINDOW_LABEL) {
        let _ = w.close();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Foto 4×3 em que cada pixel guarda (x, y, 0, 255).
    fn snapshot() -> Snapshot {
        let (w, h) = (40u32, 30u32);
        let mut bgra = Vec::new();
        for y in 0..h {
            for x in 0..w {
                bgra.extend_from_slice(&[x as u8, y as u8, 0, 255]);
            }
        }
        Snapshot {
            x: 0,
            y: 0,
            width: w,
            height: h,
            bgra,
        }
    }

    #[test]
    fn crop_takes_the_exact_region() {
        let (px, w, h) = crop(
            &snapshot(),
            Region {
                x: 10,
                y: 5,
                width: 12,
                height: 9,
            },
        )
        .unwrap();
        assert_eq!((w, h), (12, 9));
        assert_eq!(&px[0..2], &[10, 5]); // canto superior esquerdo
        let last = px.len() - 4;
        assert_eq!(&px[last..last + 2], &[21, 13]); // canto inferior direito
    }

    #[test]
    fn crop_is_clamped_to_the_snapshot() {
        let (_, w, h) = crop(
            &snapshot(),
            Region {
                x: 30,
                y: 20,
                width: 100,
                height: 100,
            },
        )
        .unwrap();
        assert_eq!((w, h), (10, 10));
    }

    #[test]
    fn tiny_or_outside_regions_are_rejected() {
        let s = snapshot();
        let tiny = Region {
            x: 1,
            y: 1,
            width: 3,
            height: 20,
        };
        let outside = Region {
            x: 100,
            y: 100,
            width: 50,
            height: 50,
        };
        assert!(crop(&s, tiny).is_none());
        assert!(crop(&s, outside).is_none());
    }

    #[test]
    fn lines_are_joined_without_blanks() {
        assert_eq!(join_lines(&["  Olá ", "", "mundo"]), "Olá\nmundo");
        assert_eq!(join_lines::<&str>(&[]), "");
    }

    #[test]
    fn alert_reports_copied_text_or_nothing_found() {
        assert_eq!(alert_text(""), "🔍 Nenhum texto encontrado na área");
        assert_eq!(alert_text("abc"), "📋 Texto copiado (3 caracteres)");
    }
}
