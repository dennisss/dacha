import React from "react";
import ReactDOM from "react-dom";
import { PathParams, Router, RouterComponent } from "pkg/web/lib/router";
import { PagedApp } from "pkg/web/lib/page";
import { CamerasPage } from "./cameras";
import { WorldPage } from "./world";
import { CheckerboardPage } from "./checkerboard";
import { SettingsPage } from "./settings";
import { Channel } from "pkg/web/lib/rpc";
import { NotificationsComponent, NotificationStore } from "pkg/web/lib/notifications";
import { MocapAppContext, MocapPageContext } from "./context";
import { ModalContainerComponent } from "pkg/web/lib/modal";

// TODO: Currently there are a lot of per-page timers/periodic RPCs which need to get cancelled when the page changes.

const ROUTES = [
    {
        path: '/ui/cameras',
        default: true,
        render: (path: string, params: PathParams, context: MocapPageContext) => {
            return <CamerasPage context={context} />;
        }
    },
    {
        path: '/ui/world',
        render: (path: string, params: PathParams, context: MocapPageContext) => {
            return <WorldPage context={context} />;
        }
    },
    {
        path: '/ui/settings',
        render: (path: string, params: PathParams, context: MocapPageContext) => {
            return <SettingsPage context={context} />;
        }
    },
    {
        path: '/ui/checkerboard',
        render: (path: string, params: PathParams, context: MocapPageContext) => {
            return <CheckerboardPage context={context} />;
        }
    },
]

// This is similar to the PagedApp except we're going to just use a single RPC and
// notifications context across the app
class MocapApp extends React.Component {
    _context: MocapAppContext;
    _router: Router;

    constructor(props) {
        super(props);

        this._context = new MocapAppContext(() => this.forceUpdate());

        let routes = ROUTES.map((route) => {
            let inner_render = route.render;
            route.render = (path, params) => {
                return <MocapPageComponent key={path} context={this._context} render={(context) => inner_render(path, params, context)} />
            }

            return route;
        })

        this._router = new Router(routes);
    }

    render() {
        let inner = undefined;
        if (this._context.status) {
            inner = <RouterComponent router={this._router} />;
        }

        return (
            <div className="app-outer">
                <NotificationsComponent notifications={this._context._notifications} />
                {inner}
                <ModalContainerComponent />
            </div>
        );
    }

}


interface MocapPageComponentProps {
    render: (context: MocapPageContext) => React.ReactNode
    context: MocapAppContext;
    key: string
}

// NOTE: This must be used along with a 'key' to ensure that it is unmounted on route changes.
class MocapPageComponent extends React.Component<MocapPageComponentProps> {

    _abort_controller: AbortController;
    _context: MocapPageContext;

    constructor(props: MocapPageComponentProps) {
        super(props);

        // TODO: Derive a channel from the app context's one.
        let channel = new Channel('/rpc');

        this._abort_controller = new AbortController();
        channel.add_abort_signal(this._abort_controller.signal);

        this._context = new MocapPageContext(this.props.context, channel);
    }

    componentWillUnmount(): void {
        this._abort_controller.abort();
    }

    render() {
        return (
            <div className="app-page">
                {(this.props.render)(this._context)}
            </div>
        );
    }
}


let node = document.getElementById("app-root");
ReactDOM.render(<MocapApp />, node)
