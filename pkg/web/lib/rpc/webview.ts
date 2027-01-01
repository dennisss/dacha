import { StreamingResponseState, Status } from "pkg/web/lib/rpc";
import { ChannelMessageBased } from "./message";
import { configure_message_handler_webview, post_message_webview } from "../webview";

let INSTANCE = null;

// NOTE: Exactly one instance of this should exist so use ChannelWebView.global() to get it.
export class ChannelWebView {
    static global() {
        if (!INSTANCE) {
            INSTANCE = new ChannelWebView();
        }

        return INSTANCE;
    }

    _base: ChannelMessageBased;

    constructor() {
        this._base = new ChannelMessageBased(post_message_webview);
        configure_message_handler_webview(this._base.handle_message);
    }

    call_streaming(
        service_name: String,
        method_name: String,
        request: any,
        state: StreamingResponseState,
        abort_signal: AbortSignal
    ) {
        return this._base.call_streaming(service_name, method_name, request, state, abort_signal);
    }
}