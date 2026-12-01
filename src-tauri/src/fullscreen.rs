//! Detecta se algum app está em tela cheia (jogo, vídeo, apresentação), para esconder o notch.
//!
//! Duas fontes, porque nenhuma sozinha pega todos os casos:
//! - o estado de notificações do Windows (`SHQueryUserNotificationState`), que acusa jogos
//!   Direct3D exclusivos, apresentações e apps marcados como "ocupado em tela cheia";
//! - a geometria da janela em primeiro plano: sem barra de título e cobrindo o monitor
//!   inteiro (vídeo em tela cheia no navegador, jogos em janela sem bordas).

/// Retângulo em pixels físicos da tela.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

/// A janela cobre o monitor inteiro (pode passar das bordas, como janelas sem moldura).
pub fn covers(window: Rect, monitor: Rect) -> bool {
    window.left <= monitor.left
        && window.top <= monitor.top
        && window.right >= monitor.right
        && window.bottom >= monitor.bottom
}

/// O que se sabe da janela em primeiro plano.
#[derive(Debug, Clone, Copy, Default)]
pub struct Foreground {
    /// Cobre o monitor em que está.
    pub covers_monitor: bool,
    /// Tem barra de título (janela maximizada comum, que não é tela cheia).
    pub has_caption: bool,
    /// É a área de trabalho, a barra de tarefas ou o próprio win-island.
    pub is_shell_or_self: bool,
}

/// Decide se há algo em tela cheia.
pub fn is_fullscreen(os_says_busy: bool, fg: Foreground) -> bool {
    os_says_busy || (fg.covers_monitor && !fg.has_caption && !fg.is_shell_or_self)
}

/// Classes de janela do shell do Windows, que cobrem a tela sem ser "tela cheia".
pub fn is_shell_class(class: &str) -> bool {
    matches!(
        class,
        "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd"
    )
}

#[cfg(windows)]
pub use win::detect;

#[cfg(windows)]
mod win {
    use super::{Foreground, Rect, covers, is_fullscreen, is_shell_class};
    use windows::Win32::Foundation::{HWND, RECT};
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromWindow,
    };
    use windows::Win32::UI::Shell::{
        QUNS_BUSY, QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN,
        SHQueryUserNotificationState,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GWL_STYLE, GetClassNameW, GetForegroundWindow, GetWindowLongW, GetWindowRect, WS_CAPTION,
    };

    fn rect(r: RECT) -> Rect {
        Rect {
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
        }
    }

    fn os_says_busy() -> bool {
        unsafe { SHQueryUserNotificationState() }.is_ok_and(|state| {
            state == QUNS_BUSY
                || state == QUNS_RUNNING_D3D_FULL_SCREEN
                || state == QUNS_PRESENTATION_MODE
        })
    }

    fn foreground(own: HWND) -> Foreground {
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.is_invalid() || hwnd == own {
                return Foreground {
                    is_shell_or_self: true,
                    ..Foreground::default()
                };
            }
            let mut class = [0u16; 64];
            let n = GetClassNameW(hwnd, &mut class) as usize;
            let class = String::from_utf16_lossy(&class[..n]);

            let mut window = RECT::default();
            let mut info = MONITORINFO {
                cbSize: std::mem::size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            let monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
            let geometry_ok = GetWindowRect(hwnd, &mut window).is_ok()
                && GetMonitorInfoW(monitor, &mut info).as_bool();
            let style = GetWindowLongW(hwnd, GWL_STYLE) as u32;

            Foreground {
                covers_monitor: geometry_ok && covers(rect(window), rect(info.rcMonitor)),
                has_caption: style & WS_CAPTION.0 == WS_CAPTION.0,
                is_shell_or_self: is_shell_class(&class),
            }
        }
    }

    /// Há algo em tela cheia agora? `own` é a janela do win-island, que nunca conta.
    pub fn detect(own: HWND) -> bool {
        is_fullscreen(os_says_busy(), foreground(own))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const MONITOR: Rect = Rect {
        left: 0,
        top: 0,
        right: 2560,
        bottom: 1080,
    };

    #[test]
    fn window_covering_the_monitor_is_detected() {
        assert!(covers(MONITOR, MONITOR));
        // janelas sem moldura às vezes passam alguns pixels das bordas
        let bigger = Rect {
            left: -8,
            top: -8,
            right: 2568,
            bottom: 1088,
        };
        assert!(covers(bigger, MONITOR));
    }

    #[test]
    fn maximized_window_above_the_taskbar_does_not_cover() {
        let maximized = Rect {
            bottom: 1032,
            ..MONITOR
        };
        assert!(!covers(maximized, MONITOR));
    }

    #[test]
    fn borderless_window_covering_the_monitor_is_fullscreen() {
        let video = Foreground {
            covers_monitor: true,
            has_caption: false,
            is_shell_or_self: false,
        };
        assert!(is_fullscreen(false, video));
    }

    #[test]
    fn maximized_window_with_title_bar_is_not_fullscreen() {
        // com a barra de tarefas oculta, uma janela maximizada cobre o monitor, mas tem título
        let maximized = Foreground {
            covers_monitor: true,
            has_caption: true,
            is_shell_or_self: false,
        };
        assert!(!is_fullscreen(false, maximized));
    }

    #[test]
    fn desktop_and_own_window_never_count() {
        let desktop = Foreground {
            covers_monitor: true,
            has_caption: false,
            is_shell_or_self: true,
        };
        assert!(!is_fullscreen(false, desktop));
    }

    #[test]
    fn windows_busy_state_alone_is_enough() {
        assert!(is_fullscreen(true, Foreground::default()));
    }

    #[test]
    fn shell_classes_are_recognized() {
        assert!(is_shell_class("Progman"));
        assert!(is_shell_class("WorkerW"));
        assert!(is_shell_class("Shell_TrayWnd"));
        assert!(!is_shell_class("Chrome_WidgetWin_1"));
    }
}
