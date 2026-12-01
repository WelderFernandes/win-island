//! Ícone na bandeja do Windows: liga/desliga "Iniciar com o Windows" e fecha o app.
//!
//! O win-island não tem janela no Alt+Tab nem na barra de tarefas, então a bandeja é o
//! único jeito de encerrá-lo sem o Gerenciador de Tarefas.

pub const AUTOSTART_ID: &str = "autostart";
pub const QUIT_ID: &str = "quit";

#[derive(Debug, PartialEq, Eq)]
pub enum TrayAction {
    ToggleAutostart,
    Quit,
    Ignore,
}

/// Ação correspondente a um item do menu da bandeja.
pub fn action_for(menu_id: &str) -> TrayAction {
    match menu_id {
        AUTOSTART_ID => TrayAction::ToggleAutostart,
        QUIT_ID => TrayAction::Quit,
        _ => TrayAction::Ignore,
    }
}

/// Cria o ícone da bandeja com o menu.
pub fn setup(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
    use tauri::tray::TrayIconBuilder;
    use tauri_plugin_autostart::ManagerExt;

    let enabled = app.autolaunch().is_enabled().unwrap_or(false);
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
    let menu = Menu::with_items(app, &[&autostart, &separator, &quit])?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("win-island")
        .menu(&menu)
        .show_menu_on_left_click(true)
        .on_menu_event(move |app, event| match action_for(event.id().as_ref()) {
            TrayAction::ToggleAutostart => {
                let launcher = app.autolaunch();
                let result = if launcher.is_enabled().unwrap_or(false) {
                    launcher.disable()
                } else {
                    launcher.enable()
                };
                if let Err(err) = result {
                    eprintln!("não foi possível alterar o início automático: {err}");
                }
                // Reflete o estado real, mesmo se a alteração falhou.
                let _ = autostart.set_checked(launcher.is_enabled().unwrap_or(false));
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
        assert_eq!(action_for(AUTOSTART_ID), TrayAction::ToggleAutostart);
        assert_eq!(action_for(QUIT_ID), TrayAction::Quit);
    }

    #[test]
    fn unknown_menu_ids_are_ignored() {
        assert_eq!(action_for(""), TrayAction::Ignore);
        assert_eq!(action_for("outro"), TrayAction::Ignore);
    }
}
