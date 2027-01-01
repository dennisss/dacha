import React from "react";
import { NavbarBase, NavbarLinkOptions } from "pkg/web/lib/navbar";
import { DARK_MODE } from "pkg/web/lib/dark";
import { post_message_webview } from "pkg/web/lib/webview";

export const NAVBAR_HEIGHT = 56;

export class Navbar extends React.Component<{ extraLink?: NavbarLinkOptions, togglerClick?: any, togglerActive?: any }> {
    _drag_start = null;

    render() {
        let links: NavbarLinkOptions[] = [
            { name: "Cameras", to: "/ui/cameras" },
            { name: "World", to: "/ui/world" },
            { name: "Settings", to: "/ui/settings" },
        ];

        let extra_link = this.props.extraLink;
        if (extra_link) {
            links.splice(0, 0, {
                ...extra_link,
                right_divider: true
            });
        }

        return (
            <NavbarBase
                dark={DARK_MODE.get()}
                fullWidth={true}
                title="Mocap"
                links={links}
                togglerClick={this.props.togglerClick}
                togglerActive={this.props.togglerActive}
                onMouseDown={(e) => {
                    // We only invoke 'start_drag' in the OS after the mouse has moved a few pixels.
                    // otherwise we can't detect double click.

                    if (e.button === 0 && !e.target.closest('button, a, input')) {
                        this._drag_start = { x: e.screenX, y: e.screenY };
                    }
                }}
                onMouseMove={(e) => {
                    if (!this._drag_start) {
                        return;
                    }

                    if (Math.hypot(e.screenX - this._drag_start.x, e.screenY - this._drag_start.y) >= 4) {
                        this._drag_start = null;
                        post_message_webview({ start_drag: true });
                    }
                }}
                onMouseUp={(e) => {
                    this._drag_start = null;
                }}
                onDoubleClick={(e) => {
                    post_message_webview({ toggle_maximize: true })
                }}
                onClose={(e) => {
                    post_message_webview({ close: true })
                }}
            />
        );
    }
};
