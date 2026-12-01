//! Volume mestre do dispositivo de saída padrão (Core Audio).

use serde::Serialize;

/// Estado do volume enviado ao frontend. `level` vai de 0.0 a 1.0.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Volume {
    pub level: f32,
    pub muted: bool,
}

/// Limita o nível pedido pelo frontend a 0.0..=1.0 (NaN vira 0).
pub fn clamp_level(level: f32) -> f32 {
    if level.is_nan() {
        0.0
    } else {
        level.clamp(0.0, 1.0)
    }
}

#[cfg(windows)]
pub use win::{get, set_level, set_muted};

#[cfg(windows)]
mod win {
    use super::{Volume, clamp_level};
    use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
    use windows::Win32::Media::Audio::{
        IMMDeviceEnumerator, MMDeviceEnumerator, eConsole, eRender,
    };
    use windows::Win32::System::Com::{
        CLSCTX_ALL, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx,
    };

    fn endpoint() -> Option<IAudioEndpointVolume> {
        unsafe {
            // Pode já estar inicializado nesta thread; o resultado não importa.
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let devices: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).ok()?;
            let device = devices.GetDefaultAudioEndpoint(eRender, eConsole).ok()?;
            device.Activate(CLSCTX_ALL, None).ok()
        }
    }

    fn read(ep: &IAudioEndpointVolume) -> Option<Volume> {
        unsafe {
            Some(Volume {
                level: ep.GetMasterVolumeLevelScalar().ok()?,
                muted: ep.GetMute().ok()?.as_bool(),
            })
        }
    }

    pub fn get() -> Option<Volume> {
        read(&endpoint()?)
    }

    /// Ajusta o volume; mexer no volume também tira do mudo, como o controle do Windows.
    pub fn set_level(level: f32) -> Option<Volume> {
        let ep = endpoint()?;
        unsafe {
            ep.SetMasterVolumeLevelScalar(clamp_level(level), std::ptr::null())
                .ok()?;
            ep.SetMute(false, std::ptr::null()).ok()?;
        }
        read(&ep)
    }

    pub fn set_muted(muted: bool) -> Option<Volume> {
        let ep = endpoint()?;
        unsafe { ep.SetMute(muted, std::ptr::null()).ok()? };
        read(&ep)
    }

    /// Teste manual: lê o volume atual sem alterá-lo.
    #[cfg(test)]
    #[test]
    #[ignore = "depende de um dispositivo de áudio no Windows"]
    fn reads_default_endpoint_volume() {
        let v = get().expect("sem dispositivo de saída");
        println!("{v:?}");
        assert!((0.0..=1.0).contains(&v.level));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn level_is_clamped_to_unit_range() {
        assert_eq!(clamp_level(0.5), 0.5);
        assert_eq!(clamp_level(-0.2), 0.0);
        assert_eq!(clamp_level(1.7), 1.0);
    }

    #[test]
    fn nan_level_becomes_zero() {
        assert_eq!(clamp_level(f32::NAN), 0.0);
    }

    #[test]
    fn volume_serializes_for_the_frontend() {
        let json = serde_json::to_string(&Volume {
            level: 0.25,
            muted: true,
        })
        .unwrap();
        assert_eq!(json, r#"{"level":0.25,"muted":true}"#);
    }
}
