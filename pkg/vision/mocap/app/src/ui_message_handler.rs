use common::errors::*;
use webview::WebViewHandle;
use reflection::ParseFrom;


#[derive(Parseable, Debug)]
struct UiMessage {
    start_drag: Option<bool>,
    close: Option<bool>,
    toggle_maximize: Option<bool>,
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

    Ok(())
}