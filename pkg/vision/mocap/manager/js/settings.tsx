import React from "react";
import { Title } from "pkg/web/lib/title";
import { Navbar, NAVBAR_HEIGHT } from "./navbar";
import { Card, CardBody } from "pkg/cnc/monitor/js/card";
import { Button } from "pkg/web/lib/button";
import { round_nested_digits } from "pkg/web/lib/formatting";
import { MocapPageContext } from "./context";
import { PropertiesTable } from "pkg/cnc/monitor/js/properties_table";

// TODO: Continously fetch the manager status across all pages.

export interface SettingsPageProps {
    context: MocapPageContext,
}

interface SettingsPageState {
    status: any,
}

export class SettingsPage extends React.Component<SettingsPageProps, SettingsPageState> {

    state = {
        status: null,

    }

    constructor(props: SettingsPageProps) {
        super(props);
    }

    _render_rpc_card() {
        // TODO: Must also show the config.

        let make_button = (name, onClick, disabled) => {
            return <Button preset="outline-primary" onClick={onClick} style={{ marginRight: 10 }} disabled={disabled}>{name}</Button>
        };


        let config = this.props.context.app.status.config.aux_rpc_server;
        let status = this.props.context.app.status.aux_rpc_server;

        let settings = [
            {
                name: 'Autostart',
                value: (
                    <input className="form-check-input" type="checkbox" checked={config.autostart || false} onChange={(e) => {
                        let v = e.target.checked;
                        this.props.context.app.patch_config({ aux_rpc_server: { autostart: v } });
                    }} />
                )
            },
            {
                name: 'Port',
                value: (
                    <input className="form-control" type="number" min={1000} max={60000} style={{ width: 200 }} value={config.port} onChange={(e) => {
                        this.props.context.app.patch_config({ aux_rpc_server: { port: e.target.value * 1 } });
                    }} />
                )
            },
        ]

        return (
            <Card header="RPC Server" style={{ marginBottom: 10 }}>
                <CardBody>
                    <div style={{ marginBottom: 20 }}>
                        {make_button('Start', (done) => this.props.context.execute({ start_aux_rpc_server: true }, done), status.running)}
                        {make_button('Stop', (done) => this.props.context.execute({ stop_aux_rpc_server: true }, done), !status.running)}
                    </div>

                    <div style={{ marginBottom: 20 }}>
                        <b>Status</b>
                        {this._render_object_table(status)}
                    </div>

                    <div>
                        <b>Settings</b>

                        <PropertiesTable style={{ verticalAlign: 'baseline' }} properties={settings} />

                    </div>

                </CardBody>
            </Card>
        );
    }

    // TODO: Dedup me.
    _render_object_table(obj) {
        return (
            <div style={{ padding: '0 8px' }}>
                <table className="table" style={{ margin: 0 }}>
                    <tbody>
                        {Object.keys(obj).map((key) => {
                            return (
                                <tr key={key}>
                                    <td style={{ width: 1, whiteSpace: 'nowrap' }}>{key}</td>
                                    <td>{JSON.stringify(round_nested_digits(obj[key], 2))}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    }

    render() {
        // TODO: Make the body 'position: fixed' (probably just have this always happen).

        return (
            <div>
                <Title value="Mocap | Settings" />
                <Navbar />

                <div className="container" style={{ marginTop: 20 }}>
                    {this._render_rpc_card()}
                </div>

            </div>
        );
    }
};
