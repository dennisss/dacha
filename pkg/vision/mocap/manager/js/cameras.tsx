import React from "react";
import { Router } from "pkg/web/lib/router";
import { PageContext } from "pkg/web/lib/page";
import { Title } from "pkg/web/lib/title";
import { Navbar, NAVBAR_HEIGHT } from "./navbar";
import { compare_values, deep_copy } from "pkg/web/lib/utils";
import { Button } from "pkg/web/lib/button";
import { Card, CardBody } from "pkg/cnc/monitor/js/card";
import { round_digits, round_nested_digits } from "pkg/web/lib/formatting";
import { MocapCameraControls } from "../../camera/js/controls";
import { camera_orientation } from "../../camera/js/orientation";
import { entity_id_to_string } from "./utils";
import { PropertiesTable } from "pkg/cnc/monitor/js/properties_table";
import { DARK_MODE } from "pkg/web/lib/dark";
import { FrameViewer } from "./frame_viewer";

export interface CamerasPageProps {
    context: PageContext,
}

interface CamerasPageState {
    status: any,
    blobs: any,
}

export class CamerasPage extends React.Component<CamerasPageProps, CamerasPageState> {

    state = {
        status: null,
        blobs: null,
        pending_config: null,

        show_blobs: true,
        show_grayscale: false,
        show_fullscreen: false,
        show_crosshair: false,

        show_wand_details: false,
    }

    constructor(props: CamerasPageProps) {
        super(props);
        this._get_status();
        this._read_blobs();
    }

    _get_status = async () => {
        if (this.props.context.channel.aborted()) {
            return;
        }

        try {
            await this._get_status_once();
        } catch (e) {
            console.error(e);
        }

        setTimeout(this._get_status, 2000);
    }

    async _get_status_once() {
        let res = await this.props.context.channel.call('mocap.Manager', 'Status', {});
        if (!res.status.ok()) {
            throw res.status.toString();
        }

        this.setState({ status: res.responses[0] });
    }

    _read_blobs = async () => {

        // TODO: Retry everything with exponential backoff.

        // TODO: If we disable all cameras, this should ideally emit some empty frames to update the UI appropriately.
        let res = this.props.context.channel.call_streaming('mocap.Manager', 'ReadBlobs', {
            // TODO: Maybe constantly increase or make configurable so that the UI looks smoother when debugging.
            max_rate: 10
        });
        // TODO: Check the response status.

        while (true) {
            let msg = await res.recv();
            if (!msg) {
                // TODO: This is an error
                return;
            }

            // console.log('BLOBS', msg);

            this.setState({ blobs: msg });
        }
    }

    _execute = async (req, done) => {

        try {
            let res = await this.props.context.channel.call('mocap.Manager', 'Execute', req);
            if (!res.status.ok()) {
                throw res.status.toString();
            }

            await this._get_status_once();

        } finally {
            done()
        }
    }

    _render_camera_status_row(camera) {
        let ptp_error = '?';
        let ptp_age = 1000;

        let pps_error = '?';
        let pps_age = 1000;

        // TODO: Also want to highlight any error values that are too large (not just based on age)e

        function format_small_time(v) {
            let v_abs = Math.abs(v);

            if (v_abs >= 1) {
                return round_digits(v, 2) + 's';
            }

            if (v_abs >= 0.0001) {
                return round_digits(v * 1000, 2) + 'ms';
            }

            if (v_abs >= (1 / 10000000)) {
                return round_digits(v * 1000000, 2) + 'us';
            }

            return round_digits(v * 1000000000, 2) + 'ns';

        }

        function color_format(value, age) {
            let color = null;
            if (age > 5) {
                color = 'orange';
            }
            if (age > 10) {
                color = 'red';
            }

            return <span style={{ color }}>{value}</span>
        }

        if (camera.synced) {
            if (camera.ptp_status.basic_client && camera.ptp_status.basic_client.got_sync) {
                // Leader
                ptp_age = (camera.last_sync_age || 0) + (camera.ptp_status.basic_client.last_sync_age || 0);
                ptp_error = (
                    <b style={{ fontStyle: 'italic' }}>
                        {format_small_time(camera.ptp_status.basic_client.last_leader_error || 0)}
                    </b>
                );
            } else if (camera.ptp_status.follower && camera.ptp_status.follower.got_sync) {
                ptp_age = (camera.last_sync_age || 0) + (camera.ptp_status.follower.last_sync_age || 0);
                ptp_error = format_small_time(camera.ptp_status.follower.last_leader_error || 0);
            }

            if (camera.camera_status.pps_divider_telemetry) {
                pps_age = (camera.last_sync_age || 0); // TODO: Setup a telemetry age
                pps_error = format_small_time(camera.camera_status.pps_divider_telemetry.prediction_error || 0);
            }
        }

        let active = camera.active || false;

        // TODO: Ideally these all updated less frequently and maybe only contained P99 numbers.
        // We also want to make sure this detects one off flakiness rather than reporting the currnet state.
        let latency = (
            <span style={{ color: 'red' }}>-</span>
        );
        if (this.state.blobs) {
            (this.state.blobs.cameras || []).map((c) => {
                if (c.camera_id == camera.id) {
                    latency = (c.latency || '0') * 1;
                    latency = latency / 1000000000;
                    latency = format_small_time(latency);
                }
            });
        }

        let angle = '';
        if (camera.camera_status) {
            let o = camera_orientation(camera.camera_status);
            angle = <span>{o.horizon_angle}&deg;</span>;
        }

        // Slower than gigabit links add enough latency to exceed the PTP follower's
        // max_network_rtt (10us by default), so time sync stops working.
        let link_warning = null;
        let link_speed = (camera.link_speed_mbps || 0) * 1;
        if (link_speed > 0 && link_speed < 1000) {
            link_warning = (
                <span className="material-symbols-fill"
                    style={{ color: 'red', marginLeft: 4, verticalAlign: 'middle', fontSize: '1.1em', lineHeight: 1, cursor: 'help' }}
                    title={`The ethernet cable to this camera only works at ${link_speed} Mbps.`}>
                    warning
                </span>
            );
        }

        let config = {};
        (this.state.status.config.per_camera || []).map((c) => {
            if (c.camera_id == camera.id) {
                config = c;
            }
        })

        return (
            <tr key={camera.id} className={active ? 'table-active' : ''} style={{ cursor: "pointer" }}

                onClick={async () => {
                    // TODO: Error monitoring.
                    await this.props.context.channel.call('mocap.Manager', 'Execute', {
                        select_camera: (active ? 0 : camera.id)
                    });
                    this._get_status_once()
                }}
            >
                <td>
                    <input className="form-check-input" checked={config.enabled ? true : false} type="checkbox"
                        onChange={() => {
                            this._execute({
                                set_camera_enabled: {
                                    camera_id: camera.id,
                                    enabled: !config.enabled
                                }
                            }, () => { });
                        }}
                        onClick={(e) => {
                            e.stopPropagation();
                        }}
                    />
                </td>
                <td>
                    {entity_id_to_string(camera.id)}
                    {link_warning}
                </td>
                <td>{color_format(ptp_error, ptp_age)}</td>
                <td>{color_format(pps_error, pps_age)}</td>
                <td>{latency}</td>
                <td>{angle}</td>
                <td><span className="material-symbols-fill">{config.intrinsics ? 'check' : 'error'}</span></td>
                <td><span className="material-symbols-fill">{config.extrinsics ? 'check' : 'error'}</span></td>
            </tr>
        )
    }

    // TODO: Need a visual indicator of updating in progress and when it errors out
    _pending_update: boolean = false;
    _start_update = async (immediate = false) => {
        if (this._pending_update) {
            return;
        }

        this._pending_update = true;

        if (!immediate) {
            await new Promise((res, rej) => {
                setTimeout(() => {
                    res()
                }, 500);
            });
        }

        let data = deep_copy(this.state.pending_config);

        try {
            let res = await this.props.context.channel.call('mocap.Manager', 'Execute', {
                configure_cameras: { config: data },
            });
            if (!res.status.ok()) {
                throw res.status.toString();
            }

            await this._get_status_once();

        } finally {
            this._pending_update = false;

            if (JSON.stringify(data) != JSON.stringify(this.state.pending_config)) {
                this._start_update();
            } else {
                this.setState({ pending_config: null });
            }
        }
    }

    _render_blob_views() {
        let status = this.state.status;

        let frame_text = 'Frame: ?';
        if (this.state.blobs) {
            frame_text = 'Frame: ' + this.state.blobs.frame_timestamp;

            let frame_cams = (this.state.blobs.cameras || []).length;
            let total_nums = (status.cameras || []).length;

            frame_text += ' | ' + frame_cams + ' / ' + total_nums + ' cameras'
        }

        let border_color = DARK_MODE.get() ? '#444' : '#ccc';

        let render_checkbox = (text, state_key, enabled) => {

            return (
                <div style={{ display: 'inline-block', padding: '5px 10px', cursor: (enabled ? 'pointer' : null) }} onClick={(e) => {
                    let s = {};
                    s[state_key] = !this.state[state_key];
                    this.setState(s);
                }}
                    onMouseDown={(e) => {
                        // Prevent text selection.
                        e.preventDefault();
                    }}
                >
                    <input className="form-check-input" type="checkbox" disabled={!enabled} onChange={() => { }} checked={this.state[state_key]} style={{ verticalAlign: -2 }} /> {text}
                </div>

            );
        }

        let active_camera = null;
        (status.cameras || []).map((c) => {
            if (c.active) {
                active_camera = c;
            }
        });


        let num_enabled = 0;
        (status.cameras || []).map((camera) => {
            let config = {};
            (status.config.per_camera || []).map((c) => {
                if (c.camera_id == camera.id) {
                    config = c;
                }
            });

            if (config.enabled) {
                num_enabled += 1;
            }
        });


        return (
            <div>
                <div style={{ fontFamily: "Noto Sans Mono", marginBottom: 10, fontSize: 12 }}>
                    {frame_text}

                    <div style={{ float: 'right' }}>
                        {render_checkbox('Blobs', 'show_blobs', true)}
                        {render_checkbox('Grayscale', 'show_grayscale', true)}
                        {render_checkbox('Fullscreen', 'show_fullscreen', true)}
                        {render_checkbox('Aim', 'show_crosshair', true)}
                    </div>
                </div>

                <div style={{ marginBottom: 10, marginLeft: -5, marginRight: -5 }}>
                    {(status.cameras || []).map((camera) => {
                        if (!status.groups) {
                            return null;
                        }

                        let config = {};
                        (status.config.per_camera || []).map((c) => {
                            if (c.camera_id == camera.id) {
                                config = c;
                            }
                        });

                        if (!config.enabled) {
                            return null;
                        }


                        let active = camera.active || false;

                        let group = status.groups[0];


                        let blobs = null;
                        if (this.state.blobs) {
                            (this.state.blobs.cameras || []).map((c) => {
                                if (c.camera_id == camera.id) {
                                    blobs = c;
                                }
                            });
                        }

                        let upside_down = false;
                        let angle = 0;

                        let flip_x = false;
                        let flip_y = false;

                        if (camera.camera_status) {
                            let o = camera_orientation(camera.camera_status);
                            upside_down = o.upside_down;
                            angle = o.horizon_angle;

                            if (o.upside_down) {
                                flip_y = true;
                            } else {
                                flip_x = true;
                            }
                        }

                        let points = [];
                        if (blobs && this.state.show_blobs) {
                            points = blobs.results.blobs || [];
                        }


                        let image_source = undefined;
                        if (this.state.show_grayscale) {
                            image_source = { camera_id: camera.id };
                        }

                        // TODO: Integrate the loading opacity change into the FrameViewer since that has a separate one for image loading.
                        return (
                            <div key={camera.id}
                                style={{
                                    opacity: (blobs !== null ? 1 : 0.5),
                                    cursor: 'pointer',
                                    width: (active && this.state.show_fullscreen ? '100%' : (num_enabled < 5 ? '50%' : '33.333%')),
                                    display: (!active && active_camera && this.state.show_fullscreen ? 'none' : 'inline-block'),
                                    padding: 5,
                                    fontFamily: "Noto Sans Mono"
                                }}
                                onClick={async () => {
                                    // TODO: Error monitoring.
                                    await this.props.context.channel.call('mocap.Manager', 'Execute', {
                                        select_camera: (active ? 0 : camera.id)
                                    });
                                    this._get_status_once()
                                }}
                            >
                                <div style={{
                                    border: ('1px solid ' + (active ? '#08f' : border_color)),
                                    borderRadius: 5,
                                    overflow: 'hidden',
                                    boxShadow: (active ? '0px 0px 10px #08f' : '')
                                }}>
                                    <FrameViewer image_source={image_source} points={points} flipX={flip_x} flipY={flip_y} controls_enabled={active} show_crosshair={this.state.show_crosshair} channel={this.props.context.channel} />
                                </div>
                            </div>
                        );
                    })}
                </div>

            </div>

        );


    }

    _render_blob_summary_card() {

        let num_blobs = 0;
        let radius_sum = 0;

        if (this.state.blobs) {
            (this.state.blobs.cameras || []).map((c) => {
                (c.results.blobs || []).map((b) => {
                    num_blobs += 1;
                    radius_sum += (b.radius_a + b.radius_b) / 2.0;
                })
            });

            radius_sum /= num_blobs;
        }


        return (
            <Card header="Blobs Summary" style={{ marginBottom: 10 }}>
                <div>
                    {this._render_object_table({
                        '# Blobs': num_blobs,
                        'Average Radius': radius_sum
                    })}
                </div>
            </Card>
        );
    }

    _render_blob_list() {
        let status = this.state.status;

        let active_camera = null;
        (status.cameras || []).map((c) => {
            if (c.active) {
                active_camera = c;
            }
        })

        if (!active_camera) {
            return this._render_blob_summary_card();
        }

        let rows = [];
        if (this.state.blobs) {
            let blobs = null;

            (this.state.blobs.cameras || []).map((c) => {
                if (c.camera_id == active_camera.id) {
                    blobs = c;
                }
            });

            if (blobs) {
                rows = (blobs.results.blobs || []).map((b, i) => {
                    return (
                        <tr key={i}>
                            <td>{round_digits(b.x, 2)}</td>
                            <td>{round_digits(b.y, 2)}</td>
                            <td>{round_digits(b.radius_a, 2)}</td>
                            <td>{round_digits(b.radius_b, 2)}</td>
                        </tr>
                    );
                })
            }
        }

        let header = (
            <div>
                Active Camera Blobs
                <span style={{ float: 'right' }}>({rows.length} total)</span>
            </div>
        );

        return (
            <Card header={header} style={{ marginBottom: 10 }}>
                <div style={{ padding: '0 8px' }}>
                    <table className="table table-hover" style={{ verticalAlign: "baseline", fontFamily: "Noto Sans Mono" }}>
                        <thead>
                            <tr>
                                <th style={{ width: '25%' }}>X</th>
                                <th style={{ width: '25%' }}>Y</th>
                                <th style={{ width: '25%' }}>Radius A</th>
                                <th style={{ width: '25%' }}>Radius B</th>
                            </tr>
                        </thead>
                        <tbody style={{ fontSize: '0.9em' }}>
                            {rows}
                        </tbody>
                    </table>
                </div>

            </Card>


        );
    }

    _render_controls() {

        let status = this.state.status;
        if (!status.groups) {
            return;
        }

        let group = status.groups[0];

        if (!group.config || !group.camera_controls) {
            return null;
        }

        let config = group.config;
        if (this.state.pending_config) {
            config = this.state.pending_config;
        }

        return (
            <MocapCameraControls config={config} camera_controls={group.camera_controls} onChange={(config) => {
                this.setState({ pending_config: config }, () => {
                    this._start_update();
                })
            }} />
        );
    }

    _render_intrinsics_card() {
        let status = this.state.status;

        let active_camera = null;
        (status.cameras || []).map((c) => {
            if (c.active) {
                active_camera = c;
            }
        })

        if (!active_camera) {
            return;
        }

        let config = {};
        (status.config.per_camera || []).map((c) => {
            if (c.camera_id == active_camera.id) {
                config = c;
            }
        })

        let have_good_factory = (
            active_camera.camera_status && active_camera.camera_status.hardware_config && JSON.stringify(active_camera.camera_status.hardware_config.factory_intrinsics) == JSON.stringify(config.intrinsics)
        );

        return (
            <Card header="Intrinsics" style={{ marginBottom: 10 }}>
                <div>
                    {config.intrinsics ? (
                        this._render_object_table(config.intrinsics)
                    ) : (
                        <CardBody>Not calibrated yet</CardBody>
                    )}
                </div>
                <CardBody>
                    <Button preset="outline-primary" onClick={(done) => {
                        this._execute({
                            start_checkerboard_calibration: { camera_id: active_camera.id }
                        }, done)
                    }}>
                        Start Checkerboard Calibration
                    </Button>
                    <Button style={{ marginLeft: 10 }} preset="outline-primary" disabled={!config.intrinsics || have_good_factory} onClick={(done) => {
                        this._execute({
                            save_factory_intrinsics: { camera_id: active_camera.id }
                        }, done)
                    }}>
                        {have_good_factory ? 'Intrinsics match factory calibration' : 'Store Factory Calibration'}
                    </Button>

                </CardBody>
            </Card>
        )
    }

    _render_extrinsics_card() {
        let status = this.state.status;

        let active_camera = null;
        (status.cameras || []).map((c) => {
            if (c.active) {
                active_camera = c;
            }
        })

        if (!active_camera) {
            return;
        }

        let config = {};
        (status.config.per_camera || []).map((c) => {
            if (c.camera_id == active_camera.id) {
                config = c;
            }
        })

        return (
            <Card header="Extrinsics" style={{ marginBottom: 10 }}>
                <div>
                    {config.extrinsics ? (
                        this._render_object_table(config.extrinsics)
                    ) : (
                        <CardBody>Not calibrated yet</CardBody>
                    )}
                </div>
            </Card>
        )

    }

    _render_networking_card() {
        let status = this.state.status;

        return (
            <Card header="Networking" style={{ marginBottom: 10 }}>
                {this._render_object_table(status.networking)}
            </Card>
        );
    }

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

    _render_wanding_card() {

        function make_button(text, disabled, on_click) {
            return (
                // NOTE: Flex so that the 5 buttons wrap as a whole instead of breaking their labels.
                <div style={{ flex: '1 0 auto' }}>
                    <Button preset='outline-primary' disabled={disabled} style={{ width: '100%', whiteSpace: 'nowrap', padding: '6px 8px', opacity: (disabled ? 0.5 : 1) }} onClick={on_click}>{text}</Button>
                </div>
            )
        }

        let status = this.state.status;

        let is_calibrating = false;

        let stats = null;
        let results = null;
        let have_results = false;
        let have_valid_results = false;
        let refining = false;
        let refined = false;

        if (status.mode && status.mode.wanding_calibration) {
            is_calibrating = true;

            let mode = status.mode.wanding_calibration;
            if (mode.stats) {
                let props = [];
                (Object.keys(mode.stats) || []).map((key) => {
                    props.push({
                        name: key,
                        value: JSON.stringify(round_nested_digits(mode.stats[key], 2))
                    })
                });

                stats = (
                    <div style={{ marginTop: 10, marginBottom: -10 }}>
                        <PropertiesTable properties={props} />
                    </div>
                );
            }

            if (mode.result) {
                have_results = true;

                have_valid_results = mode.result.failed ? false : true;
                refining = mode.result.refining ? true : false;
                refined = mode.result.refinement ? true : false;

                let props = [];
                (Object.keys(mode.result) || []).map((key) => {
                    // Rendered separately below.
                    if (key == 'refinement' || key == 'refining') {
                        return;
                    }

                    props.push({
                        name: key,
                        value: JSON.stringify(round_nested_digits(mode.result[key], 2))
                    })
                });

                results = (
                    <div style={{ marginTop: 40, marginBottom: -10 }}>
                        <div style={{ fontWeight: 'bold' }}>Results:</div>
                        <PropertiesTable properties={props} />
                        {have_valid_results ? this._render_wand_refinement(mode.result) : null}
                    </div>
                );
            }
        }

        return (
            <Card header="Wanding Calibration" style={{ marginBottom: 10 }}>
                <CardBody>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {make_button('Start', is_calibrating, (done) => {
                            this._execute({ start_wanding_calibration: {} }, done)
                        })}
                        {make_button('Process', !is_calibrating || have_results, (done) => {
                            this._execute({ process_wanding_calibration: {} }, done)
                        })}
                        {make_button('Refine', !have_valid_results || refining || refined, (done) => {
                            this._execute({ refine_wanding_calibration: {} }, done)
                        })}
                        {make_button('Apply', !have_valid_results || refining, (done) => {
                            this._execute({ apply_wanding_calibration: {} }, done)
                        })}
                        {make_button('Cancel', !is_calibrating, (done) => {
                            this._execute({ cancel_wanding_calibration: {} }, done)
                        })}
                    </div>
                    <div style={{ marginTop: 10, fontSize: '0.9em' }}>
                        Wand: {this._wand_geometry_description()}
                    </div>
                    {stats}
                    {results}
                </CardBody>
            </Card>
        );
    }

    _wand_geometry_description() {
        let wand = this.state.status.config.wand || {};
        if (wand.points && wand.points.length == 4) {
            return 'measured marker positions';
        }

        return 'configured shape';
    }

    // Shows what pressing 'Refine' did and what pressing 'Apply' will save.
    _render_wand_refinement(result) {
        const NAMES = ['Left', 'Middle', 'Right', 'Bottom'];

        const NUM: any = { textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };
        const MUTED: any = { opacity: 0.7, fontSize: '0.9em' };
        const SECTION: any = { fontWeight: 'bold', marginTop: 16, marginBottom: 4 };
        const TABLE: any = { margin: 0 };

        // Formats without showing '-0.00'.
        let fixed = (x, digits = 2) => {
            let v = Math.abs(x) < 0.5 * Math.pow(10, -digits) ? 0 : x;
            return v.toFixed(digits);
        };
        let signed = (x, digits = 2) => {
            let s = fixed(x, digits);
            return (parseFloat(s) > 0 ? '+' : '') + s;
        };

        if (result.refining) {
            return (
                <div style={{ marginTop: 16, ...MUTED }}>
                    Measuring the wand...
                </div>
            );
        }

        let r = result.refinement;
        if (!r) {
            return (
                <div style={{ marginTop: 16, ...MUTED }}>
                    Optional: press Refine to also measure your wand before applying.
                </div>
            );
        }

        if (r.failed) {
            return (
                <div style={{ marginTop: 16 }}>
                    <div style={SECTION}>Wand refinement failed</div>
                    <div style={MUTED}>Apply saves the calibration from Process (without a wand measurement).</div>
                </div>
            );
        }

        // Proto vectors are { values: [...] } (in meters) with zeros possibly omitted.
        let mm = (v) => [0, 1, 2].map((i) => (((v && v.values) || [])[i] || 0) * 1000);
        let dist = (a, b) => Math.sqrt([0, 1, 2].map((i) => (a[i] - b[i]) ** 2).reduce((x, y) => x + y, 0));

        let reference = (r.reference_points || []).map(mm);
        let measured = (r.refined_points || []).map(mm);
        if (reference.length != 4 || measured.length != 4) {
            return null;
        }

        let by_marker = (list) => {
            let out = {};
            (list || []).map((m) => { out[m.marker_index || 0] = m; });
            return out;
        };
        let before = by_marker(r.marker_residuals_before);
        let after = by_marker(r.marker_residuals_after);

        let offsets = measured.map((p, i) => p.map((x, j) => x - reference[i][j]));
        let largest = 0;
        offsets.map((d, i) => { if (dist(d, [0, 0, 0]) > dist(offsets[largest], [0, 0, 0])) { largest = i; } });

        let error_before = r.error_before || 0;
        let error_after = r.error_after || 0;
        let error_drop = error_before > 0 ? Math.round(100 * (1 - error_after / error_before)) : 0;

        const DISTANCES = [[0, 2], [0, 1], [1, 2], [1, 3]];

        let show_details = this.state.show_wand_details;

        return (
            <div style={{ marginTop: 16 }}>
                <div>
                    <b>Wand refined:</b> error {fixed(error_before, 3)} &rarr; {fixed(error_after, 3)} px
                    ({error_drop}% lower), largest marker offset {fixed(dist(offsets[largest], [0, 0, 0]))} mm
                    ({NAMES[largest].toLowerCase()}).{' '}
                    <a href="#" onClick={(e) => { e.preventDefault(); this.setState({ show_wand_details: !show_details }); }}>
                        {show_details ? 'Hide details' : 'Details'}
                    </a>
                </div>
                <div style={MUTED}>
                    Apply saves the camera calibration. The measured wand is used until Mocap is closed.
                </div>

                {show_details ? (
                    <div>
                        <div style={{ marginTop: 10, ...MUTED }}>
                            Scale: the left&ndash;right marker distance is kept at {fixed((r.scale_distance || 0) * 1000)} mm
                            (cameras can't measure absolute size).
                        </div>

                        <div style={SECTION}>Per marker</div>
                        <table className="table table-sm" style={TABLE}>
                            <thead>
                                <tr>
                                    <th></th>
                                    <th colSpan={4} style={{ textAlign: 'center' }}>Offset from geometry in use (mm)</th>
                                    <th colSpan={2} style={{ textAlign: 'center' }}>Error (px)</th>
                                </tr>
                                <tr>
                                    <th>Marker</th>
                                    <th style={NUM}>X</th>
                                    <th style={NUM}>Y</th>
                                    <th style={NUM}>Z</th>
                                    <th style={NUM}>Total</th>
                                    <th style={NUM}>Before</th>
                                    <th style={NUM}>After</th>
                                </tr>
                            </thead>
                            <tbody>
                                {offsets.map((d, i) => (
                                    <tr key={i}>
                                        <td>{NAMES[i]}</td>
                                        <td style={NUM}>{signed(d[0])}</td>
                                        <td style={NUM}>{signed(d[1])}</td>
                                        <td style={NUM}>{signed(d[2])}</td>
                                        <td style={NUM}>{fixed(dist(d, [0, 0, 0]))}</td>
                                        <td style={NUM}>{fixed((before[i] && before[i].rms_error) || 0, 3)}</td>
                                        <td style={NUM}>{fixed((after[i] && after[i].rms_error) || 0, 3)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <div style={SECTION}>Distances (mm)</div>
                        <table className="table table-sm" style={TABLE}>
                            <thead>
                                <tr>
                                    <th>Between</th>
                                    <th style={NUM}>In use</th>
                                    <th style={NUM}>Measured</th>
                                    <th style={NUM}>Change</th>
                                </tr>
                            </thead>
                            <tbody>
                                {DISTANCES.map(([a, b]) => {
                                    let d0 = dist(reference[a], reference[b]);
                                    let d1 = dist(measured[a], measured[b]);
                                    return (
                                        <tr key={a + '-' + b}>
                                            <td>{NAMES[a]} &ndash; {NAMES[b].toLowerCase()}{a == 0 && b == 2 ? ' (scale)' : ''}</td>
                                            <td style={NUM}>{fixed(d0)}</td>
                                            <td style={NUM}>{fixed(d1)}</td>
                                            <td style={NUM}>{signed(d1 - d0)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        <div style={SECTION}>Measured wand (used after Apply)</div>
                        <table className="table table-sm" style={TABLE}>
                            <thead>
                                <tr>
                                    <th>Marker position (mm)</th>
                                    <th style={NUM}>X</th>
                                    <th style={NUM}>Y</th>
                                    <th style={NUM}>Z</th>
                                </tr>
                            </thead>
                            <tbody>
                                {measured.map((p, i) => (
                                    <tr key={i}>
                                        <td>{NAMES[i]}</td>
                                        <td style={NUM}>{fixed(p[0])}</td>
                                        <td style={NUM}>{fixed(p[1])}</td>
                                        <td style={NUM}>{fixed(p[2])}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <div style={{ marginTop: 6, ...MUTED }}>
                            Until Mocap is closed, calibration, wand detection and setting the origin use these
                            positions. Cancel discards everything.
                        </div>
                    </div>
                ) : null}
            </div>
        );
    }

    _render_recording_card() {
        function make_button(text, disabled, on_click) {
            return (
                <div style={{ width: '25%', padding: '0 5px', display: 'inline-block' }}>
                    <Button preset='outline-primary' disabled={disabled} style={{ width: '100%', opacity: (disabled ? 0.5 : 1) }} onClick={on_click}>{text}</Button>
                </div>
            )
        }

        let status = this.state.status;

        let is_recording = false;

        let stats = null;

        if (status.mode && status.mode.recording) {
            is_recording = true;

            let mode = status.mode.recording;

            let props = [];
            (Object.keys(mode) || []).map((key) => {
                props.push({
                    name: key,
                    value: JSON.stringify(round_nested_digits(mode[key], 2))
                })
            });

            stats = (
                <div style={{ marginTop: 10, marginBottom: -10 }}>
                    <PropertiesTable properties={props} />
                </div>
            );
        }

        return (
            <Card header="Data Recording" style={{ marginBottom: 10 }}>
                <CardBody>
                    <div style={{ margin: '0 -5px' }}>
                        {make_button('Start', is_recording, (done) => {
                            this._execute({ start_recording: {} }, done)
                        })}
                        {make_button('Stop', !is_recording, (done) => {
                            this._execute({ stop_recording: {} }, done)
                        })}
                    </div>
                    {stats}
                </CardBody>
            </Card>
        );
    }

    render() {
        let status = this.state.status;
        if (!status) {
            return <div></div>;
        };

        // TODO: Do this at a higher level across all pages.
        if (status.mode && status.mode.checkerboard_calibration) {
            setTimeout(() => {
                Router.global().goto('/ui/checkerboard');
            });
            return <div></div>;
        }

        let status_header = (
            <div>
                <span>Status</span>

                <span style={{ float: 'right' }}>({(status.cameras || []).length} cameras)</span>
            </div>
        );

        let controls_header = (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Controls (all cameras)</span>

                <Button preset="outline-primary" small={true} disabled={this.state.pending_config != null} onClick={(done) => {
                    this._execute({ reset_camera_settings: true }, done)
                }}>
                    Reset to Defaults
                </Button>
            </div>
        );

        let all_enabled = true;
        (status.cameras || []).map((camera) => {

            let config = {};
            (status.config.per_camera || []).map((c) => {
                if (c.camera_id == camera.id) {
                    config = c;
                }
            })

            if (!config.enabled) {
                all_enabled = false;
            }
        });


        return (
            <div>
                <Title value="Mocap | Cameras" />
                <Navbar />

                <div style={{ position: 'fixed', top: NAVBAR_HEIGHT, bottom: 0, right: 0, left: 0 }}>

                    <div style={{ width: '66.6667%', top: 0, bottom: 0, left: 0, position: 'absolute', overflow: 'scroll' }} className="noscrollbar">
                        <div style={{ padding: '20px 12px' }}>
                            {this._render_blob_views()}
                        </div>
                    </div>

                    <div style={{ width: '33.3333%', top: 0, bottom: 0, right: 0, position: 'absolute', overflow: 'scroll' }} className="noscrollbar">
                        <div style={{ padding: '20px 12px' }}>
                            {this._render_networking_card()}

                            <Card header={status_header} style={{ marginBottom: 10 }}>
                                <div style={{ padding: '0 8px' }}>
                                    <table className="table table-hover" style={{ marginBottom: 0, verticalAlign: "baseline", fontFamily: "Noto Sans Mono" }}>
                                        <thead>
                                            <tr>
                                                <th>
                                                    <input className="form-check-input" type="checkbox" checked={all_enabled} onChange={() => {
                                                        // TODO: Have a fast timeout and error notice if this fails.
                                                        this._execute({
                                                            set_camera_enabled: {
                                                                all_cameras: true,
                                                                enabled: !all_enabled
                                                            }
                                                        }, () => { });
                                                    }} />
                                                </th>
                                                <th>Id</th>
                                                <th>PTP</th>
                                                <th>PPS</th>
                                                <th>Latency</th>
                                                <th>Angle</th>
                                                <th>Int</th>
                                                <th>Ext</th>
                                            </tr>
                                        </thead>
                                        <tbody style={{ fontSize: '0.9em' }}>
                                            {(status.cameras || []).map((camera) => {
                                                return this._render_camera_status_row(camera);
                                            })}

                                            {((status.cameras || []).length == 0) ? (
                                                <tr>
                                                    <td colSpan={8} style={{ padding: 20, textAlign: 'center' }}>
                                                        No cameras found. Check your connections.
                                                    </td>
                                                </tr>
                                            ) : null}
                                        </tbody>
                                    </table>
                                </div>

                            </Card>

                            {this._render_intrinsics_card()}

                            {this._render_extrinsics_card()}

                            {this._render_wanding_card()}

                            {this._render_recording_card()}

                            {/* TODO: Allow reading/writing just one camera's settings temporarily. */}
                            <Card header={controls_header} style={{ marginBottom: 10 }}>
                                <CardBody>
                                    {this._render_controls()}
                                </CardBody>
                            </Card>

                            {/* NOTE: This should be last since it is fairable length and may shift the other stuff (though even if it is last, it can still cause the scroll height to change which can push the page so is rather annoying). */}
                            {/* this._render_blob_list() */}
                        </div>
                    </div>
                </div>

            </div>
        );
    }
};

