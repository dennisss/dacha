#[macro_use]
extern crate macros;

use common::errors::*;
use file::{LocalPathBuf, project_path};


// TODO: Dedup this
macro_rules! run {
	($e:expr) => {{
        use std::io::Write;

        let output = $e
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped())
            .output()?;
        if !output.status.success() {
            std::io::stdout().write_all(&output.stdout)?;
            std::io::stderr().write_all(&output.stderr)?;
            return Err(format_err!("Command failed with status: {:?}", output.status));
        }
    }};
}



fn main() -> Result<()> {


    let input_src = project_path!("pkg/net/router/bpf/xdp_redirect.c");
    println!("cargo:rerun-if-changed={}", input_src.display());

    let output_dir = LocalPathBuf::from(std::env::var("OUT_DIR")?);
    let object_path = output_dir.join("xdp_redirect.o");

    // 'uname -m'
    let arch = "x86_64";

    // TODO: Make more platform independent.
    run!(command_args!("
        clang -O2 -g -target bpf
            -I/usr/include/x86_64-linux-gnu
            -c {input_src.as_str()}
            -o {object_path.as_str()}
    "));

    let object_data = std::fs::read(&object_path)?;

    let prog = bpf_compiler::compile(&object_data)?;

    std::fs::write(&output_dir.join("xdp_redirect.rs"), format!("
        pub const XDP_REDIRECT_PROG: sys::BpfStaticBinary = {};
    ", prog))?;

    Ok(())
}

