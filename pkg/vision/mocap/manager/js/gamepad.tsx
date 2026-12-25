

/// Waits for some arbitrary button on a gamepad to be pressed (only triggers once on press down and does not re-trigger until the button is released and re-pressed)
export class GamepadPressWatcher {

    _callback: any;
    _running: boolean = true;
    _last_pressed_down = {};

    constructor(callback) {
        this._callback = callback;

        requestAnimationFrame(this._poll);

        // window.addEventListener("gamepadconnected", (e) => {
        //     console.log('Connect!');
        // });
    }

    stop() {
        this._running = false;
    }

    _poll = () => {
        if (!this._running) {
            return;
        }

        let pressed_down = {};

        let newly_pressed = [];

        navigator.getGamepads().map((gp) => {
            if (!gp) {
                return;
            }

            let gp_id = gp.id;

            gp.buttons.map((btn, btn_index) => {
                if (!btn.pressed && btn.value == 0) {
                    return;
                }

                let btn_id = gp_id + ':' + btn_index;
                if (!this._last_pressed_down[btn_id]) {
                    newly_pressed.push(btn_id);
                }

                pressed_down[btn_id] = true;
            });
        });

        this._last_pressed_down = pressed_down;

        if (newly_pressed.length > 0) {
            console.log('PRESS', newly_pressed);

            this._callback();
        }

        requestAnimationFrame(this._poll)
    }

}