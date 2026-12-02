//! Busca o calendário do Google pelo endereço iCal secreto (somente leitura).
//!
//! A busca fica no Rust porque a webview não pode ler o Google diretamente (CORS). Só aceita
//! endereços do próprio Google Calendar, e os erros nunca mostram o endereço: ele dá acesso
//! de leitura ao calendário, então não pode aparecer em mensagens nem em logs.

use std::time::Duration;

/// Tamanho máximo do arquivo (um calendário com muitos anos de eventos ainda cabe).
pub const MAX_BYTES: usize = 5 * 1024 * 1024;
const PREFIX: &str = "https://calendar.google.com/calendar/ical/";

/// Endereço iCal secreto do Google Calendar (e não qualquer outra URL)?
pub fn is_google_ical_url(url: &str) -> bool {
    url.starts_with(PREFIX) && url.ends_with(".ics") && !url.contains(char::is_whitespace)
}

/// Baixa o calendário. Erros são genéricos de propósito (a URL secreta não aparece).
pub async fn fetch_ics(url: &str) -> Result<String, String> {
    if !is_google_ical_url(url) {
        return Err("o endereço não é um calendário iCal do Google".into());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|_| "não foi possível iniciar a conexão".to_string())?;
    let response = client
        .get(url)
        .send()
        .await
        .map_err(|_| "sem conexão com o Google Calendar".to_string())?;
    if !response.status().is_success() {
        return Err(format!(
            "o Google respondeu com erro ({})",
            response.status().as_u16()
        ));
    }
    let bytes = response
        .bytes()
        .await
        .map_err(|_| "não foi possível ler o calendário".to_string())?;
    if bytes.len() > MAX_BYTES {
        return Err("o calendário é grande demais".into());
    }
    String::from_utf8(bytes.to_vec()).map_err(|_| "o calendário não é texto válido".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_google_secret_ical_addresses() {
        let ok = "https://calendar.google.com/calendar/ical/abc%40group.calendar.google.com/private-123/basic.ics";
        assert!(is_google_ical_url(ok));
        assert!(!is_google_ical_url(
            "http://calendar.google.com/calendar/ical/x/basic.ics"
        ));
        assert!(!is_google_ical_url(
            "https://evil.example.com/calendar/ical/x/basic.ics"
        ));
        assert!(!is_google_ical_url(
            "https://calendar.google.com/calendar/ical/x/basic.ics extra"
        ));
        assert!(!is_google_ical_url(""));
    }
}
