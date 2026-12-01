//! Ícone na bandeja do Windows: configurações, "Iniciar com o Windows" e sair.
//!
//! O win-island não tem janela no Alt+Tab nem na barra de tarefas, então a bandeja é o
//! único jeito de chegar às configurações e de encerrá-lo sem o Gerenciador de Tarefas.

use tauri::Manager;

pub const SETTINGS_ID: &str = "settings";
pub const AUTOSTART_ID: &str = "autostart";
pub const QUIT_ID: &str = "quit";

#[derive(Debug, PartialEq, Eq)]
pub enum TrayAction {
    OpenSettings,
    ToggleAutostart,
    Quit,
    Ignore,
}

/// Ação correspondente a um item do menu da bandeja.
pub fn action_for(menu_id: &str) -> TrayAction {
    match menu_id {
        SETTINGS_ID => TrayAction::OpenSettings,
        AUTOSTART_ID => TrayAction::ToggleAutostart,
        QUIT_ID => TrayAction::Quit,
        _ => TrayAction::Ignore,
    }
}

/// Item "Iniciar com o Windows" do menu, guardado para a janela de configurações
/// poder mantê-lo em sincronia quando o início automático muda por lá.
pub struct AutostartItem(pub tauri::menu::CheckMenuItem<tauri::Wry>);

/// Liga/desliga o início automático e devolve o estado real depois da tentativa.
pub fn set_autostart(app: &tauri::AppHandle, enabled: bool) -> bool {
    use tauri_plugin_autostart::ManagerExt;
    let launcher = app.autolaunch();
    let result = if enabled {
        launcher.enable()
    } else {
        launcher.disable()
    };
    if let Err(err) = result {
        eprintln!("não foi possível alterar o início automático: {err}");
    }
    let now = launcher.is_enabled().unwrap_or(false);
    if let Some(item) = app.try_state::<AutostartItem>() {
        let _ = item.0.set_checked(now);
    }
    now
}

/// Cria o ícone da bandeja com o menu.
pub fn setup(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
    use tauri::tray::TrayIconBuilder;
    use tauri_plugin_autostart::ManagerExt;

    let enabled = app.autolaunch().is_enabled().unwrap_or(false);
    let settings = MenuItem::with_id(app, SETTINGS_ID, "Configurações…", true, None::<&str>)?;
    let autostart = CheckMenuItem::with_id(
        app,
        AUTOSTART_ID,
        "Iniciar com o Windows",
        true,
        enabled,
        None::<&str>,
    )?;
    let quit = MenuItem::with_id(app, QUIT_ID, "Sair", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&settings, &autostart, &separator, &quit])?;
    app.manage(AutostartItem(autostart));

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("win-island")
        .menu(&menu)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, event| match action_for(event.id().as_ref()) {
            TrayAction::OpenSettings => {
                if let Err(err) = crate::settings::open_window(app) {
                    eprintln!("não foi possível abrir as configurações: {err}");
                }
            }
            TrayAction::ToggleAutostart => {
                use tauri_plugin_autostart::ManagerExt;
                let enabled = app.autolaunch().is_enabled().unwrap_or(false);
                set_autostart(app, !enabled);
            }
            TrayAction::Quit => app.exit(0),
            TrayAction::Ignore => {}
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn menu_ids_map_to_actions() {
        assert_eq!(action_for(SETTINGS_ID), TrayAction::OpenSettings);
        assert_eq!(action_for(AUTOSTART_ID), TrayAction::ToggleAutostart);
        assert_eq!(action_for(QUIT_ID), TrayAction::Quit);
    }

    #[test]
    fn unknown_menu_ids_are_ignored() {
        assert_eq!(action_for(""), TrayAction::Ignore);
        assert_eq!(action_for("outro"), TrayAction::Ignore);
    }
}
