extern crate bindgen;

use std::env;
use std::path::PathBuf;

fn main() {
    println!("cargo:rerun-if-changed=wrapper.h");

    let bindings = bindgen::Builder::default()
        .header("wrapper.h")
        .rustified_enum(".*")
        // We don't care about functions.

        // .blocklist_function(".*")
        .allowlist_function("bpf_.*_setter")
        .allowlist_var(".*")
        .allowlist_type(".*")

        .derive_default(true)
        .parse_callbacks(Box::new(bindgen::CargoCallbacks))
        .generate()
        .expect("Unable to generate bindings");

    let out_path = PathBuf::from(env::var("OUT_DIR").unwrap());
    bindings
        .write_to_file(out_path.join("bindings.rs"))
        .expect("Couldn't write bindings!");


    println!("cargo:rerun-if-changed=wrapper.c");
    cc::Build::new()
        .file("wrapper.c")
        .opt_level(3)
        .compile("wrapper");
}
