//! Histórico da área de transferência (só texto, só na memória).
//!
//! Desligado por padrão (`clipboard_history` nas configurações). Uma thread confere o
//! número de sequência da área de transferência a cada 500 ms e, quando muda, lê o texto.
//! Conteúdo que o app de origem pede para ficar fora de históricos (gerenciadores de senha
//! fazem isso) é ignorado, como no histórico do próprio Windows (Win+V). Nada é salvo em
//! disco: o histórico some ao fechar o app ou ao desligar a opção.

use std::collections::VecDeque;
use std::sync::Mutex;

pub const CHANGED_EVENT: &str = "clipboard-changed";
pub const MAX_ITEMS: usize = 20;
/// Textos maiores que isso não entram (evita guardar arquivos inteiros colados).
pub const MAX_CHARS: usize = 10_000;

#[derive(Debug, Default)]
pub struct ClipHistory {
    items: VecDeque<String>,
}

impl ClipHistory {
    /// Guarda um texto no topo. Repetido sobe para o topo; vazio ou grande demais é ignorado.
    /// Devolve se o histórico mudou.
    pub fn push(&mut self, text: &str) -> bool {
        if text.trim().is_empty() || text.chars().count() > MAX_CHARS {
            return false;
        }
        if self.items.front().is_some_and(|first| first == text) {
            return false;
        }
        self.items.retain(|item| item != text);
        self.items.push_front(text.to_owned());
        self.items.truncate(MAX_ITEMS);
        true
    }

    pub fn get(&self, index: usize) -> Option<&str> {
        self.items.get(index).map(String::as_str)
    }

    pub fn remove(&mut self, index: usize) -> bool {
        self.items.remove(index).is_some()
    }

    pub fn clear(&mut self) {
        self.items.clear();
    }

    pub fn list(&self) -> Vec<String> {
        self.items.iter().cloned().collect()
    }
}

/// O app que copiou pediu para o conteúdo ficar fora de históricos?
/// `exclude_format`: o formato "ExcludeClipboardContentFromMonitorProcessing" está presente.
/// `can_include`: valor de "CanIncludeInClipboardHistory", se presente (0 = não incluir).
pub fn excluded_by_source(exclude_format: bool, can_include: Option<u32>) -> bool {
    exclude_format || can_include == Some(0)
}

#[derive(Default)]
pub struct ClipboardState(pub Mutex<ClipHistory>);

#[cfg(windows)]
pub use win::{sequence_number, write_text};

#[cfg(windows)]
pub fn read_text() -> Option<String> {
    win::read_text_if_allowed()
}

#[cfg(windows)]
mod win {
    use super::excluded_by_source;
    use windows::Win32::Foundation::{HANDLE, HGLOBAL};
    use windows::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, GetClipboardData, GetClipboardSequenceNumber,
        IsClipboardFormatAvailable, OpenClipboard, RegisterClipboardFormatW, SetClipboardData,
    };
    use windows::Win32::System::Memory::{
        GMEM_MOVEABLE, GlobalAlloc, GlobalLock, GlobalSize, GlobalUnlock,
    };
    use windows::core::w;

    /// Código do formato de texto Unicode (CF_UNICODETEXT).
    const CF_UNICODETEXT: u32 = 13;

    pub fn sequence_number() -> u32 {
        unsafe { GetClipboardSequenceNumber() }
    }

    /// Abre a área de transferência, tentando algumas vezes (outro app pode estar com ela).
    fn open() -> bool {
        for _ in 0..5 {
            if unsafe { OpenClipboard(None) }.is_ok() {
                return true;
            }
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        false
    }

    fn data(format: u32) -> Option<HANDLE> {
        unsafe {
            IsClipboardFormatAvailable(format).ok()?;
            GetClipboardData(format).ok()
        }
    }

    fn read_u32(handle: HANDLE) -> Option<u32> {
        unsafe {
            let mem = HGLOBAL(handle.0);
            let ptr = GlobalLock(mem) as *const u32;
            if ptr.is_null() || GlobalSize(mem) < 4 {
                return None;
            }
            let value = *ptr;
            let _ = GlobalUnlock(mem);
            Some(value)
        }
    }

    fn read_utf16(handle: HANDLE) -> Option<String> {
        unsafe {
            let mem = HGLOBAL(handle.0);
            let ptr = GlobalLock(mem) as *const u16;
            if ptr.is_null() {
                return None;
            }
            let max = GlobalSize(mem) / 2;
            let slice = std::slice::from_raw_parts(ptr, max);
            let len = slice.iter().position(|&c| c == 0).unwrap_or(max);
            let text = String::from_utf16_lossy(&slice[..len]);
            let _ = GlobalUnlock(mem);
            Some(text)
        }
    }

    /// Texto atual da área de transferência, respeitando os pedidos de exclusão da origem.
    pub fn read_text_if_allowed() -> Option<String> {
        if !open() {
            return None;
        }
        let text = (|| {
            let exclude = unsafe {
                RegisterClipboardFormatW(w!("ExcludeClipboardContentFromMonitorProcessing"))
            };
            let include = unsafe { RegisterClipboardFormatW(w!("CanIncludeInClipboardHistory")) };
            let can_include = data(include).and_then(read_u32);
            if excluded_by_source(data(exclude).is_some(), can_include) {
                return None;
            }
            data(CF_UNICODETEXT).and_then(read_utf16)
        })();
        let _ = unsafe { CloseClipboard() };
        text
    }

    /// Coloca um texto na área de transferência.
    pub fn write_text(text: &str) -> bool {
        let utf16: Vec<u16> = text.encode_utf16().chain(std::iter::once(0)).collect();
        if !open() {
            return false;
        }
        let ok = unsafe {
            (|| {
                EmptyClipboard().ok()?;
                let mem = GlobalAlloc(GMEM_MOVEABLE, utf16.len() * 2).ok()?;
                let ptr = GlobalLock(mem) as *mut u16;
                if ptr.is_null() {
                    return None;
                }
                std::ptr::copy_nonoverlapping(utf16.as_ptr(), ptr, utf16.len());
                let _ = GlobalUnlock(mem);
                // a área de transferência passa a ser dona da memória
                SetClipboardData(CF_UNICODETEXT, HANDLE(mem.0)).ok()?;
                Some(())
            })()
            .is_some()
        };
        let _ = unsafe { CloseClipboard() };
        ok
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn newest_text_goes_on_top() {
        let mut h = ClipHistory::default();
        assert!(h.push("a"));
        assert!(h.push("b"));
        assert_eq!(h.list(), ["b", "a"]);
    }

    #[test]
    fn repeated_text_moves_to_top_without_duplicates() {
        let mut h = ClipHistory::default();
        h.push("a");
        h.push("b");
        assert!(h.push("a"));
        assert_eq!(h.list(), ["a", "b"]);
        assert!(!h.push("a"), "o mesmo texto no topo não muda nada");
    }

    #[test]
    fn empty_and_huge_texts_are_ignored() {
        let mut h = ClipHistory::default();
        assert!(!h.push("   \n"));
        assert!(!h.push(&"x".repeat(MAX_CHARS + 1)));
        assert!(h.list().is_empty());
    }

    #[test]
    fn keeps_only_the_most_recent_items() {
        let mut h = ClipHistory::default();
        for i in 0..MAX_ITEMS + 5 {
            h.push(&i.to_string());
        }
        assert_eq!(h.list().len(), MAX_ITEMS);
        assert_eq!(h.get(0), Some((MAX_ITEMS + 4).to_string().as_str()));
    }

    #[test]
    fn remove_and_clear() {
        let mut h = ClipHistory::default();
        h.push("a");
        h.push("b");
        assert!(h.remove(0));
        assert_eq!(h.list(), ["a"]);
        assert!(!h.remove(5));
        h.clear();
        assert!(h.list().is_empty());
    }

    #[test]
    fn content_marked_by_password_managers_is_excluded() {
        assert!(excluded_by_source(true, None));
        assert!(excluded_by_source(false, Some(0)));
        assert!(!excluded_by_source(false, Some(1)));
        assert!(!excluded_by_source(false, None));
    }
}
