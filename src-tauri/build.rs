fn main() {
    // O Tauri embute o manifesto do Windows só nos binários do app. O executável do
    // `cargo test` ficaria sem ele e pode nem abrir (STATUS_ENTRYPOINT_NOT_FOUND): o código
    // de diálogos do Tauri importa `TaskDialogIndirect`, que só existe no comctl32 v6, e é o
    // manifesto que pede essa versão. Por isso desligamos o manifesto automático e embutimos
    // o mesmo conteúdo em todos os artefatos (app e testes).
    let windows = tauri_build::WindowsAttributes::new_without_app_manifest();
    tauri_build::try_build(tauri_build::Attributes::new().windows_attributes(windows))
        .expect("falha no build do Tauri");

    println!("cargo:rerun-if-changed=app-manifest.rc");
    println!("cargo:rerun-if-changed=windows-app-manifest.xml");
    embed_resource::compile_for_everything("app-manifest.rc", embed_resource::NONE)
        .manifest_required()
        .expect("falha ao embutir o manifesto do Windows");
}
