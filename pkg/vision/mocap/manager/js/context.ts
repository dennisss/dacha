import { NotificationStore, Notification } from "pkg/web/lib/notifications";
import { Channel } from "pkg/web/lib/rpc";
import { merge } from "pkg/web/lib/utils";
import { UiMessageChannel } from "./ui_message";

export class MocapPageContext {

    app: MocapAppContext;

    // Per-page channel which cancels all RPCs associated with the page if we navigate away.
    channel: Channel;

    constructor(app: MocapAppContext, channel: Channel) {
        this.app = app;
        this.channel = channel;
    }

    // NOTE: All calls to Execute should go through this.
    execute = async (req, done: any = null) => {
        try {
            // Ensure config changes are applied before executing stuff that may depend on it.
            await this.app._do_patch_config();

            let res = await this.channel.call('mocap.Manager', 'Execute', req);
            if (!res.status.ok()) {
                throw res.status.toString();
            }

            // Refetch status immediately incase the command mutates it.
            await this.app._get_status_once();

        } catch (e) {
            this.app._notifications.add({
                text: 'Command failed: ' + e,
                preset: 'danger',
                cancellable: true
            });
        } finally {
            if (done) {
                done()
            }
        }
    }

}




// Shared context across all the pages in the web app.
export class MocapAppContext {

    channel: Channel;

    ui_message: UiMessageChannel = new UiMessageChannel();

    // MocapManagerStatus
    status: any;

    _status_callback: any;
    _status_failure_notification: Notification | null = null;

    _notifications: NotificationStore = new NotificationStore();

    constructor(status_callback: any) {
        this.channel = new Channel('/rpc');
        this._status_callback = status_callback;
        this._get_status();
    }

    _get_status = async () => {
        if (this.channel.aborted()) {
            return;
        }

        try {
            await this._get_status_once();
        } catch (e) {
            let notif_data = {
                text: 'Failed to get status: ' + e,
                preset: 'danger',
                cancellable: false
            };

            if (!this._status_failure_notification) {
                this._status_failure_notification = this._notifications.add(notif_data);
            } else {
                this._status_failure_notification.update(notif_data);
            }
        }

        setTimeout(this._get_status, 2000);
    }

    async _get_status_once() {
        let res = await this.channel.call('mocap.Manager', 'Status', {});
        if (!res.status.ok()) {
            throw res.status.toString();
        }

        if (this._status_failure_notification) {
            this._status_failure_notification.remove();
            this._status_failure_notification = null;
        }

        let new_status = res.responses[0];

        if (this._have_pending_config_patch) {
            new_status.config = this.status.config;
        }

        this.status = new_status;
        this._status_callback();
    }

    // A patch that still needs to be applied 
    _pending_config_patch = {};
    // If true, _pending_config_patch is not empty. 
    _have_pending_config_patch: boolean = false;

    _pending_config_flush_timeout: any = null;

    _update_running: boolean = false;
    _update_done_callbacks = [];

    patch_config = async (diff, immediate = false) => {
        this.status.config = merge(this.status.config, diff);
        this._pending_config_patch = merge(this._pending_config_patch, diff);
        this._have_pending_config_patch = true;

        // Update UI.
        this._status_callback();

        if (immediate) {
            this._do_patch_config();
        } else if (!this._pending_config_flush_timeout) {
            this._pending_config_flush_timeout = setTimeout(() => this._do_patch_config(), 500);
        }
    }

    _do_patch_config = async () => {
        if (this._pending_config_flush_timeout) {
            clearTimeout(this._pending_config_flush_timeout);
        }
        this._pending_config_flush_timeout = null;

        if (this._update_running) {
            await new Promise((res, rej) => {
                this._update_done_callbacks.push(res);
            });
        }

        if (!this._have_pending_config_patch) {
            return;
        }

        this._update_running = true;

        let patch = this._pending_config_patch;
        this._pending_config_patch = {};
        this._have_pending_config_patch = false;

        try {
            let res = await this.channel.call('mocap.Manager', 'Execute', {
                patch_config: { config: patch }
            });

            if (!res.status.ok()) {
                throw res.status.toString();
            }

        } catch (e) {
            console.error(e);
            // TODO: Notification
        }

        this._update_running = false;

        // Update again if there are no changes
        // TODO: Debounce this.
        if (this._have_pending_config_patch) {
            // TODO: Run this after a timeout?
            await this._do_patch_config();
        } else {
            this._update_done_callbacks.map((c) => c());
            this._update_done_callbacks = [];
        }
    }
}
