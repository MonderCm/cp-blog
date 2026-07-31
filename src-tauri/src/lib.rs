use tauri_plugin_sql::{Migration, MigrationKind};

const DATABASE_URL: &str = "sqlite:oj-helper.db";

fn database_migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "initial_local_schema",
        sql: include_str!("../../src/infrastructure/database/migrations/001_initial.sql"),
        kind: MigrationKind::Up,
    }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DATABASE_URL, database_migrations())
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running OJ Helper");
}
