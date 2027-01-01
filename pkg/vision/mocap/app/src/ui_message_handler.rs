use common::errors::*;
use webview::{WebViewHandle, FileDialogOptions};
use reflection::ParseFrom;


#[derive(Parseable, Debug, Default)]
struct UiMessage {
    id: Option<u32>,
    start_drag: Option<bool>,
    close: Option<bool>,
    toggle_maximize: Option<bool>,
    path: Option<String>,
    open_file_dialog: Option<FileDialogOptions>,
}

pub fn handle_ui_message(handle: WebViewHandle, message_data: String) {

    if let Err(e) = handle_ui_message_inner(handle, message_data) {
        eprintln!("[handle_ui_message] {}", e);
    }

}

fn handle_ui_message_inner(handle: WebViewHandle, message_data: String) -> Result<()> {
    let message_json = json::parse(&message_data)?;
    let message = UiMessage::parse_from(json::ValueParser::new(&message_json))?;

    if message.start_drag == Some(true) {
        handle.start_drag();
    }

    if message.close == Some(true) {
        handle.close();
    }

    if message.toggle_maximize == Some(true) {
        handle.toggle_maximize();
    }

    if let Some(options) = message.open_file_dialog {
        let path = match handle.open_file_dialog(&options) {
            Ok(Some(v)) => {
                Some(v)
            }
            _ => None
        };

        let mut res = UiMessage::default();
        res.id = message.id;
        res.path = path;

        let res_data = json::stringify(&res)?;

        handle.post_message(&res_data)?;
    }

    Ok(())
}