import { configure_message_handler_webview, post_message_webview } from "pkg/web/lib/webview";

export class UiMessageChannel {

    _last_id = 0;
    _callbacks = {};

    constructor() {
        configure_message_handler_webview(this._handle_message);
    }

    _handle_message = (raw_msg) => {
        let msg = JSON.parse(raw_msg);
        (this._callbacks[msg.id])(msg);
    }

    async open_file_dialog(options) {
        let id = this._last_id + 1;
        this._last_id = id;

        let promise = new Promise((res, rej) => {
            this._callbacks[id] = res;
        })

        post_message_webview({
            id,
            open_file_dialog: options
        });

        let res = await promise;

        return res.path;
    }
}
