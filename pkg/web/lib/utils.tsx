

export function shallow_copy<T extends object>(object: T): T {
    let out = {};
    Object.assign(out, object);
    return out as T;
}

export function deep_copy<T extends object>(object: T): T {
    return JSON.parse(JSON.stringify(object));
}

// For building Array.sort comparison functions.
export function compare_values(a: any, b: any): number {
    if (a < b) {
        return -1;
    }

    if (b > a) {
        return 1;
    }

    return 0;
}

export function extend(base: any, diff: any): any {
    let v = shallow_copy(base);
    Object.assign(v, diff);
    return v;
}

export function merge(base: any, diff: any): any {
    let v = deep_copy(base);

    function is_object(v) {
        return typeof (v) === 'object' && !(v instanceof Array);
    }

    Object.keys(diff).map((key) => {
        if (is_object(v[key]) && is_object(diff[key])) {
            v[key] = merge(v[key], diff[key]);
        } else {
            v[key] = diff[key];
        }
    });

    return v;
}
