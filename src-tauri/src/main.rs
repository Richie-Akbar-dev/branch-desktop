// Mencegah jendela konsol hitam muncul di sebelah aplikasi pada build rilis.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    branch_lib::run()
}
