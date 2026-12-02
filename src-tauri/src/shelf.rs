//! Prateleira de arquivos: arraste arquivos do Explorer para o notch e eles ficam guardados
//! para abrir ou mostrar na pasta depois.
//!
//! Os caminhos vêm do evento nativo de soltar arquivos (nunca do JavaScript) e ficam no Rust,
//! salvos em `shelf.json`; o frontend só pede para abrir pelo índice. Assim o app só abre
//! arquivos que o próprio usuário colocou na prateleira.

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub const FILE_NAME: &str = "shelf.json";
pub const CHANGED_EVENT: &str = "shelf-changed";
/// Arquivos sendo arrastados sobre o notch (true) ou o arraste saiu/terminou (false).
pub const DRAG_EVENT: &str = "shelf-drag";
pub const MAX_ITEMS: usize = 30;

#[derive(Debug, Default, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Shelf {
    items: Vec<PathBuf>,
}

/// O que o frontend recebe de cada item.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct ShelfItem {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    /// O arquivo ainda existe (pode ter sido movido ou apagado depois).
    pub exists: bool,
}

impl Shelf {
    /// Adiciona no topo; um caminho que já está na prateleira sobe para o topo.
    pub fn add(&mut self, paths: &[PathBuf]) -> bool {
        if paths.is_empty() {
            return false;
        }
        for path in paths.iter().rev() {
            self.items.retain(|p| p != path);
            self.items.insert(0, path.clone());
        }
        self.items.truncate(MAX_ITEMS);
        true
    }

    pub fn get(&self, index: usize) -> Option<&Path> {
        self.items.get(index).map(PathBuf::as_path)
    }

    pub fn remove(&mut self, index: usize) -> bool {
        if index < self.items.len() {
            self.items.remove(index);
            true
        } else {
            false
        }
    }

    pub fn clear(&mut self) {
        self.items.clear();
    }

    pub fn list(&self) -> Vec<ShelfItem> {
        self.items.iter().map(|p| item(p)).collect()
    }
}

fn item(path: &Path) -> ShelfItem {
    ShelfItem {
        name: path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| path.to_string_lossy().into_owned()),
        path: path.to_string_lossy().into_owned(),
        is_dir: path.is_dir(),
        exists: path.exists(),
    }
}

/// Lê a prateleira salva; arquivo ausente ou inválido → vazia.
pub fn load(path: &Path) -> Shelf {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

pub fn save(path: &Path, shelf: &Shelf) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let text = serde_json::to_string_pretty(shelf).map_err(std::io::Error::other)?;
    std::fs::write(path, text)
}

/// Estado gerenciado pelo Tauri: a prateleira e onde salvá-la.
pub struct ShelfState {
    pub shelf: Mutex<Shelf>,
    pub path: PathBuf,
}

impl ShelfState {
    pub fn load_from(path: PathBuf) -> Self {
        Self {
            shelf: Mutex::new(load(&path)),
            path,
        }
    }

    /// Aplica uma mudança, salva e devolve a lista nova.
    pub fn update(&self, change: impl FnOnce(&mut Shelf)) -> Vec<ShelfItem> {
        let Ok(mut shelf) = self.shelf.lock() else {
            return Vec::new();
        };
        change(&mut shelf);
        if let Err(err) = save(&self.path, &shelf) {
            eprintln!("não foi possível salvar a prateleira: {err}");
        }
        shelf.list()
    }

    pub fn list(&self) -> Vec<ShelfItem> {
        self.shelf.lock().map(|s| s.list()).unwrap_or_default()
    }

    pub fn path_at(&self, index: usize) -> Option<PathBuf> {
        self.shelf
            .lock()
            .ok()
            .and_then(|s| s.get(index).map(Path::to_path_buf))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn p(s: &str) -> PathBuf {
        PathBuf::from(s)
    }

    #[test]
    fn dropped_files_go_on_top_in_drop_order() {
        let mut s = Shelf::default();
        s.add(&[p(r"C:\a.txt")]);
        s.add(&[p(r"C:\b.txt"), p(r"C:\c.txt")]);
        let names: Vec<_> = s.list().into_iter().map(|i| i.name).collect();
        assert_eq!(names, ["b.txt", "c.txt", "a.txt"]);
    }

    #[test]
    fn dropping_a_file_again_moves_it_to_the_top() {
        let mut s = Shelf::default();
        s.add(&[p(r"C:\a.txt"), p(r"C:\b.txt")]);
        s.add(&[p(r"C:\b.txt")]);
        let names: Vec<_> = s.list().into_iter().map(|i| i.name).collect();
        assert_eq!(names, ["b.txt", "a.txt"]);
    }

    #[test]
    fn keeps_at_most_max_items() {
        let mut s = Shelf::default();
        let many: Vec<_> = (0..MAX_ITEMS + 5)
            .map(|i| p(&format!(r"C:\{i}.txt")))
            .collect();
        s.add(&many);
        assert_eq!(s.list().len(), MAX_ITEMS);
    }

    #[test]
    fn remove_get_and_clear() {
        let mut s = Shelf::default();
        s.add(&[p(r"C:\a.txt"), p(r"C:\b.txt")]);
        assert_eq!(s.get(1), Some(Path::new(r"C:\b.txt")));
        assert!(s.remove(0));
        assert!(!s.remove(9));
        assert_eq!(s.get(0), Some(Path::new(r"C:\b.txt")));
        s.clear();
        assert!(s.list().is_empty());
        assert!(!s.add(&[]));
    }

    #[test]
    fn items_report_whether_the_file_still_exists() {
        let dir = std::env::temp_dir();
        let mut s = Shelf::default();
        s.add(&[dir.clone(), p(r"C:\nao\existe\mais.txt")]);
        let list = s.list();
        assert!(list[0].exists && list[0].is_dir);
        assert!(!list[1].exists);
        assert_eq!(list[1].name, "mais.txt");
    }

    #[test]
    fn save_and_load_round_trip_and_bad_files_fall_back() {
        let dir = std::env::temp_dir().join(format!("win-island-shelf-{}", std::process::id()));
        let file = dir.join(FILE_NAME);
        let mut s = Shelf::default();
        s.add(&[p(r"C:\a.txt")]);
        save(&file, &s).unwrap();
        assert_eq!(load(&file), s);
        std::fs::write(&file, "isto não é json").unwrap();
        assert_eq!(load(&file), Shelf::default());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
