//! Posição e duração da faixa atual (GSMTC).
//!
//! A GSMTC informa a posição só no instante da última atualização (`LastUpdatedTime`).
//! Enquanto a faixa toca, a posição real é a informada mais o tempo decorrido desde então.
//! Os tempos da WinRT vêm em "ticks" de 100 ns; datas contam desde 1601-01-01 (UTC).

pub const TICKS_PER_MS: i64 = 10_000;

/// Diferença entre a época da WinRT (1601) e a época Unix (1970), em ticks.
const UNIX_EPOCH_IN_TICKS: i64 = 116_444_736_000_000_000;

/// Posição e duração prontas para o frontend, em milissegundos.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Timeline {
    pub position_ms: u64,
    pub duration_ms: u64,
}

/// Valores crus da GSMTC, em ticks.
#[derive(Debug, Clone, Copy, Default)]
pub struct RawTimeline {
    pub start: i64,
    pub end: i64,
    pub position: i64,
    /// Instante da última atualização (ticks desde 1601). 0 = desconhecido.
    pub last_updated: i64,
}

/// Calcula a posição atual, projetando o tempo decorrido se a faixa está tocando.
/// A posição nunca passa da duração nem fica negativa.
pub fn current(raw: RawTimeline, now: i64, playing: bool) -> Timeline {
    let duration = (raw.end - raw.start).max(0);
    if duration == 0 {
        return Timeline::default();
    }
    let mut position = raw.position - raw.start;
    if playing && raw.last_updated > 0 {
        position += (now - raw.last_updated).max(0);
    }
    let position = position.clamp(0, duration);
    Timeline {
        position_ms: (position / TICKS_PER_MS) as u64,
        duration_ms: (duration / TICKS_PER_MS) as u64,
    }
}

/// Posição pedida pelo frontend (ms) → ticks absolutos da linha do tempo, limitada à faixa.
pub fn seek_target(raw: RawTimeline, position_ms: u64) -> i64 {
    let requested = raw.start + (position_ms as i64).saturating_mul(TICKS_PER_MS);
    requested.clamp(raw.start, raw.end.max(raw.start))
}

/// Agora, em ticks desde 1601 (mesma escala de `LastUpdatedTime`).
pub fn now_ticks() -> i64 {
    let since_unix = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default();
    UNIX_EPOCH_IN_TICKS + (since_unix.as_nanos() / 100) as i64
}

/// Lê a linha do tempo da sessão GSMTC.
#[cfg(windows)]
pub fn read(
    session: &windows::Media::Control::GlobalSystemMediaTransportControlsSession,
) -> Option<RawTimeline> {
    let t = session.GetTimelineProperties().ok()?;
    Some(RawTimeline {
        start: t.StartTime().ok()?.Duration,
        end: t.EndTime().ok()?.Duration,
        position: t.Position().ok()?.Duration,
        last_updated: t.LastUpdatedTime().map(|d| d.UniversalTime).unwrap_or(0),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const S: i64 = TICKS_PER_MS * 1000; // 1 s em ticks
    const T0: i64 = 133_000_000_000_000_000; // um instante qualquer depois de 1601

    fn raw(position_s: i64, length_s: i64) -> RawTimeline {
        RawTimeline {
            start: 0,
            end: length_s * S,
            position: position_s * S,
            last_updated: T0,
        }
    }

    #[test]
    fn paused_track_keeps_reported_position() {
        let t = current(raw(30, 200), T0 + 10 * S, false);
        assert_eq!(
            t,
            Timeline {
                position_ms: 30_000,
                duration_ms: 200_000
            }
        );
    }

    #[test]
    fn playing_track_adds_elapsed_time_since_last_update() {
        let t = current(raw(30, 200), T0 + 10 * S, true);
        assert_eq!(t.position_ms, 40_000);
    }

    #[test]
    fn position_never_exceeds_duration() {
        let t = current(raw(195, 200), T0 + 60 * S, true);
        assert_eq!(t.position_ms, 200_000);
    }

    #[test]
    fn clock_behind_last_update_does_not_go_backwards() {
        let t = current(raw(30, 200), T0 - 5 * S, true);
        assert_eq!(t.position_ms, 30_000);
    }

    #[test]
    fn unknown_last_update_does_not_extrapolate() {
        let mut r = raw(30, 200);
        r.last_updated = 0;
        assert_eq!(current(r, T0, true).position_ms, 30_000);
    }

    #[test]
    fn zero_length_timeline_reports_nothing() {
        assert_eq!(current(raw(0, 0), T0, true), Timeline::default());
    }

    #[test]
    fn timeline_with_nonzero_start_is_relative_to_start() {
        let r = RawTimeline {
            start: 10 * S,
            end: 110 * S,
            position: 40 * S,
            last_updated: T0,
        };
        assert_eq!(
            current(r, T0, false),
            Timeline {
                position_ms: 30_000,
                duration_ms: 100_000
            }
        );
    }

    #[test]
    fn seek_target_is_absolute_and_clamped() {
        let r = RawTimeline {
            start: 10 * S,
            end: 110 * S,
            position: 0,
            last_updated: 0,
        };
        assert_eq!(seek_target(r, 30_000), 40 * S);
        assert_eq!(seek_target(r, 999_000), 110 * S);
    }

    #[test]
    fn now_is_after_2020_in_winrt_ticks() {
        // 2020-01-01 em ticks desde 1601
        assert!(now_ticks() > 132_223_104_000_000_000);
    }
}

/// Teste manual contra a sessão real. Rode com `cargo test -- --ignored --nocapture`.
#[cfg(all(test, windows))]
mod live_tests {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager as Manager;

    #[test]
    #[ignore = "depende de uma sessão de mídia ativa no Windows"]
    fn reads_timeline_from_current_session() {
        let session = Manager::RequestAsync()
            .and_then(|op| op.get())
            .and_then(|m| m.GetCurrentSession())
            .expect("nenhuma sessão de mídia ativa");
        let raw = super::read(&session).expect("sem linha do tempo");
        let t = super::current(raw, super::now_ticks(), true);
        println!("{raw:?} -> {t:?}");
        assert!(t.position_ms <= t.duration_ms);
    }
}
