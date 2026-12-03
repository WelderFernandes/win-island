//! Preferências do usuário, salvas em JSON na pasta de configuração do app.
//!
//! A janela de configurações altera as preferências por `update_settings`; o Rust salva o
//! arquivo e avisa todas as janelas pelo evento `settings-changed`.

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub const FILE_NAME: &str = "settings.json";

/// Todas as páginas do notch, na ordem padrão (espelho de ALL_PAGES em src/pages.ts).
pub const ALL_PAGES: [&str; 11] = [
    "music",
    "todo",
    "timer",
    "water",
    "widgets",
    "shelf",
    "clipboard",
    "prazos",
    "honorarios",
    "calculadora",
    "assistente",
];
/// Páginas que nunca entram sozinhas no carrossel: nascem escondidas, e o usuário as mostra
/// nas configurações quando quiser (mesmo para quem já usa o app).
pub const OPT_IN_PAGES: [&str; 4] = ["prazos", "honorarios", "calculadora", "assistente"];
pub const CHANGED_EVENT: &str = "settings-changed";

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    /// Esconde o notch quando um app está em tela cheia (jogos, vídeos, apresentações).
    pub hide_in_fullscreen: bool,
    /// Mostra a hora no notch compacto e a data no player.
    pub show_clock: bool,
    /// Busca e mostra letras sincronizadas (envia título e artista ao LRCLIB).
    pub show_lyrics: bool,
    /// Mostra a linha atual da letra direto no notch, sem abrir o player.
    pub lyrics_in_notch: bool,
    /// Tinge o player com a cor predominante da capa.
    pub art_colors: bool,
    /// Guarda os últimos textos copiados (só na memória). Desligado por padrão: a área de
    /// transferência pode ter dados sensíveis.
    pub clipboard_history: bool,
    /// Páginas do notch expandido, na ordem em que aparecem (a de música é obrigatória;
    /// o frontend normaliza a lista).
    pub pages: Vec<String>,
    /// Páginas que o usuário já conhece. Uma página nova (de uma versão mais recente) entra
    /// no fim de `pages` uma única vez; uma que ele escondeu continua escondida.
    /// Ausente no arquivo (versões antigas) = vazio, para as páginas novas aparecerem.
    #[serde(default)]
    pub pages_seen: Vec<String>,
    /// Meta diária de água e tamanho do copo, em ml.
    pub water_goal_ml: u32,
    pub water_cup_ml: u32,
    /// Intervalo do lembrete de água, em minutos (0 = desligado).
    pub water_reminder_min: u32,
    /// Duração do foco e da pausa do Pomodoro, em minutos.
    pub pomodoro_focus_min: u32,
    pub pomodoro_break_min: u32,
    /// Os dois widgets da página Widgets (o frontend normaliza a escolha).
    pub widgets: Vec<String>,
    /// Cidade do clima, já localizada. Sem cidade, o clima não faz nenhuma chamada externa.
    pub weather_place: String,
    pub weather_lat: Option<f64>,
    pub weather_lon: Option<f64>,
    /// Fuso IANA do relógio mundial (ex.: "Europe/London").
    pub world_clock_tz: String,
    /// Contagem regressiva: nome e data "AAAA-MM-DD" (vazia = próximo Ano Novo).
    pub countdown_label: String,
    pub countdown_date: String,
    /// Endereço iCal secreto do Google Calendar (acesso de leitura ao calendário): só fica
    /// nas configurações locais e nunca aparece em mensagens. Vazio = calendário desligado.
    pub calendar_ics_url: String,
    /// Ação de IA sobre o texto copiado pelo OCR: "off", "summarize" ou "translate".
    /// Com algo diferente de "off", o texto sai do computador (ver ai.rs). A chave fica fora daqui.
    pub ai_action: String,
    /// Idioma da tradução, em texto livre (ex.: "inglês").
    pub ai_target_lang: String,
    /// Verifica novas versões ao abrir e a cada 6 horas. Só avisa: instalar é escolha do usuário.
    pub auto_update: bool,
    /// Cor de destaque: "auto" (capa do álbum) ou o nome de uma cor fixa (espelha ACCENT_PRESETS).
    pub accent: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            hide_in_fullscreen: true,
            show_clock: true,
            show_lyrics: true,
            lyrics_in_notch: false,
            art_colors: true,
            clipboard_history: false,
            pages: vec!["music".to_owned()],
            pages_seen: ALL_PAGES.map(String::from).to_vec(),
            water_goal_ml: 2000,
            water_cup_ml: 250,
            water_reminder_min: 60,
            pomodoro_focus_min: 25,
            pomodoro_break_min: 5,
            widgets: vec!["weather".into(), "clock".into()],
            weather_place: String::new(),
            weather_lat: None,
            weather_lon: None,
            world_clock_tz: "Europe/London".into(),
            countdown_label: "Ano Novo".into(),
            countdown_date: String::new(),
            calendar_ics_url: String::new(),
            ai_action: "off".into(),
            ai_target_lang: "inglês".into(),
            auto_update: true,
            accent: "auto".into(),
        }
    }
}

/// Aplica um patch parcial (`{"show_clock": false}`) sobre as preferências atuais.
/// Chaves desconhecidas são ignoradas; valores de tipo errado fazem o patch falhar inteiro.
pub fn merge(current: &Settings, patch: &serde_json::Value) -> Result<Settings, String> {
    let serde_json::Value::Object(changes) = patch else {
        return Err("o patch de configurações precisa ser um objeto".into());
    };
    let mut merged = serde_json::to_value(current).map_err(|e| e.to_string())?;
    if let serde_json::Value::Object(fields) = &mut merged {
        for (key, value) in changes {
            if fields.contains_key(key) {
                fields.insert(key.clone(), value.clone());
            }
        }
    }
    serde_json::from_value(merged).map_err(|e| e.to_string())
}

/// Mostra páginas que surgiram numa versão nova: entram no fim da lista uma única vez.
/// Devolve se algo mudou (para salvar).
pub fn add_new_pages(settings: &mut Settings) -> bool {
    let mut changed = false;
    for id in ALL_PAGES {
        if settings.pages_seen.iter().any(|p| p == id) {
            continue;
        }
        let opt_in = OPT_IN_PAGES.contains(&id);
        if !opt_in && !settings.pages.iter().any(|p| p == id) {
            settings.pages.push(id.to_owned());
        }
        settings.pages_seen.push(id.to_owned());
        changed = true;
    }
    changed
}

/// Lê as preferências; arquivo ausente ou inválido volta ao padrão.
pub fn load(path: &Path) -> Settings {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

pub fn save(path: &Path, settings: &Settings) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let text = serde_json::to_string_pretty(settings).map_err(std::io::Error::other)?;
    std::fs::write(path, text)
}

/// Estado gerenciado pelo Tauri: preferências atuais e onde salvá-las.
pub struct SettingsState {
    pub current: Mutex<Settings>,
    pub path: PathBuf,
}

impl SettingsState {
    pub fn load_from(path: PathBuf) -> Self {
        let mut settings = load(&path);
        if add_new_pages(&mut settings)
            && let Err(err) = save(&path, &settings)
        {
            eprintln!("não foi possível salvar as páginas novas: {err}");
        }
        Self {
            current: Mutex::new(settings),
            path,
        }
    }

    pub fn get(&self) -> Settings {
        self.current.lock().map(|s| s.clone()).unwrap_or_default()
    }
}

pub const WINDOW_LABEL: &str = "settings";

/// Abre a janela de configurações, ou traz para a frente se já estiver aberta.
pub fn open_window(app: &tauri::AppHandle) -> tauri::Result<()> {
    use tauri::Manager;
    if let Some(window) = app.get_webview_window(WINDOW_LABEL) {
        window.unminimize()?;
        window.show()?;
        return window.set_focus();
    }
    tauri::WebviewWindowBuilder::new(
        app,
        WINDOW_LABEL,
        tauri::WebviewUrl::App("index.html?view=settings".into()),
    )
    .title("Berê — Configurações")
    .inner_size(720.0, 520.0)
    .resizable(false)
    .maximizable(false)
    .center()
    .focused(true)
    .build()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn defaults_are_on_except_lyrics_in_the_notch() {
        let s = Settings::default();
        assert!(s.hide_in_fullscreen && s.show_clock && s.show_lyrics && s.art_colors);
        // a letra no notch muda o tamanho do descanso: só aparece se o usuário pedir
        assert!(!s.lyrics_in_notch);
        // a área de transferência pode ter dados sensíveis: só com consentimento
        assert!(!s.clipboard_history);
        // checar atualizações é ligado por padrão, e só avisa
        assert!(s.auto_update);
    }

    #[test]
    fn merge_changes_only_the_given_fields() {
        let s = merge(&Settings::default(), &json!({ "show_clock": false })).unwrap();
        assert!(!s.show_clock);
        assert!(s.hide_in_fullscreen && s.show_lyrics && s.art_colors);
    }

    #[test]
    fn merge_ignores_unknown_keys() {
        let s = merge(&Settings::default(), &json!({ "nao_existe": 1 })).unwrap();
        assert_eq!(s, Settings::default());
    }

    #[test]
    fn merge_rejects_wrong_types_and_non_objects() {
        assert!(merge(&Settings::default(), &json!({ "show_clock": "sim" })).is_err());
        assert!(merge(&Settings::default(), &json!(true)).is_err());
        assert!(merge(&Settings::default(), &json!({ "water_goal_ml": -1 })).is_err());
    }

    #[test]
    fn new_pages_show_up_once_for_existing_users() {
        // arquivo salvo antes da prateleira existir
        let mut s: Settings = serde_json::from_str(
            r#"{ "pages": ["music", "todo", "timer", "water", "clipboard"] }"#,
        )
        .unwrap();
        assert!(add_new_pages(&mut s));
        assert!(s.pages.iter().any(|p| p == "shelf"));
        assert!(
            !s.pages.iter().any(|p| p == "prazos"),
            "páginas jurídicas são opt-in"
        );
        assert!(!add_new_pages(&mut s), "só na primeira vez");
    }

    #[test]
    fn opt_in_pages_stay_hidden_even_for_existing_users() {
        // arquivo salvo antes do assistente existir: ele é marcado como visto, mas não entra
        let mut s: Settings = serde_json::from_str(
            r#"{ "pages": ["music", "todo"], "pages_seen": ["music", "todo", "timer", "water", "widgets", "shelf", "clipboard"] }"#,
        )
        .unwrap();
        assert!(add_new_pages(&mut s));
        assert!(!s.pages.iter().any(|p| p == "assistente"));
        assert!(s.pages_seen.iter().any(|p| p == "assistente"));
    }

    #[test]
    fn defaults_keep_assistente_hidden() {
        assert!(!Settings::default().pages.iter().any(|p| p == "assistente"));
    }

    #[test]
    fn hidden_pages_stay_hidden() {
        let mut s = Settings::default();
        s.pages.retain(|p| p != "water");
        assert!(!add_new_pages(&mut s));
        assert!(!s.pages.iter().any(|p| p == "water"));
    }

    #[test]
    fn defaults_already_know_every_page() {
        let mut s = Settings::default();
        assert!(!add_new_pages(&mut s));
    }

    #[test]
    fn productivity_defaults_and_updates() {
        let s = Settings::default();
        assert_eq!(s.pages, ["music"]);
        assert_eq!(
            (s.water_goal_ml, s.water_cup_ml, s.water_reminder_min),
            (2000, 250, 60)
        );
        assert_eq!((s.pomodoro_focus_min, s.pomodoro_break_min), (25, 5));
        assert_eq!(s.widgets, ["weather", "clock"]);
        assert!(
            s.weather_lat.is_none(),
            "sem cidade, o clima não chama a internet"
        );

        let s = merge(
            &s,
            &json!({ "pages": ["music", "timer"], "pomodoro_focus_min": 50 }),
        )
        .unwrap();
        assert_eq!(s.pages, ["music", "timer"]);
        assert_eq!(s.pomodoro_focus_min, 50);
    }

    #[test]
    fn missing_fields_in_the_file_use_defaults() {
        let s: Settings = serde_json::from_str(r#"{ "show_lyrics": false }"#).unwrap();
        assert!(!s.show_lyrics);
        assert!(s.show_clock);
    }

    #[test]
    fn save_and_load_round_trip_and_bad_files_fall_back() {
        let dir = std::env::temp_dir().join(format!("win-island-settings-{}", std::process::id()));
        let path = dir.join(FILE_NAME);
        let custom = Settings {
            art_colors: false,
            ..Settings::default()
        };
        save(&path, &custom).unwrap();
        assert_eq!(load(&path), custom);

        std::fs::write(&path, "{ isto não é json").unwrap();
        assert_eq!(load(&path), Settings::default());
        assert_eq!(load(&dir.join("ausente.json")), Settings::default());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
