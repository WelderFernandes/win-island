//! Guarda segredos (a chave de API de IA) no Gerenciador de Credenciais do Windows.
//!
//! Fica fora de `settings.json`, que é texto puro. A credencial é do tipo genérico e só o
//! usuário logado consegue ler.

#[cfg(windows)]
mod imp {
    use windows::Win32::Security::Credentials::{
        CRED_PERSIST_LOCAL_MACHINE, CRED_TYPE_GENERIC, CREDENTIALW, CredDeleteW, CredFree,
        CredReadW, CredWriteW,
    };
    use windows::core::{PCWSTR, PWSTR};

    fn wide(text: &str) -> Vec<u16> {
        text.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn save(target: &str, secret: &str) -> Result<(), String> {
        let mut name = wide(target);
        let blob = secret.as_bytes();
        let cred = CREDENTIALW {
            Type: CRED_TYPE_GENERIC,
            TargetName: PWSTR(name.as_mut_ptr()),
            CredentialBlobSize: blob.len() as u32,
            CredentialBlob: blob.as_ptr() as *mut u8,
            Persist: CRED_PERSIST_LOCAL_MACHINE,
            ..Default::default()
        };
        unsafe { CredWriteW(&cred, 0) }.map_err(|_| "não foi possível salvar a chave".to_string())
    }

    pub fn read(target: &str) -> Option<String> {
        let name = wide(target);
        let mut out: *mut CREDENTIALW = std::ptr::null_mut();
        unsafe { CredReadW(PCWSTR(name.as_ptr()), CRED_TYPE_GENERIC, 0, &mut out) }.ok()?;
        if out.is_null() {
            return None;
        }
        unsafe {
            let cred = &*out;
            let bytes =
                std::slice::from_raw_parts(cred.CredentialBlob, cred.CredentialBlobSize as usize);
            let text = String::from_utf8(bytes.to_vec()).ok();
            CredFree(out as *const _);
            text
        }
    }

    pub fn delete(target: &str) -> Result<(), String> {
        let name = wide(target);
        // apagar algo que não existe também conta como apagado
        let _ = unsafe { CredDeleteW(PCWSTR(name.as_ptr()), CRED_TYPE_GENERIC, 0) };
        Ok(())
    }
}

/// Nome da credencial da chave de IA no Gerenciador de Credenciais.
pub const AI_KEY_TARGET: &str = "win-island/ai-api-key";

#[cfg(windows)]
pub use imp::{delete, read, save};

#[cfg(not(windows))]
pub fn save(_target: &str, _secret: &str) -> Result<(), String> {
    Err("disponível só no Windows".into())
}
#[cfg(not(windows))]
pub fn read(_target: &str) -> Option<String> {
    None
}
#[cfg(not(windows))]
pub fn delete(_target: &str) -> Result<(), String> {
    Ok(())
}
