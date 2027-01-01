

export function configure_message_handler_webview(handler) {
    if (window.__on_message) {
        throw new Error('Duplicate webview message handlers being created');
    }

    window.__on_message = handler;
}

export function post_message_webview(msg) {
    let payload = JSON.stringify(msg);

    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.ipc) {
        window.webkit.messageHandlers.ipc.postMessage(payload);
    } else if (window.chrome && window.chrome.webview && window.chrome.webview.postMessage) {
        window.chrome.webview.postMessage(payload);
    } else {
        throw new Error("Unable to find webview postMessage implementation");
    }
}