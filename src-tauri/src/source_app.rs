//! Traz para a frente o app que está tocando a mídia atual.
//!
//! A GSMTC identifica a origem pelo AUMID (`SourceAppUserModelId`):
//! - apps empacotados (Store) usam `Família!App` e são ativados pelo próprio Windows;
//! - apps desktop costumam usar o nome do executável (`Spotify.exe`, `Chrome`, `MSEdge`).
//!   Para esses, procuramos a janela visível do processo, preferindo a que mostra o título
//!   da faixa (ex.: a aba do YouTube no navegador).

/// AUMID de app empacotado (Store), que pode ser ativado direto pelo Windows.
pub fn is_packaged(aumid: &str) -> bool {
    aumid.contains('!')
}

/// Nome do executável (minúsculo, com `.exe`) provável para um AUMID desktop.
pub fn exe_name(aumid: &str) -> Option<String> {
    let id = aumid.trim();
    if id.is_empty() || is_packaged(id) {
        return None;
    }
    // AUMIDs às vezes vêm como caminho completo; fica só o nome do arquivo.
    let file = id.rsplit(['\\', '/']).next().unwrap_or(id).to_lowercase();
    Some(if file.ends_with(".exe") {
        file
    } else {
        format!("{file}.exe")
    })
}

/// O executável `window_exe` pertence ao app do AUMID?
/// Vale o nome exato (`Spotify.exe`) ou o nome do executável contido no AUMID
/// (`opera.exe` em `OperaSoftware.OperaWebBrowser.123`, `spotify.exe` em `SpotifyAB...!Spotify`).
pub fn is_app_process(aumid: &str, window_exe: &str) -> bool {
    if exe_name(aumid).is_some_and(|e| e.eq_ignore_ascii_case(window_exe)) {
        return true;
    }
    let exe = window_exe.to_lowercase();
    let stem = exe.strip_suffix(".exe").unwrap_or(&exe);
    stem.len() >= 4 && aumid.to_lowercase().contains(stem)
}

/// Pontuação de uma janela candidata; 0 = não serve.
/// O processo certo vale mais; o título da faixa no título da janela desempata.
pub fn score_window(window_exe: &str, window_title: &str, aumid: &str, track_title: &str) -> u32 {
    let exe_match = is_app_process(aumid, window_exe);
    let track = track_title.trim();
    let title_match =
        !track.is_empty() && window_title.to_lowercase().contains(&track.to_lowercase());
    match (exe_match, title_match) {
        (true, true) => 3,
        (true, false) => 2,
        (false, true) => 1,
        (false, false) => 0,
    }
}

#[cfg(windows)]
pub use win::bring_to_front;

#[cfg(windows)]
mod win {
    use super::{is_packaged, score_window};
    use windows::Win32::Foundation::{BOOL, CloseHandle, HWND, LPARAM};
    use windows::Win32::System::Com::{
        CLSCTX_LOCAL_SERVER, COINIT_APARTMENTTHREADED, CoCreateInstance, CoInitializeEx,
    };
    use windows::Win32::System::Threading::{
        OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
        QueryFullProcessImageNameW,
    };
    use windows::Win32::UI::Shell::{
        AO_NONE, ApplicationActivationManager, IApplicationActivationManager,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId, IsIconic,
        IsWindowVisible, SW_RESTORE, SetForegroundWindow, ShowWindow,
    };
    use windows::core::{HSTRING, PWSTR};

    /// Traz o app de origem para a frente. Devolve `true` se conseguiu.
    pub fn bring_to_front(aumid: &str, track_title: &str) -> bool {
        if is_packaged(aumid) && activate_packaged(aumid) {
            return true;
        }
        match best_window(aumid, track_title) {
            Some(hwnd) => focus(hwnd),
            None => false,
        }
    }

    fn activate_packaged(aumid: &str) -> bool {
        unsafe {
            // Pode já estar inicializado nesta thread; o resultado não importa.
            let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
            let Ok(manager) = CoCreateInstance::<_, IApplicationActivationManager>(
                &ApplicationActivationManager,
                None,
                CLSCTX_LOCAL_SERVER,
            ) else {
                return false;
            };
            manager
                .ActivateApplication(&HSTRING::from(aumid), None, AO_NONE)
                .is_ok()
        }
    }

    struct Search<'a> {
        aumid: &'a str,
        track: &'a str,
        best: Option<(u32, HWND)>,
    }

    fn best_window(aumid: &str, track: &str) -> Option<HWND> {
        let mut search = Search {
            aumid,
            track,
            best: None,
        };
        unsafe {
            let _ = EnumWindows(Some(visit), LPARAM(&mut search as *mut Search as isize));
        }
        search.best.map(|(_, hwnd)| hwnd)
    }

    unsafe extern "system" fn visit(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let search = unsafe { &mut *(lparam.0 as *mut Search) };
        if unsafe { IsWindowVisible(hwnd) }.as_bool()
            && let Some(title) = window_title(hwnd)
            && let Some(exe) = window_exe(hwnd)
        {
            let score = score_window(&exe, &title, search.aumid, search.track);
            if score > 0 && search.best.is_none_or(|(best, _)| score > best) {
                search.best = Some((score, hwnd));
            }
        }
        BOOL(1) // continua enumerando
    }

    fn window_title(hwnd: HWND) -> Option<String> {
        let len = unsafe { GetWindowTextLengthW(hwnd) };
        if len <= 0 {
            return None;
        }
        let mut buf = vec![0u16; len as usize + 1];
        let n = unsafe { GetWindowTextW(hwnd, &mut buf) };
        (n > 0).then(|| String::from_utf16_lossy(&buf[..n as usize]))
    }

    fn window_exe(hwnd: HWND) -> Option<String> {
        let mut pid = 0u32;
        unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
        if pid == 0 {
            return None;
        }
        unsafe {
            let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
            let mut buf = [0u16; 260];
            let mut size = buf.len() as u32;
            let ok = QueryFullProcessImageNameW(
                process,
                PROCESS_NAME_WIN32,
                PWSTR(buf.as_mut_ptr()),
                &mut size,
            )
            .is_ok();
            let _ = CloseHandle(process);
            ok.then(|| {
                let path = String::from_utf16_lossy(&buf[..size as usize]);
                path.rsplit('\\').next().unwrap_or(&path).to_owned()
            })
        }
    }

    /// Teste manual: mostra o AUMID da sessão atual e a janela que seria trazida para a frente,
    /// sem mudar o foco. Rode com `cargo test source_app -- --ignored --nocapture`.
    #[cfg(test)]
    #[test]
    #[ignore = "depende de uma sessão de mídia ativa no Windows"]
    fn picks_window_for_current_session() {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager as Manager;
        let session = Manager::RequestAsync()
            .and_then(|op| op.get())
            .and_then(|m| m.GetCurrentSession())
            .expect("nenhuma sessão de mídia ativa");
        let aumid = session.SourceAppUserModelId().unwrap().to_string();
        let title = session
            .TryGetMediaPropertiesAsync()
            .and_then(|op| op.get())
            .and_then(|p| p.Title())
            .map(|s| s.to_string())
            .unwrap_or_default();
        let hwnd = best_window(&aumid, &title);
        println!(
            "aumid={aumid:?} packaged={} -> janela={:?} ({:?})",
            is_packaged(&aumid),
            hwnd.and_then(window_exe),
            hwnd.map(|_| "encontrada")
        );
        assert!(
            is_packaged(&aumid) || hwnd.is_some(),
            "nenhuma janela candidata"
        );
    }

    fn focus(hwnd: HWND) -> bool {
        unsafe {
            if IsIconic(hwnd).as_bool() {
                let _ = ShowWindow(hwnd, SW_RESTORE);
            }
            SetForegroundWindow(hwnd).as_bool()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn packaged_aumids_are_detected() {
        assert!(is_packaged("SpotifyAB.SpotifyMusic_zpnzbvp4f1kvy!Spotify"));
        assert!(!is_packaged("Spotify.exe"));
    }

    #[test]
    fn exe_name_from_desktop_aumids() {
        assert_eq!(exe_name("Spotify.exe").as_deref(), Some("spotify.exe"));
        assert_eq!(exe_name("Chrome").as_deref(), Some("chrome.exe"));
        assert_eq!(exe_name("MSEdge").as_deref(), Some("msedge.exe"));
        assert_eq!(
            exe_name(r"C:\Program Files\VideoLAN\VLC\vlc.exe").as_deref(),
            Some("vlc.exe")
        );
    }

    #[test]
    fn exe_name_is_none_for_packaged_or_empty() {
        assert_eq!(
            exe_name("SpotifyAB.SpotifyMusic_zpnzbvp4f1kvy!Spotify"),
            None
        );
        assert_eq!(exe_name("  "), None);
    }

    #[test]
    fn right_process_with_track_title_wins() {
        let aumid = "Chrome";
        let tab = score_window(
            "chrome.exe",
            "Thugz Mansion - YouTube",
            aumid,
            "Thugz Mansion",
        );
        let other = score_window("chrome.exe", "Gmail", aumid, "Thugz Mansion");
        assert!(tab > other);
    }

    #[test]
    fn process_match_beats_title_only_match() {
        let aumid = "Spotify.exe";
        let spotify = score_window("Spotify.exe", "Spotify Premium", aumid, "Song");
        let notes = score_window("notepad.exe", "Song lyrics", aumid, "Song");
        assert!(spotify > notes);
    }

    #[test]
    fn unrelated_window_scores_zero() {
        assert_eq!(
            score_window("notepad.exe", "Sem título", "Spotify.exe", "Song"),
            0
        );
        assert_eq!(score_window("notepad.exe", "Sem título", "", ""), 0);
    }

    #[test]
    fn title_match_alone_helps_unknown_aumids() {
        // Firefox informa um hash como AUMID: só o título da janela ajuda a achar a aba.
        assert_eq!(
            score_window(
                "firefox.exe",
                "Song — Mozilla Firefox",
                "308046B0AF4A39CB",
                "Song"
            ),
            1
        );
    }

    #[test]
    fn exe_name_inside_aumid_counts_as_the_app() {
        // Caso real: o Opera informa um AUMID que não é o nome do executável.
        assert!(is_app_process(
            "OperaSoftware.OperaWebBrowser.1790680359",
            "opera.exe"
        ));
        assert!(is_app_process(
            "SpotifyAB.SpotifyMusic_zpnzbvp4f1kvy!Spotify",
            "Spotify.exe"
        ));
        assert!(is_app_process("Chrome", "chrome.exe"));
    }

    #[test]
    fn short_or_unrelated_exe_names_do_not_match_by_substring() {
        assert!(!is_app_process(
            "OperaSoftware.OperaWebBrowser.1",
            "notepad.exe"
        ));
        // nomes curtos demais casariam por acaso
        assert!(!is_app_process("SomeVendor.App", "app.exe"));
    }
}
