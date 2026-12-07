import { Timeline, draw_title, slide_body_grid, DiagramBox, draw_multiline_text } from '../../utils.js';
import { drawArrowPos } from '../../arrow.js';
import { drawSequentialChains } from '../../sheared_square.js';

function lerp(start, end, progress) {
    return start + (end - start) * progress;
}

export async function configure(canvas) {
    // return part2_background(canvas);
    // return part3_speedtest(canvas);
    // return part3_testing(canvas);
    // return part3_leaderboard_gwifi(canvas);
    // return part3_latency(canvas);
    // return part3_switch(canvas);
    // return part3_leaderboard_acer(canvas);
    // return part4_leaderboard_pcs(canvas);
    // return part4_processing(canvas);
    // return part5_leaderboard_pi5(canvas);
    // return part65_mac_phy(canvas);
    // return part65_sfi(canvas);
    // return part7_big_connector(canvas);
    // return part9_wifi_basics(canvas);
    // return part9_wifi_combining(canvas);
    // return part9_mimo(canvas);
    // return part9_diplexer(canvas);
    // return part12_signal_loss(canvas);
    // return part12_retimer(canvas);
    // return part13_router_setup(canvas);
    // return part13_leaderboard_lx2_vanilla(canvas);
    // return part14_new_plan(canvas);
    // return part14_router_logic(canvas);
    // return part14_traffic_streams(canvas);
    // return part14_packet(canvas);
    // return part14_nat(canvas);
    // return part14_leaderboard_af_packet(canvas);
    // return part15_processing(canvas);
    // return part15_packet_grow(canvas);
    // return part15_real_packet_size(canvas);
    // return part15_wifi_drivers(canvas);
    // return part15_leaderboard_xdp(canvas);
    // return part15_no_mimo(canvas);
    // return part16_traffic_prioritization(canvas);
    return part16_leaderboard_acer_update(canvas);
}

function getPointAlongPath(points, dist) {
    let remaining = dist;
    for (let i = 0; i < points.length - 1; i++) {
        let p1 = points[i];
        let p2 = points[i + 1];
        let seg_len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (remaining <= seg_len || i === points.length - 2) {
            let ratio = seg_len > 0 ? Math.min(Math.max(remaining / seg_len, 0), 1) : 0;
            return {
                x: lerp(p1.x, p2.x, ratio),
                y: lerp(p1.y, p2.y, ratio)
            };
        }
        remaining -= seg_len;
    }
    return points[points.length - 1];
}

function pathLength(points) {
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
        total += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    }
    return total;
}

function part2_background(canvas) {
    let vid = new Timeline();
    vid.set_name("part2_background");

    vid.add_object('title', { opacity: 0, text: 'The Plan' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cx = body_grid.center().x;
    let cy = body_grid.center().y;

    let side_box_w = 180;
    let side_box_h = 100;
    let left_x = body_grid.left_center().x + side_box_w / 2;
    let right_x = body_grid.right_center().x - side_box_w / 2;

    let router_small_w = 180;
    let router_small_h = 100;
    let router_big_w = 340;
    let router_big_h = 320;
    let router_title_offset_y = -(router_big_h / 2) + 30;

    let router_big_left = cx - router_big_w / 2;
    let router_big_right = cx + router_big_w / 2;

    let port_w = 70;
    let port_h = 50;
    let wifi_y = cy - 65;
    let lan_y = cy + 65;
    let wan_y = cy;

    let device_box_h = 80;

    let home_devices_box = new DiagramBox({
        text: 'Home\nDevices',
        width: side_box_w,
        height: side_box_h,
        font_size: 24,
        background_color: '#d9ead3',
        position: { x: left_x, y: cy }
    });

    let internet_box = new DiagramBox({
        text: 'Internet',
        width: side_box_w,
        height: side_box_h,
        font_size: 24,
        background_color: '#fce5cd',
        position: { x: right_x, y: cy }
    });

    let phone_box = new DiagramBox({
        text: 'e.g. Phone',
        width: side_box_w,
        height: device_box_h,
        font_size: 22,
        background_color: '#d9ead3',
        position: { x: left_x, y: wifi_y }
    });

    let computer_box = new DiagramBox({
        text: 'e.g. Computer',
        width: side_box_w,
        height: device_box_h,
        font_size: 22,
        background_color: '#d9ead3',
        position: { x: left_x, y: lan_y }
    });

    let wifi_port_box = new DiagramBox({
        text: 'WiFi',
        width: port_w,
        height: port_h,
        font_size: 18,
        background_color: '#ffffff',
        position: { x: router_big_left + port_w / 2, y: wifi_y }
    });

    let lan_port_box = new DiagramBox({
        text: 'LAN',
        width: port_w,
        height: port_h,
        font_size: 18,
        background_color: '#ffffff',
        position: { x: router_big_left + port_w / 2, y: lan_y }
    });

    let wan_port_box = new DiagramBox({
        text: 'WAN',
        width: port_w,
        height: port_h,
        font_size: 18,
        background_color: '#ffffff',
        position: { x: router_big_right - port_w / 2, y: wan_y }
    });

    // Router box (bottom layer of diagram)
    vid.add_object('router', { opacity: 0, expand_progress: 0 }, (ctx, params) => {
        let w = lerp(router_small_w, router_big_w, params.expand_progress);
        let h = lerp(router_small_h, router_big_h, params.expand_progress);
        let text_y = lerp(0, router_title_offset_y, params.expand_progress);

        let box = new DiagramBox({
            text: 'DIY Router',
            width: w,
            height: h,
            font_size: 24,
            background_color: '#aaccee',
            position: { x: cx, y: cy },
            text_offset: { x: 0, y: text_y }
        });

        ctx.lineWidth = 2;
        box.draw(ctx);
    });

    // Port boxes inside expanded router
    vid.add_object('router_ports', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        wifi_port_box.draw(ctx);
        lan_port_box.draw(ctx);
        wan_port_box.draw(ctx);
    });

    // Bidirectional arrows
    let arrow_pad = 4;

    vid.add_object('home_router_arrow', { opacity: 0 }, (ctx, params) => {
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#000';
        drawArrowPos(
            ctx,
            { x: home_devices_box.right_center().x + arrow_pad, y: cy },
            { x: cx - router_small_w / 2 - arrow_pad, y: cy },
            4,
            15,
            true
        );
    });

    vid.add_object('router_internet_arrow', { opacity: 0, expand_progress: 0 }, (ctx, params) => {
        let cur_router_w = lerp(router_small_w, router_big_w, params.expand_progress);
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#000';
        drawArrowPos(
            ctx,
            { x: cx + cur_router_w / 2 + arrow_pad, y: wan_y },
            { x: internet_box.left_center().x - arrow_pad, y: wan_y },
            4,
            15,
            true
        );
    });

    vid.add_object('device_port_arrows', { opacity: 0 }, (ctx, params) => {
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#000';
        // Phone <-> WiFi
        drawArrowPos(
            ctx,
            { x: phone_box.right_center().x + arrow_pad, y: wifi_y },
            { x: wifi_port_box.left_center().x - arrow_pad, y: wifi_y },
            4,
            15,
            true
        );
        // Computer <-> LAN
        drawArrowPos(
            ctx,
            { x: computer_box.right_center().x + arrow_pad, y: lan_y },
            { x: lan_port_box.left_center().x - arrow_pad, y: lan_y },
            4,
            15,
            true
        );
    });

    // Animated red internet data packets (drawn below Computer and Internet boxes
    // so they emerge from Computer and disappear behind Internet)
    let packet_path = [
        { x: computer_box.right_center().x - 15, y: lan_y },
        { x: cx, y: lan_y },
        { x: cx, y: wan_y },
        { x: internet_box.left_center().x + 15, y: wan_y }
    ];
    let packet_total_len = pathLength(packet_path);
    let packet_speed = 260; // px per second
    let packet_travel_time = packet_total_len / packet_speed;
    let packet_interval = 0.25; // seconds between packets
    let packet_duration = 10.0; // total animation duration in seconds
    let packet_radius = 8;

    vid.add_object('packets', { opacity: 1, packet_time: 0 }, (ctx, params) => {
        if (params.packet_time <= 0) return;

        let num_packets = Math.ceil(packet_duration / packet_interval) + 1;
        for (let i = 0; i < num_packets; i++) {
            let spawn_t = i * packet_interval;
            let elapsed = params.packet_time - spawn_t;
            if (elapsed >= 0 && elapsed <= packet_travel_time) {
                let dist = elapsed * packet_speed;
                let pos = getPointAlongPath(packet_path, dist);

                ctx.beginPath();
                ctx.arc(pos.x, pos.y, packet_radius, 0, 2 * Math.PI);
                ctx.fillStyle = '#e53935';
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = '#7f0000';
                ctx.stroke();
            }
        }
    });

    // Foreground boxes (drawn on top of packets so packets enter/exit behind them)
    vid.add_object('home_devices', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        home_devices_box.draw(ctx);
    });

    vid.add_object('phone', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        phone_box.draw(ctx);
    });

    vid.add_object('computer', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        computer_box.draw(ctx);
    });

    vid.add_object('internet', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        internet_box.draw(ctx);
    });

    // Timeline orchestration
    let t = 0;
    let pause = 0.5;

    // 1. Fade in title "The Plan"
    vid.add_transition(['title'], t, 0.5, { opacity: 1 });
    t += 0.5 + pause;

    // 2. Fade in "DIY Router" box in the middle
    vid.add_transition(['router'], t, 0.5, { opacity: 1 });
    t += 0.5 + pause;

    // 3. Fade in "Home Devices", "Internet", and bidirectional arrows
    vid.add_transition(['home_devices', 'internet', 'home_router_arrow', 'router_internet_arrow'], t, 0.5, { opacity: 1 });
    t += 0.5 + pause + 0.25;

    // 4. Expand router box, swap Home Devices -> Phone & Computer, reveal ports & update arrows
    vid.add_transition(['router', 'router_internet_arrow'], t, 0.5, { expand_progress: 1 });
    vid.add_transition(['home_devices', 'home_router_arrow'], t, 0.25, { opacity: 0 });
    vid.add_transition(['router_ports', 'phone', 'computer', 'device_port_arrows'], t + 0.25, 0.25, { opacity: 1 });
    t += 0.5 + pause;

    // 5. Animate red data packets flowing from Computer -> Router (right-angle turn) -> Internet for 10s
    vid.add_transition(['packets'], t, packet_duration, { packet_time: packet_duration });
    t += packet_duration + pause;

    vid.set_duration(t);

    return vid;
}

function part3_speedtest(canvas) {
    let vid = new Timeline();
    vid.set_name("part3_speedtest");

    vid.add_object('title', { opacity: 0, text: 'Internet Speed Test' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let rows = body_grid.split(2, 1);
    let cy = rows.cell(0, 0).center().y + 15;
    let neighbor_y = rows.cell(1, 0).center().y;

    let comp_w = 130;
    let router_w = 120;
    let isp_w = 176;
    let server_w = 160;
    let box_h = 120;

    let gap_comp_router = 50;
    let gap_router_isp = 55;

    let x1 = body_grid.left_center().x + comp_w / 2;
    let x2 = x1 + comp_w / 2 + gap_comp_router + router_w / 2;
    let x3 = x2 + router_w / 2 + gap_router_isp + isp_w / 2;
    let x4 = body_grid.right_center().x - server_w / 2;

    let packet_y = cy + 23;
    let single_line_title_offset = -(box_h / 2) + 26;
    let multi_line_title_offset = -(box_h / 2) + 32;

    let neighbor_w = 150;
    let neighbor_h = 85;

    let computer_box = new DiagramBox({
        text: 'Computer',
        width: comp_w,
        height: box_h,
        font_size: 21,
        background_color: '#d9ead3',
        position: { x: x1, y: cy },
        text_offset: { x: 0, y: single_line_title_offset }
    });

    let router_box = new DiagramBox({
        text: 'Router',
        width: router_w,
        height: box_h,
        font_size: 21,
        background_color: '#aaccee',
        position: { x: x2, y: cy },
        text_offset: { x: 0, y: single_line_title_offset }
    });

    let isp_box = new DiagramBox({
        text: 'Internet Provider\n(ISP)',
        width: isp_w,
        height: box_h,
        font_size: 19,
        background_color: '#fce5cd',
        position: { x: x3, y: cy },
        text_offset: { x: 0, y: multi_line_title_offset }
    });

    let server_box = new DiagramBox({
        text: 'Speed Test\nServer',
        width: server_w,
        height: box_h,
        font_size: 20,
        background_color: '#e6d9f2',
        position: { x: x4, y: cy },
        text_offset: { x: 0, y: multi_line_title_offset }
    });

    let neighbor_box = new DiagramBox({
        text: 'Neighbor',
        width: neighbor_w,
        height: neighbor_h,
        font_size: 21,
        background_color: '#d9ead3',
        position: { x: x3, y: neighbor_y }
    });

    // Central boxes (drawn underneath packets so packets flow on top of them below the titles)
    vid.add_object('router', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        router_box.draw(ctx);
    });

    vid.add_object('isp', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        isp_box.draw(ctx);
    });

    // Left-to-right arrows + Neighbor -> ISP arrow
    let arrow_pad = 4;

    vid.add_object('arrow_comp_router', { opacity: 0 }, (ctx, params) => {
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#000';
        drawArrowPos(
            ctx,
            { x: computer_box.right_center().x + arrow_pad, y: packet_y },
            { x: router_box.left_center().x - arrow_pad, y: packet_y },
            4,
            15,
            false
        );
    });

    vid.add_object('arrow_router_isp', { opacity: 0 }, (ctx, params) => {
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#000';
        drawArrowPos(
            ctx,
            { x: router_box.right_center().x + arrow_pad, y: packet_y },
            { x: isp_box.left_center().x - arrow_pad, y: packet_y },
            4,
            15,
            false
        );
    });

    vid.add_object('arrow_isp_server', { opacity: 0 }, (ctx, params) => {
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#000';
        drawArrowPos(
            ctx,
            { x: isp_box.right_center().x + arrow_pad, y: packet_y },
            { x: server_box.left_center().x - arrow_pad, y: packet_y },
            4,
            15,
            false
        );
    });

    vid.add_object('arrow_neighbor_isp', { opacity: 0 }, (ctx, params) => {
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#000';
        drawArrowPos(
            ctx,
            { x: x3, y: neighbor_box.top_center().y - arrow_pad },
            { x: x3, y: isp_box.bottom_center().y + arrow_pad },
            4,
            15,
            false
        );
    });

    // Voice-over aligned timestamps from editing software (second:frame @ 29.97fps)
    const EDIT_FPS = 29.97;
    const t0 = 21 + 31 / EDIT_FPS; // 21:31 -> animation start (t = 0)
    const edit_ts = (sec, frame = 0) => (sec + frame / EDIT_FPS) - t0;

    let title_dur = 0.5;
    let box_fade_dur = 0.5;
    let fade_dur = 0.5;
    let packet_start_t = title_dur + box_fade_dur; // Right after Computer fades in
    let shared_fade_in_t = edit_ts(28, 4);         // 28:04 -> ~6.10s
    let neighbor_fade_in_t = edit_ts(31, 0);       // 31:00 -> ~8.97s
    let neighbor_fade_end_t = neighbor_fade_in_t + fade_dur;
    let total_end_t = edit_ts(38, 0);              // 38:00 -> ~15.97s

    // Packet animation parameters (elapsed = time since packet_start_t)
    let packet_radius = 8;
    let packet_gap = 5;
    let packet_pitch = 2 * packet_radius + packet_gap; // 21px center-to-center (5px gap)

    let red_start_x = computer_box.right_center().x - packet_radius;
    let red_isp_x = x3;
    let red_end_x = server_box.left_center().x + packet_radius;
    let red_total_dist = red_end_x - red_start_x;
    let red_to_isp_dist = red_isp_x - red_start_x;
    let red_speed = 240; // px/s
    let red_interval = packet_pitch / red_speed; // 5px gap between red circles
    let red_travel_time = red_total_dist / red_speed;
    let red_to_isp_time = red_to_isp_dist / red_speed;

    let green_start_y = neighbor_box.top_center().y + packet_radius;
    let green_end_y = packet_y;
    let green_total_dist = green_start_y - green_end_y;
    let green_speed = 320; // px/s (fast)
    let green_interval = packet_pitch / green_speed; // 5px gap between green circles
    let green_travel_time = green_total_dist / green_speed;

    let green_start_elapsed = neighbor_fade_end_t - packet_start_t;
    let congestion_elapsed = green_start_elapsed + green_travel_time;

    let total_packet_elapsed = total_end_t - packet_start_t;

    vid.add_object('packets', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        // Draw red packets (exiting Computer -> over Router -> over ISP -> entering Server)
        let num_red = Math.ceil(total_packet_elapsed / red_interval) + 1;
        for (let i = 0; i < num_red; i++) {
            let spawn_t = i * red_interval;
            let age = params.elapsed - spawn_t;
            if (age < 0 || age > red_travel_time) continue;

            // Once green traffic hits the ISP, increase spacing by 4x (drop 3 of every 4 red packets)
            let arrival_at_isp = spawn_t + red_to_isp_time;
            let is_dropped = arrival_at_isp >= congestion_elapsed && (i % 4 !== 0);
            if (is_dropped && age > red_to_isp_time) continue;

            let x = red_start_x + age * red_speed;

            ctx.beginPath();
            ctx.arc(x, packet_y, packet_radius, 0, 2 * Math.PI);
            ctx.fillStyle = '#e53935';
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = '#7f0000';
            ctx.stroke();
        }

        // Draw green packets (exiting Neighbor -> into ISP)
        if (params.elapsed >= green_start_elapsed) {
            let green_active_dur = total_packet_elapsed - green_start_elapsed;
            let num_green = Math.ceil(green_active_dur / green_interval) + 1;
            for (let i = 0; i < num_green; i++) {
                let spawn_t = green_start_elapsed + i * green_interval;
                let age = params.elapsed - spawn_t;
                if (age < 0 || age > green_travel_time) continue;

                let y = green_start_y - age * green_speed;

                ctx.beginPath();
                ctx.arc(x3, y, packet_radius, 0, 2 * Math.PI);
                ctx.fillStyle = '#43a047';
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = '#1b5e20';
                ctx.stroke();
            }
        }
    });

    // Endpoint boxes (drawn on top of packets so packets cleanly exit Computer/Neighbor and enter Server)
    vid.add_object('computer', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        computer_box.draw(ctx);
    });

    vid.add_object('server', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        server_box.draw(ctx);
    });

    vid.add_object('neighbor', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        neighbor_box.draw(ctx);
    });

    // Dotted red outline box around ISP + Speed Test Server with "Shared Infra" label
    let outline_pad = 16;
    let outline_left = isp_box.left_center().x - outline_pad;
    let outline_right = server_box.right_center().x + outline_pad;
    let outline_top = isp_box.top_center().y - outline_pad;
    let outline_bottom = isp_box.bottom_center().y + outline_pad;
    let outline_w = outline_right - outline_left;
    let outline_h = outline_bottom - outline_top;

    vid.add_object('shared_infra', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(outline_left, outline_top, outline_w, outline_h);

        ctx.setLineDash([]);
        ctx.fillStyle = '#e53935';
        ctx.font = '24px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Shared Infra', (outline_left + outline_right) / 2, outline_top - 10);
        ctx.restore();
    });

    // Timeline orchestration
    let t = 0;

    // 1. Fade in title
    vid.add_transition(['title'], t, title_dur, { opacity: 1 });
    t += title_dur;

    // 2. Fade in Computer, then start background red packets and sequentially fade in Router, ISP, Server without pauses
    vid.add_transition(['computer'], t, box_fade_dur, { opacity: 1 });
    t += box_fade_dur;

    // Start continuous background packet animation for the remainder of the video
    vid.add_transition(['packets'], t, total_packet_elapsed, { elapsed: total_packet_elapsed });

    vid.add_transition(['arrow_comp_router', 'router'], t, box_fade_dur, { opacity: 1 });
    t += box_fade_dur;

    vid.add_transition(['arrow_router_isp', 'isp'], t, box_fade_dur, { opacity: 1 });
    t += box_fade_dur;

    vid.add_transition(['arrow_isp_server', 'server'], t, box_fade_dur, { opacity: 1 });
    t += box_fade_dur;

    // 3. Fade in red outline around ISP & Server with "Shared Infra" label at 28:04
    vid.add_transition(['shared_infra'], shared_fade_in_t, fade_dur, { opacity: 1 });

    // 4. Fade out red outline & label, fade in Neighbor box + arrow at 31:00
    vid.add_transition(['shared_infra'], neighbor_fade_in_t, fade_dur, { opacity: 0 });
    vid.add_transition(['neighbor', 'arrow_neighbor_isp'], neighbor_fade_in_t, fade_dur, { opacity: 1 });

    // 5. End of animation at 38:00
    vid.set_duration(total_end_t);

    return vid;
}

function part3_testing(canvas) {
    let vid = new Timeline();
    vid.set_name("part3_testing");

    vid.add_object('title', { opacity: 0, text: 'Load Testing' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y;

    let comp_w = 180;
    let comp_h = 160;
    let comp_x = body_grid.left_center().x + comp_w / 2;
    let comp_top = cy - comp_h / 2;
    let comp_bottom = cy + comp_h / 2;

    let router_w = 220;
    let router_h = 190;
    let router_x = body_grid.right_center().x - router_w / 2;
    let router_top = cy - router_h / 2;
    let router_bottom = cy + router_h / 2;

    let port_w = 80;
    let port_h = 42;

    let top_wire_y = cy - 155;
    let bottom_wire_y = cy + 155;

    let computer_box = new DiagramBox({
        text: 'Test\nComputer',
        width: comp_w,
        height: comp_h,
        font_size: 24,
        background_color: '#d9ead3',
        position: { x: comp_x, y: cy }
    });

    let router_box = new DiagramBox({
        text: 'Router',
        width: router_w,
        height: router_h,
        font_size: 24,
        background_color: '#aaccee',
        position: { x: router_x, y: cy }
    });

    let lan_port_box = new DiagramBox({
        text: 'LAN',
        width: port_w,
        height: port_h,
        font_size: 18,
        background_color: '#ffffff',
        position: { x: router_x, y: router_top + port_h / 2 }
    });

    let wan_port_box = new DiagramBox({
        text: 'WAN',
        width: port_w,
        height: port_h,
        font_size: 18,
        background_color: '#ffffff',
        position: { x: router_x, y: router_bottom - port_h / 2 }
    });

    // Wires connecting Test Computer and Router LAN (top) / WAN (bottom) ports
    let lan_wire = [
        { x: comp_x, y: comp_top },
        { x: comp_x, y: top_wire_y },
        { x: router_x, y: top_wire_y },
        { x: router_x, y: router_top }
    ];

    let wan_wire = [
        { x: comp_x, y: comp_bottom },
        { x: comp_x, y: bottom_wire_y },
        { x: router_x, y: bottom_wire_y },
        { x: router_x, y: router_bottom }
    ];

    vid.add_object('wires', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        drawSequentialChains(ctx, [lan_wire], 1.0);
        drawSequentialChains(ctx, [wan_wire], 1.0);
        ctx.restore();
    });

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 0, 46, 21); // 01:00:46:21 -> animation start (t = 0)
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let title_t = 0;
    let boxes_t = 0;                                // 01:00:46:21 -> 0.00s
    let link_rate_t = edit_tc(1, 0, 52, 14);        // 01:00:52:14 -> ~5.77s
    let lan_start_t = edit_tc(1, 0, 59, 20);        // 01:00:59:20 -> ~12.98s
    let wan_start_t = edit_tc(1, 1, 4, 28);         // 01:01:04:28 -> ~18.25s
    let labels_t = edit_tc(1, 1, 13, 3);            // 01:01:13:03 -> ~26.43s
    let labels_out_t = edit_tc(1, 1, 17, 0);        // 01:01:17:00 -> ~30.33s
    let green_start_t = edit_tc(1, 1, 21, 21);      // 01:01:21:21 -> ~35.04s
    let total_end_t = edit_tc(1, 1, 29, 5) + 0.5;   // 01:01:29:05 + 0.5s buffer -> ~43.01s

    // Packet paths and parameters
    // Starts centered & large (r=8, offset=0), then transitions to smaller & offset (r=6, offset=10) at duplex start
    let large_radius = 8;
    let small_radius = 6;
    let packet_gap = 5;
    let packet_pitch = 2 * large_radius + packet_gap; // 21px
    let packet_speed = 260; // px/s (1x original speed)
    let duplex_offset = 10;

    let full_interval = packet_pitch / packet_speed;
    let loss_interval = full_interval * 4; // 1/4th the rate

    // Green stream (WAN -> LAN): runs on the inner side of both wires once duplex starts
    let green_wan_path = [
        { x: comp_x + duplex_offset, y: comp_bottom - small_radius },
        { x: comp_x + duplex_offset, y: bottom_wire_y - duplex_offset },
        { x: router_x - duplex_offset, y: bottom_wire_y - duplex_offset },
        { x: router_x - duplex_offset, y: router_bottom + small_radius }
    ];
    let green_wan_travel = pathLength(green_wan_path) / packet_speed;

    let green_lan_path = [
        { x: router_x - duplex_offset, y: router_top - small_radius },
        { x: router_x - duplex_offset, y: top_wire_y + duplex_offset },
        { x: comp_x + duplex_offset, y: top_wire_y + duplex_offset },
        { x: comp_x + duplex_offset, y: comp_top + small_radius }
    ];
    let green_lan_travel = pathLength(green_lan_path) / packet_speed;

    let total_packet_elapsed = total_end_t - lan_start_t;
    let red_wan_start_elapsed = wan_start_t - lan_start_t;
    let green_wan_start_elapsed = green_start_t - lan_start_t;
    let green_lan_start_elapsed = green_wan_start_elapsed + green_wan_travel;

    function drawPacketStream(ctx, path, start_elapsed, interval, travel_time, radius, fill_color, stroke_color, elapsed) {
        if (elapsed < start_elapsed) return;
        let active_dur = total_packet_elapsed - start_elapsed;
        let count = Math.ceil(active_dur / interval) + 1;
        for (let i = 0; i < count; i++) {
            let spawn_t = start_elapsed + i * interval;
            let age = elapsed - spawn_t;
            if (age < 0 || age > travel_time) continue;

            let pos = getPointAlongPath(path, age * packet_speed);
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, radius, 0, 2 * Math.PI);
            ctx.fillStyle = fill_color;
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = stroke_color;
            ctx.stroke();
        }
    }

    vid.add_object('packets', { opacity: 1, elapsed: 0, duplex_progress: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        let cur_radius = lerp(large_radius, small_radius, params.duplex_progress);
        let cur_offset = lerp(0, duplex_offset, params.duplex_progress);

        // Red stream (LAN -> WAN): centered initially, smoothly shifts to outer side for duplex
        let red_lan_path = [
            { x: comp_x - cur_offset, y: comp_top + cur_radius },
            { x: comp_x - cur_offset, y: top_wire_y - cur_offset },
            { x: router_x + cur_offset, y: top_wire_y - cur_offset },
            { x: router_x + cur_offset, y: router_top - cur_radius }
        ];
        let red_lan_travel = pathLength(red_lan_path) / packet_speed;

        let red_wan_path = [
            { x: router_x + cur_offset, y: router_bottom + cur_radius },
            { x: router_x + cur_offset, y: bottom_wire_y + cur_offset },
            { x: comp_x - cur_offset, y: bottom_wire_y + cur_offset },
            { x: comp_x - cur_offset, y: comp_bottom - cur_radius }
        ];
        let red_wan_travel = pathLength(red_wan_path) / packet_speed;

        // Red LAN -> Router (full speed)
        drawPacketStream(ctx, red_lan_path, 0, full_interval, red_lan_travel, cur_radius, '#e53935', '#7f0000', params.elapsed);

        // Red Router WAN -> Computer (1/4th rate)
        drawPacketStream(ctx, red_wan_path, red_wan_start_elapsed, loss_interval, red_wan_travel, cur_radius, '#e53935', '#7f0000', params.elapsed);

        // Green WAN -> Router (full speed, inner side of bottom wire)
        drawPacketStream(ctx, green_wan_path, green_wan_start_elapsed, full_interval, green_wan_travel, small_radius, '#43a047', '#1b5e20', params.elapsed);

        // Green Router LAN -> Computer (1/4th rate, inner side of top wire)
        drawPacketStream(ctx, green_lan_path, green_lan_start_elapsed, loss_interval, green_lan_travel, small_radius, '#43a047', '#1b5e20', params.elapsed);
    });

    // Boxes (drawn on top of packets so packets cleanly exit/enter behind them)
    vid.add_object('computer', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        computer_box.draw(ctx);
    });

    vid.add_object('router', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        router_box.draw(ctx);
        wan_port_box.draw(ctx);
        lan_port_box.draw(ctx);
    });

    // Slightly faded "Link Rate = 1Gbps" labels above top wire and below bottom wire
    let wire_mid_x = (comp_x + router_x) / 2;
    vid.add_object('link_rate_labels', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.font = '20px "Noto Sans"';
        ctx.textAlign = 'center';

        ctx.textBaseline = 'bottom';
        ctx.fillText('Link Rate = 1Gbps', wire_mid_x, top_wire_y - 22);

        ctx.textBaseline = 'top';
        ctx.fillText('Link Rate = 1Gbps', wire_mid_x, bottom_wire_y + 22);
        ctx.restore();
    });

    // Callout labels with arrows pointing to Computer TX (top) and RX (bottom) ports
    let label_x = 270;
    vid.add_object('rate_labels', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        ctx.font = '22px "Noto Sans"';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        // Send Rate -> TX port (top of Computer)
        let tx_label_y = comp_top - 18;
        ctx.fillText('Send Rate', label_x, tx_label_y);
        drawArrowPos(
            ctx,
            { x: label_x - 12, y: tx_label_y },
            { x: comp_x + 14, y: comp_top - 10 },
            3,
            12,
            false
        );

        // Actual Throughput -> RX port (bottom of Computer)
        let rx_label_y = comp_bottom + 18;
        ctx.fillText('Actual Throughput', label_x, rx_label_y);
        drawArrowPos(
            ctx,
            { x: label_x - 12, y: rx_label_y },
            { x: comp_x + 14, y: comp_bottom + 10 },
            3,
            12,
            false
        );

        ctx.restore();
    });

    // Timeline orchestration
    // 1. Fade in title "Load Testing"
    vid.add_transition(['title'], title_t, 0.5, { opacity: 1 });

    // 2. Fade in Test Computer, Router (with WAN/LAN ports), and wires
    vid.add_transition(['computer', 'router', 'wires'], boxes_t, 0.5, { opacity: 1 });

    // 3. Fade in slightly faded "Link Rate = 1Gbps" labels
    vid.add_transition(['link_rate_labels'], link_rate_t, 0.5, { opacity: 1 });

    // 4. Start LAN packets (full speed) -> hold 3s -> WAN packets (1/4 rate) -> hold 3s -> continue
    vid.add_transition(['packets'], lan_start_t, total_packet_elapsed, { elapsed: total_packet_elapsed });

    // 5. Fade in "Send Rate" and "Actual Throughput" callouts while animations continue
    vid.add_transition(['rate_labels'], labels_t, 0.5, { opacity: 1 });

    // 6. Fade out purple labels at 01:01:17:00 while packets continue
    vid.add_transition(['rate_labels'], labels_out_t, 0.5, { opacity: 0 });

    // 7. Smoothly shrink & offset red packets to make room for green duplex stream at 01:01:21:21
    vid.add_transition(['packets'], green_start_t, 0.4, { duplex_progress: 1 });

    vid.set_duration(total_end_t);

    return vid;
}

function createLeaderboardLayout(body_grid, num_rows = 8) {
    let table_x = body_grid.left_center().x;
    let table_y = body_grid.top_center().y;
    let table_w = body_grid.width();
    let disclaimer_space = 28;
    let table_h = body_grid.height() - disclaimer_space;

    // 7 columns: Rank, Router, LAN (FPS, Gbps), WiFi (FPS, Mbps), Latency
    let col_widths = [60, 220, 125, 125, 125, 125, 120];
    let col_xs = [];
    let cur_x = table_x;
    for (let w of col_widths) {
        col_xs.push(cur_x);
        cur_x += w;
    }

    let header_h = 44;
    let row_h = (table_h - header_h) / num_rows;

    return {
        table_x,
        table_y,
        table_w,
        table_h,
        header_h,
        row_h,
        num_rows,
        col_widths,
        col_xs,
        disclaimer_y: body_grid.bottom_center().y,
        cellRect(row_idx, col_idx, col_span = 1) {
            let w = 0;
            for (let c = 0; c < col_span; c++) {
                w += col_widths[col_idx + c];
            }
            return {
                x: col_xs[col_idx],
                y: table_y + header_h + row_idx * row_h,
                w,
                h: row_h
            };
        }
    };
}

function drawLeaderboardBase(ctx, layout) {
    let { table_x, table_y, table_w, table_h, header_h, row_h, num_rows, col_widths, col_xs, disclaimer_y } = layout;

    ctx.save();

    // Table background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(table_x, table_y, table_w, table_h);

    // Header background
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(table_x, table_y, table_w, header_h);

    // Subtle medal tint in rank column for top 3 rows
    let rank_styles = [
        { bg: '#fff8dc', fg: '#b8860b' }, // #1 Gold
        { bg: '#f2f2f2', fg: '#757575' }, // #2 Silver
        { bg: '#f8ebe2', fg: '#a0522d' }  // #3 Bronze
    ];

    for (let r = 0; r < num_rows; r++) {
        let ry = table_y + header_h + r * row_h;
        if (r < rank_styles.length) {
            ctx.fillStyle = rank_styles[r].bg;
            ctx.fillRect(col_xs[0], ry, col_widths[0], row_h);
        }

        // Rank label (#1, #2, ...)
        ctx.fillStyle = r < rank_styles.length ? rank_styles[r].fg : '#777777';
        ctx.font = (r < 3 ? 'bold ' : '') + '17px "Noto Sans Mono"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${r + 1}`, col_xs[0] + col_widths[0] / 2, ry + row_h / 2);

        // Horizontal row divider
        if (r < num_rows - 1) {
            ctx.beginPath();
            ctx.moveTo(table_x, ry + row_h);
            ctx.lineTo(table_x + table_w, ry + row_h);
            ctx.lineWidth = 1;
            ctx.strokeStyle = '#dddddd';
            ctx.stroke();
        }
    }

    // Vertical column dividers (stronger between header groups, lighter within colspan=2 groups)
    let group_dividers = [1, 2, 4, 6];
    let sub_dividers = [3, 5];

    ctx.lineWidth = 1;
    ctx.strokeStyle = '#d0d0d0';
    for (let c of group_dividers) {
        ctx.beginPath();
        ctx.moveTo(col_xs[c], table_y);
        ctx.lineTo(col_xs[c], table_y + table_h);
        ctx.stroke();
    }

    ctx.strokeStyle = '#eeeeee';
    for (let c of sub_dividers) {
        ctx.beginPath();
        ctx.moveTo(col_xs[c], table_y + header_h);
        ctx.lineTo(col_xs[c], table_y + table_h);
        ctx.stroke();
    }

    // Header bottom divider
    ctx.beginPath();
    ctx.moveTo(table_x, table_y + header_h);
    ctx.lineTo(table_x + table_w, table_y + header_h);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#888888';
    ctx.stroke();

    // Outer table border
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#888888';
    ctx.strokeRect(table_x, table_y, table_w, table_h);

    // Header labels (slightly greyed text)
    let headers = [
        { text: 'Router', col: 1, span: 1 },
        { text: 'Wired', col: 2, span: 2 },
        { text: 'WiFi', col: 4, span: 2 },
        { text: 'Latency', col: 6, span: 1 }
    ];

    ctx.fillStyle = '#666666';
    ctx.font = '19px "Noto Sans"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let h of headers) {
        let span_w = 0;
        for (let c = 0; c < h.span; c++) span_w += col_widths[h.col + c];
        ctx.fillText(h.text, col_xs[h.col] + span_w / 2, table_y + header_h / 2);
    }

    // Disclaimer below the table
    ctx.fillStyle = '#777777';
    ctx.font = '14px "Noto Sans"';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('* Best bi-directional rate. No opt-in traffic prioritization.', table_x, disclaimer_y);

    ctx.restore();
}

function drawLeaderboardCellText(ctx, layout, row_idx, col_idx, text, align = 'center', highlight = 0) {
    let rect = layout.cellRect(row_idx, col_idx);
    ctx.save();
    if (highlight > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${highlight})`;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
    let c = Math.round(255 * highlight);
    ctx.fillStyle = `rgb(${c}, ${c}, ${c})`;
    ctx.font = '18px "Noto Sans Mono"';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    let tx = align === 'left' ? rect.x + 14 : rect.x + rect.w / 2;
    ctx.fillText(text, tx, rect.y + rect.h / 2);
    ctx.restore();
}

function part3_leaderboard_gwifi(canvas) {
    let vid = new Timeline();
    vid.set_name("part3_leaderboard_gwifi");

    let body_grid = slide_body_grid(canvas);
    let layout = createLeaderboardLayout(body_grid, 8);

    vid.add_object('title', { opacity: 0, text: 'Leaderboard' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    vid.add_object('table', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardBase(ctx, layout);
    });

    // Row 0: Google WiFi values (initially hidden)
    vid.add_object('row0_name', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardCellText(ctx, layout, 0, 1, 'Google WiFi', 'left');
    });

    vid.add_object('row0_lan_fps', { opacity: 0, highlight: 1 }, (ctx, params) => {
        drawLeaderboardCellText(ctx, layout, 0, 2, '82K FPS', 'center', params.highlight);
    });

    vid.add_object('row0_lan_gbps', { opacity: 0, highlight: 1 }, (ctx, params) => {
        drawLeaderboardCellText(ctx, layout, 0, 3, '1Gbps', 'center', params.highlight);
    });

    vid.add_object('row0_wifi_fps', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardCellText(ctx, layout, 0, 4, '55K FPS');
    });

    vid.add_object('row0_wifi_mbps', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardCellText(ctx, layout, 0, 5, '660Mbps');
    });

    vid.add_object('row0_latency', { opacity: 0, highlight: 1 }, (ctx, params) => {
        drawLeaderboardCellText(ctx, layout, 0, 6, '120us', 'center', params.highlight);
    });

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 1, 29, 4); // 01:01:29:04 -> animation start (t = 0)
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let fade = 0.5;
    let start_t = 0;                                // 01:01:29:04 -> 0.00s
    let wired_fps_t = edit_tc(1, 1, 31, 12);        // 01:01:31:12 -> ~2.27s
    let wired_gbps_t = edit_tc(1, 1, 45, 15);       // 01:01:45:15 -> ~16.38s
    let latency_t = edit_tc(1, 2, 10, 18);          // 01:02:10:18 -> ~41.51s
    let wifi_t = edit_tc(1, 2, 20, 23);             // 01:02:20:23 -> ~51.69s
    let end_t = edit_tc(1, 2, 22, 25);              // 01:02:22:25 -> ~53.75s

    // 1. Fade in "Leaderboard" title, table, and "Google WiFi" label
    vid.add_transition(['title', 'table', 'row0_name'], start_t, fade, { opacity: 1 });

    // 2. Fade in Wired FPS ("82K FPS") highlighted in solid red with white text
    vid.add_transition(['row0_lan_fps'], wired_fps_t, fade, { opacity: 1 });

    // 3. Fade in Wired Gbps ("1Gbps") highlighted (unhighlighting Wired FPS)
    vid.add_transition(['row0_lan_fps'], wired_gbps_t, fade, { highlight: 0 });
    vid.add_transition(['row0_lan_gbps'], wired_gbps_t, fade, { opacity: 1 });

    // 4. Fade in Latency ("120us") highlighted (unhighlighting Wired Gbps)
    vid.add_transition(['row0_lan_gbps'], latency_t, fade, { highlight: 0 });
    vid.add_transition(['row0_latency'], latency_t, fade, { opacity: 1 });

    // 5. Unhighlight Latency and fade in WiFi numbers ("55K FPS" and "660Mbps")
    vid.add_transition(['row0_latency'], wifi_t, fade, { highlight: 0 });
    vid.add_transition(['row0_wifi_fps', 'row0_wifi_mbps'], wifi_t, fade, { opacity: 1 });

    vid.set_duration(end_t);

    return vid;
}

function part3_latency(canvas) {
    let vid = new Timeline();
    vid.set_name("part3_latency");

    vid.add_object('title', { opacity: 0, text: 'Latency Testing' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y;

    let comp_w = 180;
    let comp_h = 160;
    let comp_x = body_grid.left_center().x + comp_w / 2;
    let comp_top = cy - comp_h / 2;
    let comp_bottom = cy + comp_h / 2;

    let router_w = 220;
    let router_h = 190;
    let router_x = body_grid.right_center().x - router_w / 2;
    let router_top = cy - router_h / 2;
    let router_bottom = cy + router_h / 2;

    let port_w = 80;
    let port_h = 42;

    let top_wire_y = cy - 155;
    let bottom_wire_y = cy + 155;

    let computer_box = new DiagramBox({
        text: 'Test\nComputer',
        width: comp_w,
        height: comp_h,
        font_size: 24,
        background_color: '#d9ead3',
        position: { x: comp_x, y: cy }
    });

    let router_box = new DiagramBox({
        text: 'Router',
        width: router_w,
        height: router_h,
        font_size: 24,
        background_color: '#aaccee',
        position: { x: router_x, y: cy }
    });

    let lan_port_box = new DiagramBox({
        text: 'LAN',
        width: port_w,
        height: port_h,
        font_size: 18,
        background_color: '#ffffff',
        position: { x: router_x, y: router_top + port_h / 2 }
    });

    let wan_port_box = new DiagramBox({
        text: 'WAN',
        width: port_w,
        height: port_h,
        font_size: 18,
        background_color: '#ffffff',
        position: { x: router_x, y: router_bottom - port_h / 2 }
    });

    let lan_wire = [
        { x: comp_x, y: comp_top },
        { x: comp_x, y: top_wire_y },
        { x: router_x, y: top_wire_y },
        { x: router_x, y: router_top }
    ];

    let wan_wire = [
        { x: comp_x, y: comp_bottom },
        { x: comp_x, y: bottom_wire_y },
        { x: router_x, y: bottom_wire_y },
        { x: router_x, y: router_bottom }
    ];

    vid.add_object('wires', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        drawSequentialChains(ctx, [lan_wire], 1.0);
        drawSequentialChains(ctx, [wan_wire], 1.0);
        ctx.restore();
    });

    // Single packet looping from Computer -> LAN -> Router -> WAN -> Computer
    let packet_radius = 8;
    let loop_path = [
        { x: comp_x, y: comp_top + packet_radius },
        { x: comp_x, y: top_wire_y },
        { x: router_x, y: top_wire_y },
        { x: router_x, y: router_top },
        { x: router_x, y: router_bottom },
        { x: router_x, y: bottom_wire_y },
        { x: comp_x, y: bottom_wire_y },
        { x: comp_x, y: comp_bottom - packet_radius }
    ];
    let loop_len = pathLength(loop_path);

    vid.add_object('packet', { opacity: 1, progress: 0 }, (ctx, params) => {
        if (params.progress <= 0 || params.progress >= 1) return;

        let pos = getPointAlongPath(loop_path, params.progress * loop_len);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, packet_radius, 0, 2 * Math.PI);
        ctx.fillStyle = '#e53935';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#7f0000';
        ctx.stroke();
    });

    // Boxes drawn on top of packet so it cleanly exits/enters Computer and passes through Router
    vid.add_object('computer', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        computer_box.draw(ctx);
    });

    vid.add_object('router', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        router_box.draw(ctx);
        lan_port_box.draw(ctx);
        wan_port_box.draw(ctx);
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;
    let loop_dur = 4.0;

    // 1. Fade in title, boxes, and wires together
    vid.add_transition(['title', 'computer', 'router', 'wires'], t, fade, { opacity: 1 });
    t += fade + 0.5;

    // 2. Single packet completes the full loop
    vid.add_transition(['packet'], t, loop_dur, { progress: 1 });
    t += loop_dur + 0.5;

    vid.set_duration(t);

    return vid;
}

function part3_switch(canvas) {
    let vid = new Timeline();
    vid.set_name("part3_switch");

    vid.add_object('title', { opacity: 0, text: 'Network Switch' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y;

    // 4 computers on the left
    let comp_w = 150;
    let comp_h = 66;
    let comp_x = body_grid.left_center().x + comp_w / 2;
    let comp_right = comp_x + comp_w / 2;
    let inner_cy = cy + 18; // Shifted slightly down so top wire clears Router's top title
    let comp_spacing = 92;
    let comp_ys = [
        inner_cy - 1.5 * comp_spacing,
        inner_cy - 0.5 * comp_spacing,
        inner_cy + 0.5 * comp_spacing,
        inner_cy + 1.5 * comp_spacing
    ];

    let computer_boxes = comp_ys.map((y, i) => new DiagramBox({
        text: `Computer ${i + 1}`,
        width: comp_w,
        height: comp_h,
        font_size: 20,
        background_color: '#d9ead3',
        position: { x: comp_x, y }
    }));

    // Router geometry (shifted slightly left to leave room for WAN wire going offscreen)
    let router_right = body_grid.right_center().x - 80;
    let router_h = 410;
    let router_w_start = 200;
    let router_w_end = 470;
    let router_left_end = router_right - router_w_end;
    let router_title_offset_y = -(router_h / 2) + 26;

    // Network switch geometry (slides right into the expanded Router box)
    let switch_w = 110;
    let switch_h = 332;
    let switch_x_start = 370;
    let switch_x_end = router_left_end + 25 + switch_w / 2; // 460

    // Processor box inside Router
    let proc_w = 140;
    let proc_h = 110;
    let proc_x = router_right - router_w_start / 2; // 750
    let proc_left = proc_x - proc_w / 2;
    let proc_right = proc_x + proc_w / 2;
    let processor_box = new DiagramBox({
        text: 'Processor',
        width: proc_w,
        height: proc_h,
        font_size: 20,
        background_color: '#fff2cc',
        position: { x: proc_x, y: inner_cy }
    });

    // Router box (bottom layer so switch & processor appear inside it)
    vid.add_object('router', { opacity: 0, integrate_progress: 0 }, (ctx, params) => {
        let w = lerp(router_w_start, router_w_end, params.integrate_progress);
        let x = router_right - w / 2;

        let box = new DiagramBox({
            text: 'Router',
            width: w,
            height: router_h,
            font_size: 24,
            background_color: '#aaccee',
            position: { x, y: cy },
            text_offset: { x: 0, y: router_title_offset_y }
        });

        ctx.lineWidth = 2;
        box.draw(ctx);
    });

    // Outgoing WAN wire from Processor -> offscreen (fades in with initial boxes)
    vid.add_object('wan_wire', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        drawSequentialChains(ctx, [[{ x: proc_right, y: inner_cy }, { x: canvas.width + 10, y: inner_cy }]], 1.0);
        ctx.restore();
    });

    // Wires connecting Computers -> Switch and Switch -> Processor (drawn left-to-right)
    vid.add_object('wires', { opacity: 1, integrate_progress: 0, router_wire_progress: 0, comp_wire_progress: 0 }, (ctx, params) => {
        let cur_switch_x = lerp(switch_x_start, switch_x_end, params.integrate_progress);
        let cur_switch_left = cur_switch_x - switch_w / 2;
        let cur_switch_right = cur_switch_x + switch_w / 2;

        ctx.save();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;

        // 4 horizontal wires from Computers to Switch (left -> right)
        if (params.comp_wire_progress > 0) {
            for (let y of comp_ys) {
                drawSequentialChains(ctx, [[{ x: comp_right, y }, { x: cur_switch_left, y }]], params.comp_wire_progress);
            }
        }

        // Horizontal wire from Switch to Processor (left -> right)
        if (params.router_wire_progress > 0) {
            drawSequentialChains(ctx, [[{ x: cur_switch_right, y: inner_cy }, { x: proc_left, y: inner_cy }]], params.router_wire_progress);
        }

        ctx.restore();
    });

    // 4 Computer boxes
    vid.add_object('computers', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        for (let box of computer_boxes) {
            box.draw(ctx);
        }
    });

    // Tall Network Switch box
    vid.add_object('switch_box', { opacity: 0, integrate_progress: 0 }, (ctx, params) => {
        let cur_switch_x = lerp(switch_x_start, switch_x_end, params.integrate_progress);
        let box = new DiagramBox({
            text: 'Network\nSwitch',
            width: switch_w,
            height: switch_h,
            font_size: 20,
            background_color: '#fce5cd',
            position: { x: cur_switch_x, y: inner_cy }
        });
        ctx.lineWidth = 2;
        box.draw(ctx);
    });

    // Processor box
    vid.add_object('processor', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        processor_box.draw(ctx);
    });

    // Labels: grey "1Gbps" over computer-to-switch wires, grey "2.5Gbps" over WAN wire, purple "Hopefully\n>=2.5Gbps" + arrow
    let lan_label_x = (comp_right + router_left_end) / 2;
    let switch_end_right = switch_x_end + switch_w / 2;
    let internal_wire_mid_x = (switch_end_right + proc_left) / 2;
    let wan_label_x = (router_right + canvas.width) / 2;

    vid.add_object('labels', { opacity: 0 }, (ctx, params) => {
        ctx.save();

        // Grey "1Gbps" labels over the 4 computer-to-switch wires
        ctx.fillStyle = '#666666';
        ctx.font = '16px "Noto Sans Mono"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        for (let y of comp_ys) {
            ctx.fillText('1Gbps', lan_label_x, y - 6);
        }

        // Grey "2.5Gbps" label over the outgoing WAN wire
        ctx.fillText('2.5Gbps', wan_label_x, inner_cy - 6);

        // Purple label & arrow pointing to wire between Switch and Processor
        ctx.save();
        ctx.translate(internal_wire_mid_x, inner_cy - 100);
        draw_multiline_text(ctx, {
            text: 'Hopefully\n>=2.5Gbps',
            font_size: 19,
            color: '#7b1fa2'
        });
        ctx.restore();

        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        drawArrowPos(
            ctx,
            { x: internal_wire_mid_x, y: inner_cy - 68 },
            { x: internal_wire_mid_x, y: inner_cy - 8 },
            3,
            12,
            false
        );

        ctx.restore();
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title, boxes, and outgoing WAN wire (no switch/computer wires yet)
    vid.add_transition(['title', 'router', 'wan_wire', 'computers', 'switch_box', 'processor'], t, fade, { opacity: 1 });
    t += fade + 0.5;

    // 2. Draw switch -> router wire left to right
    vid.add_transition(['wires'], t, 0.5, { router_wire_progress: 1 });
    t += 0.5 + 0.5;

    // 3. Draw computer -> switch wires left to right
    vid.add_transition(['wires'], t, 0.5, { comp_wire_progress: 1 });
    t += 0.5 + 1.0;

    // 4. Router widens and switch slides right into the router box
    vid.add_transition(['router', 'wires', 'switch_box'], t, 1.0, { integrate_progress: 1 });
    t += 1.0 + 1.5;

    // 5. Fade in grey "1Gbps" / "2.5Gbps" labels and purple "Hopefully >=2.5Gbps" callout
    vid.add_transition(['labels'], t, fade, { opacity: 1 });
    t += fade + 2.5;

    vid.set_duration(t);

    return vid;
}

function easeOutCubic(x) {
    return 1 - Math.pow(1 - x, 3);
}

function drawLeaderboardRow(ctx, layout, y, values, style = {}) {
    let { col_xs, col_widths, row_h } = layout;
    let bg = style.bg || '#ffffff';
    let fg = style.fg || '#000000';
    let group_div = style.group_div || '#d0d0d0';
    let sub_div = style.sub_div || '#eeeeee';
    let border = style.border || '#dddddd';

    let x_start = col_xs[1];
    let total_w = (layout.table_x + layout.table_w) - x_start;

    ctx.save();

    // Row fill across columns 1..6 (leaves rank column #1/#2/... visible on the left)
    ctx.fillStyle = bg;
    ctx.fillRect(x_start, y, total_w, row_h);

    // Subtle vertical dividers inside the row
    ctx.lineWidth = 1;
    ctx.strokeStyle = group_div;
    for (let c of [2, 4, 6]) {
        ctx.beginPath();
        ctx.moveTo(col_xs[c], y);
        ctx.lineTo(col_xs[c], y + row_h);
        ctx.stroke();
    }

    ctx.strokeStyle = sub_div;
    for (let c of [3, 5]) {
        ctx.beginPath();
        ctx.moveTo(col_xs[c], y);
        ctx.lineTo(col_xs[c], y + row_h);
        ctx.stroke();
    }

    // Subtle top/bottom row edge
    ctx.strokeStyle = border;
    ctx.strokeRect(x_start, y, total_w, row_h);

    // Cell text values (cols 1..6)
    ctx.fillStyle = fg;
    ctx.font = '18px "Noto Sans Mono"';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < values.length; i++) {
        let col_idx = i + 1;
        let align = i === 0 ? 'left' : 'center';
        ctx.textAlign = align;
        let tx = align === 'left' ? col_xs[col_idx] + 14 : col_xs[col_idx] + col_widths[col_idx] / 2;
        ctx.fillText(values[i], tx, y + row_h / 2);
    }

    ctx.restore();
}

function part3_leaderboard_acer(canvas) {
    let vid = new Timeline();
    vid.set_name("part3_leaderboard_acer");

    let body_grid = slide_body_grid(canvas);
    let layout = createLeaderboardLayout(body_grid, 8);

    let row0_y = layout.table_y + layout.header_h;
    let row1_y = row0_y + layout.row_h;
    let offscreen_bottom_y = canvas.height + 10;

    let gwifi_values = ['Google WiFi', '82K FPS', '1Gbps', '55K FPS', '660Mbps', '120us'];
    let acer_values = ['Acer W6x', '3M FPS', '5Gbps', '1M FPS', '1.2Gbps', '7us'];

    vid.add_object('title', { opacity: 0, text: 'Leaderboard' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    vid.add_object('table', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardBase(ctx, layout);
    });

    // Existing Google WiFi row (starts at #1, shifts down to #2 as Acer slides above it)
    vid.add_object('gwifi_row', { opacity: 0, shift_progress: 0 }, (ctx, params) => {
        let eased = easeOutCubic(params.shift_progress);
        let y = lerp(row0_y, row1_y, eased);
        drawLeaderboardRow(ctx, layout, y, gwifi_values);
    });

    // New Acer W6x row (solid black with white text, slides up from bottom of screen into #1)
    vid.add_object('acer_row', { opacity: 1, slide_progress: 0 }, (ctx, params) => {
        if (params.slide_progress <= 0) return;
        let eased = easeOutCubic(params.slide_progress);
        let y = lerp(offscreen_bottom_y, row0_y, eased);
        drawLeaderboardRow(ctx, layout, y, acer_values, {
            bg: '#000000',
            fg: '#ffffff',
            group_div: 'rgba(255, 255, 255, 0.25)',
            sub_div: 'rgba(255, 255, 255, 0.12)',
            border: '#000000'
        });
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in the final state of part3_leaderboard_gwifi
    vid.add_transition(['title', 'table', 'gwifi_row'], t, fade, { opacity: 1 });
    t += fade + 0.8;

    // 2. Acer W6x slides up from bottom into #1 while shifting Google WiFi down into #2
    let slide_dur = 1.0;
    vid.add_transition(['acer_row'], t, slide_dur, { slide_progress: 1 });
    vid.add_transition(['gwifi_row'], t + 0.35, 0.55, { shift_progress: 1 });
    t += slide_dur + 2.0;

    vid.set_duration(t);

    return vid;
}

function part4_leaderboard_pcs(canvas) {
    let vid = new Timeline();
    vid.set_name("part4_leaderboard_pcs");

    let body_grid = slide_body_grid(canvas);
    let layout = createLeaderboardLayout(body_grid, 8);

    let row0_y = layout.table_y + layout.header_h;
    let row1_y = row0_y + layout.row_h;
    let row2_y = row0_y + 2 * layout.row_h;
    let offscreen_bottom_y = canvas.height + 10;

    let acer_values = ['Acer W6x', '3M FPS', '5Gbps', '1M FPS', '1.2Gbps', '7us'];
    let gwifi_values = ['Google WiFi', '82K FPS', '1Gbps', '55K FPS', '660Mbps', '120us'];
    let zima_values = ['ZimaBoard 2', '1.1M FPS', '5Gbps', '600K FPS', '1Gbps', '260us'];
    let old_pc_values = ['Old Computer', '1.6M FPS', '20Gbps', '43K FPS', '56Mbps', '360us'];

    let black_row_style = {
        bg: '#000000',
        fg: '#ffffff',
        group_div: 'rgba(255, 255, 255, 0.25)',
        sub_div: 'rgba(255, 255, 255, 0.12)',
        border: '#000000'
    };

    vid.add_object('title', { opacity: 0, text: 'Leaderboard' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    vid.add_object('table', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardBase(ctx, layout);
    });

    // Existing #1: Acer W6x (white row)
    vid.add_object('acer_row', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardRow(ctx, layout, row0_y, acer_values);
    });

    // Existing #2: Google WiFi (white row; shifts down to #4 as both new rows slide above it)
    vid.add_object('gwifi_row', { opacity: 0, shift_progress: 0 }, (ctx, params) => {
        let y = row1_y + easeOutCubic(params.shift_progress) * 2 * layout.row_h;
        drawLeaderboardRow(ctx, layout, y, gwifi_values);
    });

    // New #2: ZimaBoard 2 (solid black, slides up from bottom into #2)
    vid.add_object('zima_row', { opacity: 1, slide_progress: 0 }, (ctx, params) => {
        if (params.slide_progress <= 0) return;
        let eased = easeOutCubic(params.slide_progress);
        let y = lerp(offscreen_bottom_y, row1_y, eased);
        drawLeaderboardRow(ctx, layout, y, zima_values, black_row_style);
    });

    // New #3: Old Computer (solid black, slides up stacked directly below ZimaBoard 2 into #3)
    vid.add_object('old_pc_row', { opacity: 1, slide_progress: 0 }, (ctx, params) => {
        if (params.slide_progress <= 0) return;
        let eased = easeOutCubic(params.slide_progress);
        let y = lerp(offscreen_bottom_y + layout.row_h, row2_y, eased);
        drawLeaderboardRow(ctx, layout, y, old_pc_values, black_row_style);
    });

    // Red outline around "20Gbps" in row #3 (Old Computer, row_idx=2, col_idx=3)
    vid.add_object('outline_20gbps', { opacity: 0 }, (ctx, params) => {
        let rect = layout.cellRect(2, 3);
        let inset = 1.5;
        ctx.save();
        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 3;
        ctx.strokeRect(rect.x + inset, rect.y + inset, rect.w - 2 * inset, rect.h - 2 * inset);
        ctx.restore();
    });

    // Red outline around "1Gbps" in row #2 (ZimaBoard 2, row_idx=1, col_idx=5)
    vid.add_object('outline_1gbps', { opacity: 0 }, (ctx, params) => {
        let rect = layout.cellRect(1, 5);
        let inset = 1.5;
        ctx.save();
        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 3;
        ctx.strokeRect(rect.x + inset, rect.y + inset, rect.w - 2 * inset, rect.h - 2 * inset);
        ctx.restore();
    });

    // Red outline + "WTF" arrow pointing to "7us" in row #1 (Acer W6x, row_idx=0, col_idx=6) from top left
    vid.add_object('wtf_7us', { opacity: 0 }, (ctx, params) => {
        let rect = layout.cellRect(0, 6);
        let inset = 1.5;
        ctx.save();

        // Red outline around "7us" cell
        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 3;
        ctx.strokeRect(rect.x + inset, rect.y + inset, rect.w - 2 * inset, rect.h - 2 * inset);

        // "WTF" text and red arrow from top left pointing to "7us"
        let text_x = rect.x - 65;
        let text_y = layout.table_y - 36;
        ctx.fillStyle = '#e53935';
        ctx.font = 'bold 26px "Noto Sans"';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('WTF', text_x, text_y);

        drawArrowPos(
            ctx,
            { x: text_x + 10, y: text_y + 6 },
            { x: rect.x + 32, y: rect.y + 6 },
            3.5,
            14,
            false
        );

        ctx.restore();
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;
    let slide_dur = 1.0;

    // 1. Fade in Leaderboard with existing Acer W6x (#1) and Google WiFi (#2) in white
    vid.add_transition(['title', 'table', 'acer_row', 'gwifi_row'], t, fade, { opacity: 1 });
    t += fade + 0.8;

    // 2. ZimaBoard 2 (#2) and Old Computer (#3) slide up together, pushing Google WiFi down to #4
    vid.add_transition(['zima_row', 'old_pc_row'], t, slide_dur, { slide_progress: 1 });
    vid.add_transition(['gwifi_row'], t + 0.35, 0.55, { shift_progress: 1 });
    t += slide_dur + 1.0;

    // 3. Fade in red outline around "20Gbps" in row #3
    vid.add_transition(['outline_20gbps'], t, fade, { opacity: 1 });
    t += fade + 1.5;

    // 4. Switch red outline to "1Gbps" in row #2
    vid.add_transition(['outline_20gbps'], t, fade, { opacity: 0 });
    vid.add_transition(['outline_1gbps'], t, fade, { opacity: 1 });
    t += fade + 1.5;

    // 5. Fade out row #2 outline and highlight "7us" with red outline + "WTF" arrow from top left
    vid.add_transition(['outline_1gbps'], t, fade, { opacity: 0 });
    vid.add_transition(['wtf_7us'], t, fade, { opacity: 1 });
    t += fade + 2.5;

    vid.set_duration(t);

    return vid;
}

function part4_processing(canvas) {
    let vid = new Timeline();
    vid.set_name("part4_processing");

    vid.add_object('title', { opacity: 0, text: 'Packet Processing' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y;
    let inner_cy = cy + 18; // Slightly below center to clear Router's top title

    // Left: WAN Port (top) and LAN Port (bottom)
    let port_w = 135;
    let port_h = 95;
    let port_x = body_grid.left_center().x + port_w / 2;
    let port_right = port_x + port_w / 2;
    let wan_y = inner_cy - 85;
    let lan_y = inner_cy + 85;

    let wan_port_box = new DiagramBox({
        text: 'WAN\nPort',
        width: port_w,
        height: port_h,
        font_size: 22,
        background_color: '#d9ead3',
        position: { x: port_x, y: wan_y }
    });

    let lan_port_box = new DiagramBox({
        text: 'LAN\nPort',
        width: port_w,
        height: port_h,
        font_size: 22,
        background_color: '#d9ead3',
        position: { x: port_x, y: lan_y }
    });

    // Right: Router box with top-aligned title
    let router_w = 620;
    let router_h = 410;
    let router_right = body_grid.right_center().x;
    let router_x = router_right - router_w / 2;
    let router_box = new DiagramBox({
        text: 'Router',
        width: router_w,
        height: router_h,
        font_size: 24,
        background_color: '#aaccee',
        position: { x: router_x, y: cy },
        text_offset: { x: 0, y: -(router_h / 2) + 26 }
    });

    // CPU box biased toward right side of Router (centered text, slightly wider for left packet lane)
    let cpu_w = 180;
    let cpu_h = 270;
    let cpu_x = router_right - 30 - cpu_w / 2;
    let cpu_left = cpu_x - cpu_w / 2;
    let cpu_turn_x = cpu_left + 22;
    let cpu_box = new DiagramBox({
        text: 'CPU',
        width: cpu_w,
        height: cpu_h,
        font_size: 24,
        background_color: '#fff2cc',
        position: { x: cpu_x, y: inner_cy },
        text_offset: { x: 0, y: -22 }
    });

    // Phase 1: 2 PCIe Card boxes inside Router to the left of CPU
    let card_w = 135;
    let card_h = 95;
    let card_x = 460;
    let card_left = card_x - card_w / 2;
    let card_right = card_x + card_w / 2;

    let pcie_wan_box = new DiagramBox({
        text: 'PCIe\nCard',
        width: card_w,
        height: card_h,
        font_size: 20,
        background_color: '#fce5cd',
        position: { x: card_x, y: wan_y }
    });

    let pcie_lan_box = new DiagramBox({
        text: 'PCIe\nCard',
        width: card_w,
        height: card_h,
        font_size: 20,
        background_color: '#fce5cd',
        position: { x: card_x, y: lan_y }
    });

    // Phase 2: Packet Processor box replacing the 2 PCIe Cards (centered text, slightly wider)
    let pp_w = 180;
    let pp_h = 270;
    let pp_x = card_x;
    let pp_left = pp_x - pp_w / 2;
    let pp_right = pp_x + pp_w / 2;
    let pp_turn_x = pp_left + 22;

    let packet_proc_box = new DiagramBox({
        text: 'Packet\nProcessor',
        width: pp_w,
        height: pp_h,
        font_size: 21,
        background_color: '#e6d9f2',
        position: { x: pp_x, y: inner_cy }
    });

    // Router box (bottom layer)
    vid.add_object('router', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        router_box.draw(ctx);
    });

    // Phase 1 wires: Ports <-> PCIe Cards <-> CPU
    vid.add_object('pcie_wires', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        drawSequentialChains(ctx, [[{ x: port_right, y: wan_y }, { x: card_left, y: wan_y }]], 1.0);
        drawSequentialChains(ctx, [[{ x: port_right, y: lan_y }, { x: card_left, y: lan_y }]], 1.0);
        drawSequentialChains(ctx, [[{ x: card_right, y: wan_y }, { x: cpu_left, y: wan_y }]], 1.0);
        drawSequentialChains(ctx, [[{ x: card_right, y: lan_y }, { x: cpu_left, y: lan_y }]], 1.0);
        ctx.restore();
    });

    // Phase 2 wires: Ports <-> Packet Processor <-> CPU
    vid.add_object('pp_wires', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        drawSequentialChains(ctx, [[{ x: port_right, y: wan_y }, { x: pp_left, y: wan_y }]], 1.0);
        drawSequentialChains(ctx, [[{ x: port_right, y: lan_y }, { x: pp_left, y: lan_y }]], 1.0);
        drawSequentialChains(ctx, [[{ x: pp_right, y: inner_cy }, { x: cpu_left, y: inner_cy }]], 1.0);
        ctx.restore();
    });

    // PCIe Cards, Packet Processor, and CPU drawn UNDER packets so packets flow visibly above them
    vid.add_object('pcie_cards', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        pcie_wan_box.draw(ctx);
        pcie_lan_box.draw(ctx);
    });

    vid.add_object('packet_proc', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        packet_proc_box.draw(ctx);
    });

    vid.add_object('cpu', { opacity: 0, sleep_opacity: 0, alert_opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        cpu_box.draw(ctx);

        // Draw sleeping / awake emoji on the second line of CPU
        if (params.sleep_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.sleep_opacity;
            ctx.textDrawingMode = "glyph";
            ctx.font = '40px "Noto Color Emoji", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('😴', cpu_x, inner_cy + 26);
            ctx.restore();
        }

        if (params.alert_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.alert_opacity;
            ctx.textDrawingMode = "glyph";
            ctx.font = '40px "Noto Color Emoji", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('😨', cpu_x, inner_cy + 26);
            ctx.restore();
        }
    });

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 1, 59, 19); // 01:01:59:19 -> animation start (t = 0)
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let fade = 0.5;
    let init_t = 0;                                 // 01:01:59:19 -> 0.00s
    let pcie_t = edit_tc(1, 2, 7, 4);               // 01:02:07:04 -> ~7.51s
    let p1_start_t = edit_tc(1, 2, 9, 20);          // 01:02:09:20 -> ~10.04s
    let p1_fadeout_t = edit_tc(1, 2, 15, 16);       // 01:02:15:16 -> ~15.92s
    let pp_fadein_t = edit_tc(1, 2, 18, 22);        // 01:02:18:22 -> ~19.12s
    let p2_start_t = edit_tc(1, 2, 22, 15);         // 01:02:22:15 -> ~22.89s
    let sleep_t = edit_tc(1, 2, 40, 3);             // 01:02:40:03 -> ~40.51s
    let slow_target_t = edit_tc(1, 2, 43, 1);       // 01:02:43:01 -> ~43.44s
    let end_t = edit_tc(1, 2, 48, 0) + 0.5;         // 01:02:48:00 + 0.5s buffer -> ~48.92s

    // Packet geometry & speeds
    let packet_radius = 7;
    let packet_speed = 380; // px/s at 1x speed (so 4x slow-mo CPU round-trip fits cleanly before 01:02:48:00)
    let packet_pitch = 26;  // px between packet centers
    let packet_interval = packet_pitch / packet_speed;

    // Phase 1 packets: LAN Port -> Bottom PCIe -> near left side of CPU -> Top PCIe -> WAN Port
    let p1_path = [
        { x: port_right - packet_radius, y: lan_y },
        { x: cpu_turn_x, y: lan_y },
        { x: cpu_turn_x, y: wan_y },
        { x: port_right - packet_radius, y: wan_y }
    ];
    let p1_len = pathLength(p1_path);
    let p1_travel = p1_len / packet_speed;
    let p1_total_dur = (p1_fadeout_t + fade) - p1_start_t;

    vid.add_object('packets_p1', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        let count = Math.ceil(p1_total_dur / packet_interval) + 1;
        for (let i = 0; i < count; i++) {
            let spawn_t = i * packet_interval;
            let age = params.elapsed - spawn_t;
            if (age < 0 || age > p1_travel) continue;

            let pos = getPointAlongPath(p1_path, age * packet_speed);
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, packet_radius, 0, 2 * Math.PI);
            ctx.fillStyle = '#e53935';
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = '#7f0000';
            ctx.stroke();
        }
    });

    // Phase 2 packets: fast path near left side of Packet Processor + 1 redirected packet to CPU during 4x slow-mo
    let p2_fast_path = [
        { x: port_right - packet_radius, y: lan_y },
        { x: pp_turn_x, y: lan_y },
        { x: pp_turn_x, y: wan_y },
        { x: port_right - packet_radius, y: wan_y }
    ];
    let p2_fast_len = pathLength(p2_fast_path);
    let p2_fast_travel = p2_fast_len / packet_speed;

    // Redirected packet segments (in sim_time)
    let seg_in = [
        { x: port_right - packet_radius, y: lan_y },
        { x: pp_turn_x, y: lan_y },
        { x: pp_turn_x, y: inner_cy },
        { x: pp_right, y: inner_cy }
    ];
    let seg_to_cpu = [
        { x: pp_right, y: inner_cy },
        { x: cpu_turn_x, y: inner_cy }
    ];
    let seg_from_cpu = [
        { x: cpu_turn_x, y: inner_cy },
        { x: pp_right, y: inner_cy }
    ];
    let seg_out = [
        { x: pp_right, y: inner_cy },
        { x: pp_turn_x, y: inner_cy },
        { x: pp_turn_x, y: wan_y },
        { x: port_right - packet_radius, y: wan_y }
    ];

    let d_in = pathLength(seg_in);
    let d_to_cpu = pathLength(seg_to_cpu);
    let d_from_cpu = pathLength(seg_from_cpu);
    let d_out = pathLength(seg_out);

    let t_in = d_in / packet_speed;
    let t_to_cpu = d_to_cpu / packet_speed;
    let t_cpu_pause = 0.12; // sim seconds spent at CPU (~0.48s real time at 4x slow-mo)
    let t_from_cpu = d_from_cpu / packet_speed;
    let t_out = d_out / packet_speed;
    let t_special_total = t_in + t_to_cpu + t_cpu_pause + t_from_cpu + t_out;

    // Select the packet that exits Packet Processor right at 01:02:43:01 (slow_target_t)
    let target_slow_sim = slow_target_t - p2_start_t;
    let special_idx = Math.round((target_slow_sim - t_in) / packet_interval);
    let special_spawn_sim = special_idx * packet_interval;
    let slow_mo_start_sim = special_spawn_sim + t_in;
    let cpu_hit_sim = slow_mo_start_sim + t_to_cpu;
    let cpu_leave_sim = cpu_hit_sim + t_cpu_pause;
    let slow_mo_end_sim = cpu_leave_sim + t_from_cpu;
    let slow_mo_sim_dur = slow_mo_end_sim - slow_mo_start_sim;

    let slow_start_real = p2_start_t + slow_mo_start_sim;
    let slow_real_dur = slow_mo_sim_dur * 4.0; // 4x slowdown (~4.5s real time)
    let slow_end_real = slow_start_real + slow_real_dur;
    let post_slow_real_dur = Math.max(0.01, end_t - slow_end_real);
    let p2_total_sim = slow_mo_end_sim + post_slow_real_dur;

    vid.add_object('packets_p2', { opacity: 1, sim_time: 0 }, (ctx, params) => {
        if (params.sim_time <= 0) return;

        let count = Math.ceil(p2_total_sim / packet_interval) + 1;
        for (let i = 0; i < count; i++) {
            let spawn_sim = i * packet_interval;
            let age = params.sim_time - spawn_sim;
            if (age < 0) continue;

            let pos = null;
            let is_special = (i === special_idx);

            if (!is_special) {
                if (age > p2_fast_travel) continue;
                pos = getPointAlongPath(p2_fast_path, age * packet_speed);
            } else {
                if (age > t_special_total) continue;
                if (age <= t_in) {
                    pos = getPointAlongPath(seg_in, age * packet_speed);
                } else if (age <= t_in + t_to_cpu) {
                    pos = getPointAlongPath(seg_to_cpu, (age - t_in) * packet_speed);
                } else if (age <= t_in + t_to_cpu + t_cpu_pause) {
                    pos = seg_to_cpu[seg_to_cpu.length - 1];
                } else if (age <= t_in + t_to_cpu + t_cpu_pause + t_from_cpu) {
                    pos = getPointAlongPath(seg_from_cpu, (age - t_in - t_to_cpu - t_cpu_pause) * packet_speed);
                } else {
                    pos = getPointAlongPath(seg_out, (age - t_in - t_to_cpu - t_cpu_pause - t_from_cpu) * packet_speed);
                }
            }

            if (pos) {
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, is_special ? packet_radius + 1.5 : packet_radius, 0, 2 * Math.PI);
                ctx.fillStyle = is_special ? '#7b1fa2' : '#e53935';
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = is_special ? '#4a0072' : '#7f0000';
                ctx.stroke();
            }
        }
    });

    // Foreground boxes (drawn on top of packets so packets cleanly enter/exit WAN and LAN Ports)
    vid.add_object('ports', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        wan_port_box.draw(ctx);
        lan_port_box.draw(ctx);
    });

    // Timeline orchestration
    // 1. 01:01:59:19 : Initial fade (title, Router, CPU, WAN Port, LAN Port)
    vid.add_transition(['title', 'router', 'cpu', 'ports'], init_t, fade, { opacity: 1 });

    // 2. 01:02:07:04 : Fade in PCIe cards and wires
    vid.add_transition(['pcie_cards', 'pcie_wires'], pcie_t, fade, { opacity: 1 });

    // 3. 01:02:09:20 : Start packet flow through CPU
    vid.add_transition(['packets_p1'], p1_start_t, p1_total_dur, { elapsed: p1_total_dur });

    // 4. 01:02:15:16 : Fade out packets and PCIe cards/wires
    vid.add_transition(['packets_p1', 'pcie_cards', 'pcie_wires'], p1_fadeout_t, fade, { opacity: 0 });

    // 5. 01:02:18:22 : Fade in Packet Processor and wires
    vid.add_transition(['packet_proc', 'pp_wires'], pp_fadein_t, fade, { opacity: 1 });

    // 6. 01:02:22:15 : Start animating packets through Packet Processor (1x -> 4x slow-mo at 01:02:43:01 -> 1x)
    vid.add_transition(['packets_p2'], p2_start_t, slow_mo_start_sim, { sim_time: slow_mo_start_sim });
    vid.add_transition(['packets_p2'], slow_start_real, slow_real_dur, { sim_time: slow_mo_end_sim });
    vid.add_transition(['packets_p2'], slow_end_real, post_slow_real_dur, { sim_time: p2_total_sim });

    // 7. 01:02:40:03 : Fade in sleeping emoji on CPU (C-state)
    vid.add_transition(['cpu'], sleep_t, fade, { sleep_opacity: 1 });

    // 8. 01:02:43:01 : During 4x slow-mo, swap 😴 -> 😨 when packet hits CPU, then back to 😴 as it returns
    let cpu_hit_real = slow_start_real + (cpu_hit_sim - slow_mo_start_sim) * 4.0;
    let cpu_back_real = slow_end_real - 0.3;

    vid.add_transition(['cpu'], cpu_hit_real, 0.15, { sleep_opacity: 0, alert_opacity: 1 });
    vid.add_transition(['cpu'], cpu_back_real, 0.25, { alert_opacity: 0, sleep_opacity: 1 });

    // 9. 01:02:48:00 + 0.5s buffer : End of animation
    vid.set_duration(end_t);

    return vid;
}

function part5_leaderboard_pi5(canvas) {
    let vid = new Timeline();
    vid.set_name("part5_leaderboard_pi5");

    let body_grid = slide_body_grid(canvas);
    let layout = createLeaderboardLayout(body_grid, 8);

    let row0_y = layout.table_y + layout.header_h;
    let row1_y = row0_y + layout.row_h;
    let row2_y = row0_y + 2 * layout.row_h;
    let row3_y = row0_y + 3 * layout.row_h;
    let offscreen_bottom_y = canvas.height + 10;

    let acer_values = ['Acer W6x', '3M FPS', '5Gbps', '1M FPS', '1.2Gbps', '7us'];
    let zima_values = ['ZimaBoard 2', '1.1M FPS', '5Gbps', '600K FPS', '1Gbps', '260us'];
    let old_pc_values = ['Old Computer', '1.6M FPS', '20Gbps', '43K FPS', '56Mbps', '360us'];
    let gwifi_values = ['Google WiFi', '82K FPS', '1Gbps', '55K FPS', '660Mbps', '120us'];
    let pi5_values = ['Raspberry Pi 5', '140K FPS', '1.5Gbps', '270K FPS', '1Gbps', '110us'];

    let black_row_style = {
        bg: '#000000',
        fg: '#ffffff',
        group_div: 'rgba(255, 255, 255, 0.25)',
        sub_div: 'rgba(255, 255, 255, 0.12)',
        border: '#000000'
    };

    vid.add_object('title', { opacity: 0, text: 'Leaderboard' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    vid.add_object('table', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardBase(ctx, layout);
    });

    // Existing #1 - #3 (white rows, stay fixed)
    vid.add_object('top_rows', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardRow(ctx, layout, row0_y, acer_values);
        drawLeaderboardRow(ctx, layout, row1_y, zima_values);
        drawLeaderboardRow(ctx, layout, row2_y, old_pc_values);
    });

    // Existing #4: Google WiFi (white row; shifts down to #5 as Raspberry Pi 5 slides above it)
    vid.add_object('gwifi_row', { opacity: 0, shift_progress: 0 }, (ctx, params) => {
        let y = row3_y + easeOutCubic(params.shift_progress) * layout.row_h;
        drawLeaderboardRow(ctx, layout, y, gwifi_values);
    });

    // New #4: Raspberry Pi 5 (solid black with white text, slides up from bottom into #4)
    vid.add_object('pi5_row', { opacity: 1, slide_progress: 0 }, (ctx, params) => {
        if (params.slide_progress <= 0) return;
        let eased = easeOutCubic(params.slide_progress);
        let y = lerp(offscreen_bottom_y, row3_y, eased);
        drawLeaderboardRow(ctx, layout, y, pi5_values, black_row_style);
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;
    let slide_dur = 1.0;

    // 1. Fade in Leaderboard with existing 4 rows in white
    vid.add_transition(['title', 'table', 'top_rows', 'gwifi_row'], t, fade, { opacity: 1 });
    t += fade + 0.8;

    // 2. Raspberry Pi 5 slides up into #4, shifting Google WiFi down to #5
    vid.add_transition(['pi5_row'], t, slide_dur, { slide_progress: 1 });
    vid.add_transition(['gwifi_row'], t + 0.35, 0.55, { shift_progress: 1 });
    t += slide_dur + 2.0;

    vid.set_duration(t);

    return vid;
}

function part65_mac_phy(canvas) {
    let vid = new Timeline();
    vid.set_name("part65_mac_phy");

    vid.add_object('title', { opacity: 0, text: 'Ethernet Components' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y;

    // 4-box horizontal layout spanning body_grid (total width = 900px)
    let box_h = 160;
    let cpu_w = 115;
    let mac_w = 115;
    let phy_w = 125;
    let jack_w = 135;

    let gap_cpu_mac = 70;
    let gap_mac_phy = 160;
    let gap_phy_jack = 180;

    let x1 = body_grid.left_center().x + cpu_w / 2;
    let x2 = x1 + cpu_w / 2 + gap_cpu_mac + mac_w / 2;
    let x3 = x2 + mac_w / 2 + gap_mac_phy + phy_w / 2;
    let x4 = x3 + phy_w / 2 + gap_phy_jack + jack_w / 2;

    let cpu_box = new DiagramBox({
        text: 'CPU',
        width: cpu_w,
        height: box_h,
        font_size: 24,
        background_color: '#fff2cc',
        position: { x: x1, y: cy }
    });

    let mac_box = new DiagramBox({
        text: 'MAC',
        width: mac_w,
        height: box_h,
        font_size: 24,
        background_color: '#d9ead3',
        position: { x: x2, y: cy }
    });

    let phy_box = new DiagramBox({
        text: 'PHY',
        width: phy_w,
        height: box_h,
        font_size: 24,
        background_color: '#aaccee',
        position: { x: x3, y: cy }
    });

    let jack_box = new DiagramBox({
        text: 'Ethernet\nJack',
        width: jack_w,
        height: box_h,
        font_size: 22,
        background_color: '#fce5cd',
        position: { x: x4, y: cy }
    });

    let optical_phy_box = new DiagramBox({
        text: 'Optical\nPHY',
        width: phy_w,
        height: box_h,
        font_size: 22,
        background_color: '#e6d9f2',
        position: { x: x3, y: cy }
    });

    let fiber_box = new DiagramBox({
        text: 'Fiber\nCable',
        width: jack_w,
        height: box_h,
        font_size: 22,
        background_color: '#e0f2f1',
        position: { x: x4, y: cy }
    });

    // Wires
    let cpu_right = cpu_box.right_center().x;
    let mac_left = mac_box.left_center().x;
    let mac_right = mac_box.right_center().x;
    let phy_left = phy_box.left_center().x;
    let phy_right = phy_box.right_center().x;
    let jack_left = jack_box.left_center().x;

    // Slightly grayed wire between CPU and MAC
    vid.add_object('cpu_mac_wire', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 3;
        drawSequentialChains(ctx, [[{ x: cpu_right, y: cy }, { x: mac_left, y: cy }]], 1.0);
        ctx.restore();
    });

    // Wire between MAC and PHY
    vid.add_object('mac_phy_wire', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: mac_right, y: cy }, { x: phy_left, y: cy }]], 1.0);
        ctx.restore();
    });

    // Vertical slide distances for PHY/Jack -> Optical PHY/Fiber swap
    let slide_out_dy = canvas.height - (cy - box_h / 2) + 20; // Slides cleanly off bottom
    let slide_in_start_dy = -(cy + box_h / 2 + 20);           // Starts cleanly off top

    // 4 wires between PHY and Ethernet Jack (1000BASE-T)
    let pam_ys = [cy - 54, cy - 18, cy + 18, cy + 54];
    vid.add_object('phy_jack_wires', { opacity: 0, swap_progress: 0 }, (ctx, params) => {
        let dy = easeOutCubic(params.swap_progress) * slide_out_dy;
        ctx.save();
        ctx.translate(0, dy);
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 2;
        for (let y of pam_ys) {
            drawSequentialChains(ctx, [[{ x: phy_right, y }, { x: jack_left, y }]], 1.0);
        }
        ctx.restore();
    });

    // Optical link channel between Optical PHY and Fiber Cable
    vid.add_object('optical_link', { opacity: 1, swap_progress: 0 }, (ctx, params) => {
        if (params.swap_progress <= 0) return;
        let dy = lerp(slide_in_start_dy, 0, easeOutCubic(params.swap_progress));
        ctx.save();
        ctx.translate(0, dy);
        let tube_h = 18;
        ctx.fillStyle = '#fafafa';
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 1.5;
        ctx.fillRect(phy_right, cy - tube_h / 2, jack_left - phy_right, tube_h);
        ctx.strokeRect(phy_right, cy - tube_h / 2, jack_left - phy_right, tube_h);
        ctx.restore();
    });

    // NRZ square wave (SGMII) flowing from MAC -> PHY
    let nrz_bits = [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0];
    let nrz_bit_w = 18;
    let nrz_amp = 22;
    let nrz_speed = 115; // px/s

    vid.add_object('nrz_signal', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        let start_x = mac_right + 2;
        let end_x = phy_left - 2;
        let max_x = Math.min(end_x, start_x + params.elapsed * nrz_speed);
        if (max_x <= start_x) return;

        let shift = params.elapsed * nrz_speed;

        ctx.save();
        // Clip strictly to the active region between MAC and PHY
        ctx.beginPath();
        ctx.rect(start_x, cy - nrz_amp - 6, max_x - start_x, 2 * nrz_amp + 12);
        ctx.clip();

        ctx.strokeStyle = '#1565c0';
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'miter';
        ctx.beginPath();

        let first_idx = Math.floor((start_x - shift - start_x) / nrz_bit_w) - 1;
        let last_idx = Math.ceil((max_x - shift - start_x) / nrz_bit_w) + 1;
        let prev_y = null;

        for (let idx = first_idx; idx <= last_idx; idx++) {
            let bit_idx = ((idx % nrz_bits.length) + nrz_bits.length) % nrz_bits.length;
            let val = nrz_bits[bit_idx] ? -1 : 1; // 1 = high (up), 0 = low (down)
            let y = cy + val * nrz_amp;
            let x0 = start_x + idx * nrz_bit_w + shift - nrz_bit_w * 0.5;
            let x1_seg = x0 + nrz_bit_w;

            if (prev_y === null) {
                ctx.moveTo(x0, y);
            } else {
                if (prev_y !== y) ctx.lineTo(x0, y);
            }
            ctx.lineTo(x1_seg, y);
            prev_y = y;
        }
        ctx.stroke();
        ctx.restore();
    });

    // PAM-5 signals across the 4 wires (1000BASE-T) flowing from PHY -> Ethernet Jack
    let pam5_patterns = [
        [2, -1, 0, 1, -2, 2, 1, -1, 0, -2, 1, 2, -1, 0, 2, -2, 1, 0, -1, 2],
        [-1, 2, 1, -2, 0, -1, 2, 0, 1, -1, -2, 1, 2, -2, 0, 1, -1, 2, 0, -2],
        [0, -2, 2, 1, -1, 0, -2, 1, 2, 0, -1, 2, -2, 1, 0, -1, 2, -2, 1, 0],
        [1, 0, -2, 2, -1, 1, 0, -2, -1, 2, 0, -2, 1, 2, -1, 0, -2, 1, -1, 2]
    ];
    let pam_sym_w = 14;
    let pam_step_y = 6; // 5 levels: -2,-1,0,1,2 -> ±12px
    let pam_speed = 115; // px/s

    vid.add_object('pam5_signal', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        let start_x = phy_right + 2;
        let end_x = jack_left - 2;
        let max_x = Math.min(end_x, start_x + params.elapsed * pam_speed);
        if (max_x <= start_x) return;

        let shift = params.elapsed * pam_speed;

        for (let w = 0; w < pam_ys.length; w++) {
            let base_y = pam_ys[w];
            let seq = pam5_patterns[w];

            ctx.save();
            ctx.beginPath();
            ctx.rect(start_x, base_y - 16, max_x - start_x, 32);
            ctx.clip();

            ctx.strokeStyle = '#2e7d32';
            ctx.lineWidth = 2.2;
            ctx.lineJoin = 'round';
            ctx.beginPath();

            let first_idx = Math.floor((start_x - shift - start_x) / pam_sym_w) - 1;
            let last_idx = Math.ceil((max_x - shift - start_x) / pam_sym_w) + 1;
            let prev_y = null;

            for (let idx = first_idx; idx <= last_idx; idx++) {
                let sym_idx = ((idx % seq.length) + seq.length) % seq.length;
                let level = seq[sym_idx];
                let y = base_y - level * pam_step_y;
                let x0 = start_x + idx * pam_sym_w + shift - pam_sym_w * 0.5;
                let x1_seg = x0 + pam_sym_w;

                if (prev_y === null) {
                    ctx.moveTo(x0, y);
                } else if (prev_y !== y) {
                    ctx.lineTo(x0, y);
                }
                ctx.lineTo(x1_seg, y);
                prev_y = y;
            }
            ctx.stroke();
            ctx.restore();
        }
    });

    // Red laser beam pulses traveling from Optical PHY -> Fiber Cable
    let laser_speed = 320; // px/s
    let laser_len = 36;
    let laser_spawn_times = [0.0, 0.3, 0.6, 0.9, 1.2, 1.5];

    vid.add_object('laser_pulses', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        let start_x = phy_right;
        let end_x = jack_left;

        ctx.save();
        ctx.beginPath();
        ctx.rect(start_x, cy - 16, end_x - start_x, 32);
        ctx.clip();

        for (let spawn_t of laser_spawn_times) {
            let age = params.elapsed - spawn_t;
            if (age < 0) continue;

            let head_x = start_x + age * laser_speed;
            let tail_x = head_x - laser_len;
            if (tail_x > end_x) continue;

            // Outer laser glow
            ctx.strokeStyle = 'rgba(255, 23, 68, 0.35)';
            ctx.lineWidth = 12;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(tail_x, cy);
            ctx.lineTo(head_x, cy);
            ctx.stroke();

            // Bright red laser core
            ctx.strokeStyle = '#ff1744';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(tail_x, cy);
            ctx.lineTo(head_x, cy);
            ctx.stroke();
        }

        ctx.restore();
    });

    // Component boxes
    vid.add_object('cpu', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        cpu_box.draw(ctx);
    });

    vid.add_object('mac', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        mac_box.draw(ctx);
    });

    vid.add_object('phy', { opacity: 0, swap_progress: 0 }, (ctx, params) => {
        let dy = easeOutCubic(params.swap_progress) * slide_out_dy;
        ctx.save();
        ctx.translate(0, dy);
        ctx.lineWidth = 2;
        phy_box.draw(ctx);
        ctx.restore();
    });

    vid.add_object('jack', { opacity: 0, swap_progress: 0 }, (ctx, params) => {
        let dy = easeOutCubic(params.swap_progress) * slide_out_dy;
        ctx.save();
        ctx.translate(0, dy);
        ctx.lineWidth = 2;
        jack_box.draw(ctx);
        ctx.restore();
    });

    vid.add_object('optical_phy', { opacity: 1, swap_progress: 0 }, (ctx, params) => {
        if (params.swap_progress <= 0) return;
        let dy = lerp(slide_in_start_dy, 0, easeOutCubic(params.swap_progress));
        ctx.save();
        ctx.translate(0, dy);
        ctx.lineWidth = 2;
        optical_phy_box.draw(ctx);
        ctx.restore();
    });

    vid.add_object('fiber', { opacity: 1, swap_progress: 0 }, (ctx, params) => {
        if (params.swap_progress <= 0) return;
        let dy = lerp(slide_in_start_dy, 0, easeOutCubic(params.swap_progress));
        ctx.save();
        ctx.translate(0, dy);
        ctx.lineWidth = 2;
        fiber_box.draw(ctx);
        ctx.restore();
    });

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 0, 4, 11); // 01:00:04:11 -> animation start (t = 0)
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let fade = 0.5;
    let start_t = 0;                                // 01:00:04:11 -> 0.00s
    let cpu_t = edit_tc(1, 0, 7, 19);               // 01:00:07:19 -> ~3.27s
    let mac_t = edit_tc(1, 0, 11, 24);              // 01:00:11:24 -> ~7.44s
    let phy_t = edit_tc(1, 0, 13, 0);               // 01:00:13:00 -> ~8.64s
    let nrz_start_t = edit_tc(1, 0, 15, 29);        // 01:00:15:29 -> ~11.61s
    let pam5_start_t = edit_tc(1, 0, 19, 25);       // 01:00:19:25 -> ~15.48s
    let flows_fadeout_t = edit_tc(1, 0, 29, 15);    // 01:00:29:15 -> ~25.16s
    let swap_t = edit_tc(1, 0, 48, 5);              // 01:00:48:05 -> ~43.84s
    let laser_start_t = edit_tc(1, 0, 49, 10);      // 01:00:49:10 -> ~45.01s
    let end_t = edit_tc(1, 0, 50, 20) + 0.5;        // 01:00:50:20 + 0.5s buffer -> ~46.85s

    // 1. 01:00:04:11 : Fade in title "Ethernet Components"
    vid.add_transition(['title'], start_t, fade, { opacity: 1 });

    // 2. 01:00:07:19 : Fade in CPU on left, then Ethernet Jack on right
    vid.add_transition(['cpu'], cpu_t, fade, { opacity: 1 });
    vid.add_transition(['jack'], cpu_t + 0.7, fade, { opacity: 1 });

    // 3. 01:00:11:24 : Fade in MAC + wire between CPU and MAC
    vid.add_transition(['mac', 'cpu_mac_wire'], mac_t, fade, { opacity: 1 });

    // 4. 01:00:13:00 : Fade in PHY + wire between MAC and PHY
    vid.add_transition(['phy', 'mac_phy_wire'], phy_t, fade, { opacity: 1 });

    // 5. 01:00:15:29 : Start sending MAC -> PHY NRZ data
    // 6. 01:00:19:25 : Fade in 4 wires & start sending PHY -> Ethernet PAM-5 data (while NRZ continues)
    vid.add_transition(['phy_jack_wires'], pam5_start_t, 0.3, { opacity: 1 });

    // 7. 01:00:29:15 : Fade out both data flows while still scrolling
    let nrz_total_dur = (flows_fadeout_t + fade) - nrz_start_t;
    let pam5_total_dur = (flows_fadeout_t + fade) - pam5_start_t;
    vid.add_transition(['nrz_signal'], nrz_start_t, nrz_total_dur, { elapsed: nrz_total_dur });
    vid.add_transition(['pam5_signal'], pam5_start_t, pam5_total_dur, { elapsed: pam5_total_dur });
    vid.add_transition(['nrz_signal', 'pam5_signal'], flows_fadeout_t, fade, { opacity: 0 });

    // 8. 01:00:48:05 : Slide PHY & Ethernet Jack down while Optical PHY & Fiber Cable slide in from top
    let swap_dur = 0.85;
    vid.add_transition(['phy', 'jack', 'phy_jack_wires', 'optical_phy', 'fiber', 'optical_link'], swap_t, swap_dur, { swap_progress: 1 });

    // 9. 01:00:49:10 : Start shooting red laser beam pulses until end
    let laser_dur = end_t - laser_start_t;
    vid.add_transition(['laser_pulses'], laser_start_t, laser_dur, { elapsed: laser_dur });

    // 10. 01:00:50:20 + 0.5s buffer : End of animation
    vid.set_duration(end_t);

    return vid;
}

function part65_sfi(canvas) {
    let vid = new Timeline();
    vid.set_name("part65_sfi");

    vid.add_object('title', { opacity: 0, text: 'SFP Connections' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y;
    let inner_cy = cy + 16; // Slightly below center to clear CPU's top-aligned title

    let row_spacing = 86;
    let row_ys = [
        inner_cy - 1.5 * row_spacing,
        inner_cy - 0.5 * row_spacing,
        inner_cy + 0.5 * row_spacing,
        inner_cy + 1.5 * row_spacing
    ];

    // Left: Big CPU box with 4 small MAC boxes stacked on its right side
    let cpu_w = 240;
    let cpu_h = 400;
    let cpu_x = body_grid.left_center().x + cpu_w / 2;
    let cpu_right = cpu_x + cpu_w / 2;

    let cpu_box = new DiagramBox({
        text: 'CPU',
        width: cpu_w,
        height: cpu_h,
        font_size: 26,
        background_color: '#fff2cc',
        position: { x: cpu_x, y: cy },
        text_offset: { x: 0, y: -(cpu_h / 2) + 26 }
    });

    let mac_w = 95;
    let mac_h = 56;
    let mac_x = cpu_right - mac_w / 2;
    let mac_boxes = row_ys.map(y => new DiagramBox({
        text: 'MAC',
        width: mac_w,
        height: mac_h,
        font_size: 19,
        background_color: '#d9ead3',
        position: { x: mac_x, y }
    }));

    // Right: 4 SFP Port boxes stacked vertically
    let sfp_w = 150;
    let sfp_h = 68;
    let sfp_x = body_grid.right_center().x - sfp_w / 2;
    let sfp_left = sfp_x - sfp_w / 2;
    let sfp_boxes = row_ys.map(y => new DiagramBox({
        text: 'SFP\nPort',
        width: sfp_w,
        height: sfp_h,
        font_size: 20,
        background_color: '#aaccee',
        position: { x: sfp_x, y }
    }));

    // Horizontal wires drawn left-to-right from each MAC box to its SFP Port
    vid.add_object('wires', { opacity: 1, progress: 0 }, (ctx, params) => {
        if (params.progress <= 0) return;
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        for (let y of row_ys) {
            drawSequentialChains(ctx, [[{ x: cpu_right, y }, { x: sfp_left, y }]], params.progress);
        }
        ctx.restore();
    });

    vid.add_object('cpu_and_macs', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        cpu_box.draw(ctx);
        for (let box of mac_boxes) {
            box.draw(ctx);
        }
    });

    vid.add_object('sfp_ports', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        for (let box of sfp_boxes) {
            box.draw(ctx);
        }
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title, CPU with 4 MAC boxes, and 4 SFP Port boxes
    vid.add_transition(['title', 'cpu_and_macs', 'sfp_ports'], t, fade, { opacity: 1 });
    t += fade + 0.5;

    // 2. Draw horizontal wires left-to-right connecting MAC boxes to SFP Ports
    vid.add_transition(['wires'], t, 0.8, { progress: 1 });
    t += 0.8 + 2.0;

    vid.set_duration(t);

    return vid;
}

function part7_big_connector(canvas) {
    let vid = new Timeline();
    vid.set_name("part7_big_connector");

    vid.add_object('title', { opacity: 0, text: 'Big Connector Problems' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cx = body_grid.center().x;
    let cy = body_grid.center().y;

    // PCB side-view geometry
    let pcb_w = 820;
    let pcb_half_w = pcb_w / 2;
    let pcb_h = 28;
    let pcb_top_y = cy + 45; // Flat top surface of PCB

    // 20 gold SMD pads spanning the wider connector footprint
    let num_pads = 20;
    let pad_w = 8.5;
    let pad_h = 6;
    let pad_pitch = 17;
    let pads_total_span = (num_pads - 1) * pad_pitch;
    let pad_xs = [];
    for (let i = 0; i < num_pads; i++) {
        pad_xs.push(cx - pads_total_span / 2 + i * pad_pitch);
    }

    // Connector geometry (dark gray box taller than PCB, rests on PCB at pcb_top_y)
    let conn_w = 370;
    let conn_half_w = conn_w / 2;
    let conn_h = 72;
    let conn_pad_h = 8;
    let conn_start_bottom_y = -20; // Starts completely above the top of the screen

    // Warp curve math:
    // u = (x - cx) / pcb_half_w in [-1, 1]
    // y_top(x) = pcb_top_y - bow * (u^2 - u_edge^2)
    // Guarantees exact contact at connector left/right edges (u = ±u_edge) while
    // center sags away from middle pins and outer PCB edges curl upward!
    let u_edge = conn_half_w / pcb_half_w;
    let max_bow = 115;

    function pcbTopPoint(x, bow) {
        let u = (x - cx) / pcb_half_w;
        let y = pcb_top_y - bow * (u * u - u_edge * u_edge);
        let dydx = -bow * (2 * u / pcb_half_w);
        return { x, y, angle: Math.atan(dydx) };
    }

    // PCB + gold pads + asymmetric thermal glow + "PCB" label
    vid.add_object('pcb', { opacity: 0, heat: 0, warp: 0 }, (ctx, params) => {
        let eased_warp = easeOutCubic(params.warp);
        let bow = eased_warp * max_bow;
        let steps = 80;

        let top_pts = [];
        let bot_pts = [];
        for (let i = 0; i <= steps; i++) {
            let x = (cx - pcb_half_w) + (pcb_w * i) / steps;
            let pt = pcbTopPoint(x, bow);
            // Normal pointing downward into the board
            let nx = -Math.sin(pt.angle);
            let ny = Math.cos(pt.angle);
            top_pts.push({ x: pt.x, y: pt.y });
            bot_pts.push({ x: pt.x + nx * pcb_h, y: pt.y + ny * pcb_h });
        }

        ctx.save();

        // Build curved PCB polygon path
        ctx.beginPath();
        ctx.moveTo(top_pts[0].x, top_pts[0].y);
        for (let i = 1; i <= steps; i++) {
            ctx.lineTo(top_pts[i].x, top_pts[i].y);
        }
        for (let i = steps; i >= 0; i--) {
            ctx.lineTo(bot_pts[i].x, bot_pts[i].y);
        }
        ctx.closePath();

        // Base PCB green fill
        ctx.fillStyle = '#388e3c';
        ctx.fill();

        // Asymmetric thermal heating overlay (red near edges, diminishing toward center)
        if (params.heat > 0) {
            let h = params.heat;
            let grad = ctx.createLinearGradient(cx - pcb_half_w, 0, cx + pcb_half_w, 0);
            grad.addColorStop(0.0, `rgba(240, 20, 15, ${0.95 * h})`);
            grad.addColorStop(0.26, `rgba(245, 75, 15, ${0.65 * h})`);
            grad.addColorStop(0.5, `rgba(255, 170, 40, ${0.05 * h})`);
            grad.addColorStop(0.74, `rgba(245, 75, 15, ${0.65 * h})`);
            grad.addColorStop(1.0, `rgba(240, 20, 15, ${0.95 * h})`);
            ctx.fillStyle = grad;
            ctx.fill();
        }

        // Draw 20 small gold SMD pads extending down from the top surface of the board
        ctx.fillStyle = '#f4c430';
        ctx.strokeStyle = '#9e7b0b';
        ctx.lineWidth = 1;
        for (let px of pad_xs) {
            let pt = pcbTopPoint(px, bow);
            ctx.save();
            ctx.translate(pt.x, pt.y);
            ctx.rotate(pt.angle);
            ctx.fillRect(-pad_w / 2, 0, pad_w, pad_h);
            ctx.strokeRect(-pad_w / 2, 0, pad_w, pad_h);
            ctx.restore();
        }

        // Crisp PCB border stroke on top
        ctx.beginPath();
        ctx.moveTo(top_pts[0].x, top_pts[0].y);
        for (let i = 1; i <= steps; i++) {
            ctx.lineTo(top_pts[i].x, top_pts[i].y);
        }
        for (let i = steps; i >= 0; i--) {
            ctx.lineTo(bot_pts[i].x, bot_pts[i].y);
        }
        ctx.closePath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#1b5e20';
        ctx.stroke();

        // "PCB" label below the center of the board
        let center_bottom_y = pcbTopPoint(cx, bow).y + pcb_h;
        ctx.fillStyle = '#000000';
        ctx.font = '24px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('PCB', cx, center_bottom_y + 18);

        ctx.restore();
    });

    // Dark gray connector with 20 silver leads sliding down from above
    vid.add_object('connector', { opacity: 1, slide_progress: 0 }, (ctx, params) => {
        if (params.slide_progress <= 0) return;

        let eased = easeOutCubic(params.slide_progress);
        let bottom_y = lerp(conn_start_bottom_y, pcb_top_y, eased);
        let top_y = bottom_y - conn_h;
        let left_x = cx - conn_half_w;

        ctx.save();

        // Connector body (dark gray)
        ctx.fillStyle = '#424242';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.fillRect(left_x, top_y, conn_w, conn_h);
        ctx.strokeRect(left_x, top_y, conn_w, conn_h);

        // 20 silver pads extending slightly up from the bottom of the gray box
        ctx.fillStyle = '#e0e0e0';
        ctx.strokeStyle = '#757575';
        ctx.lineWidth = 1;
        for (let px of pad_xs) {
            ctx.fillRect(px - pad_w / 2, bottom_y - conn_pad_h, pad_w, conn_pad_h);
            ctx.strokeRect(px - pad_w / 2, bottom_y - conn_pad_h, pad_w, conn_pad_h);
        }

        // "Connector" label above the connector box
        ctx.fillStyle = '#000000';
        ctx.font = '24px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Connector', cx, top_y - 14);

        ctx.restore();
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title and flat PCB with 20 gold SMD pads
    vid.add_transition(['title', 'pcb'], t, fade, { opacity: 1 });
    t += fade + 0.5;

    // 2. Slide connector down from above to rest on the PCB
    vid.add_transition(['connector'], t, 0.9, { slide_progress: 1 });
    t += 0.9 + 0.7;

    // 3. Asymmetrically heat PCB edges while warping PCB into an arc together
    //    (connector remains in contact at its left/right edge points)
    vid.add_transition(['pcb'], t, 2.2, { heat: 1 });
    vid.add_transition(['pcb'], t, 2.5, { warp: 1 });
    t += 2.5 + 2.5;

    vid.set_duration(t);

    return vid;
}

function part9_wifi_basics(canvas) {
    let vid = new Timeline();
    vid.set_name("part9_wifi_basics");

    vid.add_object('title', { opacity: 0, text: 'WiFi Basics' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cx = body_grid.center().x;
    let cy = body_grid.center().y;

    let box_w = 155;
    let box_h = 88;
    let left_x = body_grid.left_center().x + box_w / 2;
    let right_x = body_grid.right_center().x - box_w / 2;
    let router_right = left_x + box_w / 2;
    let phone_left = right_x - box_w / 2;

    let top_y = cy - 100; // 200
    let bot_y = cy + 100; // 400

    let phone_amp = 115;

    // Helper: draw an expanding fan wave of packet circles from a router
    let fan_angles = [];
    for (let deg = -42; deg <= 42; deg += 7) {
        fan_angles.push((deg * Math.PI) / 180);
    }

    function drawPacketDot(ctx, x, y, r, fill, stroke, alpha = 1) {
        if (alpha <= 0) return;
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = stroke;
        ctx.stroke();
        ctx.restore();
    }

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 0, 13, 27); // 01:00:13:27 -> animation start (t = 0)
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let fade = 0.5;
    let start_t = 0;                                // 01:00:13:27 -> 0.00s
    let my_router_t = edit_tc(1, 0, 19, 0);         // 01:00:19:00 -> ~5.11s
    let my_phone_t = edit_tc(1, 0, 20, 7);          // 01:00:20:07 -> ~6.34s
    let phone_move_start_t = edit_tc(1, 0, 25, 8);  // 01:00:25:08 -> ~11.38s
    let p1_tx_start_t = edit_tc(1, 0, 27, 12);      // 01:00:27:12 -> ~13.51s
    let p1_stop_t = edit_tc(1, 0, 32, 1);           // 01:00:32:01 -> ~18.15s
    let neighbor_t = edit_tc(1, 0, 34, 7);          // 01:00:34:07 -> ~20.35s
    let p2_start_t = edit_tc(1, 0, 38, 4);          // 01:00:38:04 -> ~24.26s
    let p2_stop_t = edit_tc(1, 0, 42, 4);           // 01:00:42:04 -> ~28.26s
    let p3_start_t = edit_tc(1, 0, 48, 8);          // 01:00:48:08 -> ~34.40s
    let p3_stop_t = edit_tc(1, 1, 5, 13);           // 01:01:05:13 -> ~51.58s
    let pipe_fade_t = edit_tc(1, 1, 27, 24);        // 01:01:27:24 -> ~73.97s
    let pipe_5gbps_t = edit_tc(1, 1, 35, 3);        // 01:01:35:03 -> ~81.28s
    let p4_start_t = edit_tc(1, 1, 36, 13);         // 01:01:36:13 -> ~82.62s
    let share_labels_t = edit_tc(1, 1, 39, 14);     // 01:01:39:14 -> ~85.65s
    let end_t = edit_tc(1, 1, 40, 23) + 0.5;        // 01:01:40:23 + 0.5s buffer -> ~87.45s

    // Phase 1: Single router wave fan while phone moves up & down
    let phone_move_dur = p1_stop_t - phone_move_start_t;
    let p1_total_dur = p1_stop_t - p1_tx_start_t;
    let p1_num_waves = 2;
    let p1_wave_dur = p1_total_dur / p1_num_waves;
    let wave_speed = 390; // px/s

    vid.add_object('phase1_waves', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0 || params.elapsed >= p1_total_dur) return;

        let wave_idx = Math.floor(params.elapsed / p1_wave_dur);
        let wave_age = params.elapsed - wave_idx * p1_wave_dur;
        let R = wave_age * wave_speed;
        if (R <= 2) return;

        // Sync phone position to live phone_move_start_t -> p1_stop_t sine cycle
        let phone_elapsed = (p1_tx_start_t - phone_move_start_t) + params.elapsed;
        let phone_phase = Math.min(1, Math.max(0, phone_elapsed / phone_move_dur)) * 2 * Math.PI;
        let cur_phone_y = cy - Math.sin(phone_phase) * phone_amp;
        let p_top = cur_phone_y - box_h / 2;
        let p_bot = cur_phone_y + box_h / 2;

        // Faint wavefront arc
        let arc_alpha = Math.max(0, 1 - R / 760) * 0.35;
        if (arc_alpha > 0) {
            ctx.save();
            ctx.globalAlpha *= arc_alpha;
            ctx.strokeStyle = '#e53935';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.arc(router_right, cy, R, -44 * Math.PI / 180, 44 * Math.PI / 180);
            ctx.stroke();
            ctx.restore();
        }

        // Individual packet dots along each angle
        for (let ang of fan_angles) {
            let x = router_right + R * Math.cos(ang);
            let y = cy + R * Math.sin(ang);

            // Check if this ray hits & gets absorbed by My Phone
            if (Math.cos(ang) > 0) {
                let r_at_phone = (phone_left - router_right) / Math.cos(ang);
                let y_at_phone = cy + r_at_phone * Math.sin(ang);
                if (y_at_phone >= p_top && y_at_phone <= p_bot && R >= r_at_phone) {
                    continue; // Absorbed by phone
                }
            }

            if (x > canvas.width + 10 || y < 80 || y > canvas.height + 10) continue;
            let fade_out = x > canvas.width - 60 ? Math.max(0, (canvas.width - x) / 60) : 1;
            drawPacketDot(ctx, x, y, 6, '#e53935', '#7f0000', fade_out);
        }
    });

    // Phase 2: Simultaneous colliding waves from My Router (top) and Neighbor's Router (bottom)
    // All rays interfere and scatter/bounce back before reaching either phone
    let p2_total_dur = p2_stop_t - p2_start_t;
    let p2_num_waves = 2;
    let p2_wave_dur = p2_total_dur / p2_num_waves;

    vid.add_object('phase2_collision', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0 || params.elapsed >= p2_total_dur) return;

        let wave_idx = Math.floor(params.elapsed / p2_wave_dur);
        let wave_age = params.elapsed - wave_idx * p2_wave_dur;
        let R = wave_age * wave_speed;
        if (R <= 2) return;

        // Draw both expanding dashed wavefront arcs (fade as interference breaks them up)
        let arc_alpha = Math.max(0, 1 - R / 500) * 0.35;
        if (arc_alpha > 0) {
            ctx.save();
            ctx.globalAlpha *= arc_alpha;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);

            ctx.strokeStyle = '#e53935';
            ctx.beginPath();
            ctx.arc(router_right, top_y, R, -44 * Math.PI / 180, 44 * Math.PI / 180);
            ctx.stroke();

            ctx.strokeStyle = '#43a047';
            ctx.beginPath();
            ctx.arc(router_right, bot_y, R, -44 * Math.PI / 180, 44 * Math.PI / 180);
            ctx.stroke();
            ctx.restore();
        }

        let drawCollidingFan = (origin_y, is_top, fill, stroke) => {
            for (let idx = 0; idx < fan_angles.length; idx++) {
                let ang = fan_angles[idx];
                let sin_a = Math.sin(ang);
                let cos_a = Math.cos(ang);
                let heading_toward_mid = is_top ? (sin_a > 0.05) : (sin_a < -0.05);

                // Inner rays collide along y = cy; horizontal/outer rays hit the overlapping interference field
                // well before reaching the phones so no clean packets get through
                let r_hit = heading_toward_mid
                    ? Math.min(Math.abs((cy - origin_y) / sin_a), 340)
                    : (310 + Math.abs(ang) * 85);

                let x = router_right + R * cos_a;
                let y = origin_y + R * sin_a;
                let alpha = 1;

                if (R >= r_hit) {
                    let dR = R - r_hit;
                    let x_hit = router_right + r_hit * cos_a;
                    let y_hit = origin_y + r_hit * sin_a;

                    // Scatter / bounce back chaotically and fade out
                    let scatter_sign = (idx % 2 === 0 ? 1 : -1);
                    let bounce_vy = heading_toward_mid ? -sin_a : (scatter_sign * 0.55);
                    x = x_hit - dR * cos_a * 0.75;
                    y = y_hit + dR * bounce_vy;
                    alpha = Math.max(0, 1 - dR / 145);

                    // Interference spark ring at collision point
                    let show_spark = heading_toward_mid ? is_top : (idx % 2 === 0);
                    if (show_spark && dR < 45) {
                        let spark_alpha = Math.max(0, 1 - dR / 45);
                        ctx.save();
                        ctx.globalAlpha *= spark_alpha;
                        ctx.strokeStyle = '#ff6f00';
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.arc(x_hit, y_hit, 4 + dR * 0.35, 0, 2 * Math.PI);
                        ctx.stroke();
                        ctx.restore();
                    }
                }

                if (x < router_right || x > canvas.width + 10 || y < 80 || y > canvas.height + 10) continue;
                drawPacketDot(ctx, x, y, 6, fill, stroke, alpha);
            }
        };

        drawCollidingFan(top_y, true, '#e53935', '#7f0000');
        drawCollidingFan(bot_y, false, '#43a047', '#1b5e20');
    });

    // Phase 3: Taking turns (Carrier-Sense / CSMA) — alternating clean waves
    let p3_total_dur = p3_stop_t - p3_start_t;
    let p3_num_turns = 10; // Even number of alternating Red/Green turns across ~17.2s
    let p3_wave_dur = p3_total_dur / p3_num_turns;

    vid.add_object('phase3_turns', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0 || params.elapsed >= p3_total_dur) return;

        let turn_idx = Math.floor(params.elapsed / p3_wave_dur);
        let wave_age = params.elapsed - turn_idx * p3_wave_dur;
        let R = wave_age * (wave_speed * 1.15);
        if (R <= 2) return;

        let is_my_router = (turn_idx % 2 === 0);
        let origin_y = is_my_router ? top_y : bot_y;
        let fill = is_my_router ? '#e53935' : '#43a047';
        let stroke = is_my_router ? '#7f0000' : '#1b5e20';

        // Faint wavefront arc
        let arc_alpha = Math.max(0, 1 - R / 760) * 0.35;
        if (arc_alpha > 0) {
            ctx.save();
            ctx.globalAlpha *= arc_alpha;
            ctx.strokeStyle = fill;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.arc(router_right, origin_y, R, -44 * Math.PI / 180, 44 * Math.PI / 180);
            ctx.stroke();
            ctx.restore();
        }

        let p_top = origin_y - box_h / 2;
        let p_bot = origin_y + box_h / 2;

        for (let ang of fan_angles) {
            let x = router_right + R * Math.cos(ang);
            let y = origin_y + R * Math.sin(ang);

            let r_at_phone = (phone_left - router_right) / Math.cos(ang);
            let y_at_phone = origin_y + r_at_phone * Math.sin(ang);
            if (y_at_phone >= p_top && y_at_phone <= p_bot && R >= r_at_phone) {
                continue;
            }
            if (x > canvas.width + 10 || y < 80 || y > canvas.height + 10) continue;
            let fade_out = x > canvas.width - 60 ? Math.max(0, (canvas.width - x) / 60) : 1;
            drawPacketDot(ctx, x, y, 6, fill, stroke, fade_out);
        }
    });

    // Phase 4: Shared wireless channel "pipe" (starts thin, widens when "5Gbps" fades in)
    let pipe_left = 300;
    let pipe_right = 660;
    let pipe_thin_half_h = 10;
    let pipe_thick_half_h = 26;

    vid.add_object('pipe', { opacity: 0, thick_progress: 0, label_opacity: 0 }, (ctx, params) => {
        let half_h = lerp(pipe_thin_half_h, pipe_thick_half_h, easeOutCubic(params.thick_progress));
        let cur_pipe_top = cy - half_h;
        let cur_pipe_bot = cy + half_h;

        ctx.save();
        ctx.strokeStyle = '#888888';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        drawSequentialChains(ctx, [[{ x: pipe_left, y: cur_pipe_top }, { x: pipe_right, y: cur_pipe_top }]], 1.0);
        drawSequentialChains(ctx, [[{ x: pipe_left, y: cur_pipe_bot }, { x: pipe_right, y: cur_pipe_bot }]], 1.0);
        ctx.restore();

        if (params.label_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.label_opacity;
            ctx.fillStyle = '#555555';
            ctx.font = '24px "Noto Sans Mono"';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText('5Gbps', cx, cur_pipe_top - 12);
            ctx.restore();
        }
    });

    // Phase 4: Continuous alternating bursts of packets through the shared pipe
    let pipe_r = 7;
    let pipe_speed = 320;
    let pipe_interval = 0.095; // ~30px spacing inside the pipe
    let burst_size = 4;        // 4 red packets, then 4 green packets, taking turns evenly
    let p4_stream_dur = end_t - p4_start_t;

    let red_pipe_path = [
        { x: router_right - pipe_r, y: top_y },
        { x: 250, y: top_y },
        { x: pipe_left, y: cy },
        { x: pipe_right, y: cy },
        { x: 710, y: top_y },
        { x: phone_left + pipe_r, y: top_y }
    ];
    let green_pipe_path = [
        { x: router_right - pipe_r, y: bot_y },
        { x: 250, y: bot_y },
        { x: pipe_left, y: cy },
        { x: pipe_right, y: cy },
        { x: 710, y: bot_y },
        { x: phone_left + pipe_r, y: bot_y }
    ];
    let pipe_path_len = pathLength(red_pipe_path);
    let pipe_travel_time = pipe_path_len / pipe_speed;

    vid.add_object('pipe_packets', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        let total_pkts = Math.ceil(p4_stream_dur / pipe_interval) + 1;
        for (let i = 0; i < total_pkts; i++) {
            let spawn_t = i * pipe_interval;
            let age = params.elapsed - spawn_t;
            if (age < 0 || age > pipe_travel_time) continue;

            let is_red = (Math.floor(i / burst_size) % 2 === 0);
            let path = is_red ? red_pipe_path : green_pipe_path;
            let pos = getPointAlongPath(path, age * pipe_speed);
            drawPacketDot(
                ctx,
                pos.x,
                pos.y,
                pipe_r,
                is_red ? '#e53935' : '#43a047',
                is_red ? '#7f0000' : '#1b5e20'
            );
        }
    });

    // Foreground boxes (drawn on top of waves/packets so packets cleanly emerge/absorb at box edges)
    vid.add_object('my_router', { opacity: 0, slide_up: 0 }, (ctx, params) => {
        let y = lerp(cy, top_y, easeOutCubic(params.slide_up));
        let box = new DiagramBox({
            text: 'My\nRouter',
            width: box_w,
            height: box_h,
            font_size: 21,
            background_color: '#aaccee',
            position: { x: left_x, y }
        });
        ctx.lineWidth = 2;
        box.draw(ctx);
    });

    vid.add_object('my_phone', { opacity: 0, move_phase: 0, slide_up: 0 }, (ctx, params) => {
        let osc_y = cy - Math.sin(params.move_phase) * phone_amp;
        let y = lerp(osc_y, top_y, easeOutCubic(params.slide_up));
        let box = new DiagramBox({
            text: 'My\nPhone',
            width: box_w,
            height: box_h,
            font_size: 21,
            background_color: '#d9ead3',
            position: { x: right_x, y }
        });
        ctx.lineWidth = 2;
        box.draw(ctx);
    });

    let neighbor_router_box = new DiagramBox({
        text: "Neighbor's\nRouter",
        width: box_w,
        height: box_h,
        font_size: 20,
        background_color: '#fce5cd',
        position: { x: left_x, y: bot_y }
    });

    let neighbor_phone_box = new DiagramBox({
        text: "Neighbor's\nPhone",
        width: box_w,
        height: box_h,
        font_size: 20,
        background_color: '#fff2cc',
        position: { x: right_x, y: bot_y }
    });

    vid.add_object('neighbor_boxes', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        neighbor_router_box.draw(ctx);
        neighbor_phone_box.draw(ctx);
    });

    // Purple "2.5Gbps" labels above My Router and below Neighbor's Router
    vid.add_object('share_labels', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.font = 'bold 22px "Noto Sans Mono"';
        ctx.textAlign = 'center';

        ctx.textBaseline = 'bottom';
        ctx.fillText('2.5Gbps', left_x, top_y - box_h / 2 - 10);

        ctx.textBaseline = 'top';
        ctx.fillText('2.5Gbps', left_x, bot_y + box_h / 2 + 10);
        ctx.restore();
    });

    // Timeline orchestration (aligned to 29.97fps timecodes)
    // 1. 01:00:13:27 : Fade in title "WiFi Basics"
    vid.add_transition(['title'], start_t, fade, { opacity: 1 });

    // 2. 01:00:19:00 : Show My Router; 01:00:20:07 : Show My Phone
    vid.add_transition(['my_router'], my_router_t, fade, { opacity: 1 });
    vid.add_transition(['my_phone'], my_phone_t, fade, { opacity: 1 });

    // 3. 01:00:25:08 : Start phone moving; 01:00:27:12 : Start transmitting; 01:00:32:01 : Stop & settle
    vid.add_transition(['my_phone'], phone_move_start_t, phone_move_dur, { move_phase: 2 * Math.PI });
    vid.add_transition(['phase1_waves'], p1_tx_start_t, p1_total_dur, { elapsed: p1_total_dur });

    // 4. 01:00:34:07 : Slide My Router & My Phone up, fade in Neighbor boxes below
    vid.add_transition(['my_router', 'my_phone'], neighbor_t, 0.7, { slide_up: 1 });
    vid.add_transition(['neighbor_boxes'], neighbor_t + 0.25, fade, { opacity: 1 });

    // 5. 01:00:38:04 -> 01:00:42:04 : Overlapping colliding broadcasts
    vid.add_transition(['phase2_collision'], p2_start_t, p2_total_dur, { elapsed: p2_total_dur });

    // 6. 01:00:48:08 -> 01:01:05:13 : Taking turns (carrier-sense)
    vid.add_transition(['phase3_turns'], p3_start_t, p3_total_dur, { elapsed: p3_total_dur });

    // 7. 01:01:27:24 : Fade in thin pipe
    vid.add_transition(['pipe'], pipe_fade_t, fade, { opacity: 1 });

    // 8. 01:01:35:03 : Fade in "5Gbps" and widen the pipe
    vid.add_transition(['pipe'], pipe_5gbps_t, fade, { label_opacity: 1, thick_progress: 1 });

    // 9. 01:01:36:13 : Start taking turns through the pipe
    vid.add_transition(['pipe_packets'], p4_start_t, p4_stream_dur, { elapsed: p4_stream_dur });

    // 10. 01:01:39:14 : Show purple "2.5Gbps" labels
    vid.add_transition(['share_labels'], share_labels_t, fade, { opacity: 1 });

    // 11. 01:01:40:23 + 0.5s buffer : End of animation
    vid.set_duration(end_t);

    return vid;
}

function part9_wifi_combining(canvas) {
    let vid = new Timeline();
    vid.set_name("part9_wifi_combining");

    vid.add_object('title', { opacity: 0, text: 'WiFi Channel Width' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cx = body_grid.center().x;
    let cy = body_grid.center().y + 12; // Slightly below center to leave room for "WiFi Network" label above

    let box_w = 155;
    let box_h = 88;
    let left_x = body_grid.left_center().x + box_w / 2;
    let right_x = body_grid.right_center().x - box_w / 2;
    let router_right = left_x + box_w / 2;
    let phone_left = right_x - box_w / 2;

    let my_router_box = new DiagramBox({
        text: 'My\nRouter',
        width: box_w,
        height: box_h,
        font_size: 21,
        background_color: '#aaccee',
        position: { x: left_x, y: cy }
    });

    let my_phone_box = new DiagramBox({
        text: 'My\nPhone',
        width: box_w,
        height: box_h,
        font_size: 21,
        background_color: '#d9ead3',
        position: { x: right_x, y: cy }
    });

    // 5 parallel 20MHz pipes (index 2 is the initial center pipe; 0, 1, 3, 4 fade in above/below)
    let pipe_left = 300;
    let pipe_right = 660;
    let pipe_half_h = 11;
    let pipe_spacing = 68;
    let pipe_ys = [
        cy - 2 * pipe_spacing,
        cy - 1 * pipe_spacing,
        cy,
        cy + 1 * pipe_spacing,
        cy + 2 * pipe_spacing
    ];

    function drawPipe(ctx, y) {
        ctx.save();
        ctx.strokeStyle = '#888888';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        drawSequentialChains(ctx, [[{ x: pipe_left, y: y - pipe_half_h }, { x: pipe_right, y: y - pipe_half_h }]], 1.0);
        drawSequentialChains(ctx, [[{ x: pipe_left, y: y + pipe_half_h }, { x: pipe_right, y: y + pipe_half_h }]], 1.0);
        ctx.restore();
    }

    // Center pipe (fades in initially)
    vid.add_object('center_pipe', { opacity: 0 }, (ctx, params) => {
        drawPipe(ctx, pipe_ys[2]);
    });

    // 4 additional pipes + "20MHz" labels above all 5 pipes + "WiFi Network" enclosing box
    let group_left = pipe_left - 22;
    let group_right = pipe_right + 22;
    let group_top = pipe_ys[0] - pipe_half_h - 30;
    let group_bot = pipe_ys[4] + pipe_half_h + 16;

    vid.add_object('extra_pipes_and_group', { opacity: 0 }, (ctx, params) => {
        // Draw the 4 extra pipes (2 above, 2 below)
        drawPipe(ctx, pipe_ys[0]);
        drawPipe(ctx, pipe_ys[1]);
        drawPipe(ctx, pipe_ys[3]);
        drawPipe(ctx, pipe_ys[4]);

        // "20MHz" label above each of the 5 pipes
        ctx.save();
        ctx.fillStyle = '#555555';
        ctx.font = '15px "Noto Sans Mono"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        for (let y of pipe_ys) {
            ctx.fillText('20MHz', cx, y - pipe_half_h - 4);
        }

        // Outlined box around all 5 pipes with "WiFi Network" label at top
        ctx.strokeStyle = '#1565c0';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 5]);
        ctx.strokeRect(group_left, group_top, group_right - group_left, group_bot - group_top);

        ctx.setLineDash([]);
        ctx.fillStyle = '#1565c0';
        ctx.font = '22px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('WiFi Network', cx, group_top - 8);
        ctx.restore();
    });

    // Parallel continuous stream of packets flowing from My Router through all 5 pipes to My Phone
    let pkt_r = 6;
    let pkt_speed = 290; // px/s
    let pkt_interval = 0.13;
    let stream_dur = 6.0;

    let pipe_paths = pipe_ys.map(y => {
        let pts = [
            { x: router_right - pkt_r, y: cy },
            { x: 235, y: cy },
            { x: pipe_left, y: y },
            { x: pipe_right, y: y },
            { x: 725, y: cy },
            { x: phone_left + pkt_r, y: cy }
        ];
        let len = pathLength(pts);
        return { pts, len, travel: len / pkt_speed };
    });

    vid.add_object('packets', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        let count = Math.ceil(stream_dur / pkt_interval) + 1;
        for (let p = 0; p < pipe_paths.length; p++) {
            let { pts, travel } = pipe_paths[p];
            for (let i = 0; i < count; i++) {
                let spawn_t = i * pkt_interval;
                let age = params.elapsed - spawn_t;
                if (age < 0 || age > travel) continue;

                let pos = getPointAlongPath(pts, age * pkt_speed);
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, pkt_r, 0, 2 * Math.PI);
                ctx.fillStyle = '#e53935';
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = '#7f0000';
                ctx.stroke();
            }
        }
    });

    // Foreground boxes (drawn on top of packets so packets cleanly exit Router and enter Phone)
    vid.add_object('boxes', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        my_router_box.draw(ctx);
        my_phone_box.draw(ctx);
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title, My Router, My Phone, and the single center pipe
    vid.add_transition(['title', 'boxes', 'center_pipe'], t, fade, { opacity: 1 });
    t += fade + 0.8;

    // 2. Fade in 4 more pipes above/below, "20MHz" labels, and "WiFi Network" outlined box
    vid.add_transition(['extra_pipes_and_group'], t, fade, { opacity: 1 });
    t += fade + 0.7;

    // 3. Continuous parallel packet stream through all 5 pipes
    vid.add_transition(['packets'], t, stream_dur, { elapsed: stream_dur });
    t += stream_dur;

    vid.set_duration(t);

    return vid;
}

function part9_mimo(canvas) {
    let vid = new Timeline();
    vid.set_name("part9_mimo");

    vid.add_object('title', { opacity: 0, text: 'MIMO' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cx = body_grid.center().x;
    let cy = body_grid.center().y;

    let box_w = 175;
    let full_h = 370;
    let top_edge = cy - full_h / 2;    // 115
    let bot_edge = cy + full_h / 2;    // 485

    let left_x = body_grid.left_center().x + box_w / 2;   // 117.5
    let right_x = body_grid.right_center().x - box_w / 2; // 842.5
    let router_right = left_x + box_w / 2;                // 205
    let client_left = right_x - box_w / 2;                // 755

    let ant_len = 28;
    let ant_ys = [
        cy - 135,
        cy - 45,
        cy + 45,
        cy + 135
    ];

    // Classic schematic antenna: horizontal stem with outward triangle at the end
    function drawAntenna(ctx, base_x, y, dir, alpha = 1) {
        if (alpha <= 0) return;
        let tip_x = base_x + dir * ant_len;
        let tri_base_x = tip_x - dir * 11;
        let tri_half_h = 10;

        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Main stick from box edge to antenna tip
        ctx.beginPath();
        ctx.moveTo(base_x, y);
        ctx.lineTo(tip_x, y);
        ctx.stroke();

        // Triangle at the end
        ctx.beginPath();
        ctx.moveTo(tri_base_x, y);
        ctx.lineTo(tip_x, y - tri_half_h);
        ctx.lineTo(tip_x, y + tri_half_h);
        ctx.closePath();
        ctx.stroke();

        ctx.restore();
    }

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 2, 55, 7); // 01:02:55:07 -> animation start (t = 0)
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let fade = 0.5;
    let start_t = 0;                                // 01:02:55:07 -> 0.00s
    let ant1_t = edit_tc(1, 3, 1, 9);               // 01:03:01:09 -> ~6.07s
    let ant4_t = edit_tc(1, 3, 5, 14);              // 01:03:05:14 -> ~10.24s
    let mimo_start_t = edit_tc(1, 3, 12, 8);        // 01:03:12:08 -> ~17.05s
    let split2_t = edit_tc(1, 3, 19, 25);           // 01:03:19:25 -> ~24.62s
    let split4_t = edit_tc(1, 3, 24, 2);            // 01:03:24:02 -> ~28.86s
    let spread_t = edit_tc(1, 3, 27, 11);           // 01:03:27:11 -> ~32.17s
    let labels_t = edit_tc(1, 3, 31, 22);           // 01:03:31:22 -> ~36.54s
    let end_t = edit_tc(1, 3, 37, 20) + 0.5;        // 01:03:37:20 + 0.5s buffer -> ~42.98s

    // 4-color MIMO spatial streams (each router antenna -> all 4 client antennas)
    let stream_colors = [
        { fill: '#e53935', stroke: '#7f0000', line: 'rgba(229, 57, 53, 0.16)' }, // Red
        { fill: '#1e88e5', stroke: '#0d47a1', line: 'rgba(30, 136, 229, 0.16)' }, // Blue
        { fill: '#43a047', stroke: '#1b5e20', line: 'rgba(67, 160, 71, 0.16)' },  // Green
        { fill: '#fb8c00', stroke: '#e65100', line: 'rgba(251, 140, 0, 0.16)' }   // Orange
    ];

    let mimo_dur = split2_t - mimo_start_t;
    let mimo_speed = 280; // px/s
    let mimo_interval = 0.48;
    let mimo_r = 5.5;
    let stream_start_x = router_right + ant_len + 2;
    let stream_end_x = client_left - ant_len - 2;

    vid.add_object('mimo_streams', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        // Draw faint guide lines first
        ctx.save();
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        for (let i = 0; i < 4; i++) {
            ctx.strokeStyle = stream_colors[i].line;
            for (let j = 0; j < 4; j++) {
                ctx.beginPath();
                ctx.moveTo(stream_start_x, ant_ys[i]);
                ctx.lineTo(stream_end_x, ant_ys[j]);
                ctx.stroke();
            }
        }
        ctx.restore();

        // Draw colored packet circles along all 16 spatial paths
        let count = Math.ceil(mimo_dur / mimo_interval) + 1;
        for (let i = 0; i < 4; i++) {
            let c = stream_colors[i];
            for (let j = 0; j < 4; j++) {
                let p0 = { x: stream_start_x, y: ant_ys[i] };
                let p1 = { x: stream_end_x, y: ant_ys[j] };
                let dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
                let travel = dist / mimo_speed;
                let stagger = ((i * 4 + j) % 4) * (mimo_interval / 4);

                for (let k = 0; k < count; k++) {
                    let spawn_t = k * mimo_interval + stagger;
                    let age = params.elapsed - spawn_t;
                    if (age < 0 || age > travel) continue;

                    let ratio = age / travel;
                    let x = lerp(p0.x, p1.x, ratio);
                    let y = lerp(p0.y, p1.y, ratio);

                    ctx.beginPath();
                    ctx.arc(x, y, mimo_r, 0, 2 * Math.PI);
                    ctx.fillStyle = c.fill;
                    ctx.fill();
                    ctx.lineWidth = 1.2;
                    ctx.strokeStyle = c.stroke;
                    ctx.stroke();
                }
            }
        }
    });

    // Left Router box + its 4 attached antennas
    vid.add_object('router', { opacity: 0, ant1_opacity: 0, ant_extra_opacity: 0, mimo_label: 0 }, (ctx, params) => {
        // Antennas on right (inner) side
        drawAntenna(ctx, router_right, ant_ys[0], 1, params.ant1_opacity);
        for (let i = 1; i < 4; i++) {
            drawAntenna(ctx, router_right, ant_ys[i], 1, params.ant_extra_opacity);
        }

        // Router box
        let box = new DiagramBox({
            text: '',
            width: box_w,
            height: full_h,
            background_color: '#aaccee',
            position: { x: left_x, y: cy }
        });
        ctx.lineWidth = 2;
        box.draw(ctx);

        // Cross-fade label: "Router" -> "4x4"
        ctx.save();
        ctx.font = '24px "Noto Sans"';
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (params.mimo_label < 1) {
            ctx.save();
            ctx.globalAlpha *= (1 - params.mimo_label);
            ctx.fillText('Router', left_x, cy);
            ctx.restore();
        }
        if (params.mimo_label > 0) {
            ctx.save();
            ctx.globalAlpha *= params.mimo_label;
            ctx.font = 'bold 26px "Noto Sans Mono"';
            ctx.fillText('4x4', left_x, cy);
            ctx.restore();
        }
        ctx.restore();
    });

    // Right Client box(es): smoothly splits 1 -> 2 -> 4, spaces out, then remerges top 2 into 2x2
    vid.add_object('client', {
        opacity: 0,
        ant1_opacity: 0,
        ant_extra_opacity: 0,
        split2: 0,
        split4: 0,
        spread: 0,
        merge_top: 0,
        mimo_label: 0
    }, (ctx, params) => {
        let s2 = easeOutCubic(params.split2);
        let s4 = easeOutCubic(params.split4);
        let sp = easeOutCubic(params.spread);
        let mt = easeOutCubic(params.merge_top);

        let cur_top_edge = lerp(top_edge, top_edge - 25, sp);
        let cur_bot_edge = lerp(bot_edge, bot_edge + 25, sp);
        let cur_total_h = cur_bot_edge - cur_top_edge;

        let gap_mid = lerp(24, 48, sp) * s2;
        let gap_top = lerp(20, 48, sp) * s4 * (1 - mt);
        let gap_bot = lerp(20, 48, sp) * s4;

        // Compute the 4 vertical slots from cur_top_edge..cur_bot_edge
        let half_h = (cur_total_h - gap_mid) / 2;
        let top_half_start = cur_top_edge;
        let bot_half_start = cur_top_edge + half_h + gap_mid;

        let q_top_h = (half_h - gap_top) / 2;
        let q_bot_h = (half_h - gap_bot) / 2;

        // Slot intervals [y0, y1] for the 4 quadrants
        let slots = [
            { y0: top_half_start, y1: top_half_start + q_top_h },
            { y0: top_half_start + q_top_h + gap_top, y1: top_half_start + half_h },
            { y0: bot_half_start, y1: bot_half_start + q_bot_h },
            { y0: bot_half_start + q_bot_h + gap_bot, y1: cur_bot_edge }
        ];

        // Draw 4 client antennas centered in each quadrant (interpolated cleanly from initial ant_ys)
        let cur_ant_ys = slots.map((s, idx) => {
            let slot_mid = (s.y0 + s.y1) / 2;
            return lerp(ant_ys[idx], slot_mid, s2);
        });
        drawAntenna(ctx, client_left, cur_ant_ys[0], -1, params.ant1_opacity);
        for (let i = 1; i < 4; i++) {
            drawAntenna(ctx, client_left, cur_ant_ys[i], -1, params.ant_extra_opacity);
        }

        // Helper to draw a client sub-box with optional cross-faded label
        let drawClientRect = (y0, y1, text_a, alpha_a, text_b, alpha_b, mono_b = false) => {
            let h = y1 - y0;
            let mid_y = (y0 + y1) / 2;
            let box = new DiagramBox({
                text: '',
                width: box_w,
                height: h,
                background_color: '#d9ead3',
                position: { x: right_x, y: mid_y }
            });
            ctx.lineWidth = 2;
            box.draw(ctx);

            ctx.save();
            ctx.fillStyle = '#000000';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (text_a && alpha_a > 0.01) {
                ctx.save();
                ctx.globalAlpha *= alpha_a;
                ctx.font = '21px "Noto Sans"';
                ctx.fillText(text_a, right_x, mid_y);
                ctx.restore();
            }
            if (text_b && alpha_b > 0.01) {
                ctx.save();
                ctx.globalAlpha *= alpha_b;
                ctx.font = mono_b ? 'bold 24px "Noto Sans Mono"' : '21px "Noto Sans"';
                ctx.fillText(text_b, right_x, mid_y);
                ctx.restore();
            }
            ctx.restore();
        };

        if (params.split2 <= 0.001) {
            // Single "Client" box
            drawClientRect(top_edge, bot_edge, 'Client', 1, '', 0);
        } else if (params.split4 <= 0.001) {
            // 2 boxes: "Device 1" (top) and "Device 2" (bottom)
            drawClientRect(slots[0].y0, slots[1].y1, 'Client', 1 - s2, 'Device 1', s2);
            drawClientRect(slots[2].y0, slots[3].y1, '', 0, 'Device 2', s2);
        } else if (params.merge_top <= 0.001) {
            // 4 boxes: Device 1..4 (1x1)
            drawClientRect(slots[0].y0, slots[0].y1, 'Device 1', 1, '', 0);
            drawClientRect(slots[1].y0, slots[1].y1, 'Device 2', s4, '', 0);
            drawClientRect(slots[2].y0, slots[2].y1, 'Device 3', s4, '', 0);
            drawClientRect(slots[3].y0, slots[3].y1, 'Device 4', s4, '', 0);
        } else {
            // Top 2 remerging into 2x2; bottom 2 stay 1x1; labels swap to 2x2 / 1x1
            let ml = params.mimo_label;
            if (mt < 0.99) {
                // Draw closing top two boxes
                drawClientRect(slots[0].y0, slots[0].y1, 'Device 1', 1 - mt, '', 0);
                drawClientRect(slots[1].y0, slots[1].y1, 'Device 2', 1 - mt, '', 0);
            } else {
                // Fully merged top 2x2 box
                drawClientRect(slots[0].y0, slots[1].y1, '', 0, '2x2', ml, true);
            }
            if (mt >= 0.5 && mt < 0.99) {
                // Smoothly fade in "2x2" centered over the merging top pair
                ctx.save();
                ctx.globalAlpha *= ml;
                ctx.fillStyle = '#000000';
                ctx.font = 'bold 24px "Noto Sans Mono"';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('2x2', right_x, (slots[0].y0 + slots[1].y1) / 2);
                ctx.restore();
            }
            drawClientRect(slots[2].y0, slots[2].y1, 'Device 3', 1 - ml, '1x1', ml, true);
            drawClientRect(slots[3].y0, slots[3].y1, 'Device 4', 1 - ml, '1x1', ml, true);
        }
    });

    // Purple "Antenna" label with arrows pointing to both initial antennas
    vid.add_object('antenna_label', { opacity: 0 }, (ctx, params) => {
        let y = ant_ys[0];
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        ctx.font = '22px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Antenna', cx, y);

        // Left arrow -> Router antenna
        drawArrowPos(
            ctx,
            { x: cx - 58, y },
            { x: router_right + ant_len + 10, y },
            3,
            12,
            false
        );

        // Right arrow -> Client antenna
        drawArrowPos(
            ctx,
            { x: cx + 58, y },
            { x: client_left - ant_len - 10, y },
            3,
            12,
            false
        );
        ctx.restore();
    });

    // "4x Throughput" label above the MIMO spatial streams
    vid.add_object('mimo_throughput_label', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.font = 'bold 24px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('4x Throughput', cx, ant_ys[0] - 24);
        ctx.restore();
    });

    // Timeline orchestration (aligned to 29.97fps timecodes)
    // 1. 01:02:55:07 : Fade in title "MIMO", Router box, and Client box
    vid.add_transition(['title', 'router', 'client'], start_t, fade, { opacity: 1 });

    // 2. 01:03:01:09 : Show 1st antenna on each side + purple "Antenna" label & arrows
    vid.add_transition(['router', 'client'], ant1_t, fade, { ant1_opacity: 1 });
    vid.add_transition(['antenna_label'], ant1_t, fade, { opacity: 1 });

    // 3. 01:03:05:14 : Fade out purple "Antenna" label and reveal 4 antennas on each side
    vid.add_transition(['antenna_label'], ant4_t, fade, { opacity: 0 });
    vid.add_transition(['router', 'client'], ant4_t, fade, { ant_extra_opacity: 1 });

    // 4. 01:03:12:08 : Start 4-color MIMO packet flow + "4x Throughput" label (fades out right at split2)
    vid.add_transition(['mimo_streams'], mimo_start_t, mimo_dur, { elapsed: mimo_dur });
    vid.add_transition(['mimo_throughput_label'], mimo_start_t, fade, { opacity: 1 });
    vid.add_transition(['mimo_streams', 'mimo_throughput_label'], split2_t - 0.4, 0.4, { opacity: 0 });

    // 5. 01:03:19:25 : Split Client box into 2 devices ("Device 1", "Device 2")
    vid.add_transition(['client'], split2_t, 0.8, { split2: 1 });

    // 6. 01:03:24:02 : Split into 4 1x1 devices ("Device 1".."Device 4")
    vid.add_transition(['client'], split4_t, 0.8, { split4: 1 });

    // 7. 01:03:27:11 : Space out the 4 devices
    vid.add_transition(['client'], spread_t, 0.6, { spread: 1 });

    // 8. 01:03:31:22 : Remerge top 2 devices into 2x2 and swap all labels to 4x4, 2x2, 1x1
    vid.add_transition(['client'], labels_t, 0.8, { merge_top: 1, mimo_label: 1 });
    vid.add_transition(['router'], labels_t, 0.8, { mimo_label: 1 });

    // 9. 01:03:37:20 + 0.5s buffer : End of animation
    vid.set_duration(end_t);

    return vid;
}

function part9_diplexer(canvas) {
    let vid = new Timeline();
    vid.set_name("part9_diplexer");

    vid.add_object('title', { opacity: 0, text: 'Diplexer' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let rows = body_grid.split(2, 1);
    let top_cy = rows.cell(0, 0).center().y;
    let bot_cy = rows.cell(1, 0).center().y - 12;

    let radio_w = 180;
    let radio_h = 60;
    let radio_dy = 42;
    let left_x = body_grid.left_center().x + radio_w / 2;
    let radio_right = left_x + radio_w / 2;

    let dip_w = 150;
    let dip_h = 144;
    let dip_x = 435;
    let dip_left = dip_x - dip_w / 2;
    let dip_right = dip_x + dip_w / 2;

    let ant_w = 180;
    let ant_h = 90;
    let ant_x = 740;
    let ant_left = ant_x - ant_w / 2;
    let ant_right = ant_x + ant_w / 2;

    // Top half boxes (2.4GHz + 5GHz -> Diplexer -> 2.4 + 5GHz Antenna)
    let top_radio1 = new DiagramBox({
        text: '2.4Ghz Radio',
        width: radio_w,
        height: radio_h,
        font_size: 20,
        background_color: '#d9ead3',
        position: { x: left_x, y: top_cy - radio_dy }
    });

    let top_radio2 = new DiagramBox({
        text: '5Ghz Radio',
        width: radio_w,
        height: radio_h,
        font_size: 20,
        background_color: '#d9ead3',
        position: { x: left_x, y: top_cy + radio_dy }
    });

    let top_diplexer = new DiagramBox({
        text: 'Diplexer',
        width: dip_w,
        height: dip_h,
        font_size: 22,
        background_color: '#aaccee',
        position: { x: dip_x, y: top_cy }
    });

    let top_antenna = new DiagramBox({
        text: '2.4 + 5Ghz\nAntenna',
        width: ant_w,
        height: ant_h,
        font_size: 21,
        background_color: '#fce5cd',
        position: { x: ant_x, y: top_cy }
    });

    // Bottom half boxes (5GHz + 6GHz -> Diplexer -> stub + red X)
    let bot_radio1 = new DiagramBox({
        text: '5Ghz Radio',
        width: radio_w,
        height: radio_h,
        font_size: 20,
        background_color: '#d9ead3',
        position: { x: left_x, y: bot_cy - radio_dy }
    });

    let bot_radio2 = new DiagramBox({
        text: '6Ghz Radio',
        width: radio_w,
        height: radio_h,
        font_size: 20,
        background_color: '#d9ead3',
        position: { x: left_x, y: bot_cy + radio_dy }
    });

    let bot_diplexer = new DiagramBox({
        text: 'Diplexer',
        width: dip_w,
        height: dip_h,
        font_size: 22,
        background_color: '#aaccee',
        position: { x: dip_x, y: bot_cy }
    });

    // Top diagram
    vid.add_object('top_diagram', { opacity: 0 }, (ctx, params) => {
        // Connecting wires
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        drawSequentialChains(ctx, [[{ x: radio_right, y: top_cy - radio_dy }, { x: dip_left, y: top_cy - radio_dy }]], 1.0);
        drawSequentialChains(ctx, [[{ x: radio_right, y: top_cy + radio_dy }, { x: dip_left, y: top_cy + radio_dy }]], 1.0);
        drawSequentialChains(ctx, [[{ x: dip_right, y: top_cy }, { x: ant_left, y: top_cy }]], 1.0);
        ctx.restore();

        // Boxes
        ctx.lineWidth = 2;
        top_radio1.draw(ctx);
        top_radio2.draw(ctx);
        top_diplexer.draw(ctx);
        top_antenna.draw(ctx);
    });

    // Green checkmark emoji to the right of the top antenna (with pop-in scale)
    vid.add_object('checkmark', { opacity: 0, scale_progress: 0 }, (ctx, params) => {
        let s = lerp(0.5, 1.0, easeOutCubic(params.scale_progress));
        ctx.save();
        ctx.translate(ant_right + 52, top_cy);
        ctx.scale(s, s);
        ctx.textDrawingMode = "glyph";
        ctx.font = '52px "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✅', 0, 0);
        ctx.restore();
    });

    // Bottom diagram (5GHz + 6GHz -> Diplexer -> wire stub + red X)
    vid.add_object('bot_diagram', { opacity: 0 }, (ctx, params) => {
        // Connecting wires + right stub
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        drawSequentialChains(ctx, [[{ x: radio_right, y: bot_cy - radio_dy }, { x: dip_left, y: bot_cy - radio_dy }]], 1.0);
        drawSequentialChains(ctx, [[{ x: radio_right, y: bot_cy + radio_dy }, { x: dip_left, y: bot_cy + radio_dy }]], 1.0);
        drawSequentialChains(ctx, [[{ x: dip_right, y: bot_cy }, { x: ant_left - 15, y: bot_cy }]], 1.0);
        ctx.restore();

        // Boxes
        ctx.lineWidth = 2;
        bot_radio1.draw(ctx);
        bot_radio2.draw(ctx);
        bot_diplexer.draw(ctx);

        // Red 'X' instead of antenna box
        ctx.save();
        ctx.textDrawingMode = "glyph";
        ctx.font = '56px "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('❌', ant_left + 32, bot_cy);
        ctx.restore();

        // Bottom note
        ctx.save();
        ctx.fillStyle = '#777777';
        ctx.font = '14px "Noto Sans"';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('* For simultaneous transmission on both frequencies', body_grid.left_center().x, body_grid.bottom_center().y);
        ctx.restore();
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title "Diplexer"
    vid.add_transition(['title'], t, fade, { opacity: 1 });
    t += fade + 0.4;

    // 2. Fade in top diagram (2.4Ghz + 5Ghz -> Diplexer -> 2.4 + 5Ghz Antenna)
    vid.add_transition(['top_diagram'], t, fade, { opacity: 1 });
    t += fade + 0.7;

    // 3. Animate green checkmark emoji to the right of the antenna
    vid.add_transition(['checkmark'], t, 0.45, { opacity: 1, scale_progress: 1 });
    t += 0.45 + 1.0;

    // 4. Fade in bottom diagram (5Ghz + 6Ghz -> Diplexer -> stub + red X)
    vid.add_transition(['bot_diagram'], t, fade, { opacity: 1 });
    t += fade + 2.5;

    vid.set_duration(t);

    return vid;
}

function part12_signal_loss(canvas) {
    let vid = new Timeline();
    vid.set_name("part12_signal_loss");

    vid.add_object('title', { opacity: 0, text: 'Signal Loss' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cx = body_grid.center().x;
    let cy = body_grid.center().y;
    let wave_left = body_grid.left_center().x;
    let wave_right = body_grid.right_center().x;
    let wave_w = wave_right - wave_left;

    // Build exact ASCII binary bit array for "Hello World"
    let message = 'Hello World';
    let bit_array = [];
    let byte_strings = [];
    for (let i = 0; i < message.length; i++) {
        let bin = message.charCodeAt(i).toString(2).padStart(8, '0');
        byte_strings.push(bin);
        for (let b = 0; b < 8; b++) {
            bit_array.push(bin[b] === '1' ? 1 : 0);
        }
    }
    let binary_display = byte_strings.slice(0, 4).join(' ') + ' ...';

    // Use a 32-bit periodic slice ("Hell" = 01001000 01100101 01101100 01101100)
    // and precompute its exact Fourier series so we can apply true physical transmission-line loss:
    //   H(f) = exp(-(1 + j) * alpha_skin * sqrt(f) - (alpha_diel + j * beta_diel) * f)
    // Skin effect (sqrt(f) with exact 45-deg causal phase) produces long creeping tails & ISI,
    // while dielectric loss (linear in f) rounds off sharp edges and collapses high-frequency pulses.
    let period_bits = 32;
    let seq_bits = bit_array.slice(0, period_bits);
    let num_harmonics = 128;
    let dc_term = 0;
    for (let n = 0; n < period_bits; n++) {
        dc_term += (seq_bits[n] ? 1 : -1) / period_bits;
    }

    // Exact analytic Fourier coefficients of the piecewise-constant square wave over [0, period_bits)
    // Multiplied by Lanczos sigma factor to completely eliminate Gibbs ringing on sharp edges
    let harm_cos = new Float64Array(num_harmonics + 1);
    let harm_sin = new Float64Array(num_harmonics + 1);
    for (let k = 1; k <= num_harmonics; k++) {
        let a_k = 0;
        let b_k = 0;
        let w = (2 * Math.PI * k) / period_bits;
        for (let n = 0; n < period_bits; n++) {
            let v = seq_bits[n] ? 1 : -1;
            a_k += v * (Math.sin(w * (n + 1)) - Math.sin(w * n));
            b_k += v * (Math.cos(w * n) - Math.cos(w * (n + 1)));
        }
        let x_sig = (Math.PI * k) / (num_harmonics + 1);
        let lanczos = Math.sin(x_sig) / x_sig;
        harm_cos[k] = (a_k / (Math.PI * k)) * lanczos;
        harm_sin[k] = (b_k / (Math.PI * k)) * lanczos;
    }

    function evalTransmissionLineWaveform(u_start, num_bits_visible, alpha_skin, alpha_diel, num_samples) {
        // Apply H(f_k) = exp(-(1+j)*alpha_skin*sqrt(f_k) - (alpha_diel + j*0.18*alpha_diel)*f_k)
        // where f_k = k / period_bits (cycles per bit period)
        let filt_cos = new Float64Array(num_harmonics + 1);
        let filt_sin = new Float64Array(num_harmonics + 1);
        let max_k = num_harmonics;

        for (let k = 1; k <= num_harmonics; k++) {
            let f_k = k / period_bits;
            let s_term = alpha_skin * Math.sqrt(f_k);
            let d_term = alpha_diel * f_k;
            let mag = Math.exp(-(s_term + d_term));
            // Causal phase lag (exact 45-deg skin-effect dispersion + subtle dielectric dispersion)
            let phi = -(s_term + 0.18 * d_term);
            let c_p = Math.cos(phi);
            let s_p = Math.sin(phi);
            let a = harm_cos[k];
            let b = harm_sin[k];
            // Shift cos(w*u + phi) = cos(phi)*cos(w*u) - sin(phi)*sin(w*u)
            filt_cos[k] = mag * (a * c_p + b * s_p);
            filt_sin[k] = mag * (b * c_p - a * s_p);
        }

        let pts = [];
        for (let s = 0; s <= num_samples; s++) {
            let frac = s / num_samples;
            let u = u_start + frac * num_bits_visible;
            let y_val = dc_term;
            let w0 = (2 * Math.PI * u) / period_bits;
            for (let k = 1; k <= max_k; k++) {
                let ang = k * w0;
                y_val += filt_cos[k] * Math.cos(ang) + filt_sin[k] * Math.sin(ang);
            }
            pts.push({
                x: wave_left + frac * wave_w,
                y_norm: y_val
            });
        }
        return pts;
    }

    // 1. "Hello World" string (starts at center, slides down twice)
    vid.add_object('hello_text', { opacity: 0, push1: 0, push2: 0 }, (ctx, params) => {
        let p1 = easeOutCubic(params.push1);
        let p2 = easeOutCubic(params.push2);
        let y = cy + p1 * 95 + p2 * 80; // 300 -> 395 -> 475

        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.font = '32px "Noto Sans Mono"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('"Hello World"', cx, y);
        ctx.restore();
    });

    // 2. Binary representation + upward arrow from "Hello World" -> Binary
    vid.add_object('binary_text', { opacity: 0, push2: 0 }, (ctx, params) => {
        let p2 = easeOutCubic(params.push2);
        let y = cy + p2 * 85; // 300 -> 385
        let hello_y = (cy + 95) + p2 * 80; // 395 -> 475

        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.strokeStyle = '#000000';

        // Arrow pointing from "Hello World" up to binary
        drawArrowPos(
            ctx,
            { x: cx, y: hello_y - 24 },
            { x: cx, y: y + 22 },
            3,
            12,
            false
        );

        ctx.font = '24px "Noto Sans Mono"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(binary_display, cx, y);
        ctx.restore();
    });

    // 3. Arrow from Binary up to Square Wave (fades out with string & binary)
    vid.add_object('wave_arrow', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.strokeStyle = '#000000';
        drawArrowPos(
            ctx,
            { x: cx, y: 385 - 22 },
            { x: cx, y: 245 + 48 },
            3,
            12,
            false
        );
        ctx.restore();
    });

    // 4. Square wave (dashed gray ideal reference + blue RC-degraded waveform)
    // Zooms in vertically & horizontally, then increases frequency so the eye closes!
    vid.add_object('signal_wave', { opacity: 0, zoom: 0, speed: 0 }, (ctx, params) => {
        let z = easeOutCubic(params.zoom);
        let sp = params.speed;
        let sp_eased = sp * sp; // Smooth acceleration of bit rate

        let wave_cy = lerp(245, cy + 5, z);
        let amp = lerp(38, 155, z);

        // Frequency ramps from 1 GHz (clean steady-state) -> 25 GHz (heavy skin-effect + dielectric loss)
        // Skin effect scales with sqrt(f), dielectric loss scales linearly with f
        let freq_ghz = lerp(1.0, 25.0, sp_eased);
        let visual_compress = lerp(1.0, 3.2, sp_eased);
        let base_bits = lerp(22, 7.5, z);
        let num_bits = base_bits * visual_compress;

        // Keep center of zoomed window anchored around bit 12.5 ('e' -> 'l' transitions)
        let u_center = 12.5 + sp * 6.0;
        let u_start = u_center - num_bits / 2;

        let alpha_skin = lerp(0.03, 0.08, z) * Math.sqrt(freq_ghz);
        let alpha_diel = lerp(0.03, 0.075, z) * freq_ghz;

        let bit_at = (idx) => {
            let m = ((idx % period_bits) + period_bits) % period_bits;
            return seq_bits[m] ? 1 : -1;
        };

        ctx.save();

        // Clip cleanly to the wave drawing area
        ctx.beginPath();
        ctx.rect(wave_left, wave_cy - amp - 12, wave_w, 2 * amp + 24);
        ctx.clip();

        // Subtle center threshold reference line when zoomed in
        if (z > 0.01) {
            ctx.save();
            ctx.globalAlpha *= 0.25 * z;
            ctx.strokeStyle = '#999999';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 6]);
            ctx.beginPath();
            ctx.moveTo(wave_left, wave_cy);
            ctx.lineTo(wave_right, wave_cy);
            ctx.stroke();
            ctx.restore();
        }

        // 1. Perfect dashed gray square wave (stays square even as speed increases)
        ctx.save();
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();

        let first_b = Math.floor(u_start);
        let last_b = Math.ceil(u_start + num_bits);
        let prev_y = null;
        for (let b = first_b; b <= last_b; b++) {
            let x0 = wave_left + ((b - u_start) / num_bits) * wave_w;
            let x1 = wave_left + ((b + 1 - u_start) / num_bits) * wave_w;
            let y = wave_cy - bit_at(b) * amp;
            if (prev_y === null) {
                ctx.moveTo(x0, y);
            } else if (prev_y !== y) {
                ctx.lineTo(x0, y);
            }
            ctx.lineTo(x1, y);
            prev_y = y;
        }
        ctx.stroke();
        ctx.restore();

        // 2. Blue signal wave (true skin-effect + dielectric-loss transmission line response)
        let samples = 360;
        let rc_pts = evalTransmissionLineWaveform(u_start, num_bits, alpha_skin, alpha_diel, samples);

        ctx.strokeStyle = '#1565c0';
        ctx.lineWidth = lerp(2.8, 3.5, z);
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < rc_pts.length; i++) {
            let px = rc_pts[i].x;
            let py = wave_cy - rc_pts[i].y_norm * amp;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.restore();

        // Subtle frequency indicator in top-right (1.0 GHz -> 25.0 GHz) once zoomed in
        if (z > 0.5) {
            ctx.save();
            ctx.globalAlpha *= Math.min(1, (z - 0.5) * 2);
            ctx.fillStyle = '#555555';
            ctx.font = '20px "Noto Sans Mono"';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText(`${freq_ghz.toFixed(1)} GHz`, wave_right, body_grid.top_center().y);
            ctx.restore();
        }
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title "Signal Loss"
    vid.add_transition(['title'], t, fade, { opacity: 1 });
    t += fade + 0.4;

    // 2. Fade in "Hello World" in center
    vid.add_transition(['hello_text'], t, fade, { opacity: 1 });
    t += fade + 0.7;

    // 3. Slide "Hello World" down and reveal binary + arrow in center
    vid.add_transition(['hello_text'], t, 0.6, { push1: 1 });
    vid.add_transition(['binary_text'], t + 0.2, fade, { opacity: 1 });
    t += 0.7 + 0.8;

    // 4. Slide "Hello World" & binary down and reveal square wave (+ dashed ideal wave) in center
    vid.add_transition(['hello_text', 'binary_text'], t, 0.6, { push2: 1 });
    vid.add_transition(['signal_wave', 'wave_arrow'], t + 0.2, fade, { opacity: 1 });
    t += 0.7 + 1.0;

    // 5. Fade out string, binary, and arrows while zooming into the square wave (revealing RC curves)
    vid.add_transition(['hello_text', 'binary_text', 'wave_arrow'], t, fade, { opacity: 0 });
    vid.add_transition(['signal_wave'], t + 0.15, 1.1, { zoom: 1 });
    t += 1.25 + 1.2;

    // 6. Ramp speed up faster and faster -> peaks round out and the eye closes
    vid.add_transition(['signal_wave'], t, 5.0, { speed: 1 });
    t += 5.0 + 1.5;

    vid.set_duration(t);

    return vid;
}

function part12_retimer(canvas) {
    let vid = new Timeline();
    vid.set_name("part12_retimer");

    vid.add_object('title', { opacity: 0, text: 'Retimer / Redriver' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cx = body_grid.center().x;
    let cy = body_grid.center().y;

    let box_w = 160;
    let box_h = 170;
    let magic_box = new DiagramBox({
        text: 'Magic',
        width: box_w,
        height: box_h,
        font_size: 26,
        background_color: '#e6d9f2',
        position: { x: cx, y: cy }
    });

    let left_x0 = body_grid.left_center().x;       // 30
    let left_x1 = cx - box_w / 2;                  // 400
    let right_x0 = cx + box_w / 2;                 // 560
    let right_x1 = body_grid.right_center().x;     // 930
    let side_w = left_x1 - left_x0;                // 370
    let wave_amp = 68;

    // 16-bit periodic pattern with a mix of single pulses and multi-bit runs
    let seq_bits = [0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1];
    let period_bits = seq_bits.length;
    let num_harmonics = 96;
    let dc_term = 0;
    for (let n = 0; n < period_bits; n++) {
        dc_term += (seq_bits[n] ? 1 : -1) / period_bits;
    }

    let harm_cos = new Float64Array(num_harmonics + 1);
    let harm_sin = new Float64Array(num_harmonics + 1);
    for (let k = 1; k <= num_harmonics; k++) {
        let a_k = 0;
        let b_k = 0;
        let w = (2 * Math.PI * k) / period_bits;
        for (let n = 0; n < period_bits; n++) {
            let v = seq_bits[n] ? 1 : -1;
            a_k += v * (Math.sin(w * (n + 1)) - Math.sin(w * n));
            b_k += v * (Math.cos(w * n) - Math.cos(w * (n + 1)));
        }
        let x_sig = (Math.PI * k) / (num_harmonics + 1);
        let lanczos = Math.sin(x_sig) / x_sig;
        harm_cos[k] = (a_k / (Math.PI * k)) * lanczos;
        harm_sin[k] = (b_k / (Math.PI * k)) * lanczos;
    }

    function precomputeFilteredHarmonics(alpha_skin, alpha_diel) {
        let fc = new Float64Array(num_harmonics + 1);
        let fs = new Float64Array(num_harmonics + 1);
        for (let k = 1; k <= num_harmonics; k++) {
            let f_k = k / period_bits;
            let s_term = alpha_skin * Math.sqrt(f_k);
            let d_term = alpha_diel * f_k;
            let mag = Math.exp(-(s_term + d_term));
            let phi = -(s_term + 0.18 * d_term);
            let c_p = Math.cos(phi);
            let s_p = Math.sin(phi);
            let a = harm_cos[k];
            let b = harm_sin[k];
            fc[k] = mag * (a * c_p + b * s_p);
            fs[k] = mag * (b * c_p - a * s_p);
        }
        return { fc, fs };
    }

    // Heavily distorted input (skin effect + dielectric loss) vs crisp retimed output
    let distorted_h = precomputeFilteredHarmonics(0.28, 1.15);
    let clean_h = precomputeFilteredHarmonics(0.02, 0.03);

    let num_bits_visible = 10;
    let scroll_bits_per_sec = 4.2;
    let wave_speed_px = (side_w / num_bits_visible) * scroll_bits_per_sec; // Exact px/s matching scroll speed
    let t_reach_box = side_w / wave_speed_px; // Time for leading edge to enter left side of Magic box
    let t_exit_box = t_reach_box + 0.15;      // Slight transit delay before cleaned signal exits right side
    let stream_dur = 7.5;

    function drawWaveSegment(ctx, x0, x1, clip_w, elapsed, filtered_h) {
        if (clip_w <= 0) return;
        let w = x1 - x0;
        let clamped_clip = Math.min(w, clip_w);

        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, cy - wave_amp - 12, clamped_clip, 2 * wave_amp + 24);
        ctx.clip();

        // Subtle center reference line
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(x0, cy);
        ctx.lineTo(x1, cy);
        ctx.stroke();
        ctx.restore();

        // Wave flows left -> right by shifting u backwards with elapsed time
        let u_shift = -elapsed * scroll_bits_per_sec;

        // Draw filtered blue waveform
        let samples = 240;
        let { fc, fs } = filtered_h;
        ctx.strokeStyle = '#1565c0';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let s = 0; s <= samples; s++) {
            let frac = s / samples;
            let u = u_shift + frac * num_bits_visible;
            let y_val = dc_term;
            let w0 = (2 * Math.PI * u) / period_bits;
            for (let k = 1; k <= num_harmonics; k++) {
                let ang = k * w0;
                y_val += fc[k] * Math.cos(ang) + fs[k] * Math.sin(ang);
            }
            let px = x0 + frac * w;
            let py = cy - y_val * wave_amp;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.restore();
    }

    vid.add_object('signals', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        // Left: distorted input signal flowing left -> right into the Magic box
        let left_clip_w = params.elapsed * wave_speed_px;
        drawWaveSegment(ctx, left_x0, left_x1, left_clip_w, params.elapsed, distorted_h);

        // Right: cleaned-up / retimed output wave emerges only after input reaches the Magic box
        let right_elapsed = params.elapsed - t_exit_box;
        if (right_elapsed > 0) {
            let right_clip_w = right_elapsed * wave_speed_px;
            drawWaveSegment(ctx, right_x0, right_x1, right_clip_w, right_elapsed, clean_h);
        }
    });

    vid.add_object('magic_box', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        magic_box.draw(ctx);
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title "Retimer / Redriver" and center "Magic" box
    vid.add_transition(['title', 'magic_box'], t, fade, { opacity: 1 });
    t += fade + 0.5;

    // 2. Distorted wave flows into Magic box, then cleaned/retimed wave emerges from the right side
    vid.add_transition(['signals'], t, stream_dur, { elapsed: stream_dur });
    t += stream_dur;

    vid.set_duration(t);

    return vid;
}

function part13_router_setup(canvas) {
    let vid = new Timeline();
    vid.set_name("part13_router_setup");

    vid.add_object('title', { opacity: 0, text: 'Setting up a router' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let body_left = body_grid.left_center().x;    // 30
    let body_right = body_grid.right_center().x;  // 930
    let body_top = body_grid.top_center().y;      // 90
    let body_bot = body_grid.bottom_center().y;   // 510

    // Three vertical sections: Hardware (200px) | Linux (500px) | Userspace (200px)
    let div1_x = body_left + 200;   // 230
    let div2_x = body_right - 200;  // 730

    let hw_x = (body_left + div1_x) / 2;   // 130
    let linux_cx = (div1_x + div2_x) / 2;  // 480
    let us_x = (div2_x + body_right) / 2;  // 830

    // 4 vertical rows below section headers
    let row_ys = [180, 270, 360, 450];
    let box_h = 62;

    // Hardware boxes (WiFi, LAN, LAN, WAN)
    let hw_w = 130;
    let hw_right = hw_x + hw_w / 2;
    let hw_specs = [
        { text: 'WiFi', color: '#d9ead3' },
        { text: 'LAN', color: '#d9ead3' },
        { text: 'LAN', color: '#d9ead3' },
        { text: 'WAN', color: '#fce5cd' }
    ];
    let hw_boxes = hw_specs.map((spec, i) => new DiagramBox({
        text: spec.text,
        width: hw_w,
        height: box_h,
        font_size: 21,
        background_color: spec.color,
        position: { x: hw_x, y: row_ys[i] }
    }));

    // Linux left column: 4 Driver boxes
    let drv_w = 130;
    let drv_x = div1_x + 115; // 345
    let drv_left = drv_x - drv_w / 2;
    let drv_right = drv_x + drv_w / 2;
    let driver_boxes = row_ys.map(y => new DiagramBox({
        text: 'Driver',
        width: drv_w,
        height: box_h,
        font_size: 20,
        background_color: '#aaccee',
        position: { x: drv_x, y }
    }));

    // Linux right column: Bridge (spans top 3 drivers, top at y=182 so WiFi->hostapd wire clears above at y=162)
    let br_w = 150;
    let br_x = div2_x - 135; // 595
    let br_left = br_x - br_w / 2;
    let br_top = 182;
    let br_bot = 386;
    let bridge_box = new DiagramBox({
        text: 'Bridge',
        width: br_w,
        height: br_bot - br_top,
        font_size: 22,
        background_color: '#d0e0f5',
        position: { x: br_x, y: (br_top + br_bot) / 2 }
    });

    // Linux right column below Bridge: nftables (aligned with WAN row)
    let nf_box = new DiagramBox({
        text: 'nftables',
        width: br_w,
        height: box_h,
        font_size: 21,
        background_color: '#fff2cc',
        position: { x: br_x, y: row_ys[3] }
    });

    // Userspace: hostapd (aligned vertically with WiFi row)
    let us_w = 135;
    let us_left = us_x - us_w / 2;
    let hostapd_box = new DiagramBox({
        text: 'hostapd',
        width: us_w,
        height: box_h,
        font_size: 21,
        background_color: '#e6d9f2',
        position: { x: us_x, y: row_ys[0] }
    });

    // Gray vertical section dividers + top-center section labels
    vid.add_object('sections', { opacity: 0 }, (ctx, params) => {
        ctx.save();

        ctx.strokeStyle = '#cccccc';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(div1_x, body_top);
        ctx.lineTo(div1_x, body_bot);
        ctx.moveTo(div2_x, body_top);
        ctx.lineTo(div2_x, body_bot);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#666666';
        ctx.font = '21px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('Hardware', hw_x, body_top + 6);
        ctx.fillText('Linux', linux_cx, body_top + 6);
        ctx.fillText('Userspace', us_x, body_top + 6);

        ctx.restore();
    });

    // Hardware boxes
    vid.add_object('hardware', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        for (let box of hw_boxes) {
            box.draw(ctx);
        }
    });

    // Driver boxes + wires from Hardware -> Drivers
    vid.add_object('drivers', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        for (let y of row_ys) {
            drawSequentialChains(ctx, [[{ x: hw_right, y }, { x: drv_left, y }]], 1.0);
        }
        ctx.restore();

        ctx.lineWidth = 2;
        for (let box of driver_boxes) {
            box.draw(ctx);
        }
    });

    // Bridge box + wires from WiFi & LAN drivers -> Bridge
    vid.add_object('bridge', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        // WiFi driver connects at lower half (y=198) so y=162 stays free for hostapd
        drawSequentialChains(ctx, [[{ x: drv_right, y: 198 }, { x: br_left, y: 198 }]], 1.0);
        drawSequentialChains(ctx, [[{ x: drv_right, y: row_ys[1] }, { x: br_left, y: row_ys[1] }]], 1.0);
        drawSequentialChains(ctx, [[{ x: drv_right, y: row_ys[2] }, { x: br_left, y: row_ys[2] }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        bridge_box.draw(ctx);
    });

    // nftables box + wires from Bridge -> nftables and WAN Driver -> nftables
    vid.add_object('nftables', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: br_x, y: br_bot }, { x: br_x, y: nf_box.top_center().y }]], 1.0);
        drawSequentialChains(ctx, [[{ x: drv_right, y: row_ys[3] }, { x: br_left, y: row_ys[3] }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        nf_box.draw(ctx);
    });

    // hostapd box in Userspace + straight wire from WiFi Driver -> hostapd (clears above Bridge)
    vid.add_object('hostapd', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: drv_right, y: 162 }, { x: us_left, y: 162 }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        hostapd_box.draw(ctx);
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title "Setting up a router"
    vid.add_transition(['title'], t, fade, { opacity: 1 });
    t += fade + 0.4;

    // 2. Fade in gray vertical dividers & "Hardware", "Linux", "Userspace" headers
    vid.add_transition(['sections'], t, fade, { opacity: 1 });
    t += fade + 0.5;

    // 3. Fade in 4 Hardware boxes (WiFi, LAN, LAN, WAN)
    vid.add_transition(['hardware'], t, fade, { opacity: 1 });
    t += fade + 0.6;

    // 4. Fade in 4 Driver boxes + Hardware -> Driver wires
    vid.add_transition(['drivers'], t, fade, { opacity: 1 });
    t += fade + 0.6;

    // 5. Fade in Bridge box + WiFi/LAN Driver -> Bridge wires
    vid.add_transition(['bridge'], t, fade, { opacity: 1 });
    t += fade + 0.6;

    // 6. Fade in nftables box + Bridge -> nftables & WAN Driver -> nftables wires
    vid.add_transition(['nftables'], t, fade, { opacity: 1 });
    t += fade + 0.6;

    // 7. Fade in hostapd box in Userspace + WiFi Driver -> hostapd wire
    vid.add_transition(['hostapd'], t, fade, { opacity: 1 });
    t += fade + 2.0;

    vid.set_duration(t);

    return vid;
}

function part13_leaderboard_lx2_vanilla(canvas) {
    let vid = new Timeline();
    vid.set_name("part13_leaderboard_lx2_vanilla");

    let body_grid = slide_body_grid(canvas);
    let layout = createLeaderboardLayout(body_grid, 8);

    let row0_y = layout.table_y + layout.header_h;
    let offscreen_bottom_y = canvas.height + 10;

    let existing_rows = [
        ['Acer W6x', '3M FPS', '5Gbps', '1M FPS', '1.2Gbps', '7us'],
        ['ZimaBoard 2', '1.1M FPS', '5Gbps', '600K FPS', '1Gbps', '260us'],
        ['Old Computer', '1.6M FPS', '20Gbps', '43K FPS', '56Mbps', '360us'],
        ['Raspberry Pi 5', '140K FPS', '1.5Gbps', '270K FPS', '1Gbps', '110us'],
        ['Google WiFi', '82K FPS', '1Gbps', '55K FPS', '660Mbps', '120us']
    ];

    let lx2_values = ['LX2 (Linux)', '1.1M FPS', '40Gbps', '440K FPS', '8.4Gbps', '23us'];

    let black_row_style = {
        bg: '#000000',
        fg: '#ffffff',
        group_div: 'rgba(255, 255, 255, 0.25)',
        sub_div: 'rgba(255, 255, 255, 0.12)',
        border: '#000000'
    };

    function drawRedCellHighlight(ctx, row_idx, col_idx) {
        let rect = layout.cellRect(row_idx, col_idx);
        let inset = 1.5;
        ctx.save();
        ctx.fillStyle = 'rgba(229, 57, 53, 0.22)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(rect.x + inset, rect.y + inset, rect.w - 2 * inset, rect.h - 2 * inset);
        ctx.restore();
    }

    vid.add_object('title', { opacity: 0, text: 'Leaderboard' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    vid.add_object('table', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardBase(ctx, layout);
    });

    // Existing 5 rows (all white; shift down 1 row as LX2 takes #1)
    vid.add_object('existing_rows', { opacity: 0, shift_progress: 0 }, (ctx, params) => {
        let dy = easeOutCubic(params.shift_progress) * layout.row_h;
        for (let i = 0; i < existing_rows.length; i++) {
            drawLeaderboardRow(ctx, layout, row0_y + i * layout.row_h + dy, existing_rows[i]);
        }
    });

    // New #1: LX2 (Linux) sliding up from bottom in solid black with white text
    vid.add_object('lx2_row', { opacity: 1, slide_progress: 0 }, (ctx, params) => {
        if (params.slide_progress <= 0) return;
        let eased = easeOutCubic(params.slide_progress);
        let y = lerp(offscreen_bottom_y, row0_y, eased);
        drawLeaderboardRow(ctx, layout, y, lx2_values, black_row_style);
    });

    // Red highlight 1: Latency ("23us" on LX2 row #1 -> row 0, col 6)
    vid.add_object('hl_latency', { opacity: 0 }, (ctx, params) => {
        drawRedCellHighlight(ctx, 0, 6);
    });

    // Red highlight 2: Both Gbps throughput numbers ("40Gbps" col 3 & "8.4Gbps" col 5 on LX2 row #1)
    vid.add_object('hl_gbps', { opacity: 0 }, (ctx, params) => {
        drawRedCellHighlight(ctx, 0, 3);
        drawRedCellHighlight(ctx, 0, 5);
    });

    // Red highlight 3: Wired FPS on LX2 ("1.1M FPS" row 0, col 2) and Acer W6x ("3M FPS" row 1, col 2)
    vid.add_object('hl_wired_fps', { opacity: 0 }, (ctx, params) => {
        drawRedCellHighlight(ctx, 0, 2);
        drawRedCellHighlight(ctx, 1, 2);
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;
    let slide_dur = 1.0;

    // 1. Fade in Leaderboard with existing 5 rows in white
    vid.add_transition(['title', 'table', 'existing_rows'], t, fade, { opacity: 1 });
    t += fade + 0.8;

    // 2. Slide LX2 (Linux) up into #1, shifting all 5 existing rows down by 1
    vid.add_transition(['lx2_row'], t, slide_dur, { slide_progress: 1 });
    vid.add_transition(['existing_rows'], t + 0.35, 0.55, { shift_progress: 1 });
    t += slide_dur + 1.0;

    // 3. Highlight Latency ("23us")
    vid.add_transition(['hl_latency'], t, fade, { opacity: 1 });
    t += fade + 1.5;

    // 4. Switch highlight to the 2 Gbps throughput numbers ("40Gbps" and "8.4Gbps")
    vid.add_transition(['hl_latency'], t, fade, { opacity: 0 });
    vid.add_transition(['hl_gbps'], t, fade, { opacity: 1 });
    t += fade + 1.5;

    // 5. Switch highlight to Wired FPS ("1.1M FPS" on LX2 and "3M FPS" on Acer W6x)
    vid.add_transition(['hl_gbps'], t, fade, { opacity: 0 });
    vid.add_transition(['hl_wired_fps'], t, fade, { opacity: 1 });
    t += fade + 2.5;

    vid.set_duration(t);

    return vid;
}

function part14_new_plan(canvas) {
    let vid = new Timeline();
    vid.set_name("part14_new_plan");

    vid.add_object('title', { opacity: 0, text: 'Setting up a router' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let body_left = body_grid.left_center().x;    // 30
    let body_right = body_grid.right_center().x;  // 930
    let body_top = body_grid.top_center().y;      // 90
    let body_bot = body_grid.bottom_center().y;   // 510

    // Exact same 3-section layout as part13_router_setup
    let div1_x = body_left + 200;   // 230
    let div2_x = body_right - 200;  // 730

    let hw_x = (body_left + div1_x) / 2;   // 130
    let linux_cx = (div1_x + div2_x) / 2;  // 480
    let us_x = (div2_x + body_right) / 2;  // 830

    let row_ys = [180, 270, 360, 450];
    let box_h = 62;

    let hw_w = 130;
    let hw_right = hw_x + hw_w / 2;
    let hw_specs = [
        { text: 'WiFi', color: '#d9ead3' },
        { text: 'LAN', color: '#d9ead3' },
        { text: 'LAN', color: '#d9ead3' },
        { text: 'WAN', color: '#fce5cd' }
    ];
    let hw_boxes = hw_specs.map((spec, i) => new DiagramBox({
        text: spec.text,
        width: hw_w,
        height: box_h,
        font_size: 21,
        background_color: spec.color,
        position: { x: hw_x, y: row_ys[i] }
    }));

    let drv_w = 130;
    let drv_x = div1_x + 115; // 345
    let drv_left = drv_x - drv_w / 2;
    let drv_right = drv_x + drv_w / 2;
    let driver_boxes = row_ys.map(y => new DiagramBox({
        text: 'Driver',
        width: drv_w,
        height: box_h,
        font_size: 20,
        background_color: '#aaccee',
        position: { x: drv_x, y }
    }));

    let br_w = 150;
    let br_x = div2_x - 135; // 595
    let br_left = br_x - br_w / 2;
    let br_top = 182;
    let br_bot = 386;
    let bridge_box = new DiagramBox({
        text: 'Bridge',
        width: br_w,
        height: br_bot - br_top,
        font_size: 22,
        background_color: '#d0e0f5',
        position: { x: br_x, y: (br_top + br_bot) / 2 }
    });

    let nf_box = new DiagramBox({
        text: 'nftables',
        width: br_w,
        height: box_h,
        font_size: 21,
        background_color: '#fff2cc',
        position: { x: br_x, y: row_ys[3] }
    });

    let us_w = 135;
    let us_left = us_x - us_w / 2;
    let hostapd_box = new DiagramBox({
        text: 'hostapd',
        width: us_w,
        height: box_h,
        font_size: 21,
        background_color: '#e6d9f2',
        position: { x: us_x, y: row_ys[0] }
    });

    // Black "My Program" box in Userspace spanning below hostapd
    let prog_top = 239;
    let prog_bot = 481;
    let my_program_box = new DiagramBox({
        text: 'My\nProgram',
        width: us_w,
        height: prog_bot - prog_top,
        font_size: 22,
        background_color: '#000000',
        text_color: '#ffffff',
        position: { x: us_x, y: (prog_top + prog_bot) / 2 }
    });

    // Base diagram elements that stay visible throughout
    vid.add_object('base_diagram', { opacity: 0 }, (ctx, params) => {
        // Dashed gray vertical section dividers + labels
        ctx.save();
        ctx.strokeStyle = '#cccccc';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(div1_x, body_top);
        ctx.lineTo(div1_x, body_bot);
        ctx.moveTo(div2_x, body_top);
        ctx.lineTo(div2_x, body_bot);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#666666';
        ctx.font = '21px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('Hardware', hw_x, body_top + 6);
        ctx.fillText('Linux', linux_cx, body_top + 6);
        ctx.fillText('Userspace', us_x, body_top + 6);
        ctx.restore();

        // Hardware -> Driver wires & WiFi Driver -> hostapd wire
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        for (let y of row_ys) {
            drawSequentialChains(ctx, [[{ x: hw_right, y }, { x: drv_left, y }]], 1.0);
        }
        drawSequentialChains(ctx, [[{ x: drv_right, y: 162 }, { x: us_left, y: 162 }]], 1.0);
        ctx.restore();

        // Hardware, Driver, and hostapd boxes
        ctx.lineWidth = 2;
        for (let box of hw_boxes) box.draw(ctx);
        for (let box of driver_boxes) box.draw(ctx);
        hostapd_box.draw(ctx);
    });

    // Linux Bridge + nftables (fade in initially, later fade out)
    vid.add_object('bridge_and_nftables', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: drv_right, y: 198 }, { x: br_left, y: 198 }]], 1.0);
        drawSequentialChains(ctx, [[{ x: drv_right, y: row_ys[1] }, { x: br_left, y: row_ys[1] }]], 1.0);
        drawSequentialChains(ctx, [[{ x: drv_right, y: row_ys[2] }, { x: br_left, y: row_ys[2] }]], 1.0);
        drawSequentialChains(ctx, [[{ x: br_x, y: br_bot }, { x: br_x, y: nf_box.top_center().y }]], 1.0);
        drawSequentialChains(ctx, [[{ x: drv_right, y: row_ys[3] }, { x: br_left, y: row_ys[3] }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        bridge_box.draw(ctx);
        nf_box.draw(ctx);
    });

    // Black "My Program" box in Userspace + direct wires to all 4 Linux drivers
    vid.add_object('my_program', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        // WiFi driver (lower right edge y=198) -> steps down into upper part of My Program (y=252)
        drawSequentialChains(ctx, [[
            { x: drv_right, y: 198 },
            { x: 560, y: 198 },
            { x: 560, y: 252 },
            { x: us_left, y: 252 }
        ]], 1.0);
        // LAN 1, LAN 2, WAN drivers connect straight across to My Program
        drawSequentialChains(ctx, [[{ x: drv_right, y: row_ys[1] }, { x: us_left, y: row_ys[1] }]], 1.0);
        drawSequentialChains(ctx, [[{ x: drv_right, y: row_ys[2] }, { x: us_left, y: row_ys[2] }]], 1.0);
        drawSequentialChains(ctx, [[{ x: drv_right, y: row_ys[3] }, { x: us_left, y: row_ys[3] }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        my_program_box.draw(ctx);
    });

    // Semi-opaque green overlay over Hardware section (excluding top label)
    let overlay_top = body_top + 38;
    let overlay_h = body_bot - overlay_top;
    let overlay_pad = 6;

    vid.add_object('hw_overlay', { opacity: 0 }, (ctx, params) => {
        let x = body_left + overlay_pad;
        let w = (div1_x - body_left) - 2 * overlay_pad;
        ctx.save();
        ctx.fillStyle = 'rgba(46, 125, 50, 0.55)';
        ctx.strokeStyle = '#1b5e20';
        ctx.lineWidth = 2;
        ctx.fillRect(x, overlay_top, w, overlay_h);
        ctx.strokeRect(x, overlay_top, w, overlay_h);

        ctx.translate(x + w / 2, overlay_top + overlay_h / 2);
        draw_multiline_text(ctx, {
            text: 'Pretty\nGood',
            font_size: 28,
            color: '#ffffff'
        });
        ctx.restore();
    });

    // Semi-opaque black overlay over Linux section (excluding top label)
    vid.add_object('linux_overlay', { opacity: 0 }, (ctx, params) => {
        let x = div1_x + overlay_pad;
        let w = (div2_x - div1_x) - 2 * overlay_pad;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.fillRect(x, overlay_top, w, overlay_h);
        ctx.strokeRect(x, overlay_top, w, overlay_h);

        ctx.translate(x + w / 2, overlay_top + overlay_h / 2);
        draw_multiline_text(ctx, {
            text: 'Needs some work',
            font_size: 28,
            color: '#ffffff'
        });
        ctx.restore();
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in the final state of part13_router_setup
    vid.add_transition(['title', 'base_diagram', 'bridge_and_nftables'], t, fade, { opacity: 1 });
    t += fade + 0.8;

    // 2. Fade in half-opaque green "Pretty Good" box over Hardware section
    vid.add_transition(['hw_overlay'], t, fade, { opacity: 1 });
    t += fade + 1.0;

    // 3. Fade in half-opaque black "Needs some work" box over Linux section
    vid.add_transition(['linux_overlay'], t, fade, { opacity: 1 });
    t += fade + 1.5;

    // 4. Fade out both semi-opaque overlay boxes
    vid.add_transition(['hw_overlay', 'linux_overlay'], t, fade, { opacity: 0 });
    t += fade + 0.5;

    // 5. Fade out Bridge & nftables, pause, then fade in black "My Program" box connected to all 4 drivers
    vid.add_transition(['bridge_and_nftables'], t, fade, { opacity: 0 });
    t += fade + 0.7;

    vid.add_transition(['my_program'], t, fade, { opacity: 1 });
    t += fade + 2.5;

    vid.set_duration(t);

    return vid;
}

function part14_router_logic(canvas) {
    let vid = new Timeline();
    vid.set_name("part14_router_logic");

    vid.add_object('title', { opacity: 0, text: 'How to route packets' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y;
    let inner_cy = cy + 12; // 312

    // Left: Computer A, Computer B, Computer C
    let comp_w = 185;
    let comp_h = 84;
    let comp_x = body_grid.left_center().x + comp_w / 2; // 122.5
    let comp_right = comp_x + comp_w / 2;                // 215
    let row_ys = [inner_cy - 122, inner_cy, inner_cy + 122]; // [190, 312, 434]

    let comp_names = ['Computer A', 'Computer B', 'Computer C'];
    let long_macs = ['MAC: a4:3b:1c:9f:20:01', 'MAC: 7c:8e:42:b1:05:19', 'MAC: d2:11:f8:0a:6e:44'];
    let short_macs = ['MAC: 100', 'MAC: 200', 'MAC: 300'];
    let comp_ips = ['IP: 192.168.0.100', 'IP: 192.168.0.200', 'IP: 192.168.0.300'];
    let comp_short_ips = ['IP: .100', 'IP: .200', 'IP: .300'];

    // Right: Internet box
    let inet_w = 125;
    let inet_h = 100;
    let inet_x = body_grid.right_center().x - inet_w / 2; // 867.5
    let inet_left = inet_x - inet_w / 2;                  // 805
    let internet_box = new DiagramBox({
        text: 'Internet',
        width: inet_w,
        height: inet_h,
        font_size: 22,
        background_color: '#fce5cd',
        position: { x: inet_x, y: inner_cy }
    });

    // Middle: Router box (initially x=500..760, w=260; shrinks to x=640..760 when Switch slides left)
    let router_right = 760;
    let router_left_start = 500;
    let router_left_end = 640;
    let router_h = 390;
    let router_title_offset_y = -(router_h / 2) + 26;

    // 3 Port boxes on left edge of Switch/Router
    let port_w = 68;
    let port_h = 44;

    // MAC Table geometry relative to Switch left edge (consistent 20px padding on left & right)
    let tbl_pad = 20;
    let tbl_rel_x = port_w + tbl_pad; // 88 -> starts at 588
    let tbl_w = 152;                  // 588..740 (+ 20px right padding -> 760)
    let tbl_col1_w = 86;
    let tbl_col2_w = 66;
    let tbl_header_h = 38;
    let tbl_row_h = 38;
    let tbl_h = tbl_header_h + 3 * tbl_row_h; // 152
    let tbl_top = inner_cy - tbl_h / 2;

    // Switch box (encompasses Port 1..3 & MAC Table; starts at x=500..760, slides left to x=330..590)
    let sw_w = port_w + tbl_pad + tbl_w + tbl_pad; // 260
    let sw_h = 336;
    let sw_left_start = router_left_start; // 500
    let sw_slide_dx = -170;                // slides left to 330..590
    let sw_cy = inner_cy + 4;

    // 1. Router outer box (bottom layer)
    let router_left_l3 = 620; // Keep Router thin (140px wide: 620..760) for generous wire space
    vid.add_object('router', { opacity: 0, split_switch: 0, l3_expand: 0, ip_opacity: 0, ip_highlight: 0 }, (ctx, params) => {
        let sp = easeOutCubic(params.split_switch);
        let l3 = easeOutCubic(params.l3_expand);
        let cur_left = lerp(lerp(router_left_start, router_left_end, sp), router_left_l3, l3);
        let w = router_right - cur_left;
        let x = cur_left + w / 2;

        let box = new DiagramBox({
            text: 'Router',
            width: w,
            height: router_h,
            font_size: 24,
            background_color: '#aaccee',
            position: { x, y: cy },
            text_offset: { x: 0, y: router_title_offset_y }
        });
        ctx.lineWidth = 2;
        box.draw(ctx);

        // Two-line "IP:\n192.168.0.1" label inside Router with optional red highlight outline
        if (params.ip_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.ip_opacity;
            ctx.save();
            ctx.translate(x, inner_cy);
            draw_multiline_text(ctx, {
                text: 'IP:\n192.168.0.1',
                font_size: 15,
                font_family: 'Noto Sans Mono',
                color: '#000000'
            });
            ctx.restore();

            if (params.ip_highlight > 0) {
                ctx.save();
                ctx.globalAlpha *= params.ip_highlight;
                let hl_w = 122;
                let hl_h = 48;
                ctx.strokeStyle = '#e53935';
                ctx.lineWidth = 3;
                ctx.strokeRect(x - hl_w / 2, inner_cy - hl_h / 2, hl_w, hl_h);
                ctx.restore();
            }
            ctx.restore();
        }
    });

    // 2. Wires (Computers <-> Ports/Router, Switch <-> Router during split, Router <-> Internet)
    vid.add_object('wires', { opacity: 0, split_switch: 0, l3_expand: 0 }, (ctx, params) => {
        let sp = easeOutCubic(params.split_switch);
        let l3 = easeOutCubic(params.l3_expand);
        let cur_sw_left = sw_left_start + sw_slide_dx * sp;
        let cur_sw_right = cur_sw_left + sw_w;
        let cur_router_left = lerp(lerp(router_left_start, router_left_end, sp), router_left_l3, l3);
        let wire_right_end = lerp(cur_sw_left, cur_router_left, l3);

        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;

        // 3 wires from Computers to Ports (or directly to Router in L3 phase)
        for (let y of row_ys) {
            drawSequentialChains(ctx, [[{ x: comp_right, y }, { x: wire_right_end, y }]], 1.0);
        }

        // Switch -> Router wire (only during Switch split phase, fades out as L3 expands)
        if (l3 < 0.99 && cur_router_left > cur_sw_right + 2) {
            ctx.save();
            ctx.globalAlpha *= (1 - l3);
            drawSequentialChains(ctx, [[{ x: cur_sw_right, y: inner_cy }, { x: cur_router_left, y: inner_cy }]], 1.0);
            ctx.restore();
        }

        // Router -> Internet wire
        drawSequentialChains(ctx, [[{ x: router_right, y: inner_cy }, { x: inet_left, y: inner_cy }]], 1.0);

        ctx.restore();
    });

    // 3. Switch container box (fades in inside Router around Ports + MAC Table, then slides left out of Router)
    vid.add_object('switch_box', { opacity: 0, split_switch: 0 }, (ctx, params) => {
        let sp = easeOutCubic(params.split_switch);
        let cur_sw_left = sw_left_start + sw_slide_dx * sp;
        let box = new DiagramBox({
            text: 'Switch',
            width: sw_w,
            height: sw_h,
            font_size: 21,
            background_color: '#e2effa',
            position: { x: cur_sw_left + sw_w / 2, y: sw_cy },
            text_offset: { x: 0, y: -(sw_h / 2) + 22 }
        });
        ctx.lineWidth = 2;
        box.draw(ctx);
    });

    // 4. Ports 1, 2, 3 (slide with Switch when Switch separates!)
    vid.add_object('ports', { opacity: 0, split_switch: 0 }, (ctx, params) => {
        let sp = easeOutCubic(params.split_switch);
        let cur_sw_left = sw_left_start + sw_slide_dx * sp;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
            let pbox = new DiagramBox({
                text: `Port ${i + 1}`,
                width: port_w,
                height: port_h,
                font_size: 16,
                background_color: '#ffffff',
                position: { x: cur_sw_left + port_w / 2, y: row_ys[i] }
            });
            pbox.draw(ctx);
        }
    });

    // 5. MAC Table inside Router/Switch (slides with Switch!)
    vid.add_object('mac_table', { opacity: 0, row1_opacity: 0, split_switch: 0 }, (ctx, params) => {
        let sp = easeOutCubic(params.split_switch);
        let tx = (sw_left_start + sw_slide_dx * sp) + tbl_rel_x;
        let ty = tbl_top;

        ctx.save();

        // Background
        ctx.fillStyle = '#f2f2f2';
        ctx.fillRect(tx, ty, tbl_w, tbl_h);

        // Header background
        ctx.fillStyle = '#dcdcdc';
        ctx.fillRect(tx, ty, tbl_w, tbl_header_h);

        // Grid lines
        ctx.strokeStyle = '#666666';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx, ty, tbl_w, tbl_h);

        // Vertical divider
        ctx.beginPath();
        ctx.moveTo(tx + tbl_col1_w, ty);
        ctx.lineTo(tx + tbl_col1_w, ty + tbl_h);
        ctx.stroke();

        // Horizontal dividers
        for (let r = 0; r < 3; r++) {
            let ry = ty + tbl_header_h + r * tbl_row_h;
            ctx.beginPath();
            ctx.moveTo(tx, ry);
            ctx.lineTo(tx + tbl_w, ry);
            ctx.stroke();
        }

        // Header text
        ctx.fillStyle = '#333333';
        ctx.font = 'bold 16px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('MAC', tx + tbl_col1_w / 2, ty + tbl_header_h / 2);
        ctx.fillText('Port', tx + tbl_col1_w + tbl_col2_w / 2, ty + tbl_header_h / 2);

        // Row 0: "200" | "2"
        ctx.fillStyle = '#000000';
        ctx.font = '16px "Noto Sans Mono"';
        let r0_y = ty + tbl_header_h + tbl_row_h / 2;
        ctx.fillText('200', tx + tbl_col1_w / 2, r0_y);
        ctx.fillText('2', tx + tbl_col1_w + tbl_col2_w / 2, r0_y);

        // Row 1: "100" | "1" (fades in during learning step)
        if (params.row1_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.row1_opacity;
            let r1_y = ty + tbl_header_h + tbl_row_h * 1.5;
            ctx.fillText('100', tx + tbl_col1_w / 2, r1_y);
            ctx.fillText('1', tx + tbl_col1_w + tbl_col2_w / 2, r1_y);
            ctx.restore();
        }

        ctx.restore();
    });

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 0, 35, 4); // 01:00:35:04 -> animation start (t = 0)
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let fade = 0.5;
    let start_t = 0;                                // 01:00:35:04 -> 0.00s
    let boxes_t = edit_tc(1, 0, 41, 27);            // 01:00:41:27 -> ~6.77s
    let stream_a_t = edit_tc(1, 0, 50, 11);         // 01:00:50:11 -> ~15.25s
    let stream_b_t = edit_tc(1, 0, 53, 26);         // 01:00:53:26 -> ~18.75s
    let stream_c_t = edit_tc(1, 0, 55, 3);          // 01:00:55:03 -> ~19.99s
    let stream_out_t = edit_tc(1, 0, 56, 0);        // 01:00:56:00 -> ~20.89s
    let mac_show_t = edit_tc(1, 0, 59, 24);         // 01:00:59:24 -> ~24.69s
    let mac_short_t = edit_tc(1, 1, 53, 9);         // 01:01:53:09 -> ~78.24s
    let pkt1_show_t = edit_tc(1, 1, 56, 1);         // 01:01:56:01 -> ~80.98s
    let pkt1_lbl_t = edit_tc(1, 1, 59, 1);          // 01:01:59:01 -> ~83.98s
    let pkt1_move_t = edit_tc(1, 2, 3, 29);         // 01:02:03:29 -> ~88.92s
    let mac_tbl_t = edit_tc(1, 2, 7, 1);            // 01:02:07:01 -> ~91.99s
    let lookup_t = edit_tc(1, 2, 10, 16);           // 01:02:10:16 -> ~95.50s
    let pkt2_move_t = edit_tc(1, 2, 15, 10);        // 01:02:15:10 -> ~100.30s
    let learn_t = edit_tc(1, 2, 18, 14);            // 01:02:18:14 -> ~103.44s
    let pkt2_out_t = edit_tc(1, 2, 20, 24);         // 01:02:20:24 -> ~105.77s
    let sw_split_t = edit_tc(1, 2, 24, 28);         // 01:02:24:28 -> ~109.91s
    let sw_out_t = edit_tc(1, 2, 51, 23);           // 01:02:51:23 -> ~136.77s
    let router_ip_t = edit_tc(1, 2, 56, 16);        // 01:02:56:16 -> ~141.54s
    let dhcp_start_t = edit_tc(1, 2, 58, 18);       // 01:02:58:18 -> ~143.61s
    let dhcp_done_t = edit_tc(1, 3, 6, 10);         // 01:03:06:10 -> ~151.35s
    let arp_start_t = edit_tc(1, 3, 9, 14);         // 01:03:09:14 -> ~154.49s
    let arp_done_t = edit_tc(1, 3, 18, 21);         // 01:03:18:21 -> ~163.73s
    let ipv4_start_t = edit_tc(1, 3, 21, 15);       // 01:03:21:15 -> ~166.53s
    let ipv4_end_t = edit_tc(1, 3, 32, 28);         // 01:03:32:28 -> ~177.98s
    let end_t = ipv4_end_t + 0.5;                   // +0.5s pause -> ~178.48s

    // 6. Phase 1 continuous packet stream (Comp A -> Router, then Router -> Comp B, then slide to Comp C)
    let stream_r = 7;
    let stream_speed = 190;
    let stream_interval = 0.22;
    let stream_len = router_left_start - comp_right;
    let stream_travel = stream_len / stream_speed;
    let stream_total_dur = (stream_out_t + fade) - stream_a_t;
    let ret_start_elapsed = stream_b_t - stream_a_t;

    vid.add_object('stream_packets', { opacity: 1, elapsed: 0, ret_slide: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        let count = Math.ceil(stream_total_dur / stream_interval) + 1;

        // Computer A -> Router (Port 1)
        for (let i = 0; i < count; i++) {
            let age = params.elapsed - i * stream_interval;
            if (age < 0 || age > stream_travel) continue;
            let x = lerp(comp_right - stream_r, router_left_start + stream_r, age / stream_travel);
            ctx.beginPath();
            ctx.arc(x, row_ys[0], stream_r, 0, 2 * Math.PI);
            ctx.fillStyle = '#e53935';
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = '#7f0000';
            ctx.stroke();
        }

        // Router -> Computer B (sliding smoothly down to Computer C)
        if (params.elapsed >= ret_start_elapsed) {
            let ret_y = lerp(row_ys[1], row_ys[2], easeOutCubic(params.ret_slide));
            for (let i = 0; i < count; i++) {
                let age = params.elapsed - (ret_start_elapsed + i * stream_interval);
                if (age < 0 || age > stream_travel) continue;
                let x = lerp(router_left_start + stream_r, comp_right - stream_r, age / stream_travel);
                ctx.beginPath();
                ctx.arc(x, ret_y, stream_r, 0, 2 * Math.PI);
                ctx.fillStyle = '#e53935';
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = '#7f0000';
                ctx.stroke();
            }
        }
    });

    // 7. Single labeled packets for MAC lookup (Packet 1) and MAC learning (Packet 2)
    let start_x = comp_right + 58;        // 273, cleanly outside Computer A so "From: 100 / To: 200" clears it
    let rest_x = router_left_start - 58;  // 442, cleanly outside Router box

    function drawLabeledPacket(ctx, x, y, label_alpha = 1) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, 2 * Math.PI);
        ctx.fillStyle = '#e53935';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#7f0000';
        ctx.stroke();

        if (label_alpha > 0) {
            ctx.save();
            ctx.globalAlpha *= label_alpha;
            ctx.translate(x, y - 30);
            draw_multiline_text(ctx, {
                text: 'From: 100\nTo: 200',
                font_size: 14,
                font_family: 'Noto Sans Mono',
                color: '#000000'
            });
            ctx.restore();
        }
        ctx.restore();
    }

    // Packet 1: fades in outside Comp A (without label) -> label fades in -> slides to Port 1 -> Port 2 -> Comp B
    vid.add_object('packet1', { opacity: 0, label_opacity: 0, enter: 0, to_port2: 0, to_compB: 0 }, (ctx, params) => {
        let x, y;
        if (params.to_port2 <= 0) {
            x = lerp(start_x, rest_x, easeOutCubic(params.enter));
            y = row_ys[0];
        } else if (params.to_compB <= 0) {
            x = rest_x;
            y = lerp(row_ys[0], row_ys[1], easeOutCubic(params.to_port2));
        } else {
            x = lerp(rest_x, comp_right - 12, easeOutCubic(params.to_compB));
            y = row_ys[1];
        }
        drawLabeledPacket(ctx, x, y, params.label_opacity * (1 - params.to_compB));
    });

    // Purple "Ethernet Frame" label + arrow pointing to Packet 1 outside Computer A
    vid.add_object('eth_frame_label', { opacity: 0 }, (ctx, params) => {
        let lx = start_x + 85;
        let ly = row_ys[0] + 58;
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        ctx.font = 'bold 18px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Ethernet Frame', lx, ly);

        drawArrowPos(
            ctx,
            { x: lx - 48, y: ly - 14 },
            { x: start_x + 12, y: row_ys[0] + 10 },
            2.5,
            10,
            false
        );
        ctx.restore();
    });

    // Packet 2: Comp A -> rest outside Port 1 (for MAC learning)
    vid.add_object('packet2', { opacity: 0, enter: 0 }, (ctx, params) => {
        let x = lerp(comp_right, rest_x, easeOutCubic(params.enter));
        drawLabeledPacket(ctx, x, row_ys[0], 1);
    });

    // Lookup arrow (Packet 1 -> MAC Table Row 0) & Learn arrow (Packet 2 -> MAC Table Row 1)
    let tbl_left_initial = sw_left_start + tbl_rel_x; // 460
    let tbl_r0_y = tbl_top + tbl_header_h + tbl_row_h * 0.5;
    let tbl_r1_y = tbl_top + tbl_header_h + tbl_row_h * 1.5;

    vid.add_object('lookup_arrow', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        drawArrowPos(
            ctx,
            { x: rest_x + 14, y: row_ys[0] + 6 },
            { x: tbl_left_initial - 6, y: tbl_r0_y },
            3,
            12,
            false
        );
        ctx.restore();
    });

    vid.add_object('learn_arrow', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        drawArrowPos(
            ctx,
            { x: rest_x + 14, y: row_ys[0] + 8 },
            { x: tbl_left_initial - 6, y: tbl_r1_y },
            3,
            12,
            false
        );
        ctx.restore();
    });

    // L3 Phase objects: DHCP / ARP protocol header, DHCP packets, ARP broadcast + reply, final L2+L3 packet
    let l3_mid_x = (comp_right + router_left_l3) / 2; // 387.5

    function drawL3Packet(ctx, x, y, fill, stroke, label_text, label_color = '#000000', font_size = 14) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, 2 * Math.PI);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = stroke;
        ctx.stroke();

        if (label_text) {
            let lines = label_text.split('\n');
            let label_y = y - 22 - (lines.length - 1) * (font_size * 0.65);
            ctx.translate(x, label_y);
            draw_multiline_text(ctx, {
                text: label_text,
                font_size,
                font_family: 'Noto Sans Mono',
                color: label_color
            });
        }
        ctx.restore();
    }

    vid.add_object('dhcp_label', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.font = 'bold 26px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('DHCP', l3_mid_x, 122);
        ctx.restore();
    });

    vid.add_object('arp_label', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.font = 'bold 26px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ARP', l3_mid_x, 122);
        ctx.restore();
    });

    // DHCP packets: "Need IP" (Comp -> Router), then "IP: .100/.200/.300" (Router -> Comp)
    vid.add_object('dhcp_packets', { opacity: 1, req_prog: 0, resp_prog: 0 }, (ctx, params) => {
        if (params.req_prog > 0 && params.req_prog < 1) {
            let x = lerp(comp_right + 10, router_left_l3 - 10, params.req_prog);
            for (let i = 0; i < 3; i++) {
                drawL3Packet(ctx, x, row_ys[i], '#9c27b0', '#4a148c', 'Need IP', '#7b1fa2', 16);
            }
        }
        if (params.resp_prog > 0 && params.resp_prog < 1) {
            let x = lerp(router_left_l3 - 10, comp_right + 10, params.resp_prog);
            for (let i = 0; i < 3; i++) {
                drawL3Packet(ctx, x, row_ys[i], '#9c27b0', '#4a148c', comp_short_ips[i], '#7b1fa2', 16);
            }
        }
    });

    // ARP packets: "192.168.0.200?" from Comp A -> Router -> broadcast to Comp B & C, then "Answer:\nMAC 200" from B -> A
    vid.add_object('arp_packets', { opacity: 1, req_prog: 0, bcast_prog: 0, ans_to_r: 0, ans_to_a: 0 }, (ctx, params) => {
        // 1. Request from Computer A -> Router
        if (params.req_prog > 0 && params.req_prog < 1) {
            let x = lerp(comp_right + 10, router_left_l3 - 10, params.req_prog);
            drawL3Packet(ctx, x, row_ys[0], '#9c27b0', '#4a148c', '192.168.0.200?', '#7b1fa2', 16);
        }
        // 2. Broadcast from Router -> Computer B and Computer C
        if (params.bcast_prog > 0 && params.bcast_prog < 1) {
            let x = lerp(router_left_l3 - 10, comp_right + 10, params.bcast_prog);
            drawL3Packet(ctx, x, row_ys[1], '#9c27b0', '#4a148c', '192.168.0.200?', '#7b1fa2', 16);
            drawL3Packet(ctx, x, row_ys[2], '#9c27b0', '#4a148c', '192.168.0.200?', '#7b1fa2', 16);
        }
        // 3. Answer from Computer B -> Router -> Computer A
        if (params.ans_to_r > 0 && params.ans_to_r < 1) {
            let x = lerp(comp_right + 10, router_left_l3 - 10, params.ans_to_r);
            drawL3Packet(ctx, x, row_ys[1], '#9c27b0', '#4a148c', 'Answer:\nMAC 200', '#7b1fa2', 16);
        }
        if (params.ans_to_a > 0 && params.ans_to_a < 1) {
            let x = lerp(router_left_l3 - 10, comp_right + 10, params.ans_to_a);
            drawL3Packet(ctx, x, row_ys[0], '#9c27b0', '#4a148c', 'Answer:\nMAC 200', '#7b1fa2', 16);
        }
    });

    // Final L2+L3 packet flowing from Computer A -> Router -> Computer B
    vid.add_object('final_l3_packet', { opacity: 1, leg1: 0, leg2: 0 }, (ctx, params) => {
        let lbl = 'From: 100 (192.168.0.100)\nTo: 200 (192.168.0.200)';
        if (params.leg1 > 0 && params.leg1 < 1) {
            let x = lerp(comp_right + 10, router_left_l3 - 10, params.leg1);
            drawL3Packet(ctx, x, row_ys[0], '#e53935', '#7f0000', lbl, '#000000', 13);
        }
        if (params.leg2 > 0 && params.leg2 < 1) {
            let x = lerp(router_left_l3 - 10, comp_right + 10, params.leg2);
            drawL3Packet(ctx, x, row_ys[1], '#e53935', '#7f0000', lbl, '#000000', 13);
        }
    });

    // Foreground boxes: Computers A, B, C (with MAC + IP address labels) & Internet
    vid.add_object('computers', { opacity: 0, mac_opacity: 0, mac_short: 0, ip_opacity: 0 }, (ctx, params) => {
        let title_shift = -13 * params.mac_opacity - 10 * params.ip_opacity;
        let mac_y_off = 18 - 16 * params.ip_opacity;
        for (let i = 0; i < 3; i++) {
            let y = row_ys[i];
            let box = new DiagramBox({
                text: comp_names[i],
                width: comp_w,
                height: comp_h,
                font_size: params.ip_opacity > 0.5 ? 18 : 20,
                background_color: '#d9ead3',
                position: { x: comp_x, y },
                text_offset: { x: 0, y: title_shift }
            });
            ctx.lineWidth = 2;
            box.draw(ctx);

            if (params.mac_opacity > 0) {
                ctx.save();
                ctx.fillStyle = '#333333';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                if (params.mac_short < 1) {
                    ctx.save();
                    ctx.globalAlpha *= params.mac_opacity * (1 - params.mac_short);
                    ctx.font = '12.5px "Noto Sans Mono"';
                    ctx.fillText(long_macs[i], comp_x, y + mac_y_off);
                    ctx.restore();
                }
                if (params.mac_short > 0) {
                    ctx.save();
                    ctx.globalAlpha *= params.mac_opacity * params.mac_short;
                    ctx.font = params.ip_opacity > 0.5 ? '14px "Noto Sans Mono"' : '16px "Noto Sans Mono"';
                    ctx.fillText(short_macs[i], comp_x, y + mac_y_off);
                    ctx.restore();
                }
                ctx.restore();
            }

            if (params.ip_opacity > 0) {
                ctx.save();
                ctx.globalAlpha *= params.ip_opacity;
                ctx.fillStyle = '#000000';
                ctx.font = '13px "Noto Sans Mono"';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(comp_ips[i], comp_x, y + 24);
                ctx.restore();
            }
        }
    });

    vid.add_object('internet', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        internet_box.draw(ctx);
    });

    // Purple "MAC Address" callout with arrows radiating from a uniform radius around the label
    vid.add_object('mac_callout', { opacity: 0 }, (ctx, params) => {
        let lx = 355;
        let ly = 280;
        let target_x = comp_right + 6;
        let start_radius = 48;

        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        ctx.font = 'bold 18px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('MAC', lx, ly - 10);
        ctx.fillText('Address', lx, ly + 10);

        for (let i = 0; i < 3; i++) {
            let tx = target_x;
            let ty = row_ys[i] + 18;
            let dx = tx - lx;
            let dy = ty - ly;
            let dist = Math.hypot(dx, dy);
            let sx = lx + (dx / dist) * start_radius;
            let sy = ly + (dy / dist) * start_radius;
            drawArrowPos(ctx, { x: sx, y: sy }, { x: tx, y: ty }, 2.5, 10, false);
        }
        ctx.restore();
    });

    // Timeline orchestration (aligned to 29.97fps timecodes)
    // 1. 01:00:35:04 : Fade in title "How to route packets"
    vid.add_transition(['title'], start_t, fade, { opacity: 1 });

    // 2. 01:00:41:27 : Fade in computer, router, ports, internet, and wires
    vid.add_transition(['computers', 'router', 'ports', 'internet', 'wires'], boxes_t, fade, { opacity: 1 });

    // 3. 01:00:50:11 -> 01:00:56:00 : Packets A -> Router, Router -> B (53:26), slide to C (55:03), fade out (56:00)
    vid.add_transition(['stream_packets'], stream_a_t, stream_total_dur, { elapsed: stream_total_dur });
    vid.add_transition(['stream_packets'], stream_c_t, 0.6, { ret_slide: 1 });
    vid.add_transition(['stream_packets'], stream_out_t, fade, { opacity: 0 });

    // 4. 01:00:59:24 : Fade in full MAC addresses + purple "MAC Address" callout
    vid.add_transition(['computers'], mac_show_t, fade, { mac_opacity: 1 });
    vid.add_transition(['mac_callout'], mac_show_t, fade, { opacity: 1 });

    // 5. 01:01:53:09 : Fade out purple callout and shorten MAC addresses to 100, 200, 300
    vid.add_transition(['mac_callout'], mac_short_t, fade, { opacity: 0 });
    vid.add_transition(['computers'], mac_short_t, fade, { mac_short: 1 });

    // 6. 01:01:56:01 : Fade in Packet 1 outside Computer A (without labels yet)
    vid.add_transition(['packet1'], pkt1_show_t, fade, { opacity: 1 });

    // 7. 01:01:59:01 : Fade in From/To label and "Ethernet Frame" callout
    vid.add_transition(['packet1'], pkt1_lbl_t, fade, { label_opacity: 1 });
    vid.add_transition(['eth_frame_label'], pkt1_lbl_t, fade, { opacity: 1 });

    // 8. 01:02:03:29 : Fade out "Ethernet Frame" and move Packet 1 to rest outside Port 1
    vid.add_transition(['eth_frame_label'], pkt1_move_t, 0.35, { opacity: 0 });
    vid.add_transition(['packet1'], pkt1_move_t, 1.0, { enter: 1 });

    // 9. 01:02:07:01 : Show MAC Table
    vid.add_transition(['mac_table'], mac_tbl_t, fade, { opacity: 1 });

    // 10. 01:02:10:16 : Arrow to MAC Table Row 0, then slide Packet 1 to Port 2 & forward into Computer B
    vid.add_transition(['lookup_arrow'], lookup_t, 0.4, { opacity: 1 });
    vid.add_transition(['lookup_arrow'], lookup_t + 1.2, 0.35, { opacity: 0 });
    vid.add_transition(['packet1'], lookup_t + 1.2, 0.8, { to_port2: 1 });
    vid.add_transition(['packet1'], lookup_t + 2.2, 1.0, { to_compB: 1 });
    vid.add_transition(['packet1'], lookup_t + 3.0, 0.2, { opacity: 0 });

    // 11. 01:02:15:10 : Transfer second packet from Computer A to Router
    vid.add_transition(['packet2'], pkt2_move_t, 0.15, { opacity: 1 });
    vid.add_transition(['packet2'], pkt2_move_t, 1.0, { enter: 1 });

    // 12. 01:02:18:14 : Arrow to MAC Table Row 1 and populate "100", "1"
    vid.add_transition(['learn_arrow'], learn_t, 0.4, { opacity: 1 });
    vid.add_transition(['mac_table'], learn_t + 0.4, fade, { row1_opacity: 1 });

    // 13. 01:02:20:24 : Fade out Packet 2 and learn arrow
    vid.add_transition(['packet2', 'learn_arrow'], pkt2_out_t, fade, { opacity: 0 });

    // 14. 01:02:24:28 : Fade in "Switch" box and slide Switch out of Router while rewiring
    vid.add_transition(['switch_box'], sw_split_t, 0.4, { opacity: 1 });
    vid.add_transition(['switch_box', 'ports', 'mac_table', 'router', 'wires'], sw_split_t + 0.45, 1.0, { split_switch: 1 });

    // 15. 01:02:51:23 : Fade out Switch/Ports/MAC Table and rewire Computers directly to Router
    vid.add_transition(['switch_box', 'ports', 'mac_table'], sw_out_t, fade, { opacity: 0 });
    vid.add_transition(['router', 'wires'], sw_out_t + 0.15, 0.7, { l3_expand: 1 });

    // 16. 01:02:56:16 : Fade in Router IP ("IP:\n192.168.0.1") with red outline, then fade out outline
    vid.add_transition(['router'], router_ip_t, fade, { ip_opacity: 1, ip_highlight: 1 });
    vid.add_transition(['router'], router_ip_t + 1.4, fade, { ip_highlight: 0 });

    // 17. 01:02:58:18 -> 01:03:06:10 : DHCP (slower packet speeds for readability)
    let dhcp_dur = dhcp_done_t - dhcp_start_t;
    let dhcp_leg = (dhcp_dur - 1.5) / 2; // ~3.1s per leg
    vid.add_transition(['dhcp_label'], dhcp_start_t, fade, { opacity: 1 });
    vid.add_transition(['dhcp_packets'], dhcp_start_t + 0.4, dhcp_leg, { req_prog: 1 });
    vid.add_transition(['dhcp_packets'], dhcp_start_t + 0.6 + dhcp_leg, dhcp_leg, { resp_prog: 1 });
    vid.add_transition(['computers'], dhcp_start_t + 0.6 + 2 * dhcp_leg, fade, { ip_opacity: 1 });
    vid.add_transition(['dhcp_label'], dhcp_done_t - fade, fade, { opacity: 0 });

    // 18. 01:03:09:14 -> 01:03:18:21 : ARP (slower packet speeds for readability)
    let arp_dur = arp_done_t - arp_start_t;
    let arp_leg = (arp_dur - 1.6) / 4; // ~1.9s per leg across all 4 legs
    let arp_t1 = arp_start_t + 0.4;
    let arp_t2 = arp_t1 + arp_leg + 0.1;
    let arp_t3 = arp_t2 + arp_leg + 0.5;
    let arp_t4 = arp_t3 + arp_leg + 0.1;
    vid.add_transition(['arp_label'], arp_start_t, fade, { opacity: 1 });
    vid.add_transition(['arp_packets'], arp_t1, arp_leg, { req_prog: 1 });
    vid.add_transition(['arp_packets'], arp_t2, arp_leg, { bcast_prog: 1 });
    vid.add_transition(['arp_packets'], arp_t3, arp_leg, { ans_to_r: 1 });
    vid.add_transition(['arp_packets'], arp_t4, arp_leg, { ans_to_a: 1 });
    vid.add_transition(['arp_label'], arp_done_t - fade, fade, { opacity: 0 });

    // 19. 01:03:21:15 -> 01:03:32:28 : IPv4 transfer (slow & easy to read across full ~11.4s window)
    let ipv4_dur = ipv4_end_t - ipv4_start_t;
    let ipv4_leg = (ipv4_dur - 0.4) / 2; // ~5.5s per leg
    vid.add_transition(['final_l3_packet'], ipv4_start_t, ipv4_leg, { leg1: 1 });
    vid.add_transition(['final_l3_packet'], ipv4_start_t + ipv4_leg + 0.4, ipv4_leg, { leg2: 1 });

    // 20. +0.5s pause at end of animation
    vid.set_duration(end_t);

    return vid;
}

function part14_traffic_streams(canvas) {
    let vid = new Timeline();
    vid.set_name("part14_traffic_streams");

    vid.add_object('title', { opacity: 0, text: 'Traffic Streams' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cx = body_grid.center().x;
    let cy = body_grid.center().y;
    let inner_cy = cy + 18; // 318

    // Outer Computer A (left) and Computer B (right) boxes
    let comp_w = 270;
    let comp_h = 376;
    let left_x = body_grid.left_center().x + comp_w / 2;   // 165
    let right_x = body_grid.right_center().x - comp_w / 2; // 795
    let left_right = left_x + comp_w / 2;                  // 300
    let right_left = right_x - comp_w / 2;                 // 660

    let comp_a_box = new DiagramBox({
        text: 'Computer A',
        width: comp_w,
        height: comp_h,
        font_size: 24,
        background_color: '#f0f4f8',
        position: { x: left_x, y: cy },
        text_offset: { x: 0, y: -(comp_h / 2) + 26 }
    });

    let comp_b_box = new DiagramBox({
        text: 'Computer B',
        width: comp_w,
        height: comp_h,
        font_size: 24,
        background_color: '#f0f4f8',
        position: { x: right_x, y: cy },
        text_offset: { x: 0, y: -(comp_h / 2) + 26 }
    });

    // Inner Client & Server boxes (matching colors per stream: Blue = Web, Orange = Mail)
    let app_w = 210;
    let app_h = 84;
    let web_y = 228;
    let mail_y = 386;

    let web_browser_box = new DiagramBox({
        text: 'Web Browser',
        width: app_w,
        height: app_h,
        font_size: 21,
        background_color: '#bbdefb',
        stroke_color: '#1565c0',
        position: { x: left_x, y: web_y }
    });

    let mail_client_box = new DiagramBox({
        text: 'Mail Client',
        width: app_w,
        height: app_h,
        font_size: 21,
        background_color: '#ffe0b2',
        stroke_color: '#e65100',
        position: { x: left_x, y: mail_y }
    });

    let web_server_box = new DiagramBox({
        text: 'Web Server',
        width: app_w,
        height: app_h,
        font_size: 21,
        background_color: '#bbdefb',
        stroke_color: '#1565c0',
        position: { x: right_x, y: web_y }
    });

    let mail_server_box = new DiagramBox({
        text: 'Mail Server',
        width: app_w,
        height: app_h,
        font_size: 21,
        background_color: '#ffe0b2',
        stroke_color: '#e65100',
        position: { x: right_x, y: mail_y }
    });

    // Outer computers + connecting wire (bottom layer)
    vid.add_object('computers', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        drawSequentialChains(ctx, [[{ x: left_right, y: inner_cy }, { x: right_left, y: inner_cy }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        comp_a_box.draw(ctx);
        comp_b_box.draw(ctx);
    });

    // Packet paths (emerge from inner app boxes -> funnel onto shared wire -> fan into server boxes)
    let web_path = [
        { x: left_x + app_w / 2 - 8, y: web_y },
        { x: left_right, y: inner_cy },
        { x: right_left, y: inner_cy },
        { x: right_x - app_w / 2 + 8, y: web_y }
    ];
    let mail_path = [
        { x: left_x + app_w / 2 - 8, y: mail_y },
        { x: left_right, y: inner_cy },
        { x: right_left, y: inner_cy },
        { x: right_x - app_w / 2 + 8, y: mail_y }
    ];
    let web_path_len = pathLength(web_path);
    let mail_path_len = pathLength(mail_path);

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 3, 32, 28); // 01:03:32:28 -> animation start (t = 0)
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let fade = 0.5;
    let start_t = 0;                                // 01:03:32:28 -> 0.00s
    let comps_t = edit_tc(1, 3, 38, 9);             // 01:03:38:09 -> ~5.37s
    let clients_t = edit_tc(1, 3, 42, 21);          // 01:03:42:21 -> ~9.78s
    let servers_t = edit_tc(1, 3, 48, 7);           // 01:03:48:07 -> ~15.32s
    let stream_start_t = edit_tc(1, 3, 52, 21);     // 01:03:52:21 -> ~19.79s
    let stream_out_t = edit_tc(1, 3, 58, 1);        // 01:03:58:01 -> ~25.13s
    let ports_t = edit_tc(1, 4, 1, 7);              // 01:04:01:07 -> ~28.33s
    let hl_out_t = edit_tc(1, 4, 6, 5);             // 01:04:06:05 -> ~33.27s
    let pkt_start_t = edit_tc(1, 4, 9, 13);         // 01:04:09:13 -> ~36.54s
    let pkt_done_t = edit_tc(1, 4, 15, 18);         // 01:04:15:18 -> ~42.71s
    let end_t = edit_tc(1, 4, 17, 17);              // 01:04:17:17 -> ~44.68s

    let stream_speed = 260; // px/s
    let stream_interval = 0.28;
    let stream_dur = (stream_out_t + fade) - stream_start_t;
    let web_travel = web_path_len / stream_speed;
    let mail_travel = mail_path_len / stream_speed;

    // Alternating colored packets (Blue for Web, Orange for Mail)
    vid.add_object('stream_packets', { opacity: 1, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        let count = Math.ceil(stream_dur / stream_interval) + 1;
        for (let i = 0; i < count; i++) {
            let age = params.elapsed - i * stream_interval;
            let is_web = (i % 2 === 0);
            let travel = is_web ? web_travel : mail_travel;
            if (age < 0 || age > travel) continue;

            let path = is_web ? web_path : mail_path;
            let pos = getPointAlongPath(path, age * stream_speed);

            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 7.5, 0, 2 * Math.PI);
            ctx.fillStyle = is_web ? '#1e88e5' : '#fb8c00';
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = is_web ? '#0d47a1' : '#bf360c';
            ctx.stroke();
        }
    });

    // Inner client & server boxes (titles shift slightly up when TCP Port labels fade in inside them)
    vid.add_object('clients', { opacity: 0, port_shift: 0 }, (ctx, params) => {
        let dy = -14 * params.port_shift;
        web_browser_box._text_offset = { x: 0, y: dy };
        mail_client_box._text_offset = { x: 0, y: dy };
        ctx.lineWidth = 2;
        web_browser_box.draw(ctx);
        mail_client_box.draw(ctx);
    });

    vid.add_object('servers', { opacity: 0, port_shift: 0 }, (ctx, params) => {
        let dy = -14 * params.port_shift;
        web_server_box._text_offset = { x: 0, y: dy };
        mail_server_box._text_offset = { x: 0, y: dy };
        ctx.lineWidth = 2;
        web_server_box.draw(ctx);
        mail_server_box.draw(ctx);
    });

    // TCP Port labels inside each client/server box + optional red highlight outlines + purple "TCP/UDP" label
    let port_labels = [
        { x: left_x, y: web_y + 18, text: 'TCP Port: 54321' },
        { x: left_x, y: mail_y + 18, text: 'TCP Port: 61842' },
        { x: right_x, y: web_y + 18, text: 'TCP Port: 443' },
        { x: right_x, y: mail_y + 18, text: 'TCP Port: 587' }
    ];

    vid.add_object('port_info', { opacity: 0, highlight: 1 }, (ctx, params) => {
        ctx.save();

        // Port text labels inside each box
        ctx.fillStyle = '#000000';
        ctx.font = '16px "Noto Sans Mono"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let p of port_labels) {
            ctx.fillText(p.text, p.x, p.y);

            if (params.highlight > 0) {
                ctx.save();
                ctx.globalAlpha *= params.highlight;
                let w = ctx.measureText(p.text).width + 14;
                let h = 28;
                ctx.strokeStyle = '#e53935';
                ctx.lineWidth = 2.5;
                ctx.strokeRect(p.x - w / 2, p.y - h / 2, w, h);
                ctx.restore();
            }
        }

        // Purple "TCP/UDP" label between the two computers above the wire
        ctx.fillStyle = '#7b1fa2';
        ctx.font = 'bold 26px "Noto Sans"';
        ctx.fillText('TCP/UDP', cx, inner_cy - 98);

        ctx.restore();
    });

    // Single labeled packet ("Port\n54321 → 443") flowing from Web Browser -> Web Server
    vid.add_object('single_packet', { opacity: 1, progress: 0 }, (ctx, params) => {
        if (params.progress <= 0 || params.progress >= 1) return;

        let pos = getPointAlongPath(web_path, params.progress * web_path_len);

        ctx.save();
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 9, 0, 2 * Math.PI);
        ctx.fillStyle = '#1e88e5';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#0d47a1';
        ctx.stroke();

        ctx.translate(pos.x, pos.y - 36);
        draw_multiline_text(ctx, {
            text: 'Port\n54321 \u203A 443',
            font_size: 18,
            font_family: 'Noto Sans Mono',
            color: '#000000'
        });
        ctx.restore();
    });

    // Timeline orchestration (aligned to 29.97fps timecodes)
    // 1. 01:03:32:28 : Fade in title "Traffic Streams"
    vid.add_transition(['title'], start_t, fade, { opacity: 1 });

    // 2. 01:03:38:09 : Show Computer A & Computer B + wire
    vid.add_transition(['computers'], comps_t, fade, { opacity: 1 });

    // 3. 01:03:42:21 : Show client boxes inside Computer A
    vid.add_transition(['clients'], clients_t, fade, { opacity: 1 });

    // 4. 01:03:48:07 : Show server boxes inside Computer B
    vid.add_transition(['servers'], servers_t, fade, { opacity: 1 });

    // 5. 01:03:52:21 -> 01:03:58:01 : Mixed alternating traffic, then fade out
    vid.add_transition(['stream_packets'], stream_start_t, stream_dur, { elapsed: stream_dur });
    vid.add_transition(['stream_packets'], stream_out_t, fade, { opacity: 0 });

    // 6. 01:04:01:07 : Fade in TCP/UDP label and port labels with red highlights
    vid.add_transition(['clients', 'servers'], ports_t, fade, { port_shift: 1 });
    vid.add_transition(['port_info'], ports_t, fade, { opacity: 1 });

    // 7. 01:04:06:05 : Fade out red highlights
    vid.add_transition(['port_info'], hl_out_t, fade, { highlight: 0 });

    // 8. 01:04:09:13 -> 01:04:15:18 : Fly single "Port\n54321 → 443" packet from Web Browser -> Web Server
    vid.add_transition(['single_packet'], pkt_start_t, pkt_done_t - pkt_start_t, { progress: 1 });

    // 9. 01:04:17:17 : End of animation
    vid.set_duration(end_t);

    return vid;
}

function part14_packet(canvas) {
    let vid = new Timeline();
    vid.set_name("part14_packet");

    vid.add_object('title', { opacity: 0, text: 'Inside a single packet' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let table_x = body_grid.left_center().x;    // 30
    let table_w = body_grid.width();            // 900
    let half_w = table_w / 2;                   // 450
    let num_rows = 5;
    let row_h = 74;
    let table_h = num_rows * row_h;             // 370
    let table_y = body_grid.center().y - table_h / 2; // 115

    let cell_pad_x = 24;
    let font_size = 20;

    function drawKeyVal(ctx, x, y, key_text, val_text) {
        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        ctx.font = `bold ${font_size}px "Noto Sans Mono"`;
        ctx.fillText(key_text, x, y);
        let key_w = ctx.measureText(key_text).width;

        ctx.font = `${font_size}px "Noto Sans Mono"`;
        ctx.fillText(val_text, x + key_w, y);
        ctx.restore();
    }

    function drawTwoColRow(ctx, row_idx, left_key, left_val, right_key, right_val) {
        let ry = table_y + row_idx * row_h;
        let mid_y = ry + row_h / 2;

        ctx.save();
        // Horizontal bottom divider & center vertical divider
        ctx.strokeStyle = '#cccccc';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(table_x, ry + row_h);
        ctx.lineTo(table_x + table_w, ry + row_h);
        ctx.moveTo(table_x + half_w, ry);
        ctx.lineTo(table_x + half_w, ry + row_h);
        ctx.stroke();

        drawKeyVal(ctx, table_x + cell_pad_x, mid_y, left_key, left_val);
        drawKeyVal(ctx, table_x + half_w + cell_pad_x, mid_y, right_key, right_val);
        ctx.restore();
    }

    // Outer empty table box + solid black header row ("Ethernet Frame/Packet:")
    vid.add_object('table_frame', { opacity: 0 }, (ctx, params) => {
        ctx.save();

        // White table body background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(table_x, table_y, table_w, table_h);

        // Row 0: Black header background + white bold monospace text
        ctx.fillStyle = '#000000';
        ctx.fillRect(table_x, table_y, table_w, row_h);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px "Noto Sans Mono"';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('Ethernet Frame/Packet:', table_x + cell_pad_x, table_y + row_h / 2);

        // Crisp outer border
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 2;
        ctx.strokeRect(table_x, table_y, table_w, table_h);

        ctx.restore();
    });

    // Row 1: From MAC / To MAC
    vid.add_object('row_mac', { opacity: 0 }, (ctx, params) => {
        drawTwoColRow(ctx, 1, 'From MAC: ', 'a4:3b:1c:9f:20:01', 'To MAC: ', '7c:8e:42:b1:05:19');
    });

    // Row 2: From IP / To IP
    vid.add_object('row_ip', { opacity: 0 }, (ctx, params) => {
        drawTwoColRow(ctx, 2, 'From IP: ', '192.168.0.100', 'To IP: ', '192.168.0.200');
    });

    // Row 3: From TCP Port / To TCP Port
    vid.add_object('row_tcp', { opacity: 0 }, (ctx, params) => {
        drawTwoColRow(ctx, 3, 'From TCP Port: ', '34354', 'To TCP Port: ', '443');
    });

    // Row 4: Data: Hello World!
    vid.add_object('row_data', { opacity: 0 }, (ctx, params) => {
        let ry = table_y + 4 * row_h;
        drawKeyVal(ctx, table_x + cell_pad_x, ry + row_h / 2, 'Data: ', 'Hello World!');
    });

    // Redraw crisp outer border on top so row dividers never bleed over it
    vid.add_object('table_border', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 2;
        ctx.strokeRect(table_x, table_y, table_w, table_h);
        ctx.restore();
    });

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 4, 17, 17); // 01:04:17:17 -> animation start (t = 0)
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let fade = 0.5;
    let start_t = 0;                                // 01:04:17:17 -> 0.00s
    let mac_t = edit_tc(1, 4, 21, 11);              // 01:04:21:11 -> ~3.80s
    let ip_t = edit_tc(1, 4, 23, 3);                // 01:04:23:03 -> ~5.54s
    let tcp_t = edit_tc(1, 4, 24, 27);              // 01:04:24:27 -> ~7.34s
    let data_t = edit_tc(1, 4, 26, 18);             // 01:04:26:18 -> ~9.04s
    let end_t = edit_tc(1, 4, 29, 17);              // 01:04:29:17 -> ~12.01s

    // 1. 01:04:17:17 : Fade in title, empty table box, and black header row
    vid.add_transition(['title', 'table_frame', 'table_border'], start_t, fade, { opacity: 1 });

    // 2. 01:04:21:11 : Fade in MAC row
    vid.add_transition(['row_mac'], mac_t, fade, { opacity: 1 });

    // 3. 01:04:23:03 : Fade in IP row
    vid.add_transition(['row_ip'], ip_t, fade, { opacity: 1 });

    // 4. 01:04:24:27 : Fade in TCP Port row
    vid.add_transition(['row_tcp'], tcp_t, fade, { opacity: 1 });

    // 5. 01:04:26:18 : Fade in Data row
    vid.add_transition(['row_data'], data_t, fade, { opacity: 1 });

    // 6. 01:04:29:17 : End of animation
    vid.set_duration(end_t);

    return vid;
}

function part14_nat(canvas) {
    let vid = new Timeline();
    vid.set_name("part14_nat");

    // Title cross-fades from "Talking to the Internet" -> "Network Address Translation (NAT)"
    vid.add_object('title', { opacity: 0, nat_title: 0 }, (ctx, params) => {
        if (params.nat_title < 1) {
            ctx.save();
            ctx.globalAlpha *= (1 - params.nat_title);
            draw_title(ctx, 'Talking to the Internet');
            ctx.restore();
        }
        if (params.nat_title > 0) {
            ctx.save();
            ctx.globalAlpha *= params.nat_title;
            draw_title(ctx, 'Network Address Translation (NAT)');
            ctx.restore();
        }
    });

    let body_grid = slide_body_grid(canvas);
    let body_left = body_grid.left_center().x;    // 30
    let body_right = body_grid.right_center().x;  // 930
    let inner_cy = 330;

    // House dashed enclosure (no "Your House" label; Public IP sits at top center)
    let house_left = body_left;   // 30
    let house_right = 446;
    let house_top = 104;
    let house_bot = 502;
    let house_cx = (house_left + house_right) / 2; // 238

    // Computers inside the house (aligned horizontally with the 2 packet rest positions in Router)
    let comp_w = 148;
    let comp_h = 74;
    let comp_x = house_left + 12 + comp_w / 2; // 116
    let comp_right = comp_x + comp_w / 2;      // 190
    let comp_a_y = 264;
    let comp_b_y = 402;

    // Router inside the house (wide enough to cleanly hold the 2-line packet labels centered inside it)
    let router_w = 186;
    let router_h = 330;
    let router_x = house_right - 12 - router_w / 2; // 341
    let router_left = router_x - router_w / 2;      // 248
    let router_right = router_x + router_w / 2;     // 434
    let router_cy = 322;

    // youtube.com server on right
    let yt_w = 142;
    let yt_h = 104;
    let yt_x = body_right - yt_w / 2; // 859
    let yt_left = yt_x - yt_w / 2;    // 788

    let comp_a_box = new DiagramBox({
        text: 'Computer A',
        width: comp_w,
        height: comp_h,
        font_size: 18,
        background_color: '#bbdefb',
        stroke_color: '#1565c0',
        position: { x: comp_x, y: comp_a_y },
        text_offset: { x: 0, y: -12 }
    });

    let comp_b_box = new DiagramBox({
        text: 'Computer B',
        width: comp_w,
        height: comp_h,
        font_size: 18,
        background_color: '#ffe0b2',
        stroke_color: '#e65100',
        position: { x: comp_x, y: comp_b_y },
        text_offset: { x: 0, y: -12 }
    });

    let router_box = new DiagramBox({
        text: 'Router',
        width: router_w,
        height: router_h,
        font_size: 22,
        background_color: '#aaccee',
        position: { x: router_x, y: router_cy },
        text_offset: { x: 0, y: -(router_h / 2) + 22 }
    });

    let yt_box = new DiagramBox({
        text: 'youtube.com',
        width: yt_w,
        height: yt_h,
        font_size: 19,
        background_color: '#f4cccc',
        stroke_color: '#c62828',
        position: { x: yt_x, y: inner_cy },
        text_offset: { x: 0, y: -12 }
    });

    // Helper: draw a colored packet dot with a 2-line "IP: X\nPort: Y" pill label above it
    function drawNatPacket(ctx, x, y, fill, stroke, ip_str, port_str) {
        let line1 = `IP: ${ip_str}`;
        let line2 = `Port: ${port_str}`;

        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, 2 * Math.PI);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = stroke;
        ctx.stroke();

        ctx.font = 'bold 13px "Noto Sans Mono"';
        let w1 = ctx.measureText(line1).width;
        let w2 = ctx.measureText(line2).width;
        let pw = Math.max(w1, w2) + 14;
        let ph = 36;
        let py = y - 32;

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.5;
        ctx.fillRect(x - pw / 2, py - ph / 2, pw, ph);
        ctx.strokeRect(x - pw / 2, py - ph / 2, pw, ph);

        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(line1, x, py - 8);
        ctx.fillText(line2, x, py + 9);
        ctx.restore();
    }

    // 1. House enclosure + internal wires + Computer A/B (later Laptop/Printer) + Router
    vid.add_object('house', { opacity: 0, fw_labels: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = 'rgba(240, 244, 248, 0.55)';
        ctx.strokeStyle = '#78909c';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.fillRect(house_left, house_top, house_right - house_left, house_bot - house_top);
        ctx.strokeRect(house_left, house_top, house_right - house_left, house_bot - house_top);
        ctx.setLineDash([]);

        // Internal wires: Comp A & Comp B -> Router
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: comp_right, y: comp_a_y }, { x: router_left, y: comp_a_y }]], 1.0);
        drawSequentialChains(ctx, [[{ x: comp_right, y: comp_b_y }, { x: router_left, y: comp_b_y }]], 1.0);
        ctx.restore();

        // Boxes (cross-fade Computer A/B -> Laptop/Printer in firewall section)
        comp_a_box.set_text(params.fw_labels >= 0.5 ? 'Laptop' : 'Computer A');
        comp_b_box.set_text(params.fw_labels >= 0.5 ? 'Printer' : 'Computer B');
        ctx.lineWidth = 2;
        comp_a_box.draw(ctx);
        comp_b_box.draw(ctx);
        router_box.draw(ctx);

        // Internal IP labels inside Computer A/Laptop & Computer B/Printer
        ctx.save();
        ctx.fillStyle = '#222222';
        ctx.font = '13px "Noto Sans Mono"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('192.168.0.100', comp_x, comp_a_y + 16);
        ctx.fillText('192.168.0.200', comp_x, comp_b_y + 16);
        ctx.restore();
    });

    // 2. Public IP badge centered at the top of the house box
    vid.add_object('public_ip', { opacity: 0, highlight: 1 }, (ctx, params) => {
        let px = house_cx;
        let py = house_top + 24;
        let text = 'Public IP: 73.42.19.8';
        ctx.save();
        ctx.font = 'bold 15px "Noto Sans Mono"';
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, px, py);

        if (params.highlight > 0) {
            ctx.save();
            ctx.globalAlpha *= params.highlight;
            let w = ctx.measureText(text).width + 16;
            ctx.strokeStyle = '#e53935';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(px - w / 2, py - 14, w, 28);
            ctx.restore();
        }
        ctx.restore();
    });

    // 3. youtube.com / Web Server + internet wire
    vid.add_object('youtube', { opacity: 0, fw_labels: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: router_right, y: inner_cy }, { x: yt_left, y: inner_cy }]], 1.0);
        ctx.restore();

        yt_box.set_text(params.fw_labels >= 0.5 ? 'Web Server' : 'youtube.com');
        ctx.lineWidth = 2;
        yt_box.draw(ctx);

        ctx.save();
        ctx.fillStyle = '#333333';
        ctx.font = '12.5px "Noto Sans Mono"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('142.250.190.78', yt_x, inner_cy + 18);
        ctx.restore();
    });

    // Hacker box (fades in on bottom right during firewall section)
    let hacker_y = 456;
    let hacker_h = 74;
    let hacker_box = new DiagramBox({
        text: 'Hacker',
        width: yt_w,
        height: hacker_h,
        font_size: 20,
        background_color: '#ffcdd2',
        stroke_color: '#b71c1c',
        position: { x: yt_x, y: hacker_y }
    });

    vid.add_object('hacker', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[
            { x: router_right, y: hacker_y },
            { x: yt_left, y: hacker_y }
        ]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        hacker_box.draw(ctx);
    });

    // 4. Demo single packet (Beat 3): internal IP -> translated to Public IP -> youtube.com
    let demo_path = [
        { x: comp_right + 8, y: comp_a_y },
        { x: router_x, y: comp_a_y },
        { x: router_x, y: inner_cy },
        { x: yt_left - 8, y: inner_cy }
    ];
    let demo_len = pathLength(demo_path);

    vid.add_object('demo_packet', { opacity: 1, progress: 0 }, (ctx, params) => {
        if (params.progress <= 0 || params.progress >= 1) return;
        let pos = getPointAlongPath(demo_path, params.progress * demo_len);
        let translated = pos.x > router_x + 4;
        drawNatPacket(ctx, pos.x, pos.y, '#1e88e5', '#0d47a1', translated ? '73.42.19.8' : '192.168.0.100', '5000');
    });

    // 5. NAT Table (positioned to the right of Router above the internet wire; no "NAT Table" title)
    let tbl_x = 468;
    let tbl_y = 112;
    let tbl_col1 = 196;
    let tbl_col2 = 104;
    let tbl_w = tbl_col1 + tbl_col2; // 300
    let tbl_hdr_h = 34;
    let tbl_row_h = 36;
    let tbl_h = tbl_hdr_h + 2 * tbl_row_h; // 106
    let tbl_r0_y = tbl_y + tbl_hdr_h + tbl_row_h * 0.5;
    let tbl_r1_y = tbl_y + tbl_hdr_h + tbl_row_h * 1.5;

    vid.add_object('nat_table', { opacity: 0, row0_opacity: 1, row1_opacity: 1 }, (ctx, params) => {
        ctx.save();

        // Backgrounds
        ctx.fillStyle = '#e0e0e0';
        ctx.fillRect(tbl_x, tbl_y, tbl_w, tbl_hdr_h);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tbl_x, tbl_y + tbl_hdr_h, tbl_w, 2 * tbl_row_h);

        if (params.row0_opacity > 0) {
            ctx.fillStyle = `rgba(227, 242, 253, ${params.row0_opacity})`; // Row 0: Computer A / Laptop
            ctx.fillRect(tbl_x, tbl_y + tbl_hdr_h, tbl_w, tbl_row_h);
        }

        if (params.row1_opacity > 0) {
            ctx.fillStyle = `rgba(255, 243, 224, ${params.row1_opacity})`; // Row 1: Computer B
            ctx.fillRect(tbl_x, tbl_y + tbl_hdr_h + tbl_row_h, tbl_w, tbl_row_h);
        }

        // Borders & dividers
        ctx.strokeStyle = '#555555';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tbl_x, tbl_y, tbl_w, tbl_h);

        ctx.beginPath();
        ctx.moveTo(tbl_x + tbl_col1, tbl_y);
        ctx.lineTo(tbl_x + tbl_col1, tbl_y + tbl_h);
        ctx.moveTo(tbl_x, tbl_y + tbl_hdr_h);
        ctx.lineTo(tbl_x + tbl_w, tbl_y + tbl_hdr_h);
        ctx.moveTo(tbl_x, tbl_y + tbl_hdr_h + tbl_row_h);
        ctx.lineTo(tbl_x + tbl_w, tbl_y + tbl_hdr_h + tbl_row_h);
        ctx.stroke();

        // Headers
        ctx.fillStyle = '#222222';
        ctx.font = 'bold 14px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Internal (IP:Port)', tbl_x + tbl_col1 / 2, tbl_y + tbl_hdr_h / 2);
        ctx.fillText('Ext Port', tbl_x + tbl_col1 + tbl_col2 / 2, tbl_y + tbl_hdr_h / 2);

        // Rows
        ctx.fillStyle = '#000000';
        ctx.font = '14px "Noto Sans Mono"';
        if (params.row0_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.row0_opacity;
            ctx.fillText('192.168.0.100:5000', tbl_x + tbl_col1 / 2, tbl_r0_y);
            ctx.fillText('10001', tbl_x + tbl_col1 + tbl_col2 / 2, tbl_r0_y);
            ctx.restore();
        }
        if (params.row1_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.row1_opacity;
            ctx.fillText('192.168.0.200:5000', tbl_x + tbl_col1 / 2, tbl_r1_y);
            ctx.fillText('10002', tbl_x + tbl_col1 + tbl_col2 / 2, tbl_r1_y);
            ctx.restore();
        }

        ctx.restore();
    });

    // 6. Dual outbound packets: flow over wires and pause in the middle of the Router (one above the other)
    let stage_x = router_x;     // 341 (center of Router!)
    let pkt_a_stage_y = comp_a_y; // 264
    let pkt_b_stage_y = comp_b_y; // 402

    let send_a_path = [
        { x: stage_x, y: pkt_a_stage_y },
        { x: router_right, y: inner_cy },
        { x: yt_left - 8, y: inner_cy }
    ];
    let send_a_len = pathLength(send_a_path);

    let send_b_path = [
        { x: stage_x, y: pkt_b_stage_y },
        { x: router_right, y: inner_cy },
        { x: yt_left - 8, y: inner_cy }
    ];
    let send_b_len = pathLength(send_b_path);

    vid.add_object('dual_outbound', {
        opacity: 0,
        enter: 0,
        bad_rewrite: 0,
        nat_port: 0,
        nat_ip: 0,
        send_a: 0,
        send_b: 0
    }, (ctx, params) => {
        let e = easeOutCubic(params.enter);
        let sa = easeOutCubic(params.send_a);
        let sb = easeOutCubic(params.send_b);

        let ip_a = '192.168.0.100';
        let port_a = '5000';
        let ip_b = '192.168.0.200';
        let port_b = '5000';

        if (params.nat_ip >= 0.5) {
            ip_a = '73.42.19.8';
            port_a = '10001';
            ip_b = '73.42.19.8';
            port_b = '10002';
        } else if (params.nat_port >= 0.5) {
            port_a = '10001';
            port_b = '10002';
        } else if (params.bad_rewrite >= 0.5) {
            ip_a = '73.42.19.8';
            ip_b = '73.42.19.8';
        }

        // Packet A (blue)
        if (params.send_a < 1) {
            let pos_a = sa > 0
                ? getPointAlongPath(send_a_path, sa * send_a_len)
                : { x: lerp(comp_right + 8, stage_x, e), y: pkt_a_stage_y };
            let alpha_a = params.send_a > 0.85 ? (1 - params.send_a) / 0.15 : 1;
            ctx.save();
            ctx.globalAlpha *= alpha_a;
            drawNatPacket(ctx, pos_a.x, pos_a.y, '#1e88e5', '#0d47a1', ip_a, port_a);
            ctx.restore();
        }

        // Packet B (orange)
        if (params.send_b < 1) {
            let pos_b = sb > 0
                ? getPointAlongPath(send_b_path, sb * send_b_len)
                : { x: lerp(comp_right + 8, stage_x, e), y: pkt_b_stage_y };
            let alpha_b = params.send_b > 0.85 ? (1 - params.send_b) / 0.15 : 1;
            ctx.save();
            ctx.globalAlpha *= alpha_b;
            drawNatPacket(ctx, pos_b.x, pos_b.y, '#fb8c00', '#bf360c', ip_b, port_b);
            ctx.restore();
        }
    });

    // Purple "Identical" label pointing to both packets inside Router from the right
    vid.add_object('identical_callout', { opacity: 0 }, (ctx, params) => {
        let lx = 575;
        let ly = (pkt_a_stage_y + pkt_b_stage_y) / 2 - 20;
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        ctx.font = 'bold 22px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Identical', lx, ly);

        drawArrowPos(ctx, { x: lx - 54, y: ly - 10 }, { x: stage_x + 76, y: pkt_a_stage_y - 30 }, 2.5, 11, false);
        drawArrowPos(ctx, { x: lx - 54, y: ly + 10 }, { x: stage_x + 76, y: pkt_b_stage_y - 30 }, 2.5, 11, false);
        ctx.restore();
    });

    // Arrows pointing from each packet inside Router to its corresponding row in the NAT table
    vid.add_object('nat_lookup_arrows', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        drawArrowPos(ctx, { x: stage_x + 84, y: pkt_a_stage_y - 32 }, { x: tbl_x - 6, y: tbl_r0_y }, 2.5, 11, false);
        drawArrowPos(ctx, { x: stage_x + 84, y: pkt_b_stage_y - 32 }, { x: tbl_x - 6, y: tbl_r1_y }, 2.5, 11, false);
        ctx.restore();
    });

    // 7. Reverse single packet from youtube.com -> pauses in middle of Router -> arrow to NAT table -> unscrambles -> flows over Computer A's wire
    let return_home_path = [
        { x: stage_x, y: inner_cy },
        { x: router_left, y: comp_a_y },
        { x: comp_right + 8, y: comp_a_y }
    ];
    let return_home_len = pathLength(return_home_path);

    vid.add_object('return_packet', { opacity: 0, from_yt: 0, unscrambled: 0, to_home: 0 }, (ctx, params) => {
        let f = easeOutCubic(params.from_yt);
        let h = easeOutCubic(params.to_home);

        let pos = h > 0
            ? getPointAlongPath(return_home_path, h * return_home_len)
            : { x: lerp(yt_left - 8, stage_x, f), y: inner_cy };

        let ip_str = params.unscrambled >= 0.5 ? '192.168.0.100' : '73.42.19.8';
        let port_str = params.unscrambled >= 0.5 ? '5000' : '10001';

        drawNatPacket(ctx, pos.x, pos.y, '#1e88e5', '#0d47a1', ip_str, port_str);
    });

    // Reverse lookup arrow from the returning packet in Router -> Row 0 of NAT table
    vid.add_object('reverse_lookup_arrow', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        drawArrowPos(ctx, { x: stage_x + 76, y: inner_cy - 32 }, { x: tbl_x - 6, y: tbl_r0_y }, 2.5, 11, false);
        ctx.restore();
    });

    // 8. Firewall section packets:
    //    (a) Laptop outbound packet -> adds NAT Row 0 -> goes to Web Server
    //    (b) Web Server reply -> matches NAT Row 0 -> goes back to Laptop
    //    (c) Hacker unsolicited packet -> checks empty NAT Row 1 -> DROPPED!
    let fw_out_to_router = [
        { x: comp_right + 8, y: comp_a_y },
        { x: stage_x, y: comp_a_y }
    ];
    let fw_out_to_web = [
        { x: stage_x, y: comp_a_y },
        { x: router_right, y: inner_cy },
        { x: yt_left - 8, y: inner_cy }
    ];
    let fw_out_to_web_len = pathLength(fw_out_to_web);

    vid.add_object('fw_laptop_out', { opacity: 0, to_router: 0, translated: 0, to_web: 0 }, (ctx, params) => {
        let r = easeOutCubic(params.to_router);
        let w = easeOutCubic(params.to_web);
        let pos = w > 0
            ? getPointAlongPath(fw_out_to_web, w * fw_out_to_web_len)
            : { x: lerp(fw_out_to_router[0].x, fw_out_to_router[1].x, r), y: comp_a_y };
        let ip_str = params.translated >= 0.5 ? '73.42.19.8' : '192.168.0.100';
        let port_str = params.translated >= 0.5 ? '10001' : '5000';
        drawNatPacket(ctx, pos.x, pos.y, '#1e88e5', '#0d47a1', ip_str, port_str);
    });

    vid.add_object('fw_laptop_in', { opacity: 0, from_web: 0, unscrambled: 0, to_laptop: 0 }, (ctx, params) => {
        let f = easeOutCubic(params.from_web);
        let h = easeOutCubic(params.to_laptop);
        let pos = h > 0
            ? getPointAlongPath(return_home_path, h * return_home_len)
            : { x: lerp(yt_left - 8, stage_x, f), y: inner_cy };
        let ip_str = params.unscrambled >= 0.5 ? '192.168.0.100' : '73.42.19.8';
        let port_str = params.unscrambled >= 0.5 ? '5000' : '10001';
        drawNatPacket(ctx, pos.x, pos.y, '#1e88e5', '#0d47a1', ip_str, port_str);
    });

    // Outbound lookup arrow from Laptop packet (at comp_a_y inside Router) -> Row 0 of NAT table
    vid.add_object('fw_out_lookup_arrow', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        drawArrowPos(ctx, { x: stage_x + 84, y: comp_a_y - 32 }, { x: tbl_x - 6, y: tbl_r0_y }, 2.5, 11, false);
        ctx.restore();
    });

    let hacker_path = [
        { x: yt_left - 8, y: hacker_y },
        { x: stage_x, y: hacker_y }
    ];
    let hacker_path_len = pathLength(hacker_path);

    vid.add_object('hacker_packet', { opacity: 0, to_router: 0, bounce: 0 }, (ctx, params) => {
        let pos;
        if (params.bounce > 0) {
            let b = params.bounce;
            pos = {
                x: lerp(stage_x, 1080, b),
                y: hacker_y - 300 * b + 380 * b * b
            };
        } else {
            pos = getPointAlongPath(hacker_path, easeOutCubic(params.to_router) * hacker_path_len);
        }
        drawNatPacket(ctx, pos.x, pos.y, '#e53935', '#7f0000', '73.42.19.8', '9100');
    });

    // Arrow from Hacker packet in Router -> empty Row 1 of NAT table
    vid.add_object('hacker_drop', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#c62828';
        ctx.strokeStyle = '#c62828';
        drawArrowPos(ctx, { x: stage_x + 76, y: hacker_y - 32 }, { x: tbl_x - 6, y: tbl_r1_y }, 2.5, 11, false);
        ctx.restore();
    });

    // Unlabeled packets flowing from Laptop -> Router -> Printer (LAN traffic freely allowed)
    let lan_path = [
        { x: comp_right + 8, y: comp_a_y },
        { x: router_x, y: comp_a_y },
        { x: router_x, y: comp_b_y },
        { x: comp_right + 8, y: comp_b_y }
    ];
    let lan_path_len = pathLength(lan_path);

    vid.add_object('lan_packets', { opacity: 1, progress: 0 }, (ctx, params) => {
        if (params.progress <= 0 || params.progress >= 1) return;
        let count = 6;
        let spacing = 0.11;
        let travel = 1 - (count - 1) * spacing;
        ctx.save();
        for (let i = 0; i < count; i++) {
            let p = (params.progress - i * spacing) / travel;
            if (p <= 0 || p >= 1) continue;
            let pos = getPointAlongPath(lan_path, p * lan_path_len);
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 7, 0, 2 * Math.PI);
            ctx.fillStyle = '#1e88e5';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#0d47a1';
            ctx.stroke();
        }
        ctx.restore();
    });

    // Timeline orchestration (retimed to 29.97fps voiceover timecodes)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 4, 36, 18);
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    let t_start = edit_tc(1, 4, 36, 18);
    let t_house = edit_tc(1, 4, 44, 9);
    let t_pub_ip = edit_tc(1, 4, 48, 29);
    let t_yt = edit_tc(1, 4, 52, 15);
    let t_demo_start = edit_tc(1, 4, 56, 5);
    let t_demo_end = edit_tc(1, 5, 1, 23);
    let t_dual_start = edit_tc(1, 5, 3, 29);
    let t_bad_ip = edit_tc(1, 5, 10, 17);
    let t_identical = edit_tc(1, 5, 14, 3);
    let t_revert = edit_tc(1, 5, 18, 11);
    let t_nat_table = edit_tc(1, 5, 20, 18);
    let t_arrows = edit_tc(1, 5, 29, 23);
    let t_ports = edit_tc(1, 5, 32, 27);
    let t_ips = edit_tc(1, 5, 35, 5);
    let t_send_dual = edit_tc(1, 5, 40, 10);
    let t_title = edit_tc(1, 5, 42, 19);
    let t_rev_start = edit_tc(1, 5, 48, 6);
    let t_rev_unscramble = edit_tc(1, 5, 50, 29);
    let t_fw_switch = edit_tc(1, 5, 59, 25);
    let t_fw_out = edit_tc(1, 6, 5, 29);
    let t_fw_in = edit_tc(1, 6, 9, 16);
    let t_hacker = edit_tc(1, 6, 14, 11);
    let t_hacker_pkt = edit_tc(1, 6, 15, 17);
    let t_hacker_drop = edit_tc(1, 6, 17, 26);
    let t_lan = edit_tc(1, 6, 26, 23);
    let t_end = edit_tc(1, 6, 32, 22);

    let fade = 0.5;

    // Beat 1: Fade in title, then show house
    vid.add_transition(['title'], t_start, fade, { opacity: 1 });
    vid.add_transition(['house'], t_house, fade, { opacity: 1 });

    // Beat 2: Public IP at top center of house with red highlight, then unhighlight
    vid.add_transition(['public_ip'], t_pub_ip, fade, { opacity: 1 });
    vid.add_transition(['public_ip'], t_pub_ip + 2.2, fade, { highlight: 0 });

    // Beat 3: youtube.com + demo single packet translating IP
    vid.add_transition(['youtube'], t_yt, fade, { opacity: 1 });
    vid.add_transition(['demo_packet'], t_demo_start, t_demo_end - t_demo_start, { progress: 1 });

    // Beat 4: Two packets flow over wires and pause in the middle of the Router (one above the other)
    vid.add_transition(['dual_outbound'], t_dual_start, 0.2, { opacity: 1 });
    vid.add_transition(['dual_outbound'], t_dual_start, 1.4, { enter: 1 });

    // Beat 5: Rewrite both IPs to public IP, then show purple "Identical" callout
    vid.add_transition(['dual_outbound'], t_bad_ip, 0.2, { bad_rewrite: 1 });
    vid.add_transition(['identical_callout'], t_identical, 0.4, { opacity: 1 });

    // Beat 6: Hide "Identical" while reverting packets to original state, then show NAT table
    vid.add_transition(['identical_callout'], t_revert, 0.4, { opacity: 0 });
    vid.add_transition(['dual_outbound'], t_revert, 0.3, { bad_rewrite: 0 });
    vid.add_transition(['nat_table'], t_nat_table, fade, { opacity: 1 });

    // Beat 7: Show arrows from each packet to its NAT table row, then convert the ports
    vid.add_transition(['nat_lookup_arrows'], t_arrows, 0.4, { opacity: 1 });
    vid.add_transition(['dual_outbound'], t_ports, 0.2, { nat_port: 1 });
    vid.add_transition(['nat_lookup_arrows'], t_ports + 1.0, 0.4, { opacity: 0 });

    // Beat 8: Change IPs to public IP and send Packet A over the wire to youtube.com, then Packet B
    vid.add_transition(['dual_outbound'], t_ips, 0.2, { nat_ip: 1 });
    vid.add_transition(['dual_outbound'], t_send_dual, 1.1, { send_a: 1 });
    vid.add_transition(['dual_outbound'], t_send_dual + 1.15, 1.1, { send_b: 1 });

    // Beat 9: Reveal "Network Address Translation (NAT)" title
    vid.add_transition(['title'], t_title, 0.6, { nat_title: 1 });

    // Beat 10: Reverse single packet from youtube.com -> pause in Router -> arrow to NAT table -> unscramble -> Computer A
    vid.add_transition(['return_packet'], t_rev_start, 0.2, { opacity: 1 });
    vid.add_transition(['return_packet'], t_rev_start, 1.6, { from_yt: 1 });
    vid.add_transition(['reverse_lookup_arrow'], t_rev_unscramble, 0.35, { opacity: 1 });
    vid.add_transition(['return_packet'], t_rev_unscramble + 0.9, 0.2, { unscrambled: 1 });
    vid.add_transition(['reverse_lookup_arrow'], t_rev_unscramble + 1.5, 0.35, { opacity: 0 });
    vid.add_transition(['return_packet'], t_rev_unscramble + 1.9, 1.5, { to_home: 1 });
    vid.add_transition(['return_packet'], t_rev_unscramble + 3.15, 0.25, { opacity: 0 });

    // Beat 11: Switch to Laptop & Printer + empty NAT table
    vid.add_transition(['house', 'youtube'], t_fw_switch, 0.4, { fw_labels: 1 });
    vid.add_transition(['nat_table'], t_fw_switch, fade, { row0_opacity: 0, row1_opacity: 0 });

    // Beat 12: Laptop sends out packet -> adds NAT Row 0 -> goes to Web Server
    vid.add_transition(['fw_laptop_out'], t_fw_out, 0.15, { opacity: 1 });
    vid.add_transition(['fw_laptop_out'], t_fw_out, 0.85, { to_router: 1 });
    vid.add_transition(['fw_out_lookup_arrow'], t_fw_out + 0.95, 0.25, { opacity: 1 });
    vid.add_transition(['nat_table'], t_fw_out + 1.1, 0.35, { row0_opacity: 1 });
    vid.add_transition(['fw_laptop_out'], t_fw_out + 1.4, 0.15, { translated: 1 });
    vid.add_transition(['fw_out_lookup_arrow'], t_fw_out + 1.75, 0.25, { opacity: 0 });
    vid.add_transition(['fw_laptop_out'], t_fw_out + 1.95, 1.1, { to_web: 1 });
    vid.add_transition(['fw_laptop_out'], t_fw_out + 2.85, 0.2, { opacity: 0 });

    // Beat 13: Web Server packet flows back to Laptop (brief pause + rewrite in Router)
    vid.add_transition(['fw_laptop_in'], t_fw_in, 0.2, { opacity: 1 });
    vid.add_transition(['fw_laptop_in'], t_fw_in, 1.3, { from_web: 1 });
    vid.add_transition(['fw_laptop_in'], t_fw_in + 1.55, 0.15, { unscrambled: 1 });
    vid.add_transition(['fw_laptop_in'], t_fw_in + 2.0, 1.3, { to_laptop: 1 });
    vid.add_transition(['fw_laptop_in'], t_fw_in + 3.05, 0.25, { opacity: 0 });

    // Beat 14: Show Hacker -> send packet -> NAT check -> bounce away off-screen
    vid.add_transition(['hacker'], t_hacker, fade, { opacity: 1 });
    vid.add_transition(['hacker_packet'], t_hacker_pkt, 0.2, { opacity: 1 });
    vid.add_transition(['hacker_packet'], t_hacker_pkt, 1.4, { to_router: 1 });
    vid.add_transition(['hacker_drop'], t_hacker_drop, 0.35, { opacity: 1 });
    vid.add_transition(['hacker_drop'], t_hacker_drop + 1.25, 0.3, { opacity: 0 });
    vid.add_transition(['hacker_packet'], t_hacker_drop + 1.35, 1.0, { bounce: 1 });

    // Beat 15: Unlabeled packets flowing from Laptop -> Router -> Printer
    vid.add_transition(['lan_packets'], t_lan, t_end - t_lan - 0.4, { progress: 1 });

    vid.set_duration(t_end);

    return vid;
}

function part14_leaderboard_af_packet(canvas) {
    let vid = new Timeline();
    vid.set_name("part14_leaderboard_af_packet");

    let body_grid = slide_body_grid(canvas);
    let layout = createLeaderboardLayout(body_grid, 8);

    let row0_y = layout.table_y + layout.header_h;
    let offscreen_bottom_y = canvas.height + 10;

    let existing_rows = [
        ['LX2 (Linux)', '1.1M FPS', '40Gbps', '440K FPS', '8.4Gbps', '23us'],
        ['Acer W6x', '3M FPS', '5Gbps', '1M FPS', '1.2Gbps', '7us'],
        ['ZimaBoard 2', '1.1M FPS', '5Gbps', '600K FPS', '1Gbps', '260us'],
        ['Old Computer', '1.6M FPS', '20Gbps', '43K FPS', '56Mbps', '360us'],
        ['Raspberry Pi 5', '140K FPS', '1.5Gbps', '270K FPS', '1Gbps', '110us'],
        ['Google WiFi', '82K FPS', '1Gbps', '55K FPS', '660Mbps', '120us']
    ];

    let af_packet_values = ['LX2 (AF_PACKET)', '27K FPS', '1.4Gbps', '-', '-', '-'];

    let black_row_style = {
        bg: '#000000',
        fg: '#ffffff',
        group_div: 'rgba(255, 255, 255, 0.25)',
        sub_div: 'rgba(255, 255, 255, 0.12)',
        border: '#000000'
    };

    vid.add_object('title', { opacity: 0, text: 'Leaderboard' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    vid.add_object('table', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardBase(ctx, layout);
    });

    // Existing 6 rows from previous leaderboard
    vid.add_object('existing_rows', { opacity: 0 }, (ctx, params) => {
        for (let i = 0; i < existing_rows.length; i++) {
            drawLeaderboardRow(ctx, layout, row0_y + i * layout.row_h, existing_rows[i]);
        }
    });

    // New #7 row: LX2 (AF_PACKET) sliding up from bottom into row index 6
    let target_y = row0_y + existing_rows.length * layout.row_h;
    vid.add_object('af_packet_row', { opacity: 1, slide_progress: 0 }, (ctx, params) => {
        if (params.slide_progress <= 0) return;
        let eased = easeOutCubic(params.slide_progress);
        let y = lerp(offscreen_bottom_y, target_y, eased);
        drawLeaderboardRow(ctx, layout, y, af_packet_values, black_row_style);
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;
    let slide_dur = 1.0;

    // 1. Fade in Leaderboard with existing 6 rows
    vid.add_transition(['title', 'table', 'existing_rows'], t, fade, { opacity: 1 });
    t += fade;

    // 2. Slide LX2 (AF_PACKET) into #7 at the end
    vid.add_transition(['af_packet_row'], t, slide_dur, { slide_progress: 1 });
    t += slide_dur + 2.0;

    vid.set_duration(t);

    return vid;
}

function part15_processing(canvas) {
    let vid = new Timeline();
    vid.set_name("part15_processing");

    // 29.97fps voiceover timecodes
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 0, 3, 21);
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    const t_start        = edit_tc(1, 0,  3, 21);
    const t_mac          = edit_tc(1, 0, 10, 21);
    const t_drv          = edit_tc(1, 0, 11, 23);
    const t_prog         = edit_tc(1, 0, 13, 21);
    const t_drv_q        = edit_tc(1, 0, 16, 22);
    const t_pkt1         = edit_tc(1, 0, 19, 22);
    const t_not1         = edit_tc(1, 0, 22, 15);
    const t_stack        = edit_tc(1, 0, 29,  0);
    const t_copy         = edit_tc(1, 0, 34, 27);
    const t_not2         = edit_tc(1, 0, 37, 27);
    const t_wasted       = edit_tc(1, 0, 43, 23);
    const t_two_copies   = edit_tc(1, 0, 50,  1);
    const t_clear1       = edit_tc(1, 0, 53,  8);
    const t_xdp_mode     = edit_tc(1, 0, 59, 16);
    const t_fade_stack   = edit_tc(1, 1,  2,  6);
    const t_prog_q       = edit_tc(1, 1,  5, 19);
    const t_xdp_pkt1     = edit_tc(1, 1, 11, 11);
    const t_xdp_not1     = edit_tc(1, 1, 16, 13);
    const t_xdp_hide1    = edit_tc(1, 1, 30, 28);
    const t_batch        = edit_tc(1, 1, 35,  0);
    const t_batch_not    = edit_tc(1, 1, 37, 16);
    const t_batch_hide   = edit_tc(1, 1, 41,  7);
    const t_tx_q         = edit_tc(1, 1, 52, 28);
    const t_tx_proc      = edit_tc(1, 1, 55, 16);
    const t_tx_hide_not  = edit_tc(1, 2,  2,  1);
    const t_cont_start   = edit_tc(1, 2,  4, 19);
    const t_usually_full = edit_tc(1, 2, 20, 27);
    const t_bounce       = edit_tc(1, 2, 24, 29);
    const t_hide_cont    = edit_tc(1, 2, 29,  8);
    const t_mc_morph     = edit_tc(1, 2, 36, 13);
    const t_mc_start     = edit_tc(1, 2, 40, 11);
    const t_mc_stop      = edit_tc(1, 2, 57, 20);
    const t_4macs        = edit_tc(1, 3, 56,  4);
    const t_extra_q      = edit_tc(1, 4,  0, 13);
    const t_switch       = edit_tc(1, 4, 34,  1);
    const t_only_macs    = edit_tc(1, 4, 45, 14);
    const t_wifi         = edit_tc(1, 4, 50,  5);
    const t_wifi_q       = edit_tc(1, 4, 55, 23);
    const t_fade_wifi_q  = edit_tc(1, 5, 29, 13);
    const t_ebpf         = edit_tc(1, 5, 35, 26);
    const t_ebpf_sim     = edit_tc(1, 5, 39, 20);
    const t_end          = edit_tc(1, 5, 43, 19);

    vid.add_object('title', { opacity: 0, text: 'Life of a packet' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let body_left = body_grid.left_center().x;    // 30
    let body_right = body_grid.right_center().x;  // 930
    let body_top = body_grid.top_center().y;      // 90
    let body_bot = body_grid.bottom_center().y;   // 510

    // Three vertical sections: Hardware | Linux | Userspace
    // Morphable for XDP mode: Linux shrinks, Userspace grows, Driver slides left & gets thinner, Program widens
    let div1_x = 240;
    let div2_x0 = 710;
    let div2_x1 = 520;

    let hw_x = (body_left + div1_x) / 2;     // 135
    let linux_cx0 = (div1_x + div2_x0) / 2;  // 475
    let linux_cx1 = (div1_x + div2_x1) / 2;  // 380
    let us_x0 = (div2_x0 + body_right) / 2;  // 820
    let us_x1 = (div2_x1 + body_right) / 2;  // 725

    // Vertically biased into bottom half so Networking Stack + Web Server fit cleanly above
    let bot_y = 370;
    let bot_h = 110;
    let top_y = 200;
    let top_h = 86;

    // Bottom row boxes: Ethernet MAC | Driver | Program
    let mac_w = 140;
    let drv_w0 = 270;
    let drv_w1 = 160;
    let us_w0 = 154;
    let us_w1 = 270;
    let us_left0 = us_x0 - us_w0 / 2; // 743

    let mac_box = new DiagramBox({
        text: 'Ethernet\nMAC',
        width: mac_w,
        height: bot_h,
        font_size: 21,
        background_color: '#fce5cd',
        position: { x: hw_x, y: bot_y }
    });

    let driver_box = new DiagramBox({
        text: 'Driver',
        width: drv_w0,
        height: bot_h,
        font_size: 21,
        background_color: '#aaccee',
        position: { x: linux_cx0, y: bot_y },
        text_offset: { x: 0, y: -32 }
    });

    let program_box = new DiagramBox({
        text: 'Program',
        width: us_w0,
        height: bot_h,
        font_size: 21,
        background_color: '#d9ead3',
        position: { x: us_x0, y: bot_y },
        text_offset: { x: 0, y: -30 }
    });

    // Top row boxes: Networking Stack | Web Server
    let stack_w = 340;
    let stack_box = new DiagramBox({
        text: 'Networking Stack',
        width: stack_w,
        height: top_h,
        font_size: 21,
        background_color: '#d0e0f5',
        position: { x: linux_cx0, y: top_y },
        text_offset: { x: 0, y: -24 }
    });

    let web_box = new DiagramBox({
        text: 'Web Server',
        width: us_w0,
        height: top_h,
        font_size: 20,
        background_color: '#f4cccc',
        position: { x: us_x0, y: top_y }
    });

    // Empty packet queue (single-row table) inside Driver box (and later inside Program box)
    let q_cells = 6;
    let cell_w = 36;
    let cell_h = 34;
    let q_w = q_cells * cell_w; // 216
    let q_x = linux_cx0 - q_w / 2; // 367
    let q_y = 368;
    let cell0_cx = q_x + cell_w / 2; // 385
    let cell0_cy = q_y + cell_h / 2; // 385

    let prog_q_x = us_x1 - q_w / 2; // 617
    let prog_cell0_cx = prog_q_x + cell_w / 2; // 635

    // Helper: draw a packet dot (with optional custom fill/stroke colors)
    function drawPacketCircle(ctx, x, y, r = 10, fill = '#e53935', stroke = '#7f0000') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = stroke;
        ctx.stroke();
        ctx.restore();
    }

    // Helper: draw an animated quadratic Bezier parabolic arrow with arrowhead at tip
    function drawParabolicArrow(ctx, p0, ctrl, p2, progress, color, lineWidth = 2.5, headSize = 11) {
        if (progress <= 0) return;
        let steps = 40;
        let max_t = Math.min(1, progress);

        function evalQuad(u) {
            let omt = 1 - u;
            return {
                x: omt * omt * p0.x + 2 * omt * u * ctrl.x + u * u * p2.x,
                y: omt * omt * p0.y + 2 * omt * u * ctrl.y + u * u * p2.y
            };
        }

        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.beginPath();
        let start = evalQuad(0);
        ctx.moveTo(start.x, start.y);
        for (let i = 1; i <= steps; i++) {
            let u = (i / steps) * max_t;
            let pt = evalQuad(u);
            ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();

        // Arrowhead aligned to curve tangent at max_t
        if (max_t > 0.05) {
            let tip = evalQuad(max_t);
            let prev = evalQuad(Math.max(0, max_t - 0.03));
            let angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
            ctx.beginPath();
            ctx.moveTo(tip.x, tip.y);
            ctx.lineTo(tip.x - headSize * Math.cos(angle - Math.PI / 6), tip.y - headSize * Math.sin(angle - Math.PI / 6));
            ctx.lineTo(tip.x - headSize * Math.cos(angle + Math.PI / 6), tip.y - headSize * Math.sin(angle + Math.PI / 6));
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }

    // Helper: draw a polyline sequentially with a live arrowhead at the leading tip
    function drawSequentialArrowPath(ctx, points, progress, color, lineWidth = 2.8, headSize = 11) {
        if (progress <= 0 || points.length < 2) return;
        let seg_lens = [];
        let total_len = 0;
        for (let i = 0; i < points.length - 1; i++) {
            let dx = points[i + 1].x - points[i].x;
            let dy = points[i + 1].y - points[i].y;
            let l = Math.hypot(dx, dy);
            seg_lens.push(l);
            total_len += l;
        }

        let target_len = Math.min(1, progress) * total_len;
        let acc = 0;
        let tip = points[0];
        let angle = 0;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);

        for (let i = 0; i < seg_lens.length; i++) {
            let l = seg_lens[i];
            if (acc + l >= target_len) {
                let frac = l > 0 ? (target_len - acc) / l : 1;
                let nx = lerp(points[i].x, points[i + 1].x, frac);
                let ny = lerp(points[i].y, points[i + 1].y, frac);
                ctx.lineTo(nx, ny);
                tip = { x: nx, y: ny };
                angle = Math.atan2(points[i + 1].y - points[i].y, points[i + 1].x - points[i].x);
                break;
            } else {
                ctx.lineTo(points[i + 1].x, points[i + 1].y);
                acc += l;
                tip = points[i + 1];
                angle = Math.atan2(points[i + 1].y - points[i].y, points[i + 1].x - points[i].x);
            }
        }
        ctx.stroke();

        if (target_len > 6) {
            ctx.beginPath();
            ctx.moveTo(tip.x, tip.y);
            ctx.lineTo(tip.x - headSize * Math.cos(angle - Math.PI / 6), tip.y - headSize * Math.sin(angle - Math.PI / 6));
            ctx.lineTo(tip.x - headSize * Math.cos(angle + Math.PI / 6), tip.y - headSize * Math.sin(angle + Math.PI / 6));
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }

    // Helper: draw the 6-cell empty packet queue table
    function drawQueueTable(ctx, x, y) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1.8;
        ctx.fillRect(x, y, q_w, cell_h);
        ctx.strokeRect(x, y, q_w, cell_h);

        ctx.beginPath();
        for (let i = 1; i < q_cells; i++) {
            let cx = x + i * cell_w;
            ctx.moveTo(cx, y);
            ctx.lineTo(cx, y + cell_h);
        }
        ctx.stroke();
        ctx.restore();
    }

    // Helper: draw a purple parabolic notification arrow with label below
    function drawGotPacketNotification(ctx, p0, ctrl, p2, progress, label_opacity, label = '"Got Packet"') {
        drawParabolicArrow(ctx, p0, ctrl, p2, easeOutCubic(progress), '#7b1fa2');
        if (label_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= label_opacity;
            ctx.fillStyle = '#7b1fa2';
            ctx.font = 'bold 18px "Noto Sans"';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, ctrl.x, 482);
            ctx.restore();
        }
    }

    // 1. Section dividers (Hardware | Linux | Userspace) — morphs when switching to XDP mode
    vid.add_object('sections', { opacity: 0, morph: 0 }, (ctx, params) => {
        let m = easeOutCubic(params.morph);
        let cur_div2_x = lerp(div2_x0, div2_x1, m);
        let cur_linux_cx = lerp(linux_cx0, linux_cx1, m);
        let cur_us_x = lerp(us_x0, us_x1, m);

        ctx.save();
        ctx.strokeStyle = '#cccccc';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(div1_x, body_top);
        ctx.lineTo(div1_x, body_bot);
        ctx.moveTo(cur_div2_x, body_top);
        ctx.lineTo(cur_div2_x, body_bot);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#666666';
        ctx.font = '21px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('Hardware', hw_x, body_top + 6);
        ctx.fillText('Linux', cur_linux_cx, body_top + 6);
        ctx.fillText('Userspace', cur_us_x, body_top + 6);
        ctx.restore();
    });

    // 2. Three initial boxes: Ethernet MAC, Driver, Program — morphs for XDP mode, TX expand, and multi-core centering
    let tx_shift = 50;
    let rx_q_y = q_y - tx_shift; // 318
    let rx_cy = cell0_cy - tx_shift; // 335
    let tx_cy = cell0_cy; // 385
    let mid_y = 316.5;
    const NUM_CORES = 4;
    let core_ys = [168, 267, 366, 465]; // centered around mid_y = 316.5, spanning 124..509
    let sw_bot_y = 400;
    let wifi_top_y0 = 195;
    let wifi_top_y1 = 180;

    // Connection arrows (black at 50% opacity): Hardware -> Driver, and Driver -> every Core/Program with a queue for it
    vid.add_object('conn_arrows', {
        opacity: 0,
        morph: 0,
        tx_expand: 0,
        mc_morph: 0,
        prog_q_opacity: 0,
        core_q_opacity: 0,
        mc_fan: 0,
        mc_collapse: 0,
        others_opacity: 1,
        extra_q_opacity: 0,
        sw_shrink: 0,
        wifi_opacity: 0,
        wifi_shift: 0,
        dual_q_opacity: 0,
        ebpf_mode: 0
    }, (ctx, params) => {
        let m = easeOutCubic(params.morph);
        let e = easeOutCubic(params.tx_expand);
        let mc = easeOutCubic(params.mc_morph);
        let fan = easeOutCubic(params.mc_fan);
        let col = easeOutCubic(params.mc_collapse);
        let sws = easeOutCubic(params.sw_shrink);
        let ws = easeOutCubic(params.wifi_shift);
        let eb = easeOutCubic(params.ebpf_mode);

        let cur_drv_x = lerp(linux_cx0, linux_cx1, m);
        let cur_drv_w = lerp(drv_w0, drv_w1, m);
        let drv_left = cur_drv_x - cur_drv_w / 2;
        let drv_right = cur_drv_x + cur_drv_w / 2;
        let cur_us_x = lerp(us_x0, us_x1, m);
        let cur_us_w = lerp(us_w0, us_w1, m);
        let core_left = cur_us_x - cur_us_w / 2;

        function drawConnArrow(p0, p1, alpha = 1) {
            if (alpha <= 0.01) return;
            ctx.save();
            ctx.globalAlpha *= 0.5 * alpha;
            ctx.fillStyle = '#000000';
            ctx.strokeStyle = '#000000';
            drawArrowPos(ctx, p0, p1, 2.2, 9, false);
            ctx.restore();
        }

        // (A) Hardware -> Driver arrows
        if (params.mc_fan <= 0) {
            // Single Ethernet MAC -> single Driver
            let y = lerp(bot_y, mid_y, mc);
            drawConnArrow({ x: hw_x + mac_w / 2 + 2, y }, { x: drv_left - 4, y });
        } else {
            // 4 MACs -> 4 Drivers, then collapsing to Network Switch -> Switch Driver
            for (let i = 0; i < NUM_CORES; i++) {
                let is_keeper = (i === 1);
                let alpha = is_keeper ? 1 : params.others_opacity;
                if (alpha <= 0.01) continue;

                let fanned_y = lerp(mid_y, core_ys[i], fan);
                let drv_y = is_keeper ? lerp(lerp(lerp(fanned_y, mid_y, col), sw_bot_y, ws), 428, eb) : fanned_y;
                let hw_right = is_keeper ? lerp(hw_x + mac_w / 2, hw_x + 156 / 2, sws) : (hw_x + mac_w / 2);
                let hw_y = is_keeper ? lerp(lerp(fanned_y, mid_y, col), sw_bot_y, ws) : fanned_y;
                drawConnArrow({ x: hw_right + 2, y: hw_y }, { x: drv_left - 4, y: drv_y }, alpha);
            }
        }

        // WiFi (PCIe) -> WiFi Driver arrow
        if (params.wifi_opacity > 0) {
            let wy = lerp(wifi_top_y0, wifi_top_y1, eb);
            drawConnArrow({ x: hw_x + 70 + 2, y: wy }, { x: drv_left - 4, y: wy }, params.wifi_opacity);
        }

        // (B) Driver -> Program / CPU Core arrows (only when Program / Cores have queues for that driver)
        if (params.prog_q_opacity > 0) {
            let py = lerp(bot_y, bot_y - tx_shift / 2, e);
            drawConnArrow({ x: drv_right + 2, y: bot_y }, { x: core_left - 4, y: py }, params.prog_q_opacity);
        }

        if (params.core_q_opacity > 0) {
            if (params.mc_fan <= 0) {
                // 1 centered Driver -> all 4 CPU Cores
                for (let c = 0; c < NUM_CORES; c++) {
                    drawConnArrow({ x: drv_right + 2, y: mid_y }, { x: core_left - 4, y: core_ys[c] }, params.core_q_opacity);
                }
            } else {
                // Keeper Driver (Switch Driver) always has queues on all 4 CPU Cores
                let keeper_fanned_y = lerp(mid_y, core_ys[1], fan);
                let keeper_y = lerp(lerp(lerp(keeper_fanned_y, mid_y, col), sw_bot_y, ws), 428, eb);
                for (let c = 0; c < NUM_CORES; c++) {
                    drawConnArrow({ x: drv_right + 2, y: keeper_y }, { x: core_left - 4, y: core_ys[c] }, params.core_q_opacity);
                }

                // Other 3 Drivers -> all 4 CPU Cores when extra_queues are present (and fade out with others_opacity / extra_q_opacity)
                let extra_alpha = params.extra_q_opacity * params.others_opacity;
                if (extra_alpha > 0.01) {
                    for (let d = 0; d < NUM_CORES; d++) {
                        if (d === 1) continue;
                        let dy = lerp(mid_y, core_ys[d], fan);
                        for (let c = 0; c < NUM_CORES; c++) {
                            drawConnArrow({ x: drv_right + 2, y: dy }, { x: core_left - 4, y: core_ys[c] }, extra_alpha);
                        }
                    }
                }
            }
        }

        // WiFi Driver -> all 4 CPU Cores when each core has a 2nd queue pair for WiFi
        if (params.dual_q_opacity > 0) {
            let wy = lerp(wifi_top_y0, wifi_top_y1, eb);
            for (let c = 0; c < NUM_CORES; c++) {
                drawConnArrow({ x: drv_right + 2, y: wy }, { x: core_left - 4, y: core_ys[c] }, params.dual_q_opacity);
            }
        }
    });

    vid.add_object('base_boxes', { opacity: 1, morph: 0, tx_expand: 0, mc_morph: 0, mac_opacity: 0, drv_opacity: 0, prog_opacity: 0, mac_drv_opacity: 1 }, (ctx, params) => {
        let m = easeOutCubic(params.morph);
        let e = easeOutCubic(params.tx_expand);
        let mc = easeOutCubic(params.mc_morph);

        mac_box._position.y = lerp(bot_y, mid_y, mc);
        driver_box._position.x = lerp(linux_cx0, linux_cx1, m);
        driver_box._position.y = lerp(bot_y, mid_y, mc);
        driver_box._width = lerp(drv_w0, drv_w1, m);

        program_box._position.x = lerp(us_x0, us_x1, m);
        program_box._width = lerp(us_w0, us_w1, m);
        program_box._height = lerp(bot_h, bot_h + tx_shift, e);
        program_box._position.y = lerp(bot_y, bot_y - tx_shift / 2, e);
        program_box._text_offset.y = lerp(-30, -30 - tx_shift / 2, e);

        ctx.lineWidth = 2;
        let mac_a = params.mac_opacity * params.mac_drv_opacity;
        if (mac_a > 0) {
            ctx.save();
            ctx.globalAlpha *= mac_a;
            mac_box.draw(ctx);
            ctx.restore();
        }
        let drv_a = params.drv_opacity * params.mac_drv_opacity;
        if (drv_a > 0) {
            ctx.save();
            ctx.globalAlpha *= drv_a;
            driver_box.draw(ctx);
            ctx.restore();
        }
        if (params.prog_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.prog_opacity;
            program_box.draw(ctx);
            ctx.restore();
        }
    });

    // 3. Empty packet queue inside Driver box
    vid.add_object('driver_queue', { opacity: 0 }, (ctx, params) => {
        drawQueueTable(ctx, q_x, q_y);
    });

    // 3b. Purple "(XDP Mode)" text in place of Driver's queue (moves with Driver during morph & vertical centering)
    vid.add_object('xdp_label', { opacity: 0, morph: 0, mc_morph: 0 }, (ctx, params) => {
        let cur_drv_x = lerp(linux_cx0, linux_cx1, easeOutCubic(params.morph));
        let cur_y = lerp(cell0_cy, mid_y + (cell0_cy - bot_y), easeOutCubic(params.mc_morph));
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.font = 'bold 18px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('(XDP Mode)', cur_drv_x, cur_y);
        ctx.restore();
    });

    // 3c. Empty RX packet queue inside Program box (shifts up when TX queue appears below)
    vid.add_object('program_queue', { opacity: 0, tx_expand: 0 }, (ctx, params) => {
        let cur_y = lerp(q_y, rx_q_y, easeOutCubic(params.tx_expand));
        drawQueueTable(ctx, prog_q_x, cur_y);
    });

    // 3d. Second (TX) packet queue inside Program box below the RX queue
    vid.add_object('program_tx_queue', { opacity: 0 }, (ctx, params) => {
        drawQueueTable(ctx, prog_q_x, q_y);
    });

    // 4. Networking Stack box (above Driver) & Web Server box (in Userspace)
    vid.add_object('net_stack', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        stack_box.draw(ctx);
    });

    vid.add_object('web_server', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        web_box.draw(ctx);
    });

    // 5. Sequential zigzag arrow: Queue cell 0 -> Networking Stack (zigzags) -> Web Server
    let stack_arrow_pts = [
        { x: cell0_cx, y: q_y - 2 },
        { x: cell0_cx, y: 228 },
        { x: 425, y: 198 },
        { x: 465, y: 228 },
        { x: 505, y: 198 },
        { x: 545, y: 228 },
        { x: 585, y: 198 },
        { x: 615, y: 212 },
        { x: us_left0 - 4, y: 212 }
    ];

    vid.add_object('stack_arrow', { opacity: 1, progress: 0 }, (ctx, params) => {
        drawSequentialArrowPath(ctx, stack_arrow_pts, params.progress, '#1565c0', 2.8, 11);
    });

    // 5b. Semi-opaque black overlay box around Networking Stack with "Wasted Compute"
    vid.add_object('wasted_compute', { opacity: 0 }, (ctx, params) => {
        let pad = 12;
        let rx = linux_cx0 - stack_w / 2 - pad;
        let ry = top_y - top_h / 2 - pad;
        let rw = stack_w + 2 * pad;
        let rh = top_h + 2 * pad;

        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, rw, rh);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Wasted Compute', linux_cx0, top_y);
        ctx.restore();
    });

    // 6. Single packet traveling from left of screen -> Ethernet MAC -> first queue cell
    vid.add_object('pkt_main', { opacity: 0, progress: 0 }, (ctx, params) => {
        let x = lerp(-20, cell0_cx, easeOutCubic(params.progress));
        drawPacketCircle(ctx, x, cell0_cy, 10);
    });

    // 7. Copied packet: pops in at queue cell 0 and slides over into Program box
    vid.add_object('pkt_copy', { opacity: 0, pop: 0, slide: 0 }, (ctx, params) => {
        let x = lerp(cell0_cx, us_x0, easeOutCubic(params.slide));
        let y = cell0_cy;
        // Brief copy pulse ring while pop is active (0 -> 1)
        if (params.pop > 0 && params.pop < 1) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(x, y, 10 + params.pop * 14, 0, 2 * Math.PI);
            ctx.strokeStyle = `rgba(229, 57, 53, ${1 - params.pop})`;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.restore();
        }
        let scale_r = 10 + Math.sin(params.pop * Math.PI) * 3.5;
        drawPacketCircle(ctx, x, y, scale_r);
    });

    // 7b. Red arrows pointing to both packet copies with "Two Copies" label
    vid.add_object('two_copies', { opacity: 0 }, (ctx, params) => {
        let lx = 635;
        let ly = 285;
        ctx.save();
        ctx.fillStyle = '#c62828';
        ctx.strokeStyle = '#c62828';
        ctx.font = 'bold 20px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Two Copies', lx, ly);

        drawArrowPos(ctx, { x: lx - 68, y: ly + 4 }, { x: cell0_cx + 14, y: cell0_cy - 12 }, 2.5, 11, false);
        drawArrowPos(ctx, { x: lx + 68, y: ly + 4 }, { x: us_x0 - 14, y: cell0_cy - 12 }, 2.5, 11, false);
        ctx.restore();
    });

    // 8. Purple parabolic arrow 1: Ethernet MAC -> Driver ("Got Packet")
    let arr1_p0 = { x: hw_x, y: bot_y + bot_h / 2 + 5 };            // (135, 430)
    let arr1_p2 = { x: linux_cx0 - 45, y: bot_y + bot_h / 2 + 5 };  // (430, 430)
    let arr1_ctrl = { x: (arr1_p0.x + arr1_p2.x) / 2, y: 492 };     // (282.5, 492)

    vid.add_object('got_pkt_1', { opacity: 1, progress: 0, label_opacity: 0 }, (ctx, params) => {
        drawGotPacketNotification(ctx, arr1_p0, arr1_ctrl, arr1_p2, params.progress, params.label_opacity);
    });

    // 9. Purple parabolic arrow 2: Driver -> Program ("Got Packet")
    let arr2_p0 = { x: linux_cx0 + 45, y: bot_y + bot_h / 2 + 5 };  // (520, 430)
    let arr2_p2 = { x: us_x0, y: bot_y + bot_h / 2 + 5 };           // (820, 430)
    let arr2_ctrl = { x: (arr2_p0.x + arr2_p2.x) / 2, y: 492 };     // (670, 492)

    vid.add_object('got_pkt_2', { opacity: 1, progress: 0, label_opacity: 0 }, (ctx, params) => {
        drawGotPacketNotification(ctx, arr2_p0, arr2_ctrl, arr2_p2, params.progress, params.label_opacity);
    });

    // 10. XDP single packet: slides from left of screen straight into Program's queue cell 0
    vid.add_object('xdp_pkt_single', { opacity: 0, progress: 0 }, (ctx, params) => {
        let x = lerp(-20, prog_cell0_cx, easeOutCubic(params.progress));
        drawPacketCircle(ctx, x, cell0_cy, 10);
    });

    // 11. XDP notifications (morphed layout): MAC -> Driver, then Driver -> Program
    let xdp_arr1_p0 = { x: hw_x, y: bot_y + bot_h / 2 + 5 };            // (135, 430)
    let xdp_arr1_p2 = { x: linux_cx1 - 24, y: bot_y + bot_h / 2 + 5 };  // (356, 430)
    let xdp_arr1_ctrl = { x: (xdp_arr1_p0.x + xdp_arr1_p2.x) / 2, y: 492 };

    let xdp_arr2_p0 = { x: linux_cx1 + 24, y: bot_y + bot_h / 2 + 5 };  // (404, 430)
    let xdp_arr2_p2 = { x: us_x1, y: bot_y + bot_h / 2 + 5 };           // (725, 430)
    let xdp_arr2_ctrl = { x: (xdp_arr2_p0.x + xdp_arr2_p2.x) / 2, y: 492 };

    vid.add_object('xdp_got_pkt_1', { opacity: 1, progress: 0, label_opacity: 0 }, (ctx, params) => {
        drawGotPacketNotification(ctx, xdp_arr1_p0, xdp_arr1_ctrl, xdp_arr1_p2, params.progress, params.label_opacity);
    });

    vid.add_object('xdp_got_pkt_2', { opacity: 1, progress: 0, label_opacity: 0 }, (ctx, params) => {
        drawGotPacketNotification(ctx, xdp_arr2_p0, xdp_arr2_ctrl, xdp_arr2_p2, params.progress, params.label_opacity);
    });

    // 12. Full wave of 6 packets: fills Program's RX queue -> shifts up -> loops RX->TX (red->blue) -> flies out left
    function easeInOutCubic(x) {
        return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    vid.add_object('xdp_pkt_wave', { opacity: 0, progress: 0, tx_expand: 0, transfer: 0, tx_fly: 0 }, (ctx, params) => {
        let spacing = 0.07;
        let travel = 1 - (q_cells - 1) * spacing;
        let cur_rx_cy = lerp(cell0_cy, rx_cy, easeOutCubic(params.tx_expand));
        let loop_x = prog_q_x + q_w + 6; // 839
        let loop_r = (tx_cy - rx_cy) / 2; // 25
        let loop_cy = (rx_cy + tx_cy) / 2; // 360

        let tr_spacing = 0.10;
        let tr_travel = 1 - (q_cells - 1) * tr_spacing;
        let fly_spacing = 0.06;
        let fly_travel = 1 - (q_cells - 1) * fly_spacing;

        for (let i = 0; i < q_cells; i++) {
            let p = Math.max(0, Math.min(1, (params.progress - i * spacing) / travel));
            if (p <= 0) continue;

            // Packet i: fills RX cell (5 - i) from rightmost to leftmost, then transfers to TX cell i (leftmost to rightmost)
            let src_cell = (q_cells - 1) - i;
            let src_x = prog_cell0_cx + src_cell * cell_w;
            let dst_x = prog_cell0_cx + i * cell_w;

            let x, y;
            let ct = 0; // 0 = red, 1 = blue

            if (params.tx_fly > 0) {
                let fp = Math.max(0, Math.min(1, (params.tx_fly - i * fly_spacing) / fly_travel));
                x = lerp(dst_x, -20, easeInOutCubic(fp));
                y = tx_cy;
                ct = 1;
            } else if (params.transfer > 0) {
                let tp = Math.max(0, Math.min(1, (params.transfer - i * tr_spacing) / tr_travel));
                if (tp <= 0) {
                    x = src_x;
                    y = cur_rx_cy;
                    ct = 0;
                } else {
                    let u = easeInOutCubic(tp);
                    let len1 = loop_x - src_x;
                    let len2 = Math.PI * loop_r;
                    let len3 = loop_x - dst_x;
                    let total_l = len1 + len2 + len3;
                    let d = u * total_l;

                    if (d <= len1) {
                        x = src_x + d;
                        y = rx_cy;
                    } else if (d <= len1 + len2) {
                        let ang = -Math.PI / 2 + ((d - len1) / len2) * Math.PI;
                        x = loop_x + Math.cos(ang) * loop_r;
                        y = loop_cy + Math.sin(ang) * loop_r;
                    } else {
                        x = loop_x - (d - len1 - len2);
                        y = tx_cy;
                    }
                    ct = u;
                }
            } else {
                x = lerp(-20, src_x, easeOutCubic(p));
                y = cur_rx_cy;
                ct = 0;
            }

            let fill = `rgb(${Math.round(lerp(229, 30, ct))}, ${Math.round(lerp(57, 136, ct))}, ${Math.round(lerp(53, 229, ct))})`;
            let stroke = `rgb(${Math.round(lerp(127, 13, ct))}, ${Math.round(lerp(0, 71, ct))}, ${Math.round(lerp(0, 161, ct))})`;
            drawPacketCircle(ctx, x, y, 10, fill, stroke);
        }
    });

    // 13. Second batch of XDP notifications after the 6-packet wave fills the queue
    vid.add_object('xdp_wave_got_pkt_1', { opacity: 1, progress: 0, label_opacity: 0 }, (ctx, params) => {
        drawGotPacketNotification(ctx, xdp_arr1_p0, xdp_arr1_ctrl, xdp_arr1_p2, params.progress, params.label_opacity);
    });

    vid.add_object('xdp_wave_got_pkt_2', { opacity: 1, progress: 0, label_opacity: 0 }, (ctx, params) => {
        drawGotPacketNotification(ctx, xdp_arr2_p0, xdp_arr2_ctrl, xdp_arr2_p2, params.progress, params.label_opacity);
    });

    // 14. Transmit notifications: Program -> Driver -> Ethernet MAC ("Send packets")
    vid.add_object('xdp_send_pkt_1', { opacity: 1, progress: 0, label_opacity: 0 }, (ctx, params) => {
        drawGotPacketNotification(ctx, xdp_arr2_p2, xdp_arr2_ctrl, xdp_arr2_p0, params.progress, params.label_opacity, '"Send packets"');
    });

    vid.add_object('xdp_send_pkt_2', { opacity: 1, progress: 0, label_opacity: 0 }, (ctx, params) => {
        drawGotPacketNotification(ctx, xdp_arr1_p2, xdp_arr1_ctrl, xdp_arr1_p0, params.progress, params.label_opacity, '"Send packets"');
    });

    // 15. Continuous RX -> TX simulation (Phase A: fast MAC keeps RX full; Phase B: faster MAC bounces off full RX)
    const SIM_FPS = 120;
    const SIM_OVERLOAD_T = t_bounce - t_cont_start;
    const SIM_DUR = (t_hide_cont - t_cont_start) + 0.6;
    const sim_frames = (() => {
        let dt = 1 / SIM_FPS;
        let total_steps = Math.ceil(SIM_DUR * SIM_FPS) + 2;
        let frames = [];

        let packets = [];
        let rx_slots = []; // ordered rightmost (idx 0 -> cell 5) to leftmost (idx 5 -> cell 0)
        let last_spawn_t = -10;
        let last_cpu_t = 0.6; // let RX fill slightly before CPU starts draining

        let loop_x = prog_q_x + q_w + 6;
        let loop_r = (tx_cy - rx_cy) / 2;
        let loop_cy = (rx_cy + tx_cy) / 2;
        let slot5_x = prog_cell0_cx + (q_cells - 1) * cell_w;

        for (let step = 0; step <= total_steps; step++) {
            let st = step * dt;
            let overload = st >= SIM_OVERLOAD_T;

            // MAC spawning
            let inbound_count = packets.filter(p => p.state === 'inbound').length;
            let spawn_interval = overload ? 0.26 : 0.22;
            let should_spawn = overload
                ? (st - last_spawn_t >= spawn_interval)
                : (rx_slots.length + inbound_count < q_cells && st - last_spawn_t >= spawn_interval);
            if (should_spawn) {
                packets.push({ state: 'inbound', x: -20, y: rx_cy, ct: 0, vx: 0, vy: 0, t_prog: 0, pause: 0 });
                last_spawn_t = st;
            }

            // CPU pulling from rightmost RX slot (slower than MAC, with small pause between transfers)
            let cpu_interval = 0.95;
            if (st - last_cpu_t >= cpu_interval && rx_slots.length > 0 && Math.abs(rx_slots[0].x - slot5_x) < 2) {
                let pkt = rx_slots.shift();
                pkt.state = 'transfer';
                pkt.t_prog = 0;
                last_cpu_t = st;
            }

            // Update all packets
            for (let pkt of packets) {
                if (pkt.state === 'inbound') {
                    pkt.x += 780 * dt;
                    if (pkt.x >= prog_q_x - 10) {
                        if (rx_slots.length < q_cells) {
                            pkt.state = 'rx';
                            rx_slots.push(pkt);
                        } else {
                            // Bounce off left side of RX queue, up and to the left off screen
                            pkt.state = 'bouncing';
                            pkt.x = prog_q_x - 10;
                            pkt.y = rx_cy;
                            pkt.vx = -380;
                            pkt.vy = -420;
                        }
                    }
                } else if (pkt.state === 'rx') {
                    let idx = rx_slots.indexOf(pkt);
                    let target_x = prog_cell0_cx + ((q_cells - 1) - idx) * cell_w;
                    let dx = target_x - pkt.x;
                    let max_step = 520 * dt;
                    if (Math.abs(dx) <= max_step) {
                        pkt.x = target_x;
                    } else {
                        pkt.x += Math.sign(dx) * max_step;
                    }
                    pkt.y = rx_cy;
                } else if (pkt.state === 'transfer') {
                    pkt.t_prog += dt / 0.62;
                    if (pkt.t_prog >= 1) {
                        pkt.t_prog = 1;
                        pkt.x = prog_cell0_cx;
                        pkt.y = tx_cy;
                        pkt.ct = 1;
                        pkt.state = 'tx_pause';
                        pkt.pause = 0;
                    } else {
                        let u = easeInOutCubic(pkt.t_prog);
                        let len1 = loop_x - slot5_x;
                        let len2 = Math.PI * loop_r;
                        let len3 = loop_x - prog_cell0_cx;
                        let d = u * (len1 + len2 + len3);
                        if (d <= len1) {
                            pkt.x = slot5_x + d;
                            pkt.y = rx_cy;
                        } else if (d <= len1 + len2) {
                            let ang = -Math.PI / 2 + ((d - len1) / len2) * Math.PI;
                            pkt.x = loop_x + Math.cos(ang) * loop_r;
                            pkt.y = loop_cy + Math.sin(ang) * loop_r;
                        } else {
                            pkt.x = loop_x - (d - len1 - len2);
                            pkt.y = tx_cy;
                        }
                        pkt.ct = u;
                    }
                } else if (pkt.state === 'tx_pause') {
                    pkt.pause += dt;
                    if (pkt.pause >= 0.12) {
                        pkt.state = 'outbound';
                    }
                } else if (pkt.state === 'outbound') {
                    pkt.x -= 720 * dt;
                    pkt.y = tx_cy;
                    pkt.ct = 1;
                } else if (pkt.state === 'bouncing') {
                    pkt.x += pkt.vx * dt;
                    pkt.y += pkt.vy * dt;
                    pkt.vy += 260 * dt;
                }
            }

            // Cull off-screen finished packets
            packets = packets.filter(p => !(
                (p.state === 'outbound' && p.x < -30) ||
                (p.state === 'bouncing' && (p.x < -30 || p.y < -30))
            ));

            frames.push(packets.map(p => ({ x: p.x, y: p.y, ct: p.ct })));
        }
        return frames;
    })();

    vid.add_object('xdp_cont_sim', { opacity: 0, sim_t: 0 }, (ctx, params) => {
        if (params.sim_t <= 0) return;
        let idx = Math.max(0, Math.min(sim_frames.length - 1, Math.round(params.sim_t * SIM_FPS)));
        for (let p of sim_frames[idx]) {
            let fill = `rgb(${Math.round(lerp(229, 30, p.ct))}, ${Math.round(lerp(57, 136, p.ct))}, ${Math.round(lerp(53, 229, p.ct))})`;
            let stroke = `rgb(${Math.round(lerp(127, 13, p.ct))}, ${Math.round(lerp(0, 71, p.ct))}, ${Math.round(lerp(0, 161, p.ct))})`;
            drawPacketCircle(ctx, p.x, p.y, 10, fill, stroke);
        }
    });

    // 16. Red "Usually Full" callout + dotted red outline offset around Program's RX queue
    vid.add_object('usually_full', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        let pad = 6;
        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(prog_q_x - pad, rx_q_y - pad, q_w + 2 * pad, cell_h + 2 * pad);
        ctx.setLineDash([]);

        let lx = 515;
        let ly = 242;
        ctx.fillStyle = '#c62828';
        ctx.strokeStyle = '#c62828';
        ctx.font = 'bold 20px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Usually Full', lx, ly);

        drawArrowPos(ctx, { x: lx + 35, y: ly + 16 }, { x: prog_q_x - pad - 4, y: rx_q_y - pad - 2 }, 2.5, 11, false);
        ctx.restore();
    });

    // 17. Four CPU Core boxes ("CPU Core #1" .. "#4") morphing out of the expanded Program box
    let core_h = 88;
    let core_cell_w = 34;
    let core_cell_h = 22;
    let core_q_w = q_cells * core_cell_w; // 204
    let core_q_x = us_x1 - core_q_w / 2;  // 623
    let core_cell0_cx = core_q_x + core_cell_w / 2; // 640
    let core_rx_cys = core_ys.map(cy => (cy - core_h / 2) + 35);
    let core_tx_cys = core_ys.map(cy => (cy - core_h / 2) + 65);

    let core_boxes = core_ys.map((cy, idx) => new DiagramBox({
        text: `CPU Core #${idx + 1}`,
        width: us_w1,
        height: core_h,
        font_size: 15,
        background_color: '#d9ead3',
        position: { x: us_x1, y: cy },
        text_offset: { x: 0, y: -31 }
    }));

    function drawMiniQueue(ctx, x, y, w = core_q_w, h = core_cell_h) {
        let cw = w / q_cells;
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1.5;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.beginPath();
        for (let i = 1; i < q_cells; i++) {
            let cx = x + i * cw;
            ctx.moveTo(cx, y);
            ctx.lineTo(cx, y + h);
        }
        ctx.stroke();
        ctx.restore();
    }

    vid.add_object('cpu_cores', { opacity: 0, fan: 0, queues_opacity: 0, dual_q: 0, dual_q_opacity: 0 }, (ctx, params) => {
        let f = easeOutCubic(params.fan);
        let dq = easeOutCubic(params.dual_q);
        let start_y = bot_y - tx_shift / 2; // 345
        let start_h = bot_h + tx_shift;     // 160
        ctx.lineWidth = 2;
        for (let i = 0; i < NUM_CORES; i++) {
            let cur_y = lerp(start_y, core_ys[i], f);
            let cur_h = lerp(start_h, core_h, f);
            core_boxes[i]._position.y = cur_y;
            core_boxes[i]._height = cur_h;
            core_boxes[i]._text_offset.y = lerp(-55, -31, f);
            core_boxes[i].draw(ctx);

            if (params.queues_opacity > 0) {
                ctx.save();
                ctx.globalAlpha *= params.queues_opacity;
                let top = cur_y - cur_h / 2;
                let q1_x = lerp(core_q_x, us_x1 - 125, dq);
                let q1_w = lerp(core_q_w, 118, dq);
                let q_h = lerp(core_cell_h, 20, dq);
                drawMiniQueue(ctx, q1_x, top + 24, q1_w, q_h);
                drawMiniQueue(ctx, q1_x, top + 54, q1_w, q_h);

                if (params.dual_q_opacity > 0) {
                    ctx.save();
                    ctx.globalAlpha *= params.dual_q_opacity;
                    drawMiniQueue(ctx, us_x1 + 7, top + 24, 118, q_h);
                    drawMiniQueue(ctx, us_x1 + 7, top + 54, 118, q_h);
                    ctx.restore();
                }
                ctx.restore();
            }
        }
    });

    // 18. Multi-core round-robin continuous packet simulation (~50% RX occupancy per core)
    const MC_SIM_DUR = (t_mc_stop - t_mc_start) + 0.6;
    const mc_frames = (() => {
        let dt = 1 / SIM_FPS;
        let total_steps = Math.ceil(MC_SIM_DUR * SIM_FPS) + 2;
        let frames = [];

        let packets = [];
        let rx_slots = Array.from({ length: NUM_CORES }, () => []);
        let last_spawn_t = -10;
        let rr_idx = 0;
        let spawned_total = 0;
        let last_cpu_t = [1.40, 1.64, 1.88, 2.12];

        let loop_x = core_q_x + core_q_w + 5; // 832
        let slot5_x = core_cell0_cx + (q_cells - 1) * core_cell_w;

        // Precompute inbound & outbound paths per core (left edge <-> MAC <-> Driver <-> Core queue)
        let in_paths = [];
        let in_lens = [];
        let out_paths = [];
        let out_lens = [];
        for (let c = 0; c < NUM_CORES; c++) {
            let ip = [
                { x: -20, y: mid_y },
                { x: hw_x, y: mid_y },
                { x: linux_cx1, y: mid_y },
                { x: core_q_x - 8, y: core_rx_cys[c] }
            ];
            in_paths.push(ip);
            in_lens.push(pathLength(ip));

            let op = [
                { x: core_cell0_cx, y: core_tx_cys[c] },
                { x: linux_cx1, y: mid_y },
                { x: hw_x, y: mid_y },
                { x: -20, y: mid_y }
            ];
            out_paths.push(op);
            out_lens.push(pathLength(op));
        }

        for (let step = 0; step <= total_steps; step++) {
            let st = step * dt;

            // Round-robin MAC delivery: quick preload of 12 packets (3 per core = 50%), then steady 0.24s matching 4x CPU rate
            let spawn_interval = spawned_total < 12 ? 0.11 : 0.24;
            if (st - last_spawn_t >= spawn_interval) {
                let c = rr_idx % NUM_CORES;
                rr_idx++;
                spawned_total++;
                packets.push({ state: 'inbound', core: c, dist: 0, x: -20, y: mid_y, ct: 0, t_prog: 0, pause: 0 });
                last_spawn_t = st;
            }

            // Each CPU core drains from its rightmost RX slot every 0.96s (same per-core speed, 4x total!)
            let cpu_interval = 0.96;
            for (let c = 0; c < NUM_CORES; c++) {
                if (st - last_cpu_t[c] >= cpu_interval && rx_slots[c].length > 0 && Math.abs(rx_slots[c][0].x - slot5_x) < 2) {
                    let pkt = rx_slots[c].shift();
                    pkt.state = 'transfer';
                    pkt.t_prog = 0;
                    last_cpu_t[c] = st;
                }
            }

            for (let pkt of packets) {
                let c = pkt.core;
                let rx_y = core_rx_cys[c];
                let tx_y = core_tx_cys[c];
                let loop_r = (tx_y - rx_y) / 2;
                let loop_cy = (rx_y + tx_y) / 2;

                if (pkt.state === 'inbound') {
                    pkt.dist += 780 * dt;
                    if (pkt.dist >= in_lens[c]) {
                        pkt.x = core_q_x - 8;
                        pkt.y = rx_y;
                        if (rx_slots[c].length < q_cells) {
                            pkt.state = 'rx';
                            rx_slots[c].push(pkt);
                        } else {
                            pkt.state = 'done';
                        }
                    } else {
                        let pos = getPointAlongPath(in_paths[c], pkt.dist);
                        pkt.x = pos.x;
                        pkt.y = pos.y;
                    }
                } else if (pkt.state === 'rx') {
                    let idx = rx_slots[c].indexOf(pkt);
                    let target_x = core_cell0_cx + ((q_cells - 1) - idx) * core_cell_w;
                    let dx = target_x - pkt.x;
                    let max_step = 520 * dt;
                    pkt.x = Math.abs(dx) <= max_step ? target_x : pkt.x + Math.sign(dx) * max_step;
                    pkt.y = rx_y;
                } else if (pkt.state === 'transfer') {
                    pkt.t_prog += dt / 0.58;
                    if (pkt.t_prog >= 1) {
                        pkt.t_prog = 1;
                        pkt.x = core_cell0_cx;
                        pkt.y = tx_y;
                        pkt.ct = 1;
                        pkt.state = 'tx_pause';
                        pkt.pause = 0;
                    } else {
                        let u = easeInOutCubic(pkt.t_prog);
                        let len1 = loop_x - slot5_x;
                        let len2 = Math.PI * loop_r;
                        let len3 = loop_x - core_cell0_cx;
                        let d = u * (len1 + len2 + len3);
                        if (d <= len1) {
                            pkt.x = slot5_x + d;
                            pkt.y = rx_y;
                        } else if (d <= len1 + len2) {
                            let ang = -Math.PI / 2 + ((d - len1) / len2) * Math.PI;
                            pkt.x = loop_x + Math.cos(ang) * loop_r;
                            pkt.y = loop_cy + Math.sin(ang) * loop_r;
                        } else {
                            pkt.x = loop_x - (d - len1 - len2);
                            pkt.y = tx_y;
                        }
                        pkt.ct = u;
                    }
                } else if (pkt.state === 'tx_pause') {
                    pkt.pause += dt;
                    if (pkt.pause >= 0.12) {
                        pkt.state = 'outbound';
                        pkt.dist = 0;
                    }
                } else if (pkt.state === 'outbound') {
                    pkt.dist += 720 * dt;
                    if (pkt.dist >= out_lens[c]) {
                        pkt.state = 'done';
                    } else {
                        let pos = getPointAlongPath(out_paths[c], pkt.dist);
                        pkt.x = pos.x;
                        pkt.y = pos.y;
                        pkt.ct = 1;
                    }
                }
            }

            packets = packets.filter(p => p.state !== 'done');
            frames.push(packets.map(p => ({ x: p.x, y: p.y, ct: p.ct })));
        }
        return frames;
    })();

    vid.add_object('mc_sim', { opacity: 0, sim_t: 0 }, (ctx, params) => {
        if (params.sim_t <= 0) return;
        let idx = Math.max(0, Math.min(mc_frames.length - 1, Math.round(params.sim_t * SIM_FPS)));
        for (let p of mc_frames[idx]) {
            let fill = `rgb(${Math.round(lerp(229, 30, p.ct))}, ${Math.round(lerp(57, 136, p.ct))}, ${Math.round(lerp(53, 229, p.ct))})`;
            let stroke = `rgb(${Math.round(lerp(127, 13, p.ct))}, ${Math.round(lerp(0, 71, p.ct))}, ${Math.round(lerp(0, 161, p.ct))})`;
            drawPacketCircle(ctx, p.x, p.y, 7, fill, stroke);
        }
    });

    // 19. "Network Switch" wrapper box around the 4 MACs (fades in wrapping all 4, shrinks, then shifts down for WiFi)
    let sw_shift_dy = sw_bot_y - mid_y; // +83.5
    let sw_box = new DiagramBox({
        text: 'Network Switch',
        width: 184,
        height: 404,
        font_size: 16,
        background_color: '#fff2cc',
        position: { x: hw_x, y: mid_y },
        text_offset: { x: 0, y: -186 }
    });

    vid.add_object('switch_box', { opacity: 0, shrink: 0, wifi_shift: 0 }, (ctx, params) => {
        let s = easeOutCubic(params.shrink);
        let ws = easeOutCubic(params.wifi_shift);
        sw_box._width = lerp(184, 156, s);
        sw_box._height = lerp(404, 196, s);
        sw_box._position.y = lerp(mid_y, sw_bot_y, ws);
        sw_box._text_offset.y = lerp(-186, -78, s);
        ctx.lineWidth = 2;
        sw_box.draw(ctx);
    });

    // 19b. Gray footnote at bottom of slide when Network Switch appears
    vid.add_object('vlan_note', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#666666';
        ctx.font = '15px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('* WAN and LAN ports on separate VLANs', canvas.width / 2, 525);
        ctx.restore();
    });

    // 20. Four Ethernet MAC boxes: fan out from centered MAC, shrink inside Network Switch, then shift down with switch
    let mac_small_ys = [278, 314, 350, 386];
    let mc_mac_boxes = core_ys.map((cy) => new DiagramBox({
        text: 'Ethernet\nMAC',
        width: mac_w,
        height: core_h,
        font_size: 20,
        background_color: '#fce5cd',
        position: { x: hw_x, y: cy }
    }));

    vid.add_object('mc_macs', { opacity: 0, fan: 0, shrink: 0, wifi_shift: 0 }, (ctx, params) => {
        let f = easeOutCubic(params.fan);
        let s = easeOutCubic(params.shrink);
        let ws = easeOutCubic(params.wifi_shift);
        ctx.lineWidth = 2;
        for (let i = 0; i < NUM_CORES; i++) {
            let fanned_y = lerp(mid_y, core_ys[i], f);
            let fanned_h = lerp(bot_h, core_h, f);
            mc_mac_boxes[i]._position.y = lerp(fanned_y, mac_small_ys[i], s) + ws * sw_shift_dy;
            mc_mac_boxes[i]._width = lerp(mac_w, 104, s);
            mc_mac_boxes[i]._height = lerp(fanned_h, 28, s);
            mc_mac_boxes[i].set_text(s >= 0.4 ? 'MAC' : 'Ethernet\nMAC');
            mc_mac_boxes[i]._font_size = s >= 0.4 ? 16 : 20;
            mc_mac_boxes[i].draw(ctx);
        }
    });

    // 21. Four Driver boxes: fan out, collapse to 1 "Switch Driver", shift down for WiFi, then shrink slightly for eBPF
    let mc_driver_boxes = core_ys.map((cy) => new DiagramBox({
        text: 'Driver',
        width: drv_w1,
        height: core_h,
        font_size: 20,
        background_color: '#aaccee',
        position: { x: linux_cx1, y: cy },
        text_offset: { x: 0, y: -18 }
    }));

    vid.add_object('mc_drivers', { opacity: 0, fan: 0, collapse: 0, others_opacity: 1, wifi_shift: 0, ebpf_mode: 0 }, (ctx, params) => {
        let f = easeOutCubic(params.fan);
        let col = easeOutCubic(params.collapse);
        let ws = easeOutCubic(params.wifi_shift);
        let eb = easeOutCubic(params.ebpf_mode);
        ctx.lineWidth = 2;
        for (let i = 0; i < NUM_CORES; i++) {
            // Keep index 1 as the surviving Switch Driver; indices 0, 2, 3 fade out on collapse
            let is_keeper = (i === 1);
            let alpha = is_keeper ? 1 : params.others_opacity;
            if (alpha <= 0) continue;

            let fanned_y = lerp(mid_y, core_ys[i], f);
            let fanned_h = lerp(bot_h, core_h, f);
            let cur_y = is_keeper ? lerp(lerp(lerp(fanned_y, mid_y, col), sw_bot_y, ws), 428, eb) : fanned_y;
            let cur_h = is_keeper ? lerp(lerp(fanned_h, bot_h, col), 78, eb) : fanned_h;
            let text_off = is_keeper ? lerp(lerp(lerp(-32, -18, f), -32, col), -16, eb) : lerp(-32, -18, f);
            let xdp_off = is_keeper ? lerp(lerp(lerp(15, 16, f), 15, col), 16, eb) : lerp(15, 16, f);

            ctx.save();
            ctx.globalAlpha *= alpha;
            mc_driver_boxes[i]._position.y = cur_y;
            mc_driver_boxes[i]._height = cur_h;
            mc_driver_boxes[i]._text_offset.y = text_off;
            mc_driver_boxes[i].set_text(is_keeper && col >= 0.4 ? 'Switch Driver' : 'Driver');
            mc_driver_boxes[i]._font_size = is_keeper && col >= 0.4 ? (eb >= 0.5 ? 18 : 19) : 20;
            mc_driver_boxes[i].draw(ctx);

            ctx.fillStyle = '#7b1fa2';
            ctx.font = `bold ${eb >= 0.5 ? 15 : 17}px "Noto Sans"`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('(XDP Mode)', linux_cx1, cur_y + xdp_off);
            ctx.restore();
        }
    });

    // 22. Three extra overlapping pairs of queues per CPU core (visually messy queue explosion)
    let extra_q_offsets = [
        [
            { dx: -18, dy: -6, rot: -0.04 },
            { dx: 16, dy: 5, rot: 0.035 },
            { dx: -6, dy: 12, rot: -0.02 }
        ],
        [
            { dx: 15, dy: -7, rot: 0.03 },
            { dx: -16, dy: 6, rot: -0.04 },
            { dx: 8, dy: 11, rot: 0.025 }
        ],
        [
            { dx: -14, dy: -5, rot: 0.035 },
            { dx: 18, dy: 7, rot: -0.03 },
            { dx: -9, dy: 10, rot: 0.02 }
        ],
        [
            { dx: 16, dy: -6, rot: -0.035 },
            { dx: -17, dy: 5, rot: 0.03 },
            { dx: 7, dy: 12, rot: -0.025 }
        ]
    ];

    vid.add_object('extra_queues', { opacity: 0 }, (ctx, params) => {
        for (let i = 0; i < NUM_CORES; i++) {
            let top = core_ys[i] - core_h / 2;
            for (let off of extra_q_offsets[i]) {
                ctx.save();
                ctx.translate(us_x1 + off.dx, core_ys[i] + off.dy);
                ctx.rotate(off.rot);
                ctx.translate(-us_x1, -core_ys[i]);
                drawMiniQueue(ctx, core_q_x, top + 24);
                drawMiniQueue(ctx, core_q_x, top + 54);
                ctx.restore();
            }
        }
    });

    // 23. Red "Only ethernet MACs" callout + red dashed outline around shrunk Network Switch
    vid.add_object('only_eth_macs', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        let pad = 6;
        let rx = hw_x - 156 / 2 - pad;
        let ry = mid_y - 196 / 2 - pad;
        let rw = 156 + 2 * pad;
        let rh = 196 + 2 * pad;

        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);

        let lx = 385;
        let ly = 210;
        ctx.fillStyle = '#c62828';
        ctx.strokeStyle = '#c62828';
        ctx.font = 'bold 19px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Only ethernet MACs', lx, ly);

        drawArrowPos(ctx, { x: lx - 98, y: ly + 6 }, { x: rx + rw + 4, y: ry + 42 }, 2.5, 11, false);
        ctx.restore();
    });

    // 24. "WiFi (PCIe)" and "WiFi Driver" boxes above Network Switch & Switch Driver (WiFi Driver shrinks for eBPF)
    let wifi_pcie_box = new DiagramBox({
        text: 'WiFi\n(PCIe)',
        width: 140,
        height: 96,
        font_size: 20,
        background_color: '#d9ead3',
        position: { x: hw_x, y: wifi_top_y0 }
    });

    let wifi_drv_box = new DiagramBox({
        text: 'WiFi\nDriver',
        width: drv_w1,
        height: 96,
        font_size: 20,
        background_color: '#aaccee',
        position: { x: linux_cx1, y: wifi_top_y0 }
    });

    vid.add_object('wifi_boxes', { opacity: 0, ebpf_mode: 0 }, (ctx, params) => {
        let eb = easeOutCubic(params.ebpf_mode);
        wifi_pcie_box._position.y = lerp(wifi_top_y0, wifi_top_y1, eb);
        wifi_pcie_box._height = lerp(96, 84, eb);
        wifi_drv_box._position.y = lerp(wifi_top_y0, wifi_top_y1, eb);
        wifi_drv_box._height = lerp(96, 72, eb);
        wifi_drv_box._font_size = eb >= 0.5 ? 18 : 20;

        ctx.lineWidth = 2;
        wifi_pcie_box.draw(ctx);
        wifi_drv_box.draw(ctx);
    });

    // 25. "eBPF" box in between WiFi Driver and Switch Driver
    let ebpf_y = 300;
    let ebpf_w = 136;
    let ebpf_h = 68;
    let ebpf_box = new DiagramBox({
        text: 'eBPF',
        width: ebpf_w,
        height: ebpf_h,
        font_size: 21,
        background_color: '#e1bee7',
        stroke_color: '#4a148c',
        position: { x: linux_cx1, y: ebpf_y }
    });

    vid.add_object('ebpf_box', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        ebpf_box.draw(ctx);
    });

    // 26. Arrows (black at 50% opacity): WiFi Driver -> eBPF -> Network Switch (WiFi PCIe -> WiFi Driver is in conn_arrows)
    vid.add_object('ebpf_arrows', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.globalAlpha *= 0.5;
        ctx.fillStyle = '#000000';
        ctx.strokeStyle = '#000000';
        // WiFi Driver -> eBPF
        drawArrowPos(ctx, { x: linux_cx1, y: wifi_top_y1 + 36 + 2 }, { x: linux_cx1, y: ebpf_y - ebpf_h / 2 - 4 }, 2.2, 9, false);
        // eBPF -> Network Switch
        drawArrowPos(ctx, { x: linux_cx1 - ebpf_w / 2 - 2, y: ebpf_y }, { x: hw_x + 156 / 2 + 4, y: sw_bot_y - 48 }, 2.2, 9, false);
        ctx.restore();
    });

    // 27. eBPF packet flow: WiFi (PCIe) -> WiFi Driver -> eBPF -> Network Switch -> Switch Driver -> CPU Core RX -> TX -> Switch Driver -> Switch
    const EBPF_SIM_DUR = Math.max(1.0, t_end - t_ebpf_sim);
    const ebpf_frames = (() => {
        let dt = 1 / SIM_FPS;
        let total_steps = Math.ceil(EBPF_SIM_DUR * SIM_FPS) + 2;
        let frames = [];

        let packets = [];
        let rx_slots = Array.from({ length: NUM_CORES }, () => []);
        let last_spawn_t = -10;
        let rr_idx = 0;
        let last_cpu_t = [0.0, 0.0, 0.0, 0.0];

        let loop_x = core_q_x + core_q_w + 5;
        let slot5_x = core_cell0_cx + (q_cells - 1) * core_cell_w;

        let in_paths = [];
        let in_lens = [];
        let out_paths = [];
        let out_lens = [];
        for (let c = 0; c < NUM_CORES; c++) {
            let ip = [
                { x: hw_x, y: wifi_top_y1 },
                { x: linux_cx1, y: wifi_top_y1 },
                { x: linux_cx1, y: ebpf_y },
                { x: hw_x, y: sw_bot_y - 25 },
                { x: linux_cx1, y: 428 },
                { x: core_q_x - 8, y: core_rx_cys[c] }
            ];
            in_paths.push(ip);
            in_lens.push(pathLength(ip));

            let op = [
                { x: core_cell0_cx, y: core_tx_cys[c] },
                { x: linux_cx1, y: 428 },
                { x: hw_x, y: sw_bot_y + 25 },
                { x: -20, y: sw_bot_y + 25 }
            ];
            out_paths.push(op);
            out_lens.push(pathLength(op));
        }

        for (let step = 0; step <= total_steps; step++) {
            let st = step * dt;

            if (st - last_spawn_t >= 0.36) {
                let c = rr_idx % NUM_CORES;
                rr_idx++;
                packets.push({ state: 'inbound', core: c, dist: 0, x: hw_x, y: wifi_top_y1, ct: 0, t_prog: 0, pause: 0 });
                last_spawn_t = st;
            }

            let cpu_interval = 1.05;
            for (let c = 0; c < NUM_CORES; c++) {
                if (st - last_cpu_t[c] >= cpu_interval && rx_slots[c].length > 0 && Math.abs(rx_slots[c][0].x - slot5_x) < 2) {
                    let pkt = rx_slots[c].shift();
                    pkt.state = 'transfer';
                    pkt.t_prog = 0;
                    last_cpu_t[c] = st;
                }
            }

            for (let pkt of packets) {
                let c = pkt.core;
                let rx_y = core_rx_cys[c];
                let tx_y = core_tx_cys[c];
                let loop_r = (tx_y - rx_y) / 2;
                let loop_cy = (rx_y + tx_y) / 2;

                if (pkt.state === 'inbound') {
                    pkt.dist += 620 * dt;
                    if (pkt.dist >= in_lens[c]) {
                        pkt.x = core_q_x - 8;
                        pkt.y = rx_y;
                        if (rx_slots[c].length < q_cells) {
                            pkt.state = 'rx';
                            rx_slots[c].push(pkt);
                        } else {
                            pkt.state = 'done';
                        }
                    } else {
                        let pos = getPointAlongPath(in_paths[c], pkt.dist);
                        pkt.x = pos.x;
                        pkt.y = pos.y;
                    }
                } else if (pkt.state === 'rx') {
                    let idx = rx_slots[c].indexOf(pkt);
                    let target_x = core_cell0_cx + ((q_cells - 1) - idx) * core_cell_w;
                    let dx = target_x - pkt.x;
                    let max_step = 520 * dt;
                    pkt.x = Math.abs(dx) <= max_step ? target_x : pkt.x + Math.sign(dx) * max_step;
                    pkt.y = rx_y;
                } else if (pkt.state === 'transfer') {
                    pkt.t_prog += dt / 0.58;
                    if (pkt.t_prog >= 1) {
                        pkt.t_prog = 1;
                        pkt.x = core_cell0_cx;
                        pkt.y = tx_y;
                        pkt.ct = 1;
                        pkt.state = 'tx_pause';
                        pkt.pause = 0;
                    } else {
                        let u = easeInOutCubic(pkt.t_prog);
                        let len1 = loop_x - slot5_x;
                        let len2 = Math.PI * loop_r;
                        let len3 = loop_x - core_cell0_cx;
                        let d = u * (len1 + len2 + len3);
                        if (d <= len1) {
                            pkt.x = slot5_x + d;
                            pkt.y = rx_y;
                        } else if (d <= len1 + len2) {
                            let ang = -Math.PI / 2 + ((d - len1) / len2) * Math.PI;
                            pkt.x = loop_x + Math.cos(ang) * loop_r;
                            pkt.y = loop_cy + Math.sin(ang) * loop_r;
                        } else {
                            pkt.x = loop_x - (d - len1 - len2);
                            pkt.y = tx_y;
                        }
                        pkt.ct = u;
                    }
                } else if (pkt.state === 'tx_pause') {
                    pkt.pause += dt;
                    if (pkt.pause >= 0.12) {
                        pkt.state = 'outbound';
                        pkt.dist = 0;
                    }
                } else if (pkt.state === 'outbound') {
                    pkt.dist += 680 * dt;
                    if (pkt.dist >= out_lens[c]) {
                        pkt.state = 'done';
                    } else {
                        let pos = getPointAlongPath(out_paths[c], pkt.dist);
                        pkt.x = pos.x;
                        pkt.y = pos.y;
                        pkt.ct = 1;
                    }
                }
            }

            packets = packets.filter(p => p.state !== 'done');
            frames.push(packets.map(p => ({ x: p.x, y: p.y, ct: p.ct })));
        }
        return frames;
    })();

    vid.add_object('ebpf_sim', { opacity: 0, sim_t: 0 }, (ctx, params) => {
        if (params.sim_t <= 0) return;
        let idx = Math.max(0, Math.min(ebpf_frames.length - 1, Math.round(params.sim_t * SIM_FPS)));
        for (let p of ebpf_frames[idx]) {
            let fill = `rgb(${Math.round(lerp(229, 30, p.ct))}, ${Math.round(lerp(57, 136, p.ct))}, ${Math.round(lerp(53, 229, p.ct))})`;
            let stroke = `rgb(${Math.round(lerp(127, 13, p.ct))}, ${Math.round(lerp(0, 71, p.ct))}, ${Math.round(lerp(0, 161, p.ct))})`;
            drawPacketCircle(ctx, p.x, p.y, 7, fill, stroke);
        }
    });

    // Timeline orchestration (retimed to 29.97fps voiceover timecodes)
    let fade = 0.5;

    // 1. Start: Fade in title + Hardware / Linux / Userspace section dividers
    vid.add_transition(['title', 'sections'], t_start, fade, { opacity: 1 });

    // 2. Show Ethernet MAC, Network Driver (+ MAC->Driver arrow), and Program individually
    vid.add_transition(['base_boxes'], t_mac, fade, { mac_opacity: 1 });
    vid.add_transition(['base_boxes'], t_drv, fade, { drv_opacity: 1 });
    vid.add_transition(['conn_arrows'], t_drv, fade, { opacity: 1 });
    vid.add_transition(['base_boxes'], t_prog, fade, { prog_opacity: 1 });

    // 3. Create queue in driver
    vid.add_transition(['driver_queue'], t_drv_q, fade, { opacity: 1 });

    // 4. Place packet into queue
    vid.add_transition(['pkt_main'], t_pkt1, 0.1, { opacity: 1 });
    vid.add_transition(['pkt_main'], t_pkt1, 1.6, { progress: 1 });

    // 5. Send MAC -> Driver notification
    vid.add_transition(['got_pkt_1'], t_not1, 0.7, { progress: 1 });
    vid.add_transition(['got_pkt_1'], t_not1 + 0.35, 0.4, { label_opacity: 1 });

    // 6-7. Start going through Linux networking stack and through to the Web Server
    vid.add_transition(['net_stack'], t_stack, 0.4, { opacity: 1 });
    vid.add_transition(['stack_arrow'], t_stack + 0.35, 2.2, { progress: 1 });
    vid.add_transition(['web_server'], t_stack + 1.5, fade, { opacity: 1 });

    // 8. Make copy of packet and slide into Program
    vid.add_transition(['pkt_copy'], t_copy, 0.05, { opacity: 1 });
    vid.add_transition(['pkt_copy'], t_copy, 0.55, { pop: 1 });
    vid.add_transition(['pkt_copy'], t_copy + 0.6, 1.3, { slide: 1 });

    // 9. Send Driver -> Program notification
    vid.add_transition(['got_pkt_2'], t_not2, 0.7, { progress: 1 });
    vid.add_transition(['got_pkt_2'], t_not2 + 0.35, 0.4, { label_opacity: 1 });

    // 10. Show "Wasted Compute" around Networking Stack
    vid.add_transition(['wasted_compute'], t_wasted, fade, { opacity: 1 });

    // 11. Show red arrows pointing to "Two Copies"
    vid.add_transition(['two_copies'], t_two_copies, fade, { opacity: 1 });

    // 12. Fade out outline, arrows, packets, queue, notifications, etc.
    vid.add_transition(['stack_arrow', 'got_pkt_1', 'got_pkt_2', 'pkt_main', 'pkt_copy', 'driver_queue', 'wasted_compute', 'two_copies'], t_clear1, fade, { opacity: 0 });

    // 13. Change to XDP mode
    vid.add_transition(['xdp_label'], t_xdp_mode, fade, { opacity: 1 });

    // 14. Fade out Networking Stack & Web Server
    vid.add_transition(['net_stack', 'web_server'], t_fade_stack, fade, { opacity: 0 });

    // 15. Morph layout (shrink Linux / widen Userspace) and add queue to Program
    vid.add_transition(['sections', 'base_boxes', 'xdp_label', 'conn_arrows'], t_prog_q, 0.8, { morph: 1 });
    vid.add_transition(['program_queue'], t_prog_q + 0.55, 0.45, { opacity: 1 });
    vid.add_transition(['conn_arrows'], t_prog_q + 0.55, 0.45, { prog_q_opacity: 1 });

    // 16. Transfer single packet into Program's queue
    vid.add_transition(['xdp_pkt_single'], t_xdp_pkt1, 0.1, { opacity: 1 });
    vid.add_transition(['xdp_pkt_single'], t_xdp_pkt1, 1.8, { progress: 1 });

    // 17. Send MAC -> Driver and Driver -> Program notifications
    vid.add_transition(['xdp_got_pkt_1'], t_xdp_not1, 0.65, { progress: 1 });
    vid.add_transition(['xdp_got_pkt_1'], t_xdp_not1 + 0.3, 0.35, { label_opacity: 1 });
    vid.add_transition(['xdp_got_pkt_2'], t_xdp_not1 + 0.85, 0.65, { progress: 1 });
    vid.add_transition(['xdp_got_pkt_2'], t_xdp_not1 + 1.15, 0.35, { label_opacity: 1 });

    // 18. Hide single packet and notifications
    vid.add_transition(['xdp_pkt_single', 'xdp_got_pkt_1', 'xdp_got_pkt_2'], t_xdp_hide1, fade, { opacity: 0 });

    // 19. Send full batch of 6 packets
    vid.add_transition(['xdp_pkt_wave'], t_batch, 0.1, { opacity: 1 });
    vid.add_transition(['xdp_pkt_wave'], t_batch, 2.3, { progress: 1 });

    // 20. Send batch notifications
    vid.add_transition(['xdp_wave_got_pkt_1'], t_batch_not, 0.65, { progress: 1 });
    vid.add_transition(['xdp_wave_got_pkt_1'], t_batch_not + 0.3, 0.35, { label_opacity: 1 });
    vid.add_transition(['xdp_wave_got_pkt_2'], t_batch_not + 0.85, 0.65, { progress: 1 });
    vid.add_transition(['xdp_wave_got_pkt_2'], t_batch_not + 1.15, 0.35, { label_opacity: 1 });

    // 21. Hide notifications
    vid.add_transition(['xdp_wave_got_pkt_1', 'xdp_wave_got_pkt_2'], t_batch_hide, fade, { opacity: 0 });

    // 22. Show TX queue (expand Program upward slightly)
    vid.add_transition(['base_boxes', 'program_queue', 'xdp_pkt_wave', 'conn_arrows'], t_tx_q, 0.5, { tx_expand: 1 });
    vid.add_transition(['program_tx_queue'], t_tx_q + 0.25, fade, { opacity: 1 });

    // 23-25. Process full batch (RX -> TX), send notifications, and fly batch out left
    vid.add_transition(['xdp_pkt_wave'], t_tx_proc, 2.4, { transfer: 1 });
    vid.add_transition(['xdp_send_pkt_1'], t_tx_proc + 2.6, 0.65, { progress: 1 });
    vid.add_transition(['xdp_send_pkt_1'], t_tx_proc + 2.9, 0.35, { label_opacity: 1 });
    vid.add_transition(['xdp_send_pkt_2'], t_tx_proc + 3.35, 0.65, { progress: 1 });
    vid.add_transition(['xdp_send_pkt_2'], t_tx_proc + 3.65, 0.35, { label_opacity: 1 });
    vid.add_transition(['xdp_pkt_wave'], t_tx_proc + 4.05, 1.8, { tx_fly: 1 });

    // Hide TX notifications
    vid.add_transition(['xdp_send_pkt_1', 'xdp_send_pkt_2'], t_tx_hide_not, fade, { opacity: 0 });

    // 26-29. Continuous RX->TX flow, "Usually Full" overlay, bounce overload, then hide packets
    vid.add_transition(['xdp_cont_sim'], t_cont_start, 0.1, { opacity: 1 });
    vid.add_transition(['xdp_cont_sim'], t_cont_start, SIM_DUR, { sim_t: SIM_DUR });
    vid.add_transition(['usually_full'], t_usually_full, 0.4, { opacity: 1 });
    vid.add_transition(['usually_full'], t_bounce - 0.4, 0.4, { opacity: 0 });
    vid.add_transition(['xdp_cont_sim'], t_hide_cont, fade, { opacity: 0 });

    // 30. Transition to 4 CPU Cores (vertically center MAC & Driver, fan out 4 CPU Core boxes)
    vid.add_transition(['program_queue', 'program_tx_queue'], t_mc_morph, 0.25, { opacity: 0 });
    vid.add_transition(['conn_arrows'], t_mc_morph, 0.25, { prog_q_opacity: 0 });
    vid.add_transition(['base_boxes'], t_mc_morph, 0.2, { prog_opacity: 0 });
    vid.add_transition(['cpu_cores'], t_mc_morph, 0.15, { opacity: 1 });
    vid.add_transition(['base_boxes', 'xdp_label', 'conn_arrows'], t_mc_morph, 0.9, { mc_morph: 1 });
    vid.add_transition(['cpu_cores'], t_mc_morph, 0.9, { fan: 1 });
    vid.add_transition(['cpu_cores'], t_mc_morph + 0.55, 0.4, { queues_opacity: 1 });
    vid.add_transition(['conn_arrows'], t_mc_morph + 0.55, 0.4, { core_q_opacity: 1 });

    // 31. Multi-core round-robin continuous flow, then stop and fade out
    vid.add_transition(['mc_sim'], t_mc_start, 0.1, { opacity: 1 });
    vid.add_transition(['mc_sim'], t_mc_start, MC_SIM_DUR, { sim_t: MC_SIM_DUR });
    vid.add_transition(['mc_sim'], t_mc_stop, fade, { opacity: 0 });

    // 32. Fade in additional MACs and Drivers (4x fan-out)
    vid.add_transition(['base_boxes'], t_4macs, 0.1, { mac_drv_opacity: 0 });
    vid.add_transition(['xdp_label'], t_4macs, 0.1, { opacity: 0 });
    vid.add_transition(['mc_macs', 'mc_drivers'], t_4macs, 0.1, { opacity: 1 });
    vid.add_transition(['mc_macs', 'mc_drivers'], t_4macs, 0.9, { fan: 1 });
    vid.add_transition(['conn_arrows'], t_4macs, 0.9, { mc_fan: 1 });

    // 33. Add additional queues per core (+ 4x4 driver->core arrows)
    vid.add_transition(['extra_queues'], t_extra_q, fade, { opacity: 1 });
    vid.add_transition(['conn_arrows'], t_extra_q, fade, { extra_q_opacity: 1 });

    // 34-35. Convert to Network Switch (wrap 4 MACs, immediately shrink + collapse extra queues/drivers + VLAN note)
    vid.add_transition(['switch_box'], t_switch, fade, { opacity: 1 });
    vid.add_transition(['vlan_note'], t_switch + fade, fade, { opacity: 1 });
    vid.add_transition(['switch_box', 'mc_macs'], t_switch + fade, 0.9, { shrink: 1 });
    vid.add_transition(['conn_arrows'], t_switch + fade, 0.9, { sw_shrink: 1, mc_collapse: 1 });
    vid.add_transition(['extra_queues'], t_switch + fade, fade, { opacity: 0 });
    vid.add_transition(['conn_arrows'], t_switch + fade, fade, { extra_q_opacity: 0, others_opacity: 0 });
    vid.add_transition(['mc_drivers'], t_switch + fade, fade, { others_opacity: 0 });
    vid.add_transition(['mc_drivers'], t_switch + fade, 0.9, { collapse: 1 });

    // 36. Highlight "Only ethernet MACs" in switch
    vid.add_transition(['only_eth_macs'], t_only_macs, fade, { opacity: 1 });

    // 37. Add WiFi (fade out red callout, shift Switch & Switch Driver down, fade in WiFi PCIe & WiFi Driver)
    vid.add_transition(['only_eth_macs'], t_wifi, fade, { opacity: 0 });
    vid.add_transition(['switch_box', 'mc_macs', 'mc_drivers', 'conn_arrows'], t_wifi, 0.8, { wifi_shift: 1 });
    vid.add_transition(['wifi_boxes'], t_wifi + 0.25, fade, { opacity: 1 });
    vid.add_transition(['conn_arrows'], t_wifi + 0.25, fade, { wifi_opacity: 1 });

    // 38. Add WiFi queues per core
    vid.add_transition(['cpu_cores'], t_wifi_q, 0.6, { dual_q: 1 });
    vid.add_transition(['cpu_cores', 'conn_arrows'], t_wifi_q + 0.25, fade, { dual_q_opacity: 1 });

    // 39a. Fade out WiFi queues and restore original queues
    vid.add_transition(['cpu_cores', 'conn_arrows'], t_fade_wifi_q, 0.4, { dual_q_opacity: 0 });
    vid.add_transition(['cpu_cores'], t_fade_wifi_q + 0.15, 0.6, { dual_q: 0 });

    // 39b. Add eBPF program (shrink drivers + fade in eBPF box & arrows)
    vid.add_transition(['wifi_boxes', 'mc_drivers', 'conn_arrows'], t_ebpf, 0.7, { ebpf_mode: 1 });
    vid.add_transition(['ebpf_box', 'ebpf_arrows'], t_ebpf + 0.3, fade, { opacity: 1 });

    // 40. Start WiFi packet flow animation through eBPF -> Switch -> Switch Driver -> Cores -> Switch
    vid.add_transition(['ebpf_sim'], t_ebpf_sim, 0.1, { opacity: 1 });
    vid.add_transition(['ebpf_sim'], t_ebpf_sim, EBPF_SIM_DUR, { sim_t: EBPF_SIM_DUR });

    vid.set_duration(t_end);

    return vid;
}

function part15_packet_grow(canvas) {
    let vid = new Timeline();
    vid.set_name("part15_packet_grow");

    vid.add_object('title', { opacity: 0, text: 'Packet Size' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let body_cy = body_grid.center().y; // 300

    // 50% scale of part14_packet (original was 900w, row_h=74, font=20)
    let table_w = 450;
    let half_w = table_w / 2; // 225
    let table_x = body_grid.center().x - table_w / 2; // 255
    let row_h = 37;
    let hdr_h = 4 * row_h; // 148 (Title row + MAC + IP + TCP)
    let data_h0 = row_h;   // 37
    let data_h1 = 248;     // grows to 248 -> total table height 396 (cleanly centered in 90..510)
    let cell_pad_x = 12;
    let font_size = 10;

    // Deterministic random-looking payload lines for the growing data field
    const data_lines = [
        '48 65 6c 6c 6f 20 57 6f 72 6c 64 21 0a 7f 45 4c 46 02 01 01',
        '9a 3c e1 04 8b 52 d0 19 f7 63 2a c8 41 0e b5 7d 33 88 1c a2',
        'f0 11 4d 89 2b e4 6a 77 c3 09 5e a1 38 d2 94 60 1f b8 47 ce',
        '23 8a 5c d1 0f 94 7b 3e c6 12 85 a9 40 f3 6d 28 e7 51 9b 04',
        'b7 42 18 e9 63 0a d5 8f 31 c4 76 29 5b a8 0d f1 4e 93 6c 20',
        '74 d9 3a 16 c8 50 9f 2e b3 81 47 0c e5 69 22 ad 84 f6 1b 53',
        'e2 05 91 6b 3f c0 84 1d 7a 48 f9 26 b1 53 0e d7 9c 62 38 a5',
        '19 6e c4 80 35 a2 f7 4b 0d 96 58 e1 2c 73 b9 44 8f 10 d6 67',
        'a3 5f 12 8c d4 27 69 e0 41 9b 78 06 c5 3e b2 89 54 1a f0 6d',
        '68 c1 49 03 b7 82 5e 1f d0 94 2a 76 e3 3b 85 6c 0f a8 41 92',
        'd6 20 87 5b 14 f2 9c 63 0a 4e b9 71 38 c5 8d 26 e4 59 07 a1',
        '51 9a 2e 74 c0 3b 86 1d f5 62 08 e9 4c b3 7f 21 d8 50 a4 96',
        '8c 17 f3 40 69 25 b8 d1 5a 0e 93 7c 34 e6 2b 81 4f c9 60 12',
        '3e b5 70 19 84 d2 4b 6f 01 c8 97 53 2a e0 61 8d 44 f9 16 7b',
        'c9 46 0b 92 5d 18 e7 33 a0 74 2f 85 d6 1c 6e 9b 48 02 b1 54'
    ];

    function drawKeyVal(ctx, x, y, key_text, val_text) {
        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        ctx.font = `bold ${font_size}px "Noto Sans Mono"`;
        ctx.fillText(key_text, x, y);
        let key_w = ctx.measureText(key_text).width;

        ctx.font = `${font_size}px "Noto Sans Mono"`;
        ctx.fillText(val_text, x + key_w, y);
        ctx.restore();
    }

    function drawTwoColRow(ctx, table_y, row_idx, left_key, left_val, right_key, right_val) {
        let ry = table_y + row_idx * row_h;
        let mid_y = ry + row_h / 2;

        ctx.save();
        ctx.strokeStyle = '#cccccc';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(table_x, ry + row_h);
        ctx.lineTo(table_x + table_w, ry + row_h);
        ctx.moveTo(table_x + half_w, ry);
        ctx.lineTo(table_x + half_w, ry + row_h);
        ctx.stroke();

        drawKeyVal(ctx, table_x + cell_pad_x, mid_y, left_key, left_val);
        drawKeyVal(ctx, table_x + half_w + cell_pad_x, mid_y, right_key, right_val);
        ctx.restore();
    }

    // Main packet table (starts at 50% size of part14_packet, then Data row grows taller)
    vid.add_object('packet_table', { opacity: 0, grow: 0 }, (ctx, params) => {
        let g = easeOutCubic(params.grow);
        let cur_data_h = lerp(data_h0, data_h1, g);
        let cur_table_h = hdr_h + cur_data_h;
        let cur_table_y = body_cy - cur_table_h / 2;

        ctx.save();

        // White table background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(table_x, cur_table_y, table_w, cur_table_h);

        // Row 0: Black header row
        ctx.fillStyle = '#000000';
        ctx.fillRect(table_x, cur_table_y, table_w, row_h);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px "Noto Sans Mono"';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('Ethernet Frame/Packet:', table_x + cell_pad_x, cur_table_y + row_h / 2);

        // Rows 1-3: MAC, IP, TCP Port (fixed height)
        drawTwoColRow(ctx, cur_table_y, 1, 'From MAC: ', 'a4:3b:1c:9f:20:01', 'To MAC: ', '7c:8e:42:b1:05:19');
        drawTwoColRow(ctx, cur_table_y, 2, 'From IP: ', '192.168.0.100', 'To IP: ', '192.168.0.200');
        drawTwoColRow(ctx, cur_table_y, 3, 'From TCP Port: ', '34354', 'To TCP Port: ', '443');

        // Row 4: Data field (clipped to growing data box)
        let data_y = cur_table_y + hdr_h;
        ctx.save();
        ctx.beginPath();
        ctx.rect(table_x, data_y, table_w, cur_data_h);
        ctx.clip();

        let first_line_y = data_y + row_h / 2;
        if (g < 0.05) {
            drawKeyVal(ctx, table_x + cell_pad_x, first_line_y, 'Data: ', 'Hello World!');
        } else {
            drawKeyVal(ctx, table_x + cell_pad_x, first_line_y, 'Data: ', data_lines[0].slice(0, 52));
            ctx.fillStyle = '#444444';
            ctx.font = `${font_size}px "Noto Sans Mono"`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            let line_step = 15;
            for (let i = 1; i < data_lines.length; i++) {
                let ly = first_line_y + i * line_step;
                if (ly - 8 > data_y + cur_data_h) break;
                ctx.fillText(data_lines[i], table_x + cell_pad_x, ly);
            }
        }
        ctx.restore();

        // Crisp outer border on top
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(table_x, cur_table_y, table_w, cur_table_h);

        ctx.restore();
    });

    // Semi-opaque blue overlay over packet headers: "Routing code only touches this"
    let final_table_y = body_cy - (hdr_h + data_h1) / 2; // 102
    vid.add_object('hdr_overlay', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = 'rgba(21, 101, 192, 0.78)';
        ctx.fillRect(table_x, final_table_y, table_w, hdr_h);
        ctx.strokeStyle = '#0d47a1';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(table_x, final_table_y, table_w, hdr_h);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Routing code only touches this', table_x + table_w / 2, final_table_y + hdr_h / 2);
        ctx.restore();
    });

    // Semi-opaque black overlay over packet data field: "Never touched"
    vid.add_object('data_overlay', { opacity: 0 }, (ctx, params) => {
        let data_y = final_table_y + hdr_h;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.fillRect(table_x, data_y, table_w, data_h1);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(table_x, data_y, table_w, data_h1);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 24px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Never touched', table_x + table_w / 2, data_y + data_h1 / 2);
        ctx.restore();
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title ("Packet Size") and 50%-scale packet table
    vid.add_transition(['title', 'packet_table'], t, fade, { opacity: 1 });
    t += fade + 1.0;

    // 2. Grow packet data field taller with random payload data (headers stay fixed size)
    vid.add_transition(['packet_table'], t, 1.8, { grow: 1 });
    t += 1.8 + 0.8;

    // 3. Fade in semi-opaque blue box over headers ("Routing code only touches this")
    vid.add_transition(['hdr_overlay'], t, fade, { opacity: 1 });
    t += fade + 1.4;

    // 4. Fade in semi-opaque black box over data field ("Never touched")
    vid.add_transition(['data_overlay'], t, fade, { opacity: 1 });
    t += fade + 2.0;

    vid.set_duration(t);

    return vid;
}

function part15_real_packet_size(canvas) {
    let vid = new Timeline();
    vid.set_name("part15_real_packet_size");

    vid.add_object('title', { opacity: 0, text: 'Real World Packet Sizes' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y; // 300

    let box_w = 170;
    let box_h = 96;
    let comp_x = 130;
    let router_x = 480;
    let inet_x = 830;

    let comp_right = comp_x + box_w / 2;     // 215
    let router_left = router_x - box_w / 2;  // 395
    let router_right = router_x + box_w / 2; // 565
    let inet_left = inet_x - box_w / 2;      // 745

    let comp_box = new DiagramBox({
        text: 'Computer',
        width: box_w,
        height: box_h,
        font_size: 22,
        background_color: '#bbdefb',
        position: { x: comp_x, y: cy }
    });

    let router_box = new DiagramBox({
        text: 'Router',
        width: box_w,
        height: box_h,
        font_size: 22,
        background_color: '#aaccee',
        position: { x: router_x, y: cy },
        text_offset: { x: 0, y: -32 }
    });

    let inet_box = new DiagramBox({
        text: 'Internet',
        width: box_w,
        height: box_h,
        font_size: 22,
        background_color: '#d9ead3',
        position: { x: inet_x, y: cy }
    });

    // Wires + Router box (drawn behind packets so packets flow over the Router)
    vid.add_object('wires', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: comp_right, y: cy }, { x: router_left, y: cy }]], 1.0);
        drawSequentialChains(ctx, [[{ x: router_right, y: cy }, { x: inet_left, y: cy }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        router_box.draw(ctx);
    });

    // Continuous tightly-packed packet stream (retimed to 29.97fps voiceover timecodes)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 3, 35, 13);
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    const PKT_SPEED = 240; // px/s
    const PKT_GAP = 8;     // tight edge-to-edge gap between consecutive circles
    const START_X = comp_x;
    const END_X = inet_x;
    const TRAVEL_DIST = END_X - START_X;
    const TRAVEL_DUR = TRAVEL_DIST / PKT_SPEED;

    const TOTAL_DUR = edit_tc(1, 3, 51, 12);
    // Subtract time from comp_x to comp_right so small-only packets visibly emerge right at 01:03:47:05
    const T_SMALL = edit_tc(1, 3, 47, 5) - (comp_right - comp_x) / PKT_SPEED;

    // Non-uniform real-world size mix (radii 4px..26px: tiny ACKs, clusters of smalls, occasional big MTU packets)
    const var_radii = [
        24, 5, 4, 18, 6, 26, 4, 5, 11, 22, 4, 15, 5, 4, 4, 25, 9, 20, 5, 6,
        26, 4, 13, 5, 23, 4, 4, 16, 8, 25, 5, 19, 4, 5, 12, 26, 6, 4, 21, 7
    ];
    const SMALL_R = 5;

    // Pre-generate packet schedule spaced by (prev_r + cur_r + PKT_GAP) so every gap is consistently tight
    const stream_pkts = [];
    let idx = 0;
    let t_spawn = -TRAVEL_DUR;
    let prev_r = var_radii[0];
    while (t_spawn <= TOTAL_DUR + 0.5) {
        let r = t_spawn < T_SMALL ? var_radii[idx % var_radii.length] : SMALL_R;
        if (idx > 0) {
            t_spawn += (prev_r + r + PKT_GAP) / PKT_SPEED;
        }
        stream_pkts.push({ t_spawn, r });
        prev_r = r;
        idx++;
    }

    vid.add_object('packets', { opacity: 0, time: 0 }, (ctx, params) => {
        ctx.save();
        for (let pkt of stream_pkts) {
            let dt = params.time - pkt.t_spawn;
            if (dt < 0 || dt > TRAVEL_DUR) continue;
            let x = START_X + dt * PKT_SPEED;

            ctx.beginPath();
            ctx.arc(x, cy, pkt.r, 0, 2 * Math.PI);
            ctx.fillStyle = '#e53935';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#7f0000';
            ctx.stroke();
        }
        ctx.restore();
    });

    // Computer & Internet boxes (drawn on top of packets to mask spawn/exit cleanly)
    vid.add_object('boxes', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        comp_box.draw(ctx);
        inet_box.draw(ctx);
    });

    // Timeline orchestration
    let fade = 0.5;
    vid.add_transition(['title', 'wires', 'packets', 'boxes'], 0, fade, { opacity: 1 });
    vid.add_transition(['packets'], 0, TOTAL_DUR, { time: TOTAL_DUR });

    vid.set_duration(TOTAL_DUR);

    return vid;
}

function part15_wifi_drivers(canvas) {
    let vid = new Timeline();
    vid.set_name("part15_wifi_drivers");

    vid.add_object('title', { opacity: 0, text: 'WiFi Drivers' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y; // 300

    // 4-column horizontal row: 4 * 180 + 3 * 60 = 900 (body_left=30 .. body_right=930)
    let box_w = 180;
    let box_h = 144;
    let xs = [120, 360, 600, 840];

    let card_box = new DiagramBox({
        text: 'WiFi Card',
        width: box_w,
        height: box_h,
        font_size: 21,
        background_color: '#d9ead3',
        position: { x: xs[0], y: cy },
        text_offset: { x: 0, y: -38 }
    });

    let ath_box = new DiagramBox({
        text: 'ath12k',
        width: box_w,
        height: box_h,
        font_size: 21,
        background_color: '#aaccee',
        position: { x: xs[1], y: cy },
        text_offset: { x: 0, y: -38 }
    });

    let mac_box = new DiagramBox({
        text: 'mac80211',
        width: box_w,
        height: box_h,
        font_size: 21,
        background_color: '#d0e0f5',
        position: { x: xs[2], y: cy },
        text_offset: { x: 0, y: -38 }
    });

    let prog_box = new DiagramBox({
        text: 'My\nProgram',
        width: box_w,
        height: box_h,
        font_size: 22,
        background_color: '#000000',
        text_color: '#ffffff',
        position: { x: xs[3], y: cy }
    });

    function drawCheckBadge(ctx, x, y, bg_color, check_color = '#ffffff') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, 2 * Math.PI);
        ctx.fillStyle = bg_color;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Crisp vector checkmark
        ctx.beginPath();
        ctx.moveTo(x - 7, y + 0.5);
        ctx.lineTo(x - 2, y + 6);
        ctx.lineTo(x + 8, y - 6);
        ctx.strokeStyle = check_color;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
    }

    function drawSubLabel(ctx, x, y, text) {
        ctx.save();
        ctx.fillStyle = '#222222';
        ctx.font = '17px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y);
        ctx.restore();
    }

    // 1. WiFi Card (4 queues + green checkmark)
    vid.add_object('wifi_card', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        card_box.draw(ctx);
        drawSubLabel(ctx, xs[0], cy - 4, '4 queues');
        drawCheckBadge(ctx, xs[0], cy + 36, '#2e7d32', '#ffffff');
    });

    // 2. ath12k (4 queues + yellow checkmark) + connecting wire from WiFi Card
    vid.add_object('ath12k', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: xs[0] + box_w / 2, y: cy }, { x: xs[1] - box_w / 2, y: cy }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        ath_box.draw(ctx);
        drawSubLabel(ctx, xs[1], cy - 4, '4 queues');
        drawCheckBadge(ctx, xs[1], cy + 36, '#f9a825', '#ffffff');
    });

    // 3. mac80211 (1 queue/thread + red ❌) + My Program + connecting wires
    vid.add_object('mac_and_prog', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: xs[1] + box_w / 2, y: cy }, { x: xs[2] - box_w / 2, y: cy }]], 1.0);
        drawSequentialChains(ctx, [[{ x: xs[2] + box_w / 2, y: cy }, { x: xs[3] - box_w / 2, y: cy }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        mac_box.draw(ctx);
        drawSubLabel(ctx, xs[2], cy - 4, '1 queue/thread');

        ctx.save();
        ctx.textDrawingMode = "glyph";
        ctx.font = '30px "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('❌', xs[2], cy + 36);
        ctx.restore();

        ctx.lineWidth = 2;
        prog_box.draw(ctx);
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;

    // 1. Fade in title
    vid.add_transition(['title'], t, fade, { opacity: 1 });
    t += fade + 0.6;

    // 2. Fade in WiFi Card (4 queues + green checkmark)
    vid.add_transition(['wifi_card'], t, fade, { opacity: 1 });
    t += fade + 1.0;

    // 3. Fade in ath12k (4 queues + yellow checkmark)
    vid.add_transition(['ath12k'], t, fade, { opacity: 1 });
    t += fade + 1.0;

    // 4. Fade in mac80211 (1 queue/thread + ❌) and My Program
    vid.add_transition(['mac_and_prog'], t, fade, { opacity: 1 });
    t += fade + 2.0;

    vid.set_duration(t);

    return vid;
}

function part15_leaderboard_xdp(canvas) {
    let vid = new Timeline();
    vid.set_name("part15_leaderboard_xdp");

    let body_grid = slide_body_grid(canvas);
    let layout = createLeaderboardLayout(body_grid, 8);

    let row0_y = layout.table_y + layout.header_h;
    let offscreen_bottom_y = canvas.height + 10;

    let existing_rows = [
        ['LX2 (Linux)', '1.1M FPS', '40Gbps', '440K FPS', '8.4Gbps', '23us'],
        ['Acer W6x', '3M FPS', '5Gbps', '1M FPS', '1.2Gbps', '7us'],
        ['ZimaBoard 2', '1.1M FPS', '5Gbps', '600K FPS', '1Gbps', '260us'],
        ['Old Computer', '1.6M FPS', '20Gbps', '43K FPS', '56Mbps', '360us'],
        ['Raspberry Pi 5', '140K FPS', '1.5Gbps', '270K FPS', '1Gbps', '110us'],
        ['Google WiFi', '82K FPS', '1Gbps', '55K FPS', '660Mbps', '120us'],
        ['LX2 (AF_PACKET)', '27K FPS', '1.4Gbps', '-', '-', '-']
    ];

    let xdp_values = ['LX2 (Optimized)', '3.7M FPS', '50Gbps', '1.7M FPS', '11Gbps', '12us'];

    let black_row_style = {
        bg: '#000000',
        fg: '#ffffff',
        group_div: 'rgba(255, 255, 255, 0.25)',
        sub_div: 'rgba(255, 255, 255, 0.12)',
        border: '#000000'
    };

    let r_col2 = layout.cellRect(0, 2); // "3.7M FPS"
    let r_col4 = layout.cellRect(0, 4); // "1.7M FPS"
    let r_col5 = layout.cellRect(0, 5); // "11Gbps"

    vid.add_object('title', { opacity: 0, text: 'Leaderboard' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    vid.add_object('table', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardBase(ctx, layout);
    });

    // Existing 7 rows shifting down by 1 row (#2..#8) as LX2 (Optimized) takes #1
    vid.add_object('existing_rows', { opacity: 0, shift_progress: 0 }, (ctx, params) => {
        let dy = easeOutCubic(params.shift_progress) * layout.row_h;
        for (let i = 0; i < existing_rows.length; i++) {
            drawLeaderboardRow(ctx, layout, row0_y + i * layout.row_h + dy, existing_rows[i]);
        }
    });

    // New #1: LX2 (Optimized) sliding up from bottom in solid black with white text
    vid.add_object('xdp_row', { opacity: 1, slide_progress: 0 }, (ctx, params) => {
        if (params.slide_progress <= 0) return;
        let eased = easeOutCubic(params.slide_progress);
        let y = lerp(offscreen_bottom_y, row0_y, eased);
        drawLeaderboardRow(ctx, layout, y, xdp_values, black_row_style);
    });

    // Sliding red highlight: starts on "3.7M FPS" (col 2), slides to "1.7M FPS" (col 4), then "11Gbps" (col 5)
    vid.add_object('red_hl', { opacity: 0, slide1: 0, slide2: 0 }, (ctx, params) => {
        let x = params.slide2 > 0
            ? lerp(r_col4.x, r_col5.x, easeOutCubic(params.slide2))
            : lerp(r_col2.x, r_col4.x, easeOutCubic(params.slide1));
        let y = r_col2.y;
        let w = r_col2.w;
        let h = r_col2.h;
        let inset = 1.5;

        ctx.save();
        ctx.fillStyle = 'rgba(229, 57, 53, 0.22)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(x + inset, y + inset, w - 2 * inset, h - 2 * inset);
        ctx.restore();
    });

    // Red label pointing from top right to "3.7M FPS": "Only half of the CPU cores"
    vid.add_object('half_cores_callout', { opacity: 0 }, (ctx, params) => {
        let lx = 685;
        let ly = 56;
        ctx.save();
        ctx.fillStyle = '#c62828';
        ctx.strokeStyle = '#c62828';
        ctx.font = 'bold 20px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Only half of the CPU cores', lx, ly);

        drawArrowPos(ctx, { x: lx - 138, y: ly + 6 }, { x: r_col2.x + r_col2.w - 16, y: r_col2.y - 2 }, 2.5, 11, false);
        ctx.restore();
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;
    let slide_dur = 1.0;

    // 1. Fade in previous leaderboard final state (7 rows)
    vid.add_transition(['title', 'table', 'existing_rows'], t, fade, { opacity: 1 });
    t += fade;

    // 2. Immediately slide LX2 (Optimized) into #1, shifting existing 7 rows down by 1
    vid.add_transition(['xdp_row'], t, slide_dur, { slide_progress: 1 });
    vid.add_transition(['existing_rows'], t + 0.35, 0.55, { shift_progress: 1 });
    t += slide_dur + 0.8;

    // 3. Red highlight around "3.7M FPS"
    vid.add_transition(['red_hl'], t, fade, { opacity: 1 });
    t += fade + 0.8;

    // 4. Red label + arrow from top right: "Only half of the CPU cores"
    vid.add_transition(['half_cores_callout'], t, fade, { opacity: 1 });
    t += fade + 1.6;

    // 5. Fade out arrow/label and slide red highlight over to "1.7M FPS"
    vid.add_transition(['half_cores_callout'], t, 0.4, { opacity: 0 });
    vid.add_transition(['red_hl'], t, 0.7, { slide1: 1 });
    t += 0.7 + 1.4;

    // 6. Slide red highlight over to "11Gbps"
    vid.add_transition(['red_hl'], t, 0.55, { slide2: 1 });
    t += 0.55 + 2.0;

    vid.set_duration(t);

    return vid;
}

function part15_no_mimo(canvas) {
    let vid = new Timeline();
    vid.set_name("part15_no_mimo");

    vid.add_object('title', { opacity: 0, text: 'MU-MIMO Issues' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y; // 300

    let box_w = 175;
    let full_h = 370;
    let split_h = 160;

    let left_x = body_grid.left_center().x + box_w / 2;   // 117.5
    let right_x = body_grid.right_center().x - box_w / 2; // 842.5
    let router_right = left_x + box_w / 2;                // 205
    let client_left = right_x - box_w / 2;                // 755

    let ant_len = 28;
    let ant_ys = [
        cy - 135, // 165
        cy - 45,  // 255
        cy + 45,  // 345
        cy + 135  // 435
    ];

    function drawAntenna(ctx, base_x, y, dir) {
        let tip_x = base_x + dir * ant_len;
        let tri_base_x = tip_x - dir * 11;
        let tri_half_h = 10;

        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(base_x, y);
        ctx.lineTo(tip_x, y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(tri_base_x, y);
        ctx.lineTo(tip_x, y - tri_half_h);
        ctx.lineTo(tip_x, y + tri_half_h);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    }

    let router_box = new DiagramBox({
        text: 'Router',
        width: box_w,
        height: full_h,
        font_size: 24,
        background_color: '#aaccee',
        position: { x: left_x, y: cy }
    });

    let client1_box = new DiagramBox({
        text: 'Client 1',
        width: box_w,
        height: split_h,
        font_size: 22,
        background_color: '#d9ead3',
        position: { x: right_x, y: cy - 90 }
    });

    let client2_box = new DiagramBox({
        text: 'Client 2',
        width: box_w,
        height: split_h,
        font_size: 22,
        background_color: '#fce5cd',
        position: { x: right_x, y: cy + 90 }
    });

    let client4x4_box = new DiagramBox({
        text: '4x4\nClient',
        width: box_w,
        height: full_h,
        font_size: 24,
        background_color: '#d9ead3',
        position: { x: right_x, y: cy }
    });

    let stream_colors = [
        { fill: '#e53935', stroke: '#7f0000', line: 'rgba(229, 57, 53, 0.22)' }, // Red
        { fill: '#1e88e5', stroke: '#0d47a1', line: 'rgba(30, 136, 229, 0.22)' }, // Blue
        { fill: '#43a047', stroke: '#1b5e20', line: 'rgba(67, 160, 71, 0.22)' },  // Green
        { fill: '#fb8c00', stroke: '#e65100', line: 'rgba(251, 140, 0, 0.22)' }   // Orange
    ];

    let stream_start_x = router_right + ant_len + 2; // 235
    let stream_end_x = client_left - ant_len - 2;    // 725
    let stream_dist = stream_end_x - stream_start_x; // 490
    let pkt_speed = 320; // px/s
    let travel_dur = stream_dist / pkt_speed;        // ~1.53s
    let spawn_interval = 0.28;
    let pkt_r = 6;

    // 1. Router box + 4 antennas
    vid.add_object('router', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        router_box.draw(ctx);
        for (let y of ant_ys) {
            drawAntenna(ctx, router_right, y, 1);
        }
    });

    // 2. Client 1 & Client 2 (2 antennas each)
    vid.add_object('clients_12', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        client1_box.draw(ctx);
        client2_box.draw(ctx);
        for (let y of ant_ys) {
            drawAntenna(ctx, client_left, y, -1);
        }
    });

    // Voice-over aligned timecodes (HH:MM:SS:FF @ 29.97fps)
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 7, 37, 7);
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    const t_switch = edit_tc(1, 7, 57, 16);
    const t_end = edit_tc(1, 8, 4, 6) + 1.0;

    // 3. Alternating 2-antenna packet streams: pair (0,1) -> Client 1, then pair (2,3) -> Client 2, repeating
    const ALT_DUR = t_switch + 0.5;
    const TURN_DUR = 2.1;
    const alt_pkts = [];
    for (let ts = 0; ts < ALT_DUR; ts += spawn_interval) {
        let turn_idx = Math.floor(ts / TURN_DUR);
        let pair = (turn_idx % 2 === 0) ? [0, 1] : [2, 3];
        // Leave a tiny guard gap at the end of each turn so the switch feels crisp
        if ((ts % TURN_DUR) < TURN_DUR - 0.35) {
            for (let lane of pair) {
                alt_pkts.push({ t_spawn: ts, lane });
            }
        }
    }

    vid.add_object('alt_streams', { opacity: 0, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        // Faint dashed guide lines for the currently active pair
        let active_turn = Math.floor(params.elapsed / TURN_DUR);
        let active_pair = (active_turn % 2 === 0) ? [0, 1] : [2, 3];
        ctx.save();
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        for (let lane of active_pair) {
            ctx.strokeStyle = stream_colors[lane].line;
            ctx.beginPath();
            ctx.moveTo(stream_start_x, ant_ys[lane]);
            ctx.lineTo(stream_end_x, ant_ys[lane]);
            ctx.stroke();
        }
        ctx.setLineDash([]);

        // Draw packets in flight
        for (let p of alt_pkts) {
            let dt = params.elapsed - p.t_spawn;
            if (dt < 0 || dt > travel_dur) continue;
            let x = stream_start_x + dt * pkt_speed;
            let y = ant_ys[p.lane];
            let col = stream_colors[p.lane];

            ctx.beginPath();
            ctx.arc(x, y, pkt_r, 0, 2 * Math.PI);
            ctx.fillStyle = col.fill;
            ctx.fill();
            ctx.lineWidth = 1.8;
            ctx.strokeStyle = col.stroke;
            ctx.stroke();
        }
        ctx.restore();
    });

    // 4. 4x4 Client box (4 antennas)
    vid.add_object('client_4x4', { opacity: 0 }, (ctx, params) => {
        ctx.lineWidth = 2;
        client4x4_box.draw(ctx);
        for (let y of ant_ys) {
            drawAntenna(ctx, client_left, y, -1);
        }
    });

    // 5. 4 parallel streams from Router -> 4x4 Client
    const t_4x4_start = t_switch + 0.45;
    const PARALLEL_DUR = Math.max(1.0, t_end - t_4x4_start);
    const par_pkts = [];
    for (let ts = 0; ts < PARALLEL_DUR; ts += spawn_interval) {
        for (let lane = 0; lane < 4; lane++) {
            par_pkts.push({ t_spawn: ts, lane });
        }
    }

    vid.add_object('streams_4x4', { opacity: 0, elapsed: 0 }, (ctx, params) => {
        if (params.elapsed <= 0) return;

        ctx.save();
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        for (let lane = 0; lane < 4; lane++) {
            ctx.strokeStyle = stream_colors[lane].line;
            ctx.beginPath();
            ctx.moveTo(stream_start_x, ant_ys[lane]);
            ctx.lineTo(stream_end_x, ant_ys[lane]);
            ctx.stroke();
        }
        ctx.setLineDash([]);

        for (let p of par_pkts) {
            let dt = params.elapsed - p.t_spawn;
            if (dt < 0 || dt > travel_dur) continue;
            let x = stream_start_x + dt * pkt_speed;
            let y = ant_ys[p.lane];
            let col = stream_colors[p.lane];

            ctx.beginPath();
            ctx.arc(x, y, pkt_r, 0, 2 * Math.PI);
            ctx.fillStyle = col.fill;
            ctx.fill();
            ctx.lineWidth = 1.8;
            ctx.strokeStyle = col.stroke;
            ctx.stroke();
        }
        ctx.restore();
    });

    // Timeline orchestration
    let fade = 0.4;

    // 1. 01:07:37:07 : Fade in title, Router (4 antennas), Client 1 & Client 2 (2 antennas each), and alternating streams
    vid.add_transition(['title', 'router', 'clients_12', 'alt_streams'], 0, fade, { opacity: 1 });
    vid.add_transition(['alt_streams'], 0, ALT_DUR, { elapsed: ALT_DUR });

    // 2. 01:07:57:16 : Switch to 4x4 Client and 4 parallel streams
    vid.add_transition(['clients_12', 'alt_streams'], t_switch, fade, { opacity: 0 });
    vid.add_transition(['client_4x4', 'streams_4x4'], t_4x4_start, fade, { opacity: 1 });
    vid.add_transition(['streams_4x4'], t_4x4_start, PARALLEL_DUR, { elapsed: PARALLEL_DUR });

    vid.set_duration(t_end);

    return vid;
}

function part16_traffic_prioritization(canvas) {
    let vid = new Timeline();
    vid.set_name("part16_traffic_prioritization");

    // 29.97fps voiceover timecodes
    const EDIT_FPS = 29.97;
    const tc_frames = (h, m, s, f) => ((h * 3600 + m * 60 + s) * 30) + f;
    const t0_frames = tc_frames(1, 0, 19, 28);
    const edit_tc = (h, m, s, f) => (tc_frames(h, m, s, f) - t0_frames) / EDIT_FPS;

    const t_start       = edit_tc(1, 0, 19, 28);
    const t_clients     = edit_tc(1, 0, 24,  5);
    const t_inet        = edit_tc(1, 0, 28, 29);
    const t_blue        = edit_tc(1, 0, 33, 18);
    const t_red         = edit_tc(1, 0, 36,  4);
    const t_race        = edit_tc(1, 0, 41, 25);
    const t_delayed     = edit_tc(1, 0, 48, 23);
    const t_reset       = edit_tc(1, 1,  6, 25);
    const t_rqueues     = edit_tc(1, 1,  9, 11);
    const t_enqueue     = edit_tc(1, 1, 11, 14);
    const t_hp_drain    = edit_tc(1, 1, 16, 25);
    const t_lp_drain    = edit_tc(1, 1, 21, 26);
    const t_moves_done  = edit_tc(1, 1, 26, 24);
    const t_new_setup   = edit_tc(1, 1, 41, 18);
    const t_cont_start  = edit_tc(1, 1, 45,  4);
    const t_how_fast    = edit_tc(1, 1, 48, 16);
    const t_which_imp   = edit_tc(1, 1, 59,  4);
    const t_fade_labels = edit_tc(1, 2,  2, 21);
    const t_tags_on     = edit_tc(1, 2,  6, 13);
    const t_pause1      = edit_tc(1, 2, 20,  6);
    const t_resume1     = edit_tc(1, 2, 40, 16);
    const t_pause2      = edit_tc(1, 2, 56, 13);
    const t_resume2     = edit_tc(1, 3,  8, 14);
    const t_tags_off    = edit_tc(1, 3,  9, 29);
    const t_windows     = edit_tc(1, 3, 13, 21);
    const t_end         = edit_tc(1, 3, 27,  2);

    const sim_s1 = t_pause1 - t_cont_start;
    const sim_s2 = sim_s1 + (t_pause2 - t_resume1);
    const sim_s3 = sim_s2 + (t_end - t_resume2);

    vid.add_object('title', { opacity: 0, text: 'Traffic Prioritization' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    let body_grid = slide_body_grid(canvas);
    let cy = body_grid.center().y; // 300

    // Left client boxes: Video Call (top) & File Download (bottom)
    let client_w = 180;
    let client_h = 136;
    let client_x = 120;
    let client_right = client_x + client_w / 2; // 210
    let vc_y = 210;
    let fd_y = 390;

    let vc_box = new DiagramBox({
        text: 'Video Call',
        width: client_w,
        height: client_h,
        font_size: 20,
        background_color: '#f4cccc',
        stroke_color: '#b71c1c',
        position: { x: client_x, y: vc_y },
        text_offset: { x: 0, y: -44 }
    });

    let fd_box = new DiagramBox({
        text: 'File Download',
        width: client_w,
        height: client_h,
        font_size: 20,
        background_color: '#bbdefb',
        stroke_color: '#1565c0',
        position: { x: client_x, y: fd_y },
        text_offset: { x: 0, y: -44 }
    });

    // Middle Router box (wide enough for two 12-entry queues; thins to 160px after queues fade out)
    let router_w = 340;
    let router_w1 = 160;
    let router_h = 316;
    let router_x = 465;
    let router_left = router_x - router_w / 2;    // 295
    let router_right = router_x + router_w / 2;   // 635
    let router_left1 = router_x - router_w1 / 2;  // 385
    let router_right1 = router_x + router_w1 / 2; // 545

    let router_box = new DiagramBox({
        text: 'Router',
        width: router_w,
        height: router_h,
        font_size: 22,
        background_color: '#e0e0e0',
        position: { x: router_x, y: cy },
        text_offset: { x: 0, y: -132 }
    });

    // Router 12-entry queues (cell 11 = rightmost = first out)
    const RQ_CELLS = 12;
    let rq_cell_w = 24;
    let rq_cell_h = 26;
    let rq_w = RQ_CELLS * rq_cell_w; // 288
    let rq_x = router_x - rq_w / 2;  // 321
    let hp_q_y = 242;
    let hp_cy = hp_q_y + rq_cell_h / 2; // 255
    let lp_q_y = 342;
    let lp_cy = lp_q_y + rq_cell_h / 2; // 355
    let rq_cell_x = (k) => rq_x + (k + 0.5) * rq_cell_w;

    // Right Internet vertical queue (10 slots; slot 0 = bottom = first in)
    const IQ_SLOTS = 10;
    let iq_w = 46;
    let iq_cell_h = 34;
    let iq_h = IQ_SLOTS * iq_cell_h; // 340
    let iq_cx = 825;
    let iq_x = iq_cx - iq_w / 2;     // 802
    let iq_y = 140;                  // 140..480
    let iq_slot_y = (s) => iq_y + (IQ_SLOTS - 0.5 - s) * iq_cell_h;

    let pkt_r = 8;

    function drawPkt(ctx, x, y, is_red) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, pkt_r, 0, 2 * Math.PI);
        ctx.fillStyle = is_red ? '#e53935' : '#1e88e5';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = is_red ? '#7f0000' : '#0d47a1';
        ctx.stroke();
        ctx.restore();
    }

    function drawHorizQueue(ctx, x, y, cells, cw, ch) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1.5;
        ctx.fillRect(x, y, cells * cw, ch);
        ctx.strokeRect(x, y, cells * cw, ch);
        ctx.beginPath();
        for (let i = 1; i < cells; i++) {
            let cx = x + i * cw;
            ctx.moveTo(cx, y);
            ctx.lineTo(cx, y + ch);
        }
        ctx.stroke();
        ctx.restore();
    }

    // 1. Router box in middle (thins horizontally when queues fade out)
    vid.add_object('router', { opacity: 0, thin: 0 }, (ctx, params) => {
        router_box._width = lerp(router_w, router_w1, easeOutCubic(params.thin));
        ctx.lineWidth = 2;
        router_box.draw(ctx);
    });

    // 2. Client boxes (Video Call & File Download) + wires to Router
    vid.add_object('clients', { opacity: 0, thin: 0 }, (ctx, params) => {
        let cur_r_left = lerp(router_left, router_left1, easeOutCubic(params.thin));
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: client_right, y: vc_y }, { x: cur_r_left, y: vc_y }]], 1.0);
        drawSequentialChains(ctx, [[{ x: client_right, y: fd_y }, { x: cur_r_left, y: fd_y }]], 1.0);
        ctx.restore();

        ctx.lineWidth = 2;
        vc_box.draw(ctx);
        fd_box.draw(ctx);
    });

    // 3. Internet vertical queue (10 slots) + label + wire from Router
    vid.add_object('internet', { opacity: 0, thin: 0 }, (ctx, params) => {
        let cur_r_right = lerp(router_right, router_right1, easeOutCubic(params.thin));
        ctx.save();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2.5;
        drawSequentialChains(ctx, [[{ x: cur_r_right, y: cy }, { x: iq_x, y: cy }]], 1.0);

        ctx.fillStyle = '#000000';
        ctx.font = 'bold 20px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Internet', iq_cx, iq_y - 20);

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1.8;
        ctx.fillRect(iq_x, iq_y, iq_w, iq_h);
        ctx.strokeRect(iq_x, iq_y, iq_w, iq_h);

        ctx.beginPath();
        for (let i = 1; i < IQ_SLOTS; i++) {
            let ry = iq_y + i * iq_cell_h;
            ctx.moveTo(iq_x, ry);
            ctx.lineTo(iq_x + iq_w, ry);
        }
        ctx.stroke();
        ctx.restore();
    });

    // 4. Two 12-entry priority queues inside Router ("High Priority" & "Low Priority")
    vid.add_object('router_queues', { opacity: 0 }, (ctx, params) => {
        ctx.save();
        ctx.fillStyle = '#222222';
        ctx.font = 'bold 15px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('High Priority', router_x, hp_q_y - 14);
        ctx.fillText('Low Priority', router_x, lp_q_y - 14);
        ctx.restore();

        drawHorizQueue(ctx, rq_x, hp_q_y, RQ_CELLS, rq_cell_w, rq_cell_h);
        drawHorizQueue(ctx, rq_x, lp_q_y, RQ_CELLS, rq_cell_w, rq_cell_h);
    });

    // Home positions inside File Download (12 blue: 2 rows x 6 cols) and Video Call (4 red: 1 row x 4 cols)
    const blue_home = [];
    for (let i = 0; i < 12; i++) {
        let row = Math.floor(i / 6);
        let col = i % 6;
        // Put index 0 on the right so it naturally leads out first
        let x = client_x + (2.5 - col) * 24;
        let y = (fd_y + 10) + row * 26;
        blue_home.push({ x, y });
    }

    const red_home = [];
    for (let i = 0; i < 4; i++) {
        let x = client_x + (1.5 - i) * 28;
        let y = vc_y + 18;
        red_home.push({ x, y });
    }

    // Stuck positions in Router during Beat 6 (no prioritization race)
    const blue_stuck = [
        { x: router_x + 48, y: lp_cy },
        { x: router_x + 20, y: lp_cy }
    ];
    const red_stuck = [
        { x: router_x + 36, y: hp_cy },
        { x: router_x + 12, y: hp_cy },
        { x: router_x - 12, y: hp_cy },
        { x: router_x - 36, y: hp_cy }
    ];

    // Helper: compute path from Router queue rightmost cell -> wire -> Internet slot s
    function makeQueueToInetPath(from_y, slot_s) {
        return [
            { x: rq_cell_x(RQ_CELLS - 1), y: from_y },
            { x: router_right, y: cy },
            { x: iq_cx, y: cy },
            { x: iq_cx, y: iq_slot_y(slot_s) }
        ];
    }

    // Precompute race paths (Beat 6)
    const blue_race_paths = [];
    for (let i = 0; i < 12; i++) {
        let pts = i < 10
            ? [blue_home[i], { x: router_left, y: fd_y }, { x: router_x, y: cy }, { x: iq_cx, y: cy }, { x: iq_cx, y: iq_slot_y(i) }]
            : [blue_home[i], { x: router_left, y: fd_y }, blue_stuck[i - 10]];
        blue_race_paths.push({ pts, len: pathLength(pts) });
    }

    const red_race_paths = [];
    for (let i = 0; i < 4; i++) {
        let pts = [red_home[i], { x: router_left, y: vc_y }, red_stuck[i]];
        red_race_paths.push({ pts, len: pathLength(pts) });
    }

    // Helper: compute current visual cell index for a packet still in a horizontal queue
    // Always uses step_size = 1 / total_steps so every packet shifts in exact lockstep as earlier packets depart
    function getShiftedCell(init_cell, drain_progress, num_shifts, total_steps) {
        let cell = init_cell;
        let step_size = 1 / total_steps;
        for (let k = 0; k < num_shifts; k++) {
            let step_t = k * step_size;
            let shift_p = Math.max(0, Math.min(1, (drain_progress - step_t) / (step_size * 0.45)));
            cell += easeOutCubic(shift_p);
        }
        return cell;
    }

    // 5. All 16 packets (12 blue + 4 red) orchestrated smoothly across all phases
    vid.add_object('packets', {
        opacity: 1,
        blue_opacity: 0,
        red_opacity: 0,
        race: 0,
        reset: 0,
        enqueue: 0,
        hp_drain: 0,
        lp_drain: 0
    }, (ctx, params) => {
        // Draw 12 Blue (File Download) packets
        if (params.blue_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.blue_opacity;
            for (let i = 0; i < 12; i++) {
                let pos = blue_home[i];

                if (params.lp_drain > 0) {
                    let num_lp = 6;
                    let step_size = 1 / num_lp;
                    if (i < num_lp) {
                        let leave_t = i * step_size;
                        if (params.lp_drain < leave_t) {
                            // Shift right in exact lockstep with all other LP packets before its turn to leave
                            let cur_cell = getShiftedCell(11 - i, params.lp_drain, i, num_lp);
                            pos = { x: rq_cell_x(cur_cell), y: lp_cy };
                        } else {
                            let fly_p = Math.min(1, (params.lp_drain - leave_t) / (step_size * 0.95));
                            let path = makeQueueToInetPath(lp_cy, 4 + i);
                            pos = getPointAlongPath(path, easeOutCubic(fly_p) * pathLength(path));
                        }
                    } else {
                        // Remaining 6 blue packets shift right by 1 cell each time a blue packet leaves
                        let cur_cell = getShiftedCell(11 - i, params.lp_drain, num_lp, num_lp);
                        pos = { x: rq_cell_x(cur_cell), y: lp_cy };
                    }
                } else if (params.enqueue > 0) {
                    let stagger = i * 0.035;
                    let p = Math.max(0, Math.min(1, (params.enqueue - stagger) / (1 - 11 * 0.035)));
                    let pts = [blue_home[i], { x: router_left, y: fd_y }, { x: rq_cell_x(11 - i), y: lp_cy }];
                    pos = getPointAlongPath(pts, easeOutCubic(p) * pathLength(pts));
                } else if (params.reset > 0) {
                    let race_end = blue_race_paths[i].pts[blue_race_paths[i].pts.length - 1];
                    let r = easeOutCubic(params.reset);
                    pos = { x: lerp(race_end.x, blue_home[i].x, r), y: lerp(race_end.y, blue_home[i].y, r) };
                } else if (params.race > 0) {
                    let stagger = i * 0.035;
                    let p = Math.max(0, Math.min(1, (params.race - stagger) / (1 - 11 * 0.035)));
                    pos = getPointAlongPath(blue_race_paths[i].pts, easeOutCubic(p) * blue_race_paths[i].len);
                }

                drawPkt(ctx, pos.x, pos.y, false);
            }
            ctx.restore();
        }

        // Draw 4 Red (Video Call) packets
        if (params.red_opacity > 0) {
            ctx.save();
            ctx.globalAlpha *= params.red_opacity;
            for (let i = 0; i < 4; i++) {
                let pos = red_home[i];

                if (params.hp_drain > 0) {
                    let num_hp = 4;
                    let step_size = 1 / num_hp;
                    let leave_t = i * step_size;
                    if (params.hp_drain < leave_t) {
                        // Shift right in exact lockstep with all other HP packets as earlier red packets leave
                        let cur_cell = getShiftedCell(11 - i, params.hp_drain, i, num_hp);
                        pos = { x: rq_cell_x(cur_cell), y: hp_cy };
                    } else {
                        let fly_p = Math.min(1, (params.hp_drain - leave_t) / (step_size * 0.95));
                        let path = makeQueueToInetPath(hp_cy, i);
                        pos = getPointAlongPath(path, easeOutCubic(fly_p) * pathLength(path));
                    }
                } else if (params.enqueue > 0) {
                    let stagger = i * 0.06;
                    let p = Math.max(0, Math.min(1, (params.enqueue - stagger) / (1 - 3 * 0.06)));
                    let pts = [red_home[i], { x: router_left, y: vc_y }, { x: rq_cell_x(11 - i), y: hp_cy }];
                    pos = getPointAlongPath(pts, easeOutCubic(p) * pathLength(pts));
                } else if (params.reset > 0) {
                    let race_end = red_stuck[i];
                    let r = easeOutCubic(params.reset);
                    pos = { x: lerp(race_end.x, red_home[i].x, r), y: lerp(race_end.y, red_home[i].y, r) };
                } else if (params.race > 0) {
                    // Start at the exact same time as blue packets, but travel slower so blue fills Internet first
                    let stagger = i * 0.05;
                    let p = Math.max(0, Math.min(1, (params.race - stagger) / (1 - 3 * 0.05)));
                    pos = getPointAlongPath(red_race_paths[i].pts, easeOutCubic(p) * red_race_paths[i].len);
                }

                drawPkt(ctx, pos.x, pos.y, true);
            }
            ctx.restore();
        }
    });

    // 6. Purple dashed outline + "Delayed" label pointing to the 4 stuck red packets in Router
    vid.add_object('delayed_callout', { opacity: 0 }, (ctx, params) => {
        let rx = router_x - 52;
        let ry = hp_cy - 18;
        let rw = 104;
        let rh = 36;

        ctx.save();
        ctx.strokeStyle = '#7b1fa2';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);

        let lx = 710;
        let ly = 200;
        ctx.fillStyle = '#7b1fa2';
        ctx.font = 'bold 20px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Delayed', lx, ly);

        drawArrowPos(ctx, { x: lx - 48, y: ly + 10 }, { x: rx + rw + 4, y: ry + rh / 2 - 4 }, 2.5, 11, false);
        ctx.restore();
    });

    // 7. Continuous casual traffic flow (Video Call slow red + File Download 3x faster blue -> Router -> Internet -> drains out right)
    const QOS_SIM_FPS = 120;
    const QOS_SIM_DUR = sim_s3 + 0.5;
    const qos_frames = (() => {
        let dt = 1 / QOS_SIM_FPS;
        let total_steps = Math.ceil(QOS_SIM_DUR * QOS_SIM_FPS) + 2;
        let frames = [];

        let packets = [];
        let inet_slots = []; // ordered bottom (idx 0 -> slot 0) to top (idx 9 -> slot 9)
        let last_red_t = -0.6;
        let last_blue_t = -0.3;
        let last_drain_t = 2.0; // allow Internet queue to fill partway first, then drain steadily

        let red_in_path = [
            { x: client_right, y: vc_y },
            { x: router_left1, y: vc_y },
            { x: router_x, y: cy },
            { x: iq_cx, y: cy }
        ];
        let red_in_len = pathLength(red_in_path);

        let blue_in_path = [
            { x: client_right, y: fd_y },
            { x: router_left1, y: fd_y },
            { x: router_x, y: cy },
            { x: iq_cx, y: cy }
        ];
        let blue_in_len = pathLength(blue_in_path);

        for (let step = 0; step <= total_steps; step++) {
            let st = step * dt;

            // Video Call (red) at slow rate
            if (st - last_red_t >= 1.65) {
                packets.push({ state: 'inbound', is_red: true, dist: 0, x: client_right, y: vc_y });
                last_red_t = st;
            }

            // File Download (blue) at 3x faster rate
            if (st - last_blue_t >= 0.185) {
                packets.push({ state: 'inbound', is_red: false, dist: 0, x: client_right, y: fd_y });
                last_blue_t = st;
            }

            // Drain Internet queue from the bottom slot just fast enough so it stays mostly full without overflowing
            let drain_interval = inet_slots.length >= 9 ? 0.14 : 0.168;
            if (st - last_drain_t >= drain_interval && inet_slots.length > 0 && Math.abs(inet_slots[0].y - iq_slot_y(0)) < 2) {
                let out_pkt = inet_slots.shift();
                out_pkt.state = 'outbound';
                last_drain_t = st;
            }

            for (let pkt of packets) {
                if (pkt.state === 'inbound') {
                    let path = pkt.is_red ? red_in_path : blue_in_path;
                    let len = pkt.is_red ? red_in_len : blue_in_len;
                    pkt.dist += 300 * dt;
                    if (pkt.dist >= len) {
                        pkt.x = iq_cx;
                        pkt.y = cy;
                        if (inet_slots.length < IQ_SLOTS) {
                            pkt.state = 'queued';
                            inet_slots.push(pkt);
                        } else {
                            pkt.state = 'done';
                        }
                    } else {
                        let pos = getPointAlongPath(path, pkt.dist);
                        pkt.x = pos.x;
                        pkt.y = pos.y;
                    }
                } else if (pkt.state === 'queued') {
                    let idx = inet_slots.indexOf(pkt);
                    let target_y = iq_slot_y(idx);
                    let dy = target_y - pkt.y;
                    let max_step = 480 * dt;
                    pkt.x = iq_cx;
                    pkt.y = Math.abs(dy) <= max_step ? target_y : pkt.y + Math.sign(dy) * max_step;
                } else if (pkt.state === 'outbound') {
                    pkt.x += 340 * dt;
                    pkt.y = iq_slot_y(0);
                    if (pkt.x > canvas.width + 24) {
                        pkt.state = 'done';
                    }
                }
            }

            packets = packets.filter(p => p.state !== 'done');
            frames.push(packets.map(p => ({ x: p.x, y: p.y, is_red: p.is_red, show_tag: p.state === 'inbound' })));
        }
        return frames;
    })();

    vid.add_object('qos_sim', { opacity: 0, sim_t: 0, tag_opacity: 0 }, (ctx, params) => {
        if (params.sim_t <= 0) return;
        let idx = Math.max(0, Math.min(qos_frames.length - 1, Math.round(params.sim_t * QOS_SIM_FPS)));
        for (let p of qos_frames[idx]) {
            drawPkt(ctx, p.x, p.y, p.is_red);
            if (params.tag_opacity > 0 && p.show_tag) {
                ctx.save();
                ctx.globalAlpha *= params.tag_opacity;
                let tag = p.is_red ? 'High' : 'Low';
                ctx.font = 'bold 20px "Noto Sans"';
                let tw = ctx.measureText(tag).width + 10;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
                ctx.fillRect(p.x - tw / 2, p.y - 38, tw, 24);
                ctx.fillStyle = p.is_red ? '#c62828' : '#1565c0';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(tag, p.x, p.y - 26);
                ctx.restore();
            }
        }
    });

    // 8. Purple dashed outline + "How Fast?" callout pointing to Internet queue
    vid.add_object('how_fast_callout', { opacity: 0 }, (ctx, params) => {
        let pad = 6;
        let rx = iq_x - pad;
        let ry = iq_y - pad;
        let rw = iq_w + 2 * pad;
        let rh = iq_h + 2 * pad;

        ctx.save();
        ctx.strokeStyle = '#7b1fa2';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);

        let lx = 708;
        let ly = 186;
        ctx.fillStyle = '#7b1fa2';
        ctx.font = 'bold 20px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('How Fast?', lx, ly);

        drawArrowPos(ctx, { x: lx + 52, y: ly + 6 }, { x: rx - 4, y: ry + 66 }, 2.5, 11, false);
        ctx.restore();
    });

    // 9. Purple "Which is more important?" label between the two client-to-router wires pointing to both wires
    vid.add_object('which_important_callout', { opacity: 0 }, (ctx, params) => {
        let mx = (client_right + router_left1) / 2; // 297.5
        ctx.save();
        ctx.fillStyle = '#7b1fa2';
        ctx.strokeStyle = '#7b1fa2';
        ctx.font = 'bold 18px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Which is more', mx, cy - 10);
        ctx.fillText('important?', mx, cy + 11);

        drawArrowPos(ctx, { x: mx, y: cy - 26 }, { x: mx, y: vc_y + 8 }, 2.5, 10, false);
        drawArrowPos(ctx, { x: mx, y: cy + 26 }, { x: mx, y: fd_y - 8 }, 2.5, 10, false);
        ctx.restore();
    });

    // 10. Purple measurement windows around the end of each client-to-router wire ("1Mbps" & "100Mbps")
    vid.add_object('rate_windows', { opacity: 0 }, (ctx, params) => {
        let wx = 290;
        let ww = 80;
        let wh = 36;
        let wcx = wx + ww / 2; // 330

        ctx.save();
        ctx.fillStyle = 'rgba(123, 31, 162, 0.08)';
        ctx.strokeStyle = '#7b1fa2';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);

        // Top window (Video Call)
        ctx.fillRect(wx, vc_y - wh / 2, ww, wh);
        ctx.strokeRect(wx, vc_y - wh / 2, ww, wh);

        // Bottom window (File Download)
        ctx.fillRect(wx, fd_y - wh / 2, ww, wh);
        ctx.strokeRect(wx, fd_y - wh / 2, ww, wh);
        ctx.setLineDash([]);

        ctx.fillStyle = '#7b1fa2';
        ctx.font = 'bold 18px "Noto Sans"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('1Mbps', wcx, vc_y - wh / 2 - 14);
        ctx.fillText('100Mbps', wcx, fd_y - wh / 2 - 14);
        ctx.restore();
    });

    // Timeline orchestration (retimed to 29.97fps voiceover timecodes)
    let fade = 0.5;

    // 1. 01:00:19:28 : Start — fade in title and Router box
    vid.add_transition(['title', 'router'], t_start, fade, { opacity: 1 });

    // 2. 01:00:24:05 : Fade in Video Call & File Download boxes + wires
    vid.add_transition(['clients'], t_clients, fade, { opacity: 1 });

    // 3. 01:00:28:29 : Fade in Internet 10-slot vertical queue + wire
    vid.add_transition(['internet'], t_inet, fade, { opacity: 1 });

    // 4. 01:00:33:18 : Fade in 12 blue File Download packets
    vid.add_transition(['packets'], t_blue, fade, { blue_opacity: 1 });

    // 5. 01:00:36:04 : Fade in 4 red Video Call packets
    vid.add_transition(['packets'], t_red, fade, { red_opacity: 1 });

    // 6. 01:00:41:25 : Start race (10 blue fill Internet; 2 blue + 4 red stuck in Router)
    vid.add_transition(['packets'], t_race, 3.0, { race: 1 });

    // 7. 01:00:48:23 : Show "Delayed" callout on stuck red packets
    vid.add_transition(['delayed_callout'], t_delayed, fade, { opacity: 1 });

    // 8. 01:01:06:25 : Fade out "Delayed" label and reset packets back to client boxes
    vid.add_transition(['delayed_callout'], t_reset, 0.4, { opacity: 0 });
    vid.add_transition(['packets'], t_reset, 1.2, { reset: 1 });

    // 9. 01:01:09:11 : Fade in High Priority & Low Priority 12-entry queues inside Router
    vid.add_transition(['router_queues'], t_rqueues, fade, { opacity: 1 });

    // 10. 01:01:11:14 : Move all packets into their priority queues
    vid.add_transition(['packets'], t_enqueue, 1.8, { enqueue: 1 });

    // 11. 01:01:16:25 : Drain all 4 red High Priority packets -> Internet (bottom 4 slots)
    vid.add_transition(['packets'], t_hp_drain, Math.min(3.5, t_lp_drain - t_hp_drain - 0.3), { hp_drain: 1 });

    // 12. 01:01:21:26 -> 01:01:26:24 : Drain 6 blue Low Priority packets -> Internet (remaining 6 slots)
    vid.add_transition(['packets'], t_lp_drain, t_moves_done - t_lp_drain, { lp_drain: 1 });

    // 13. 01:01:41:18 : Fade out old packets & router queues while thinning Router horizontally
    vid.add_transition(['packets', 'router_queues'], t_new_setup, fade, { opacity: 0 });
    vid.add_transition(['router', 'clients', 'internet'], t_new_setup, 0.7, { thin: 1 });

    // 14. 01:01:45:04 : Start continuous packet traffic (with two temporary pauses)
    vid.add_transition(['qos_sim'], t_cont_start, 0.2, { opacity: 1 });
    vid.add_transition(['qos_sim'], t_cont_start, t_pause1 - t_cont_start, { sim_t: sim_s1 });
    vid.add_transition(['qos_sim'], t_resume1, t_pause2 - t_resume1, { sim_t: sim_s2 });
    vid.add_transition(['qos_sim'], t_resume2, t_end - t_resume2, { sim_t: sim_s3 });

    // 15. 01:01:48:16 : Add "How Fast?" Internet speed label
    vid.add_transition(['how_fast_callout'], t_how_fast, fade, { opacity: 1 });

    // 16. 01:01:59:04 : Add "Which is more important?" label
    vid.add_transition(['which_important_callout'], t_which_imp, fade, { opacity: 1 });

    // 17. 01:02:02:21 : Fade out both purple labels
    vid.add_transition(['how_fast_callout', 'which_important_callout'], t_fade_labels, fade, { opacity: 0 });

    // 18. 01:02:06:13 : Add "High" / "Low" priority tags on packets
    vid.add_transition(['qos_sim'], t_tags_on, fade, { tag_opacity: 1 });

    // 19. 01:03:09:29 : Hide packet priority tags
    vid.add_transition(['qos_sim'], t_tags_off, fade, { tag_opacity: 0 });

    // 20. 01:03:13:21 : Show dashed purple rate measurement windows ("1Mbps" / "100Mbps")
    vid.add_transition(['rate_windows'], t_windows, fade, { opacity: 1 });

    vid.set_duration(t_end);

    return vid;
}

function part16_leaderboard_acer_update(canvas) {
    let vid = new Timeline();
    vid.set_name("part16_leaderboard_acer_update");

    let body_grid = slide_body_grid(canvas);
    let layout = createLeaderboardLayout(body_grid, 8);
    let row0_y = layout.table_y + layout.header_h;

    // Rows #1, #2 and #6..#8 stay stationary
    let stationary_rows = [
        { idx: 0, vals: ['LX2 (Optimized)', '3.7M FPS', '50Gbps', '1.7M FPS', '11Gbps', '12us'] },
        { idx: 1, vals: ['LX2 (Linux)', '1.1M FPS', '40Gbps', '440K FPS', '8.4Gbps', '23us'] },
        { idx: 5, vals: ['Raspberry Pi 5', '140K FPS', '1.5Gbps', '270K FPS', '1Gbps', '110us'] },
        { idx: 6, vals: ['Google WiFi', '82K FPS', '1Gbps', '55K FPS', '660Mbps', '120us'] },
        { idx: 7, vals: ['LX2 (AF_PACKET)', '27K FPS', '1.4Gbps', '-', '-', '-'] }
    ];

    // Rows #4 and #5 shift up by 1 row to #3 and #4 as Acer W6x slides from #3 -> #5
    let shifting_rows = [
        { idx: 3, vals: ['ZimaBoard 2', '1.1M FPS', '5Gbps', '600K FPS', '1Gbps', '260us'] },
        { idx: 4, vals: ['Old Computer', '1.6M FPS', '20Gbps', '43K FPS', '56Mbps', '360us'] }
    ];

    function formatFPS(val) {
        if (val >= 1000000) {
            let m = Math.round((val / 1000000) * 10) / 10;
            return (Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1)) + 'M FPS';
        }
        return Math.round(val / 1000) + 'K FPS';
    }

    function formatGbps(val) {
        let g = Math.round(val * 10) / 10;
        return (Number.isInteger(g) ? g.toFixed(0) : g.toFixed(1)) + 'Gbps';
    }

    vid.add_object('title', { opacity: 0, text: 'Leaderboard' }, (ctx, params) => {
        draw_title(ctx, params.text);
    });

    vid.add_object('table', { opacity: 0 }, (ctx, params) => {
        drawLeaderboardBase(ctx, layout);
    });

    // Stationary rows (#1, #2, #6, #7, #8)
    vid.add_object('top_rows', { opacity: 0 }, (ctx, params) => {
        for (let row of stationary_rows) {
            drawLeaderboardRow(ctx, layout, row0_y + row.idx * layout.row_h, row.vals);
        }
    });

    // Rows #4 and #5 shifting up by 1 row into #3 and #4
    vid.add_object('lower_rows', { opacity: 0, shift_progress: 0 }, (ctx, params) => {
        let dy = -easeOutCubic(params.shift_progress) * layout.row_h;
        for (let row of shifting_rows) {
            drawLeaderboardRow(ctx, layout, row0_y + row.idx * layout.row_h + dy, row.vals);
        }
    });

    // Acer W6x row: turns black, slides from #3 (idx 2) -> #5 (idx 4), and animates its numbers simultaneously
    vid.add_object('acer_row', { opacity: 0, black: 0, slide: 0, num_p: 0 }, (ctx, params) => {
        let b = easeOutCubic(params.black);
        let s = easeOutCubic(params.slide);
        let np = easeOutCubic(params.num_p);

        let y = row0_y + lerp(2, 4, s) * layout.row_h;

        let wired_fps = lerp(3000000, 235000, np);
        let wired_gbps = lerp(5.0, 1.9, np);
        let wifi_fps = lerp(1000000, 300000, np);
        let wifi_gbps = lerp(1.2, 1.2, np);
        let latency_us = Math.round(lerp(7, 170, np));

        let vals = [
            'Acer W6x',
            formatFPS(wired_fps),
            formatGbps(wired_gbps),
            formatFPS(wifi_fps),
            formatGbps(wifi_gbps),
            `${latency_us}us`
        ];

        let bg_v = Math.round(lerp(255, 0, b));
        let fg_v = Math.round(lerp(0, 255, b));
        let style = {
            bg: `rgb(${bg_v}, ${bg_v}, ${bg_v})`,
            fg: `rgb(${fg_v}, ${fg_v}, ${fg_v})`,
            group_div: b > 0.5 ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.2)',
            sub_div: b > 0.5 ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.1)',
            border: b > 0.5 ? '#000000' : '#cccccc'
        };

        drawLeaderboardRow(ctx, layout, y, vals, style);
    });

    // Timeline orchestration
    let t = 0;
    let fade = 0.5;
    let anim_dur = 1.6;

    // 1. Fade in old leaderboard
    vid.add_transition(['title', 'table', 'top_rows', 'lower_rows', 'acer_row'], t, fade, { opacity: 1 });
    t += fade;

    // 2. Immediately turn Acer W6x black, slide it down to #8 while rows #4..#8 move up, and animate its numbers
    vid.add_transition(['acer_row'], t, 0.3, { black: 1 });
    vid.add_transition(['acer_row'], t, anim_dur, { slide: 1, num_p: 1 });
    vid.add_transition(['lower_rows'], t + 0.15, anim_dur * 0.65, { shift_progress: 1 });
    t += anim_dur + 2.0;

    vid.set_duration(t);

    return vid;
}
