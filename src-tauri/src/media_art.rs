//! Capa do álbum da sessão de mídia atual (GSMTC).
//!
//! A leitura do stream da thumbnail é cara, e o frontend consulta a mídia a cada
//! segundo. Por isso a capa fica em cache pela faixa (título + artista) e só é
//! relida quando a faixa muda.

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use std::sync::Mutex;

/// Teto de tamanho da imagem lida, para não trafegar arquivos enormes pelo IPC.
pub const MAX_THUMBNAIL_BYTES: usize = 2 * 1024 * 1024;

const FALLBACK_MIME: &str = "image/png";

/// Monta um data URL (`data:<mime>;base64,<...>`) pronto para usar em `<img src>`.
/// Devolve `None` para imagem vazia ou maior que [`MAX_THUMBNAIL_BYTES`].
pub fn to_data_url(content_type: &str, bytes: &[u8]) -> Option<String> {
    if bytes.is_empty() || bytes.len() > MAX_THUMBNAIL_BYTES {
        return None;
    }
    let mime = if content_type.starts_with("image/") {
        content_type
    } else {
        FALLBACK_MIME
    };
    Some(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
}

/// Cache de uma única capa, indexado pela faixa.
#[derive(Default)]
pub struct ArtCache {
    entry: Mutex<Option<(String, Option<String>)>>,
}

impl ArtCache {
    pub const fn new() -> Self {
        Self {
            entry: Mutex::new(None),
        }
    }

    /// Devolve a capa da faixa `key`, chamando `load` só se a faixa mudou.
    /// Um resultado `None` também fica em cache, para não reler a cada consulta
    /// uma sessão que não tem capa.
    pub fn get_or_load(&self, key: &str, load: impl FnOnce() -> Option<String>) -> Option<String> {
        let mut entry = self.entry.lock().unwrap_or_else(|e| e.into_inner());
        if let Some((cached_key, art)) = entry.as_ref()
            && cached_key == key
        {
            return art.clone();
        }
        let art = load();
        *entry = Some((key.to_owned(), art.clone()));
        art
    }
}

/// Capa a enviar ao frontend: nada se ele já tem a capa desta faixa (`known`).
pub fn art_for_client(art: Option<String>, key: &str, known: Option<&str>) -> Option<String> {
    if known == Some(key) { None } else { art }
}

/// Chave de cache de uma faixa.
pub fn track_key(title: &str, artist: &str) -> String {
    format!("{artist}\u{1f}{title}")
}

/// Lê a thumbnail das propriedades de mídia GSMTC e a converte em data URL.
#[cfg(windows)]
pub fn read_thumbnail(
    props: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties,
) -> Option<String> {
    use windows::Storage::Streams::DataReader;

    let stream = props.Thumbnail().ok()?.OpenReadAsync().ok()?.get().ok()?;
    let size = usize::try_from(stream.Size().ok()?).ok()?;
    if size == 0 || size > MAX_THUMBNAIL_BYTES {
        return None;
    }
    let content_type = stream
        .ContentType()
        .map(|s| s.to_string())
        .unwrap_or_default();

    let reader = DataReader::CreateDataReader(&stream).ok()?;
    let loaded = reader.LoadAsync(size as u32).ok()?.get().ok()? as usize;
    let mut bytes = vec![0u8; loaded];
    reader.ReadBytes(&mut bytes).ok()?;

    to_data_url(&content_type, &bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;

    #[test]
    fn data_url_uses_content_type_and_base64() {
        assert_eq!(
            to_data_url("image/jpeg", b"abc").as_deref(),
            Some("data:image/jpeg;base64,YWJj")
        );
    }

    #[test]
    fn data_url_falls_back_to_png_for_unknown_type() {
        assert_eq!(
            to_data_url("", b"abc").as_deref(),
            Some("data:image/png;base64,YWJj")
        );
        assert_eq!(
            to_data_url("application/octet-stream", b"abc").as_deref(),
            Some("data:image/png;base64,YWJj")
        );
    }

    #[test]
    fn data_url_rejects_empty_and_oversized_images() {
        assert_eq!(to_data_url("image/png", &[]), None);
        let too_big = vec![0u8; MAX_THUMBNAIL_BYTES + 1];
        assert_eq!(to_data_url("image/png", &too_big), None);
    }

    #[test]
    fn cache_loads_once_per_track() {
        let cache = ArtCache::new();
        let calls = Cell::new(0);
        let load = || {
            calls.set(calls.get() + 1);
            Some("art-a".to_owned())
        };

        assert_eq!(cache.get_or_load("a", load).as_deref(), Some("art-a"));
        assert_eq!(cache.get_or_load("a", load).as_deref(), Some("art-a"));
        assert_eq!(calls.get(), 1);
    }

    #[test]
    fn cache_reloads_when_track_changes() {
        let cache = ArtCache::new();
        cache.get_or_load("a", || Some("art-a".to_owned()));
        assert_eq!(
            cache
                .get_or_load("b", || Some("art-b".to_owned()))
                .as_deref(),
            Some("art-b")
        );
    }

    #[test]
    fn cache_remembers_missing_art() {
        let cache = ArtCache::new();
        let calls = Cell::new(0);
        let load = || {
            calls.set(calls.get() + 1);
            None
        };

        assert_eq!(cache.get_or_load("a", load), None);
        assert_eq!(cache.get_or_load("a", load), None);
        assert_eq!(calls.get(), 1);
    }

    #[test]
    fn art_is_not_resent_when_the_client_already_has_it() {
        let art = Some("data:image/png;base64,AA".to_owned());
        assert_eq!(art_for_client(art.clone(), "a", Some("a")), None);
        assert_eq!(art_for_client(art.clone(), "a", Some("b")), art);
        assert_eq!(art_for_client(art.clone(), "a", None), art);
    }

    #[test]
    fn track_key_distinguishes_title_and_artist() {
        assert_ne!(track_key("ab", "c"), track_key("a", "bc"));
    }
}

/// Teste manual contra a sessão de mídia real do Windows. Rode com
/// `cargo test -- --ignored --nocapture` com algo tocando (Spotify, navegador...).
#[cfg(all(test, windows))]
mod live_tests {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager as Manager;

    #[test]
    #[ignore = "depende de uma sessão de mídia ativa no Windows"]
    fn reads_thumbnail_from_current_session() {
        let session = Manager::RequestAsync()
            .and_then(|op| op.get())
            .and_then(|m| m.GetCurrentSession())
            .expect("nenhuma sessão de mídia ativa");
        let props = session
            .TryGetMediaPropertiesAsync()
            .and_then(|op| op.get())
            .expect("sem propriedades de mídia");
        let art = super::read_thumbnail(&props).expect("sessão sem capa legível");
        println!("{}... ({} chars)", &art[..40.min(art.len())], art.len());
        assert!(art.starts_with("data:image/"));
    }
}
